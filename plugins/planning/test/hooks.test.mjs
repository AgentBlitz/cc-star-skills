// The hooks in /archive-roadmap, /roadmap and /session (tidy-up-skill PLAN Session 6, D2, D13-D16): the family's
// contracts and the archive's guards are word for word what they were at 6fa2f65 (test/frozen/); the numbered-row form
// /roadmap documents parses with decisions.mjs; and the commands the three skills give run on the fixture as they say.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { build } from './fixture.mjs';

const TEST = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN = path.resolve(TEST, '..');
const REPO = path.resolve(PLUGIN, '..', '..');
const read = (f) => fs.readFileSync(f, 'utf8');
const skill = (name) => read(path.join(PLUGIN, 'skills', name, 'SKILL.md'));
const flat = (t) => t.replace(/\s+/g, ' ');
const DECISIONS = path.join(PLUGIN, 'scripts', 'decisions.mjs');
const CHECK_PATHS = path.join(PLUGIN, 'scripts', 'check-paths.mjs');

const temps = [];
const fx = build({ size: 'large' });
after(() => {
  fx.cleanup();
  temps.forEach((d) => fs.rmSync(d, { recursive: true, force: true }));
});

const sh = (cwd, command) => spawnSync('bash', ['-c', command], { cwd, encoding: 'utf8' });
const node = (cwd, ...args) => spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });

/** The blocks of a frozen file: [{ name, text }]. */
function frozen(file) {
  const [, ...parts] = read(path.join(TEST, 'frozen', file)).split(/^=====(.*)\n/m);
  const out = [];
  for (let i = 0; i < parts.length; i += 2) out.push({ name: parts[i].trim(), text: parts[i + 1] });
  return out;
}

// ---------- word for word ----------

test('every guard line of /archive-roadmap at 6fa2f65, and its manifest rule, is still there word for word', () => {
  const blocks = frozen('archive-guards.txt');
  assert.equal(blocks.length, 8);
  const now = skill('archive-roadmap');
  for (const b of blocks) assert.ok(now.includes(`\n${b.text}`), `changed or gone: ${b.text.slice(0, 90)}`);
  for (const w of ['Refuse a plan dir named', 'Merge or rebase in progress', 'Autopilot may be live', 'already exists** — stop',
    'Ignored files inside the plan dir', 'Destination already exists', 'Because the manifest prints before anything moves',
    'Print the manifest before moving anything', 'Never archive while autopilot is running', 'Never `rm -rf` an archive path']) {
    assert.ok(blocks.some((b) => flat(b.text).includes(w)), `the frozen text covers: ${w}`);
  }
});

test('THE RULE, the legend, the frontmatter spec and the depth-1 glob are word for word what they were', () => {
  const blocks = frozen('contracts.txt');
  assert.ok(blocks.length >= 10);
  for (const b of blocks) {
    assert.ok(read(path.join(PLUGIN, b.name)).includes(`\n${b.text}`), `${b.name}: changed or gone: ${b.text.slice(0, 90)}`);
  }
  for (const s of ['session', 'calibrate-roadmap', 'autopilot', 'archive-roadmap']) {
    assert.ok(blocks.some((b) => b.name === `skills/${s}/SKILL.md` && b.text.includes('.planning/*/TRACKER.md')), `${s}'s glob is covered`);
  }
  assert.ok(blocks.some((b) => b.text.startsWith('> The last action of every session')), 'THE RULE is covered');
  for (const s of fs.readdirSync(path.join(PLUGIN, 'skills'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)) {
    assert.ok(!/\.planning\/\*\*\/TRACKER\.md/.test(skill(s)), `${s}: the discovery glob never recurses`);
  }
});

test('the frozen text is the text at 6fa2f65', (t) => {
  const at = (f) => spawnSync('git', ['-C', REPO, 'show', `6fa2f65:plugins/planning/${f}`], { encoding: 'utf8' });
  if (at('skills/archive-roadmap/SKILL.md').status !== 0) return t.skip('6fa2f65 is not in this clone');
  for (const b of frozen('archive-guards.txt')) assert.ok(at('skills/archive-roadmap/SKILL.md').stdout.includes(`\n${b.text}`));
  for (const b of frozen('contracts.txt')) assert.ok(at(b.name).stdout.includes(`\n${b.text}`), b.name);
});

// ---------- /roadmap ----------

/** The numbered-row form /roadmap documents, from its fenced block. */
function documentedForm() {
  const part = skill('roadmap').split('### Numbered decision rows')[1];
  assert.ok(part, '/roadmap has "Numbered decision rows"');
  const m = part.match(/```markdown\n([\s\S]*?)```/);
  assert.ok(m, 'with the form in a block');
  return m[1];
}

test('rows written in /roadmap\'s documented form parse with decisions.mjs, and round-trip through the register', () => {
  const form = documentedForm();
  const dRow = form.match(/^\| D<n> \| .*$/m)[0];
  const rRow = form.match(/^\| R<n> \| .*$/m)[0];
  const write = (row, n, title, text) => row.replace('<n>', String(n)).replace('Title.', title).replace('text', text);
  const want = [
    ['D', 1, 'Sheds are free.', 'Nobody pays for a shed, at any time of the year.'],
    ['D', 2, 'One key per plot.', 'The form takes `a|b` as it is, and a \\| outside backticks.'],
    ['R', 1, 'The map wins.', 'Where the map and the list differ, the map wins.'],
  ];
  const plan = `# Sheds\n\n> **Status:** planned\n\n## 3. Cross-cutting decisions & reconciliations\n\n${form
    .replace(dRow, want.filter((w) => w[0] === 'D').map((w) => write(dRow, ...w.slice(1))).join('\n'))
    .replace(rRow, want.filter((w) => w[0] === 'R').map((w) => write(rRow, ...w.slice(1))).join('\n'))}\n## 4. How the sessions work\n`;
  assert.ok(!plan.includes('<n>'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hooks-test-'));
  temps.push(dir);
  sh(dir, 'git init -q');
  fs.mkdirSync(path.join(dir, '.planning/sheds'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.planning/sheds/PLAN.md'), plan);
  const j = JSON.parse(node(dir, DECISIONS, '--json').stdout);
  assert.deepEqual(j.problems, []);
  assert.deepEqual(j.rows.map((r) => [r.letter, r.number, r.title]), want.map((w) => [w[0], w[1], w[2]]));
  for (const r of j.rows) {
    assert.equal(r.shape, 'table');
    assert.equal(r.columns, 2);
    assert.equal(r.file, '.planning/sheds/PLAN.md');
    assert.ok(plan.split('\n')[r.line - 1].startsWith(`| ${r.letter}${r.number} |`), 'the source line is the row');
  }
  assert.ok(j.rows[1].text.includes('`a|b`'), j.rows[1].text);
  assert.equal(node(dir, DECISIONS, '--next').stdout.trim(), 'D3 R2');
  assert.equal(node(dir, DECISIONS).status, 0);
  assert.equal(node(dir, DECISIONS, '--check').status, 0);
  const register = read(path.join(dir, '.planning/DECISIONS.md'));
  for (const [l, n, title] of want) assert.match(register, new RegExp(`^\\| ${l}${n} \\| ${title.slice(0, 8)}`, 'm'));
  // /session's lookup in the register finds the one row.
  assert.match(sh(dir, "grep -n '^| D2 |' .planning/DECISIONS.md").stdout, /^\d+:\| D2 \|[^\n]*\n$/);
});

test('/roadmap\'s no-Node command prints what decisions.mjs --next prints, on the fixture and on this repo', () => {
  const cmd = skill('roadmap').match(/^ *(git grep -h --untracked -o -E .*)$/m);
  assert.ok(cmd, '/roadmap step 1 gives the command');
  for (const dir of [fx.project, REPO]) {
    const a = sh(dir, cmd[1]).stdout.trim();
    assert.match(a, /^D\d+ R\d+$/);
    assert.equal(a, node(dir, DECISIONS, '--next').stdout.trim(), dir);
  }
});

test('/roadmap: where decisions, lasting rules and reading lists go', () => {
  const t = flat(skill('roadmap'));
  for (const w of ['never renumber or reuse', '**Never read every older §3.**', '`.planning/decision-links.json`', '## Read first',
    '**Decisions this session applies:**', '``**Standing rules:** the root `CLAUDE.md`.``', 'cite decision numbers instead of restating',
    'never "`CLAUDE.md`: <the rule>"', 'It also carries **where a lasting rule goes**']) assert.ok(t.includes(w), w);
  const rule = skill('roadmap').match(/^> \*\*Lasting rules\.\*\*[^\n]*$/m);
  assert.ok(rule, 'the paragraph every plan inherits');
  for (const w of ['`.claude/rules/<area>.md`', 'only if it holds in every session', 'never carries its story', 'keeps its decision number', 'no rules files puts it in the root']) {
    assert.ok(rule[0].includes(w), w);
  }
  // One home: /session points at it and at the row form, and restates neither.
  const s = skill('session');
  assert.ok(!s.includes('**Lasting rules.**'));
  assert.match(s, /`\/roadmap` step 3, \*Where a lasting rule goes\*/);
  assert.match(s, /the form `\/roadmap` step 3 defines/);
});

// ---------- /session ----------

test('/session: the recorded row, the lookup, the lasting rule and the budget line', () => {
  const s = skill('session');
  const at = (w) => { const i = s.indexOf(w); assert.ok(i >= 0, w); return i; };
  assert.ok(at('**as the next numbered row**') < at('## 2. Re-establish context'));
  const fail = s.slice(at('### On FAIL'), at('### On PASS'));
  for (const w of ['`PLAN.md`', '`.planning/DECISIONS.md`', '`.planning/decision-links.json`']) assert.ok(fail.includes(w), `On FAIL stages ${w}`);
  assert.ok(at('b. **Update TRACKER.md') < at('**A lasting rule**') && at('**A lasting rule**') < at('c. **Commit** all changes'), 'between b and c');
  const d = s.slice(at('d. **Output'), at('## 5. Report'));
  assert.ok(d.includes('measure.mjs" --brief'), 'step 4d prints the budget line');
  assert.ok(d.includes('never turn it into a question'));
  assert.ok(s.slice(at('## 5. Report'), at('## Headless')).includes('the budget line'));
});

test('/session\'s lookup without a register finds every row with that number', () => {
  const cmd = skill('session').match(/`(git grep -n -w --untracked -E [^`]*)`/);
  assert.ok(cmd, '/session step 2 gives the command');
  const rows = fx.truth.rows.decisions.filter((r) => /^[DR]\d+$/.test(r.raw));
  for (const raw of new Set(rows.map((r) => r.raw.replace(/^([DR])0+/, '$1')))) {
    const [letter, n] = [raw[0], raw.slice(1)];
    const out = sh(fx.project, cmd[1].replace('D0*42', `${letter}0*${n}`)).stdout;
    const got = out.trim().split('\n').map((l) => l.split(':').slice(0, 2).join(':'));
    const want = rows.filter((r) => r.raw.replace(/^([DR])0+/, '$1') === raw).map((r) => `${r.file}:${r.line}`);
    for (const w of want) assert.ok(got.includes(w), `${raw}: ${w} not found`);
  }
});

// ---------- /archive-roadmap ----------

const section = (t, from, to) => t.slice(t.indexOf(from), t.indexOf(to));

test('/archive-roadmap: the live-path searches find what the fixture planted, and what check-paths --old finds', () => {
  const part = section(skill('archive-roadmap'), '### The live paths into the old places', '## 4. Gather');
  const cmds = part.match(/^git grep .*$/gm);
  assert.equal(cmds.length, 2);
  for (const slug of new Set(fx.truth.livePaths.map((p) => p.roadmap))) {
    const got = new Set();
    for (const c of cmds) {
      for (const l of sh(fx.project, c.replaceAll('<slug>', slug)).stdout.split('\n').filter(Boolean)) got.add(l.split(':').slice(0, 2).join(':'));
    }
    for (const p of fx.truth.livePaths.filter((x) => x.roadmap === slug)) assert.ok(got.has(`${p.file}:${p.line}`), `${slug}: ${p.file}:${p.line}`);
    const r = node(fx.project, CHECK_PATHS, '--old', `.planning/${slug}`);
    const found = [...r.stdout.matchAll(/^check-paths: (\S+:\d+): points into/gm)].map((m) => m[1]);
    for (const f of found) assert.ok(got.has(f), `${slug}: check-paths finds ${f}, the searches don't`);
    for (const g of got) assert.ok(!g.startsWith('.planning/archive/') && !g.startsWith(`.planning/${slug}/`), g);
  }
});

test('/archive-roadmap: following the steps after the move on the fixture leaves no live path and a current register', () => {
  const f2 = build({ size: 'small' });
  try {
    const P = f2.project;
    const slug = f2.truth.livePaths.find((p) => p.action === 'fix').roadmap;
    assert.equal(node(P, DECISIONS).status, 0);
    assert.equal(sh(P, `mkdir -p .planning/archive && git mv .planning/${slug} .planning/archive/${slug}`).status, 0);
    assert.notEqual(node(P, DECISIONS, '--check').status, 0, 'the move makes the register stale');
    const hits = () => [...node(P, CHECK_PATHS, '--old', `.planning/${slug}`).stdout.matchAll(/^check-paths: (\S+):(\d+): points into/gm)].map((m) => [m[1], +m[2] - 1]);
    const except = path.join(os.tmpdir(), `hooks-except-${process.pid}`);
    temps.push(except);
    const leave = f2.truth.livePaths.filter((p) => p.action === 'leave' && p.roadmap === slug);
    for (const [file, i] of hits().filter(([f]) => f !== '.planning/DECISIONS.md')) {
      if (leave.some((p) => p.file === file && p.line === i + 1)) continue;
      const lines = read(path.join(P, file)).split('\n');
      lines[i] = lines[i].replaceAll(`.planning/${slug}`, `.planning/archive/${slug}`).replace(`'.planning', '${slug}'`, `'.planning', 'archive', '${slug}'`);
      fs.writeFileSync(path.join(P, file), lines.join('\n'));
    }
    fs.writeFileSync(except, leave.map((p) => `${p.file}:${p.line} — ${p.reason}\n`).join(''));
    assert.equal(node(P, DECISIONS).status, 0);
    assert.equal(node(P, DECISIONS, '--check').status, 0);
    const r = node(P, CHECK_PATHS, '--old', `.planning/${slug}`, '--except', except);
    assert.equal(r.status, 0, r.stdout);
  } finally { f2.cleanup(); }
});

test('/archive-roadmap: batch mode, the precedence, one manifest, the steps after the move and the commit', () => {
  const raw = skill('archive-roadmap');
  const t = flat(raw);
  const fm = raw.slice(0, raw.indexOf('\n---\n', 4));
  assert.match(fm, /^allowed-tools: \[.*\bEdit\b.*\]$/m);
  for (const w of ['### Batch mode: several roadmaps in one run', '**The repo-wide guards run once:**', '**The per-roadmap guards run for each roadmap:**',
    '**Any guard that trips stops the whole batch before anything moves.**', 'into four tiers', 'The field outranks **Shared** too',
    'live and not in this batch', 'is never shared']) assert.ok(t.includes(w), w);
  assert.ok(!/three tiers/.test(t));
  const heads = [...raw.matchAll(/^## (\d)\. (.*)$/gm)].map((m) => `${m[1]} ${m[2]}`);
  assert.deepEqual(heads.map((h) => +h[0]), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(heads[5], '6 After the move');
  assert.ok(raw.indexOf('## 3. Confirm the manifest') < raw.indexOf('### The live paths') && raw.indexOf('### The live paths') < raw.indexOf('## 5. Move everything'), 'the live paths are in the manifest, before the move');
  const after6 = section(raw, '## 6. After the move', '## 7. Write DIGEST.md');
  for (const w of ['with Edit', 'decisions.mjs"', 'check-paths.mjs" --old', 'measure.mjs" --brief', 'report only', 'say what was skipped', '`.planning` is gitignored']) assert.ok(flat(after6).includes(w), w);
  const commit = section(raw, '## 7. Write DIGEST.md', '## 8. Report');
  for (const w of ['<each fixed file>', '.planning/DECISIONS.md', '.planning/decision-links.json', '.gitignore', 'one commit']) assert.ok(commit.includes(w), `the commit: ${w}`);
  assert.ok(section(raw, '## 8. Report', '## Rules').includes('budget line'));
});

// ---------- across the three ----------

test('/archive-roadmap headless: the manifest, nothing moved, and the tidy-up roadmap\'s archive session stops', () => {
  const step3 = flat(skill('archive-roadmap').split('## 3. Confirm the manifest')[1].split('### The live paths')[0]);
  assert.match(step3, /\*\*Headless\*\* \(no AskUserQuestion[^)]*\): nobody can confirm, so nothing moves\. Print the manifest/);
  assert.match(step3, /Never take a default answer\./);
  assert.match(step3, /⛔ `Needs decision: confirm the archive manifest — /);
  const prompt = flat(read(path.join(PLUGIN, 'skills/tidy-up/templates/roadmap/session-register.md')));
  assert.match(prompt, /Headless, it prints the manifest and moves nothing: set row <N> to ⛔ with the `Needs decision:`/);
});

test('the three skills and /tidy-up see each other, and cite none of this roadmap\'s decision numbers', () => {
  for (const name of ['archive-roadmap', 'roadmap', 'session']) {
    const t = skill(name);
    const see = t.match(/^> \*\*See also:\*\*[^\n]*(?:\n>[^\n]*)*/m)[0];
    assert.ok(see.includes('`/tidy-up`'), `${name}'s see-also names /tidy-up`);
    assert.ok(!/\((?:D|R)\d+\)/.test(t), `${name} cites a decision number`);
  }
  assert.match(skill('tidy-up'), /Batch mode/);
  assert.match(read(path.join(PLUGIN, 'skills/tidy-up/reference/method.md')), /Batch mode/);
});
