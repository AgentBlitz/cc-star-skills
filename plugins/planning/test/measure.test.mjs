import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { build } from './fixture.mjs';
import {
  words, names, tokenize, frontmatter, parseCitation, readFirstItems, readTracker, encodeProject,
  DEFAULT_BUDGETS, STORY_PATTERNS, HELP,
} from '../scripts/measure.mjs';

const CLI = new URL('../scripts/measure.mjs', import.meta.url).pathname;
const REPO = path.resolve(new URL('../../..', import.meta.url).pathname);

const built = { small: build({ size: 'small' }), large: build({ size: 'large' }) };
const temps = [];
after(() => {
  Object.values(built).forEach((b) => b.cleanup());
  temps.forEach((d) => { spawnSync('chmod', ['-R', 'u+rwx', d]); fs.rmSync(d, { recursive: true, force: true }); });
});
const tmp = (p = 'measure-test-') => {
  const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), p)));
  temps.push(d);
  return d;
};
// Every run gets a fake, empty HOME unless one is given, so the user's own files never leak into a test.
const emptyHome = tmp('measure-home-');
const run = (cwd, args = [], home = emptyHome) => {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8', env: { ...process.env, HOME: home } });
  return { code: r.status, out: r.stdout, err: r.stderr };
};
const json = (cwd, home) => JSON.parse(run(cwd, ['--json'], home).out);
const sorted = (a) => [...a].sort();

const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
/** A small hand-made project: files = { relPath: content }, committed. */
function project(files, { ignore = [] } = {}) {
  const d = tmp();
  git(d, 'init', '-q');
  git(d, 'config', 'user.email', 'test@example.invalid');
  git(d, 'config', 'user.name', 'Test');
  if (ignore.length) fs.writeFileSync(path.join(d, '.gitignore'), ignore.join('\n') + '\n');
  for (const [f, c] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    fs.writeFileSync(path.join(d, f), c);
  }
  git(d, 'add', '-A');
  git(d, 'commit', '-qm', 'start');
  return d;
}
const nLines = (n, word = 'a rule line') => Array.from({ length: n }, (_, i) => `${word} ${i + 1}`).join('\n') + '\n';
const tracker = (rows) => `# T\n\n| # | Session | Status |\n|---|---|---|\n${rows.map((s, i) => `| ${i + 1} | S${i + 1} | ${s} |`).join('\n')}\n\nLegend: ⬜ Not started · 🟡 In progress · ✅ Done · ⛔ Blocked\n`;

/** Every file under d, with its bytes and mtime, to show a run wrote nothing. */
function snapshot(d) {
  const out = {};
  for (const f of fs.readdirSync(d, { recursive: true }).map(String).sort()) {
    if (f.split(path.sep).includes('.git')) continue;
    const abs = path.join(d, f);
    const st = fs.lstatSync(abs);
    out[f] = st.isFile() ? `${st.size}:${st.mtimeMs}:${fs.readFileSync(abs, 'utf8')}` : 'dir';
  }
  return out;
}

// ---------- the fixture, against truth.json ----------

for (const size of ['small', 'large']) {
  const b = built[size];
  const t = b.truth;
  const j = json(b.project);

  test(`${size}: the root's lines, bytes, words and backticked names equal truth.json`, () => {
    const root = j.start.project.find((s) => s.kind === 'root');
    assert.equal(root.file, t.root.file);
    assert.equal(root.lines, t.root.lines);
    assert.equal(root.bytes, t.root.bytes);
    assert.equal(root.words, t.root.wordsBySpaces);
    const text = fs.readFileSync(path.join(b.project, 'CLAUDE.md'), 'utf8');
    assert.equal(names(text).length, t.names.count);
  });

  test(`${size}: the root's @ imports load at start`, () => {
    assert.deepEqual(sorted(j.imports.filter((i) => i.from === 'CLAUDE.md').map((i) => i.file)), sorted(t.root.imports));
    for (const f of t.root.imports) assert.ok(j.start.project.some((s) => s.file === f && s.kind === 'import'));
  });

  test(`${size}: the verdict and its reasons equal truth.json`, () => {
    assert.equal(j.verdict, t.expected.verdict);
    for (const r of t.expected.reasons.filter((x) => x.startsWith('root '))) assert.ok(j.reasons.includes(r), r);
    assert.deepEqual(sorted(j.finished), sorted(t.roadmaps.finished));
    assert.ok(j.reasons.some((r) => r.startsWith(`${t.roadmaps.finished.length} finished roadmaps not archived`)));
  });

  test(`${size}: the rules files, and a bad frontmatter loading at start`, () => {
    assert.deepEqual(sorted(j.rules.map((r) => r.file)), sorted(t.rulesFiles.map((r) => r.file)));
    for (const tr of t.rulesFiles) {
      const r = j.rules.find((x) => x.file === tr.file);
      assert.equal(r.parses, tr.parses, tr.file);
      if (!tr.parses) {
        assert.equal(r.loads, 'start');
        assert.ok(j.start.project.some((s) => s.file === tr.file));
      }
    }
  });

  test(`${size}: the live prompts are the pending ones, and each cited file is counted`, () => {
    const pending = t.prompts.filter((p) => p.pending);
    assert.deepEqual(sorted(j.prompts.map((p) => p.file)), sorted(pending.map((p) => p.file)));
    const startWords = j.start.total.words;
    for (const tp of pending) {
      const p = j.prompts.find((x) => x.file === tp.file);
      for (const rf of tp.readFirst) assert.ok(p.cited.some((c) => c.path === rf.path), `${tp.file} cites ${rf.path}`);
      assert.equal(p.cited.find((c) => c.path === 'CLAUDE.md')?.why, 'loaded at start');
      assert.equal(p.startWords, startWords);
      assert.equal(p.total, p.promptWords + p.citedWords + startWords);
      for (const c of p.cited.filter((x) => x.read)) {
        assert.ok(!c.parts.some((h) => /not found/.test(h)), `${tp.file} → ${c.path}: ${c.parts}`);
      }
    }
  });

  test(`${size}: the story lines in the root equal truth.json`, () => {
    assert.ok(STORY_PATTERNS.some((p) => p.source === t.storyPattern));
    const inRoot = j.stories.lines.filter((s) => s.file === 'CLAUDE.md').map((s) => s.line);
    assert.deepEqual(sorted(inRoot), sorted(t.stories.map((s) => s.line)));
  });

  test(`${size}: the decision rows come through decisions.mjs, and the fixture has no register`, () => {
    assert.equal(j.decisions.counts.D + j.decisions.counts.R + j.decisions.counts.Q, t.rows.decisions.length);
    assert.equal(j.decisions.register.state, 'none');
  });

  test(`${size}: the canary is never opened, and nothing is written`, () => {
    const before = git(b.project, 'status', '--porcelain', '--ignored');
    const r = run(b.project, []);
    assert.equal(r.code, 1);
    for (const out of [r.out, run(b.project, ['--json']).out, run(b.project, ['--brief']).out]) {
      assert.ok(!out.includes(t.canary.prefix));
      assert.ok(!out.includes(t.canary.file));
    }
    assert.equal(git(b.project, 'status', '--porcelain', '--ignored'), before);
  });
}

// ---------- verdicts on hand-made projects ----------

test('lean: a short root, no roadmaps', () => {
  const d = project({ 'CLAUDE.md': nLines(50) });
  const r = run(d, ['--brief']);
  assert.equal(r.code, 0);
  assert.equal(r.out, 'context: lean — root 50/250 lines · no rules files · no register\n');
  assert.equal(json(d).verdict, 'lean');
});

test('due: the root at 80% of its lines', () => {
  const d = project({ 'CLAUDE.md': nLines(200) });
  const j = json(d);
  assert.equal(j.verdict, 'due');
  assert.deepEqual(j.reasons, ['root 200 lines, at 80% of 250']);
  assert.equal(run(d, ['--brief']).code, 1);
});

test('a bare .planning/<slug>/ is a scope mention: listed, not counted toward the verdict', () => {
  const d = project({
    'CLAUDE.md': nLines(10) + 'Lines under `.planning/old-plan/` were its own work.\n',
    'scripts/x.mjs': "const P = '.planning/old-plan/';\n// what a session adds under .planning/old-plan/.\n",
    '.planning/archive/old-plan/TRACKER.md': tracker(['✅']),
  });
  const j = json(d);
  assert.equal(j.verdict, 'lean');
  assert.deepEqual(j.livePaths, []);
  assert.deepEqual(j.scopeMentions.map((p) => `${p.file}:${p.line}`), ['CLAUDE.md:11', 'scripts/x.mjs:1', 'scripts/x.mjs:2']);
  assert.match(run(d, []).out, /scope mention of archived old-plan \(not counted\): CLAUDE\.md:11/);
});

test('due: a rules file at 256 lines, a finished roadmap waiting, and a live path into an archived one', () => {
  const d = project({
    'CLAUDE.md': nLines(10) + 'See `.planning/old-plan/PLAN.md`.\n',
    '.claude/rules/api.md': '---\npaths:\n  - "src/api/**"\n---\n' + nLines(252),
    '.planning/done-plan/TRACKER.md': tracker(['✅', '✅']),
    '.planning/live-plan/TRACKER.md': tracker(['✅', '⬜']),
    '.planning/archive/old-plan/TRACKER.md': tracker(['✅']),
  });
  const j = json(d);
  assert.equal(j.verdict, 'due');
  assert.deepEqual(j.finished, ['done-plan']);
  assert.ok(j.reasons.includes('.claude/rules/api.md 256 lines, at 80% of 320'));
  assert.ok(j.reasons.includes('1 finished roadmap not archived (done-plan)'));
  assert.deepEqual(j.livePaths, [{ file: 'CLAUDE.md', line: 11, roadmap: 'old-plan' }]);
  assert.equal(j.onDemand[0].file, '.claude/rules/api.md');
  assert.deepEqual(j.onDemand[0].globs, ['src/api/**']);
  const b = run(d, ['--brief']).out;
  assert.match(b, /^context: due — root 11\/250 lines · rules 1 file, largest 256\/320 · 1 finished roadmap waiting \(done-plan\) · 1 live path into archived roadmaps · no register\n$/);
});

test('needed: the root over its bytes, and a rules file over its lines', () => {
  const d = project({
    'CLAUDE.md': nLines(100, 'x'.repeat(220)),
    '.claude/rules/big.md': nLines(321),
  });
  const j = json(d);
  assert.equal(j.verdict, 'needed');
  assert.ok(j.reasons.some((r) => /^root \d+ bytes, over 20480$/.test(r)));
  assert.ok(j.reasons.includes('.claude/rules/big.md 321 lines, over 320'));
  assert.ok(j.start.project.some((s) => s.file === '.claude/rules/big.md' && s.kind === 'rules'));
});

test('a blocked or pending row keeps a roadmap live, and a stale register is due', () => {
  const d = project({
    'CLAUDE.md': nLines(5),
    '.planning/a/TRACKER.md': tracker(['✅', '⛔']),
    '.planning/a/PLAN.md': '# A\n\n## 3. Decisions\n\n| # | Decision |\n|---|---|\n| D1 | One. |\n',
    '.planning/DECISIONS.md': '# stale\n',
  });
  const j = json(d);
  assert.deepEqual(j.finished, []);
  assert.equal(j.decisions.register.state, 'stale');
  assert.deepEqual(j.reasons, ['the register is stale']);
  assert.match(run(d, ['--brief']).out, /· register stale\n$/);
});

// ---------- budgets ----------

test('.claude/budgets.json is honoured', () => {
  const d = project({ 'CLAUDE.md': nLines(60), '.claude/budgets.json': JSON.stringify({ root: { lines: 50 }, rules: { lines: 100 } }) });
  const j = json(d);
  assert.equal(j.budgets.source, '.claude/budgets.json');
  assert.equal(j.budgets.root.lines, 50);
  assert.equal(j.budgets.root.bytes, DEFAULT_BUDGETS.root.bytes);
  assert.deepEqual(j.reasons, ['root 60 lines, over 50']);
  assert.match(run(d, ['--brief']).out, /^context: needed — root 60\/50 lines/);
  const e = project({ 'CLAUDE.md': nLines(45), '.claude/budgets.json': JSON.stringify({ root: { lines: 50 }, dueAt: 0.9 }) });
  assert.deepEqual(json(e).reasons, ['root 45 lines, at 90% of 50']);
});

for (const [why, body] of [
  ['not JSON', '{ root: '],
  ['an unknown key', JSON.stringify({ roots: { lines: 10 } })],
  ['a negative budget', JSON.stringify({ root: { lines: -1 } })],
  ['dueAt out of range', JSON.stringify({ dueAt: 2 })],
]) {
  test(`a bad .claude/budgets.json (${why}) means the defaults, with a note`, () => {
    const d = project({ 'CLAUDE.md': nLines(60), '.claude/budgets.json': body });
    const j = json(d);
    assert.equal(j.budgets.source, 'defaults');
    assert.equal(j.budgets.root.lines, 250);
    assert.equal(j.notes.length, 1);
    assert.match(j.notes[0], /^\.claude\/budgets\.json.*the defaults apply$/);
    assert.equal(j.verdict, 'lean');
    assert.match(run(d, ['--brief']).out, /budgets: the defaults/);
  });
}

// ---------- the user's own files: read, never written ----------

test('a fake HOME: its files are measured, MEMORY.md cut at 200 lines, and nothing is written', () => {
  const d = project({ 'CLAUDE.md': nLines(5) });
  const home = tmp('measure-fakehome-');
  const enc = encodeProject(d);
  fs.mkdirSync(path.join(home, '.claude', 'rules', 'deep'), { recursive: true });
  fs.mkdirSync(path.join(home, '.claude', 'projects', enc, 'memory'), { recursive: true });
  fs.writeFileSync(path.join(home, '.claude', 'CLAUDE.md'), nLines(7));
  fs.writeFileSync(path.join(home, '.claude', 'rules', 'style.md'), nLines(3));
  fs.writeFileSync(path.join(home, '.claude', 'rules', 'deep', 'ts.md'), '---\npaths: "**/*.ts"\n---\n' + nLines(2));
  fs.writeFileSync(path.join(home, '.claude', 'projects', enc, 'memory', 'MEMORY.md'), nLines(300));
  const before = snapshot(home);
  const j = json(d, home);
  const u = Object.fromEntries(j.user.map((x) => [x.file, x]));
  assert.equal(u['~/.claude/CLAUDE.md'].lines, 7);
  assert.equal(u['~/.claude/rules/style.md'].lines, 3);
  assert.equal(u['~/.claude/rules/deep/ts.md'].kind, 'user rules (on demand)');
  assert.deepEqual(u['~/.claude/rules/deep/ts.md'].paths, ['**/*.ts']);
  assert.equal(u[`~/.claude/projects/${enc}/memory/MEMORY.md`].lines, 200);
  // the user's files are separate from the project's start-up load
  assert.equal(j.start.total.lines, 5);
  run(d, [], home);
  run(d, ['--brief'], home);
  assert.deepEqual(snapshot(home), before);
});

// ---------- ignored files: never opened ----------

test('an ignored file is never opened: not as CLAUDE.local.md, an import, or a cited part', () => {
  const token = 'NEVER-READ-TOKEN-7731';
  const d = project({
    'CLAUDE.md': 'Rules.\n@vault/secret.md\n@docs/style.md\n',
    'docs/style.md': 'Style words here.\n',
    '.planning/p/TRACKER.md': tracker(['⬜']),
    '.planning/p/prompts/session-1.md': '# P\n\n## Read first\n1. `vault/secret.md`, all of it.\n2. `docs/style.md`.\n\n## Do\nThings.\n',
  }, { ignore: ['vault/', 'CLAUDE.local.md'] });
  fs.mkdirSync(path.join(d, 'vault'));
  fs.writeFileSync(path.join(d, 'vault', 'secret.md'), `${token}\n`);
  fs.writeFileSync(path.join(d, 'CLAUDE.local.md'), `${token}\n`);
  fs.chmodSync(path.join(d, 'vault', 'secret.md'), 0o000);
  fs.chmodSync(path.join(d, 'CLAUDE.local.md'), 0o000);
  const r = run(d, ['--json']);
  assert.equal(r.code, 0, r.err);
  assert.ok(!r.out.includes(token));
  const j = JSON.parse(r.out);
  assert.deepEqual(sorted(j.start.notRead.map((x) => x.file)), ['CLAUDE.local.md', 'vault/secret.md']);
  assert.ok(j.start.project.some((s) => s.file === 'docs/style.md' && s.kind === 'import'));
  const p = j.prompts[0];
  assert.deepEqual(p.cited.find((c) => c.path === 'vault/secret.md'), { path: 'vault/secret.md', read: false, why: 'not listed by git', words: 0 });
  assert.equal(p.cited.find((c) => c.path === 'docs/style.md').why, 'loaded at start');
});

// ---------- the reading figure (R7) ----------

test('words read: the prompt, its cited sections, rows and line ranges (overlaps once), and the start-up load', () => {
  const plan = [
    '# Plan', '', '## 1. Context', 'one two three', '', '## 3. Decisions', '', '| # | Decision |', '|---|---|',
    '| D1 | alpha beta |', '| D2 | gamma delta epsilon |', '| D3 | zeta |', '', '## 5. Sessions', '', '#### Session 1: A', 'aa bb',
    '#### Session 2: B', 'cc dd ee', '', '## 6. End', 'end words',
  ].join('\n') + '\n';
  const prompt = '# S2\n\n## Read first\n1. `.planning/r/PLAN.md`:\n   - §3: D2 and D3;\n   - §5 Session 2.\n2. `notes.md:2-3`, and lines 3-4.\n\n## Do\nx\n';
  const d = project({
    'CLAUDE.md': 'start up words\n',
    '.planning/r/PLAN.md': plan,
    'notes.md': 'n1\nn2 n2\nn3 n3 n3\nn4\nn5\n',
    '.planning/r/TRACKER.md': tracker(['✅', '🟡']),
    '.planning/r/prompts/session-1.md': '# done\n',
    '.planning/r/prompts/session-2.md': prompt,
  });
  const j = json(d);
  assert.equal(j.prompts.length, 1);
  const p = j.prompts[0];
  assert.equal(p.file, '.planning/r/prompts/session-2.md');
  const planC = p.cited.find((c) => c.path === '.planning/r/PLAN.md');
  // rows D2, D3 (3+4 and 3 words... as whole table lines) + "#### Session 2: B" + "cc dd ee"
  const expectPlan = words('| D2 | gamma delta epsilon |\n| D3 | zeta |\n#### Session 2: B\ncc dd ee').length;
  assert.equal(planC.words, expectPlan);
  const notesC = p.cited.find((c) => c.path === 'notes.md');
  assert.equal(notesC.lines, 3);
  assert.equal(notesC.words, 2 + 3 + 1);
  assert.equal(p.startWords, 3);
  assert.equal(p.promptWords, words(prompt).length);
  assert.equal(p.total, p.promptWords + expectPlan + 6 + 3);
  assert.match(HELP, /WORDS READ BEFORE A SESSION STARTS/);
});

// ---------- units ----------

test('the tokenizer: words as wc -w counts them, backticked names per line and unique', () => {
  assert.deepEqual(words('  a b\tc\n\nd '), ['a', 'b', 'c', 'd']);
  assert.deepEqual(names('`a` and `b`\n`a` again, `c\nd` spans'), ['a', 'b']);
  assert.deepEqual(tokenize('x `y`'), { words: ['x', '`y`'], names: ['y'] });
});

test('frontmatter: lists, strings, and what does not parse', () => {
  assert.deepEqual(frontmatter('---\npaths:\n  - "src/**"\n  - lib/*.js\n---\nx').paths, ['src/**', 'lib/*.js']);
  assert.deepEqual(frontmatter('---\npaths: "src/**, test/**"\n---\n').paths, ['src/**', 'test/**']);
  assert.deepEqual(frontmatter('---\npaths: ["a/**", "b/**"]\n---\n').paths, ['a/**', 'b/**']);
  assert.equal(frontmatter('no frontmatter').has, false);
  assert.equal(frontmatter('---\ndescription: x\n---\n').paths, null);
  for (const bad of ['---\npaths:\n  - "src/**\n---\n', '---\npaths: **/*.ts\n---\n', '---\npaths:\n  - a\n', '---\n  stray\n---\n']) {
    assert.equal(frontmatter(bad).ok, false, bad);
  }
});

test('a phrase before a path names that path\'s parts (tidy-up-skill Session 8)', () => {
  const listed = () => true;
  const [a, b, c] = parseCitation('`a/PLAN.md`, in full, then section 2 of `b/PLAN.md` (D68 to D77), and sections 1, 3 and 4 of `c/PLAN.md`, which still bind.', listed);
  assert.deepEqual(a.parts, []);
  assert.deepEqual(b.parts, [{ kind: 'section', section: '2' }]);
  assert.deepEqual(c.parts, ['1', '3', '4'].map((section) => ({ kind: 'section', section })));
  const [d] = parseCitation("Session 13's entry in `t/TRACKER.md`.", listed);
  assert.deepEqual(d.parts, [{ kind: 'entry', session: 13 }]);
  const [e, f] = parseCitation('`a/PLAN.md` §4, and §2 of `b/PLAN.md`.', listed);
  assert.deepEqual([e.parts, f.parts], [[{ kind: 'section', section: '4' }], [{ kind: 'section', section: '2' }]]);
});
test('citations: ranges of rows, sections with sessions, and line suffixes', () => {
  const listed = (p) => (['a/PLAN.md', 'src/x.js'].includes(p) ? true : null);
  const [c] = parseCitation('`a/PLAN.md` §3: D03 to D05.', listed);
  assert.deepEqual(c.parts, [{ kind: 'rows', section: '3', ids: ['D3', 'D4', 'D5'] }]);
  const [d] = parseCitation('`a/PLAN.md` §4, and §5 Session 4.', listed);
  assert.deepEqual(d.parts, [{ kind: 'section', section: '4' }, { kind: 'session', section: '5', session: 4 }]);
  const [e] = parseCitation('`src/x.js:1-20`.', listed);
  assert.deepEqual(e.parts, [{ kind: 'lines', from: 1, to: 20 }]);
  assert.deepEqual(parseCitation('`node a/b.mjs --help`', listed), []);
  const items = readFirstItems('# P\n## Read first\n1. `a`, x\n   - sub\n2. `b`\n## Do\n3. `c`\n');
  assert.deepEqual(items.map((i) => i.text), ['`a`, x\nsub', '`b`']);
});

test('the tracker is counted as autopilot.sh counts: table rows only', () => {
  const t = readTracker(tracker(['✅', '✅']));
  assert.equal(t.finished, true);
  assert.equal(t.pending, 0);
  assert.equal(readTracker(tracker(['✅', '🟡'])).finished, false);
  assert.equal(readTracker('# none\n').finished, false);
});

test('flags: --help, an unknown flag, and no git repository', () => {
  assert.equal(run(REPO, ['--help']).code, 0);
  assert.match(run(REPO, ['--help']).out, /^usage: measure\.mjs/);
  assert.equal(run(REPO, ['--nope']).code, 2);
  assert.equal(run(REPO, ['--json', '--brief']).code, 2);
  assert.equal(run(tmp(), ['--brief']).code, 2);
});

// ---------- this repo ----------

test('this repo: one budget line with no question, platform-audit archived and not waiting, nothing written', () => {
  const before = git(REPO, 'status', '--porcelain');
  const j = json(REPO);
  assert.ok(j.archived.includes('platform-audit'));
  assert.ok(!j.finished.includes('platform-audit'));
  assert.ok(!j.livePaths.some((p) => p.file === 'plugins/audit/test/genericity.mjs' && p.line === 30), 'the deny-list path was fixed');
  const r = run(REPO, ['--brief']);
  assert.equal(r.out.split('\n').length, 2);
  assert.match(r.out, /^context: (lean|due|needed) — /);
  assert.ok(!r.out.includes('?'));
  assert.equal(git(REPO, 'status', '--porcelain'), before);
});
