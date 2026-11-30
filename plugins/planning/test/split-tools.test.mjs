// The split tools (tidy-up-skill PLAN Session 4): move.mjs, check-rules.mjs, nothing-lost.mjs and check-paths.mjs,
// proven on the large fixture, then with planted failures, each restored afterwards.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { build } from './fixture.mjs';
import { parseUnits, parseMap, plan, render, sentenceEnd, unwrap, HELP as MOVE_HELP } from '../skills/tidy-up/scripts/move.mjs';
import { parseFrontmatter, expandBraces, ownMatch, matchesAny, otherParts, readBudgets as readRulesBudgets, HELP as RULES_HELP } from '../skills/tidy-up/scripts/check-rules.mjs';
import { parseAlso, anchors, nothingLost } from '../skills/tidy-up/scripts/nothing-lost.mjs';
import { asPath, pathsIn, parseExcept } from '../scripts/check-paths.mjs';
import { names as tokenNames, readBudgets as readMeasureBudgets } from '../scripts/measure.mjs';

const here = (p) => new URL(p, import.meta.url).pathname;
const MOVE = here('../skills/tidy-up/scripts/move.mjs');
const RULES = here('../skills/tidy-up/scripts/check-rules.mjs');
const LOST = here('../skills/tidy-up/scripts/nothing-lost.mjs');
const PATHS = here('../scripts/check-paths.mjs');

const temps = [];
const fx = build({ size: 'large' });
after(() => {
  fx.cleanup();
  temps.forEach((d) => fs.rmSync(d, { recursive: true, force: true }));
});
const tmp = (p = 'split-tools-') => {
  const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), p)));
  temps.push(d);
  return d;
};
const outputs = [];
const run = (cli, args, cwd = P) => {
  const r = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' });
  outputs.push(r.stdout, r.stderr);
  return { code: r.status, out: r.stdout, err: r.stderr };
};
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const read = (f) => fs.readFileSync(f, 'utf8');

// ---------- the rule map and skeletons, made from the large fixture's truth ----------

const P = fx.project;
const T = fx.truth;
const W = tmp();
const OLD = git(P, 'show', 'HEAD:CLAUDE.md');
const AREAS = Object.keys(T.areas);
const esc = (s) => s.replace(/\|/g, '\\|');
const alsoCell = (r) => (r.also || []).map((a) => ({
  cut: () => `cut "${a.at}"`,
  split: () => `split at "${a.at}" → ${a.to}`,
  rootTakes: () => `root takes "${a.at}"`,
  pointer: () => `pointer → ${a.by}`,
  dropReason: () => `drop (${a.reason})`,
}[a.kind])()).join('; ');
// The root's intro and its import line are rules of the old file too; the truth lists only the bullet rules.
const EXTRA_ROWS = [
  '| 3-4 | Plotbook books community garden plots: gardeners | root#intro | |',
  '| 6 | @docs/house-style.md | root#intro | |',
];
const MAP_TEXT = `# Rule map\n\nFound by first words; the line numbers are as of the fixture's HEAD.\n\n| Lines | First words | To | Also |\n|---|---|---|---|\n${[
  ...EXTRA_ROWS,
  ...T.rules.map((r) => `| ${r.lines[0]}-${r.lines[1]} | ${esc(r.firstWords)} | ${r.to} | ${esc(alsoCell(r))} |`),
].join('\n')}\n`;
const MAP = path.join(W, 'rule-map.md');
fs.writeFileSync(MAP, MAP_TEXT);

const SK = path.join(W, 'skeletons');
fs.mkdirSync(SK);
const ROOT_SK = [
  '# Plotbook — notes for Claude',
  '',
  '<!-- move: rules intro -->',
  '',
  '## Before you start',
  '',
  ...AREAS.map((a) => `- Before you edit anything under ${T.areas[a].globs.map((g) => `\`${g.replace(/\*\*$/, '')}\``).join(' or ')}, read \`.claude/rules/${a}.md\`.`),
  '',
  '## Every session',
  '',
  '<!-- move: rules -->',
  '',
  '<!-- move: other -->',
  '',
].join('\n');
fs.writeFileSync(path.join(SK, 'root.md'), ROOT_SK);
const areaSkeleton = (a) => [
  '---',
  'paths:',
  ...T.areas[a].globs.map((g) => `  - "${g}"`),
  '---',
  '',
  `# ${T.areas[a].heading}`,
  '',
  `The rules for ${T.areas[a].globs.map((g) => `\`${g}\``).join(' and ')}.`,
  'The rules that hold in every session are in the root CLAUDE.md.',
  '',
  '<!-- move: rules -->',
  '',
  '<!-- move: other -->',
  '',
].join('\n');
for (const a of AREAS) fs.writeFileSync(path.join(SK, `${a}.md`), areaSkeleton(a));

const RULES_DIR = path.join(P, '.claude/rules');
const DROP = path.join(W, 'drop-list.md');
const NEW_ROOT = path.join(P, 'CLAUDE.md');
const ruleFile = (a) => path.join(RULES_DIR, `${a}.md`);
const moveArgs = (map = MAP, out = { root: NEW_ROOT, rules: RULES_DIR, drop: DROP }) => [
  '--map', map, '--old', 'CLAUDE.md', '--skeletons', SK, '--root', out.root, '--rules-dir', out.rules, '--drop', out.drop,
];
const lostArgs = () => ['--old', 'CLAUDE.md', '--map', MAP, '--drop', DROP, NEW_ROOT, ...AREAS.map(ruleFile)];

const moved = run(MOVE, moveArgs());

// ---------- the split itself ----------

test('move.mjs splits the large fixture by the map, and writes only what it is told to', () => {
  assert.equal(moved.code, 0, moved.out + moved.err);
  assert.match(moved.out, new RegExp(`^move: ${T.rules.length + 2} rows place all ${T.rules.length + 2} rules of CLAUDE.md`));
  assert.equal(git(P, 'show', 'HEAD:CLAUDE.md'), OLD, 'the old file at HEAD is untouched');
  const changed = git(P, 'status', '--porcelain', '--untracked-files=all').split('\n').filter(Boolean).map((l) => l.slice(3)).sort();
  assert.deepEqual(changed, ['CLAUDE.md', ...AREAS.map((a) => `.claude/rules/${a}.md`)].sort());
  assert.ok(fs.existsSync(DROP));
});

test('the new root is lean, and every rules file is within the aim (R5)', () => {
  const lines = (f) => read(f).replace(/\n$/, '').split('\n').length;
  assert.ok(lines(NEW_ROOT) <= 200, `root: ${lines(NEW_ROOT)} lines`);
  for (const a of AREAS) assert.ok(lines(ruleFile(a)) <= 256, `${a}: ${lines(ruleFile(a))} lines`);
});

test('check-rules.mjs and nothing-lost.mjs pass on what move.mjs wrote', () => {
  const r = run(RULES, []);
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, new RegExp(`^check-rules: CLAUDE.md and ${AREAS.length} rules files pass$`, 'm'));
  const l = run(LOST, lostArgs());
  assert.equal(l.code, 0, l.out + l.err);
  assert.match(l.out, new RegExp(`names: ${T.names.count} = \\d+ in the new files \\+ \\d+ on the drop list \\+ 0 also written as; 0 missing`));
  assert.match(l.out, /rules: \d+ rows, \d+ first words checked: (\d+) in one place, 0 missing, 0 in more than one/);
  const p = run(PATHS, ['CLAUDE.md', ...AREAS.map((a) => `.claude/rules/${a}.md`)]);
  assert.equal(p.code, 0, p.out);
});

/** The drop list's entries: [{ line, reason, text }]. */
function dropEntries(text) {
  const out = [];
  const parts = text.split(/^## Line (\d+): (.*)$/m);
  for (let i = 1; i < parts.length; i += 3) out.push({ line: Number(parts[i]), reason: parts[i + 1], text: parts[i + 2].replace(/^\n\n/, '').replace(/\n+$/, '') });
  return out;
}
/** The top-level item in a file whose first line starts with `start`: its lines. */
function itemAt(text, start) {
  const lines = text.split('\n');
  const i = lines.findIndex((l) => l.startsWith(start));
  if (i < 0) return null;
  let j = i + 1;
  while (j < lines.length && /^\s+\S/.test(lines[j])) j++;
  return lines.slice(i, j).join('\n');
}
const norm = (s) => s.split('\n').map((l) => l.replace(/ {2,}/g, ' ').trimEnd()).filter((l) => l.trim()).join('\n');

test('every rule\'s text is byte-identical to the old file\'s: kept, cut, split and taken parts reassemble it', () => {
  const oldLines = OLD.split('\n');
  const drops = dropEntries(read(DROP));
  const files = { root: read(NEW_ROOT), drop: read(DROP) };
  for (const a of AREAS) files[a] = read(ruleFile(a));
  let checked = 0;
  for (const r of T.rules) {
    const O = oldLines.slice(r.lines[0] - 1, r.lines[1]).join('\n');
    const title = O.match(/^- (\*\*[^*]+\*\*)/)?.[1];
    const pointer = r.also.find((a) => a.kind === 'pointer');
    if (r.to === 'drop' || pointer) {
      const e = drops.find((d) => d.line === r.lines[0]);
      assert.ok(e, `a drop entry for line ${r.lines[0]}`);
      assert.equal(e.text, O, `the dropped text of line ${r.lines[0]} is the old text`);
      if (pointer) assert.ok(files[r.to].includes(`- ${title} ${pointer.by} enforces this rule;`), `a pointer line for line ${r.lines[0]}`);
      checked++;
      continue;
    }
    const parts = [];
    for (const a of r.also) {
      if (a.kind === 'cut') {
        const e = drops.find((d) => d.text.includes(a.at));
        assert.ok(e, `the cut "${a.at}" is on the drop list`);
        parts.push(e.text);
      } else if (a.kind === 'split' || a.kind === 'rootTakes') {
        const target = a.kind === 'split' ? a.to : 'root';
        const label = `- ${title.replace(/[.:]\*\*$/, '**')} (from ${r.to}): `;
        const line = files[target].split('\n').find((l) => l.startsWith(label) && l.includes(a.at));
        assert.ok(line, `the ${a.kind} part of line ${r.lines[0]} is in ${target}, labelled`);
        parts.push(line.slice(label.length));
      }
    }
    let rest = O;
    for (const part of parts) {
      assert.ok(O.includes(part), `a part of line ${r.lines[0]} is a verbatim piece of the old rule`);
      const i = rest.indexOf(part);
      rest = rest.slice(0, i) + rest.slice(i + part.length);
    }
    const K = itemAt(files[r.to], title ? `- ${title}` : norm(rest).split('\n')[0].slice(0, 40));
    assert.ok(K, `the kept text of line ${r.lines[0]} is in ${r.to}`);
    assert.equal(norm(K), norm(rest), `the kept text of line ${r.lines[0]} is the old text less its parts`);
    if (!parts.length) assert.equal(K, O, `line ${r.lines[0]} moved byte for byte`);
    checked++;
  }
  assert.equal(checked, T.rules.length);
});

test('nothing in the new files was typed: each line is the skeleton\'s, a label on old text, a pointer, or old text', () => {
  const skel = new Set([...ROOT_SK.split('\n'), ...AREAS.flatMap((a) => areaSkeleton(a).split('\n')), '## From the other areas']);
  for (const f of [NEW_ROOT, ...AREAS.map(ruleFile)]) {
    for (const l of read(f).split('\n')) {
      if (skel.has(l) || OLD.includes(l)) continue;
      // A line a cut or a part was taken from the middle of: two pieces of old text, joined at a space.
      if ([...l].some((c, i) => c === ' ' && OLD.includes(l.slice(0, i)) && OLD.includes(l.slice(i + 1)))) continue;
      const label = l.match(/^- \*\*[^*]+\*\* \(from [a-z0-9-]+\): (.*)$/);
      if (label && OLD.includes(label[1])) continue;
      if (/^- \*\*[^*]+\.\*\* .+ enforces this rule; its full text is on the drop list\.$/.test(l)) continue;
      assert.fail(`${path.basename(f)}: a line that is not cut from the old file: ${l.slice(0, 80)}`);
    }
  }
});

// ---------- planted failures: check-rules ----------

function planted(file, mutate, runIt, expect) {
  const existed = fs.existsSync(file);
  const before = existed ? read(file) : null;
  try {
    fs.writeFileSync(file, mutate(before));
    const r = runIt();
    assert.equal(r.code, 1, `planted: ${expect}\n${r.out}${r.err}`);
    assert.match(r.out, expect);
  } finally {
    if (existed) fs.writeFileSync(file, before);
    else fs.rmSync(file);
  }
  const back = runIt();
  assert.equal(back.code, 0, `restored: ${back.out}${back.err}`);
}
const rules = () => run(RULES, []);

test('check-rules catches a glob that matches nothing', () => {
  planted(ruleFile('api'), (t) => t.replace('paths:\n', 'paths:\n  - "src/nowhere/**"\n'), rules, /^check-rules: \.claude\/rules\/api\.md: the glob "src\/nowhere\/\*\*" matches no file git lists$/m);
});
test('check-rules catches frontmatter that does not parse', () => {
  planted(ruleFile('worker'), (t) => t.replace('  - "src/worker/**"', '  - "src/worker/**'), rules, /^check-rules: \.claude\/rules\/worker\.md: frontmatter line 3: an unclosed or broken "quote"$/m);
});
test('check-rules catches a file with no scope lines', () => {
  planted(ruleFile('data'), (t) => t.replace(/(# Data\n\n)[^\n]+\n[^\n]+\n/, '$1'), rules, /^check-rules: \.claude\/rules\/data\.md: no two lines of scope after the title$/m);
});
test('check-rules catches a rules file the root does not name', () => {
  planted(NEW_ROOT, (t) => t.replace('`.claude/rules/web.md`', 'the web rules'), rules, /^check-rules: \.claude\/rules\/web\.md: the root does not name it as `\.claude\/rules\/web\.md`$/m);
});
test('check-rules catches a file over budget, from the defaults and from .claude/budgets.json', () => {
  planted(ruleFile('testing'), (t) => t + Array.from({ length: 330 }, (_, i) => `- filler ${i}`).join('\n') + '\n', rules, /^check-rules: \.claude\/rules\/testing\.md: \d+ lines, over its budget of 320$/m);
  planted(path.join(P, '.claude/budgets.json'), () => '{ "root": { "lines": 10 } }\n', rules, /^check-rules: CLAUDE\.md: \d+ lines, over its budget of 10$/m);
});
test('check-rules catches a part from another area without its rule\'s name', () => {
  planted(ruleFile('web'), (t) => t.replace('- **Slot times** (from api): ', '- '), rules, /^check-rules: \.claude\/rules\/web\.md:\d+: a part under "## From the other areas" without a/m);
  planted(ruleFile('web'), (t) => t.replace('- **Slot times** (from api): ', '- **Slot hours** (from api): '), rules, /"Slot hours" is labelled from api, and \.claude\/rules\/api\.md has no rule of that name/);
});

// ---------- planted failures: nothing-lost ----------

const lost = () => run(LOST, lostArgs());
const allNew = () => [NEW_ROOT, ...AREAS.map(ruleFile)];

test('nothing-lost catches a missing name', () => {
  // A name held by one line of one new file, in no rule's first words.
  const fw = MAP_TEXT;
  const counts = new Map();
  for (const f of allNew()) for (const n of tokenNames(read(f))) counts.set(n, (counts.get(n) || []).concat(f));
  const dropText = read(DROP);
  const [name, [file]] = [...counts].find(([n, fs_]) => fs_.length === 1 && !dropText.includes(`\`${n}\``) && !fw.includes(`\`${n}\``) && read(fs_[0]).split(`\`${n}\``).length === 2 && OLD.includes(`\`${n}\``));
  planted(file, (t) => t.replace(`\`${name}\``, '`renamed-away`'), lost, new RegExp(`^nothing-lost: the name \`${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\` is in no new file`, 'm'));
});
test('nothing-lost catches a missing rule', () => {
  planted(NEW_ROOT, (t) => t.split('\n').filter((l) => !l.startsWith('- **Pushing.** Never push')).join('\n'), lost, /^nothing-lost: the rule of row \d+ is in no new file and not on the drop list: "\*\*Pushing\.\*\* Never push/m);
});
test('nothing-lost catches a rule placed twice', () => {
  const line = read(NEW_ROOT).split('\n').find((l) => l.startsWith('- **Pushing.**'));
  planted(ruleFile('api'), (t) => `${t}${line}\n`, lost, /^nothing-lost: the rule of row \d+ is in 2 places \(\S*CLAUDE\.md, \S*\.claude\/rules\/api\.md\): "\*\*Pushing\.\*\*/m);
});
test('nothing-lost counts an "also written as" entry, with a reason, as a third bucket', () => {
  const file = allNew().find((f) => read(f).includes('`src/errors.js`'));
  const also = path.join(W, 'also.md');
  fs.writeFileSync(also, '- `src/errors.js` → `src/error-codes.js`: the codes file was renamed\n');
  const before = read(file);
  try {
    fs.writeFileSync(file, before.replaceAll('`src/errors.js`', '`src/error-codes.js`'));
    const r = run(LOST, [...lostArgs(), '--also', also]);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /\+ 1 also written as; 0 missing/);
    fs.writeFileSync(also, '- `src/errors.js` → `src/error-codes.js`: \n');
    const r2 = run(LOST, [...lostArgs(), '--also', also]);
    assert.equal(r2.code, 1);
    assert.match(r2.out, /`src\/errors\.js` has no reason/);
  } finally {
    fs.writeFileSync(file, before);
  }
  assert.equal(lost().code, 0);
});

// ---------- planted failures: check-paths ----------

const DOC = path.join(P, 'docs/paths-check.md');
const paths = (...a) => () => run(PATHS, [...a, 'docs/paths-check.md']);

test('check-paths passes a doc whose paths all resolve', () => {
  fs.writeFileSync(DOC, 'See `docs/booking.md:5` and [the endpoints](endpoints.md), and `src/api/` for the code.\n');
  try {
    const r = paths()();
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /^check-paths: 3 paths in 1 file resolve/m);
  } finally { fs.rmSync(DOC); }
});
test('check-paths catches a missing file, and honours a later session\'s file on the exceptions list', () => {
  fs.writeFileSync(DOC, 'ok\n');
  try {
    planted(DOC, () => 'Read `docs/nowhere.md` first.\n', paths(), /^check-paths: docs\/paths-check\.md:1: docs\/nowhere\.md: no such file$/m);
    const ex = path.join(W, 'except.txt');
    fs.writeFileSync(ex, '# files a later session makes\ndocs/nowhere.md — Session 6 writes it\n');
    fs.writeFileSync(DOC, 'Read `docs/nowhere.md` first.\n');
    const r = paths('--except', ex)();
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /\(1 excepted\)/);
  } finally { fs.rmSync(DOC); }
});
test('check-paths catches a line past the end', () => {
  fs.writeFileSync(DOC, 'ok\n');
  try {
    const n = read(path.join(P, 'docs/booking.md')).replace(/\n$/, '').split('\n').length;
    planted(DOC, () => `See \`docs/booking.md:${n + 1}\`.\n`, paths(), new RegExp(`^check-paths: docs/paths-check\\.md:1: docs/booking\\.md:${n + 1}: line ${n + 1} is past the end \\(${n} lines\\)$`, 'm'));
    planted(DOC, () => `See \`docs/booking.md:1-${n + 5}\`.\n`, paths(), /line \d+ is past the end/);
  } finally { fs.rmSync(DOC); }
});
test('check-paths --old finds a path into an old place, a path built from segments, and honours an exception', () => {
  const live = T.livePaths.filter((p) => p.roadmap === 'plot-waitlist');
  const r = run(PATHS, ['--old', '.planning/plot-waitlist']);
  assert.equal(r.code, 1);
  for (const p of live) assert.match(r.out, new RegExp(`^check-paths: ${p.file.replace(/\./g, '\\.')}:${p.line}: points into \\.planning/plot-waitlist`, 'm'), `${p.file}:${p.line}`);
  assert.match(r.out, /^check-paths: scripts\/check-copy\.mjs:7: points into \.planning\/plot-waitlist \(built from segments\)$/m);
  assert.match(r.out, /^check-paths: docs\/endpoints\.md:29: points into \.planning\/plot-waitlist \(written out\)$/m);
  // The scope mention is left, with its reason; fix the rest and the check passes.
  const leave = live.filter((p) => p.action === 'leave');
  assert.equal(leave.length, 1);
  const ex = path.join(W, 'except-old.txt');
  fs.writeFileSync(ex, leave.map((p) => `${p.file}:${p.line} — ${p.reason}`).join('\n') + '\n');
  const fixes = live.filter((p) => p.action === 'fix').map((p) => p.file);
  const e = run(PATHS, ['--old', '.planning/plot-waitlist', '--except', ex, ...new Set(fixes.filter((f) => f !== 'scripts/check-copy.mjs')), 'scripts/check-copy.mjs']);
  assert.equal(e.code, 1);
  assert.doesNotMatch(e.out, /check-copy\.mjs:8:/);
  assert.match(e.out, /\(1 excepted\)/);
  const only = run(PATHS, ['--old', '.planning/plot-waitlist', '--except', ex, 'scripts/check-copy.mjs']);
  assert.match(only.out, /check-copy\.mjs:7: .*built from segments/);
  // Fixed (the paths point into the archive), the file passes; restored, it fails again.
  const file = path.join(P, 'scripts/check-copy.mjs');
  const before = read(file);
  try {
    fs.writeFileSync(file, before.replace("'.planning', 'plot-waitlist'", "'.planning', 'archive', 'plot-waitlist'").replace('.planning/plot-waitlist/', '.planning/archive/plot-waitlist/'));
    const ok = run(PATHS, ['--old', '.planning/plot-waitlist', 'scripts/check-copy.mjs']);
    assert.equal(ok.code, 0, ok.out);
  } finally {
    fs.writeFileSync(file, before);
  }
  assert.equal(run(PATHS, ['--old', '.planning/plot-waitlist', 'scripts/check-copy.mjs']).code, 1);
});

// ---------- planted failures: move ----------

function moveFails(mutateMap, expect) {
  const map = path.join(W, 'bad-map.md');
  fs.writeFileSync(map, mutateMap(MAP_TEXT));
  const out = path.join(W, 'never');
  const r = run(MOVE, moveArgs(map, { root: path.join(out, 'CLAUDE.md'), rules: path.join(out, 'rules'), drop: path.join(out, 'drop.md') }));
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(r.out, expect);
  assert.match(r.out, /^move: wrote nothing \(\d+ findings?\)$/m);
  assert.equal(fs.existsSync(out), false, 'a failed move writes nothing');
  const back = run(MOVE, [...moveArgs(MAP, { root: path.join(out, 'CLAUDE.md'), rules: path.join(out, 'rules'), drop: path.join(out, 'drop.md') }).slice(0, 6), '--check']);
  assert.equal(back.code, 0, 'the restored map passes');
}
const pushing = T.rules.find((r) => r.firstWords.startsWith('**Pushing.**'));

test('move catches first words that are not found', () => {
  moveFails((m) => m.replace(`| ${esc(pushing.firstWords)} |`, '| **Pushing.** Always push at once |'), /^move: row \d+: first words not found: "\*\*Pushing\.\*\* Always push at once"$/m);
});
test('move catches first words found twice', () => {
  moveFails((m) => m.replace(`| ${esc(pushing.firstWords)} |`, '| Each test builds its own rows |'), /^move: row \d+: first words found \d+ times \(lines \d+, \d+/m);
});
test('move catches a rule left out of the map, and a rule in two rows', () => {
  const row = MAP_TEXT.split('\n').find((l) => l.includes(esc(pushing.firstWords)));
  moveFails((m) => m.replace(`${row}\n`, ''), new RegExp(`^move: line ${pushing.lines[0]}: a rule in no row: "\\*\\*Pushing\\.\\*\\* Never push;`, 'm'));
  moveFails((m) => m.replace(`${row}\n`, `${row}\n${row}\n`), new RegExp(`^move: line ${pushing.lines[0]}: a rule in two rows`, 'm'));
});
test('move catches a cut that is not in its rule, a split to nowhere, and a missing skeleton', () => {
  const row = MAP_TEXT.split('\n').find((l) => l.includes(esc(pushing.firstWords)));
  moveFails((m) => m.replace(row, row.replace(/\|\s*\|$/, '| cut "From session 9 of nowhere" |')), /^move: row \d+: cut "From session 9 of nowhere" is not in its rule$/m);
  moveFails((m) => m.replace(row, row.replace(/\| root \|\s*\|$/, '| ops | |')), /^move: no skeleton ops\.md for the area "ops"$/m);
  moveFails((m) => m.replace(row, row.replace(/\|\s*\|$/, '| shout "loudly" |')), /^move: row \d+ \(map line \d+\): Also item not understood: shout "loudly"$/m);
});

// ---------- the parts, one at a time ----------

test('move.mjs --help defines the rule-map format', () => {
  assert.match(MOVE_HELP, /\| Lines \| First words \| To \| Also \|/);
  for (const k of ['cut "<first words>"', 'split at "<first words>" → <area>', 'pointer → <what enforces it>', 'root takes "<first words>"', 'drop (<reason>)']) assert.ok(MOVE_HELP.includes(k), k);
  for (const cli of [MOVE, RULES, LOST, PATHS]) {
    const r = run(cli, ['--help']);
    assert.equal(r.code, 0);
    assert.match(r.out, /^usage: /);
    assert.equal(run(cli, ['--no-such-flag']).code, 2);
  }
  assert.match(RULES_HELP, /From the other areas/);
});

test('parseUnits: items with continuation lines, paragraphs, fences; headings and blank lines are structure', () => {
  const text = '# T\n\nA paragraph\nthat wraps.\n\n- **One.** first\n  - sub\n- **Two.** second\n\n  more of two\n\n```\ncode\n\n```\n---\n1. **Three.** x\n';
  const u = parseUnits(text);
  assert.deepEqual(u.map((x) => [x.kind, x.line, x.lastLine]), [['para', 3, 4], ['item', 6, 7], ['item', 8, 10], ['para', 12, 15], ['item', 17, 17]]);
  assert.equal(text.slice(u[1].contentStart, u[1].contentStart + 9), '**One.** ');
});

test('sentenceEnd: a full stop inside backticks ends nothing; a line end does', () => {
  const t = 'Use `a.b. c` here. Then more.\nNext';
  assert.equal(t.slice(0, sentenceEnd(t, 0)), 'Use `a.b. c` here.');
  assert.equal(t.slice(19, sentenceEnd(t, 19)), 'Then more.');
  const u = 'No stop at all\nx';
  assert.equal(sentenceEnd(u, 0), 14);
});

test('a cut in the middle of a line keeps the sentences either side, and goes to the drop list as written', () => {
  const old = '## A\n\n- **Rule.** Keep this. From session 2 of x, it changed. Keep that too.\n- **Other.** As is.\n';
  const map = parseMap('| Lines | First words | To | Also |\n|---|---|---|---|\n| 3 | **Rule.** Keep this. | api | cut "From session 2 of x" |\n| 4 | **Other.** As is. | root | |\n');
  assert.deepEqual(map.problems, []);
  const p = plan(old, map);
  assert.deepEqual(p.problems, []);
  assert.equal(p.pieces.find((x) => x.kind === 'rule' && x.file === 'api').text, '- **Rule.** Keep this. Keep that too.');
  assert.equal(p.pieces.find((x) => x.kind === 'drop').text, 'From session 2 of x, it changed.');
});

// A hard-wrapped root, as most are (tidy-up-skill Session 8): sentences, names and first words cross line breaks.
const WRAPPED = [
  '## Rules',
  '',
  '- Slots (from session 4): a slot is stored in',
  '  UTC. Every price is whole pence, in',
  '  `src/money/`, and a screen formats it, never',
  '  the store. A garden test starts with three free',
  '  plots, and one that books puts them back.',
  '- **Retries** (from the pay session 2; D7, Q3). A job',
  '  retries three times.',
  '',
  '```',
  'npm run check',
  '```',
  '',
].join('\n');
const WRAPPED_MAP = [
  '| Lines | First words | To | Also |', '|---|---|---|---|',
  '| 3-7 | Slots (from session 4): a slot is stored in UTC. | api | cut exactly " (from session 4)"; root takes "Every price is whole pence, in `src/money/`"; split at "A garden test starts with three" → e2e |',
  '| 8-9 | **Retries** (from the pay | api | cut exactly "from the pay session 2; " |',
  '| 11-13 | npm run check | root#checks | |', '',
].join('\n');
const WRAPPED_SK = {
  root: '# R\n\n<!-- move: rules checks -->\n\n<!-- move: other -->\n',
  api: '# A\n\n<!-- move: rules -->\n\n<!-- move: other -->\n',
  e2e: '# E\n\n<!-- move: other -->\n',
};
const wrappedRun = (mapText = WRAPPED_MAP) => {
  const map = parseMap(mapText);
  assert.deepEqual(map.problems, []);
  const p = plan(WRAPPED, map);
  return { map, p, r: render(p, WRAPPED_SK) };
};

test('a hard-wrapped rule: a split, a root takes and first words cross the wrap, and the rest keeps its line breaks', () => {
  const { p, r } = wrappedRun();
  assert.deepEqual(p.problems, []);
  assert.deepEqual(r.problems, []);
  assert.match(r.files.root, /^- \*\*Slots: a slot…\*\* \(from api\): Every price is whole pence, in `src\/money\/`, and a screen formats it, never the store\.$/m);
  assert.match(r.files.e2e, /^- \*\*Slots: a slot…\*\* \(from api\): A garden test starts with three free plots, and one that books puts them back\.$/m);
  assert.match(r.files.api, /^- Slots: a slot is stored in\n {2}UTC\.$/m);
  assert.match(r.files.api, /^- \*\*Retries\*\* \(D7, Q3\)\. A job\n {2}retries three times\.$/m);
  assert.match(r.files.root, /^```\nnpm run check\n```$/m);
  assert.deepEqual([p.counts.cuts, p.counts.splits, p.counts.rootTakes], [2, 1, 1]);
  assert.match(r.files.drop, /^\(from session 4\)$/m);
  assert.match(r.files.drop, /^from the pay session 2;$/m);
});

test('nothing-lost reads a wrapped split the same way, and catches a lost cut and a lost rule', () => {
  const { map, r } = wrappedRun();
  const check = (files) => nothingLost({ old: WRAPPED, map, drop: { file: 'drop', text: files.drop }, newFiles: ['root', 'api', 'e2e'].map((k) => ({ file: k, text: files[k] })) });
  const clean = check(r.files);
  assert.deepEqual(clean.findings, []);
  assert.equal(clean.names.missing, 0);
  const lostCut = check({ ...r.files, drop: r.files.drop.replace('(from session 4)', '') });
  assert.deepEqual(lostCut.findings, ['"cut exactly" 1 time, but on the drop list 0: "(from session 4)"']);
  const lostName = check({ ...r.files, root: r.files.root.replace('`src/money/`', 'the folder') });
  assert.ok(lostName.findings.some((f) => f.includes('the name `src/money/`')), lostName.findings.join('\n'));
  const lostRule = check({ ...r.files, api: r.files.api.replace('Slots: a slot', 'Slot') });
  assert.ok(lostRule.findings.some((f) => f.includes('the rule of row 1')), lostRule.findings.join('\n'));
});

test('a cut at the start, middle and end of a wrapped paragraph leaves whole sentences', () => {
  const old = '- First one here\n  goes on. From session 3 it\n  moved. The middle\n  stays. Last goes\n  now.\n';
  const cut = (at) => {
    const p = plan(old, parseMap(`| Lines | First words | To | Also |\n|---|---|---|---|\n| 1 | First one here goes | api | cut "${at}" |\n`));
    assert.deepEqual(p.problems, []);
    return p.pieces.find((x) => x.kind === 'rule').text.replace(/\s+/g, ' ');
  };
  assert.equal(cut('First one here'), '- From session 3 it moved. The middle stays. Last goes now.');
  assert.equal(cut('From session 3 it moved'), '- First one here goes on. The middle stays. Last goes now.');
  assert.equal(cut('Last goes'), '- First one here goes on. From session 3 it moved. The middle stays.');
});

test('a sentence does not run on into a sub-item, a table row, a fence or a hard break', () => {
  for (const next of ['  - a sub-item', '  | a | row |', '  ```\n  code\n  ```']) {
    const old = `- **Rule.** Keep. Takes\n  this tail\n${next}\n`;
    const p = plan(old, parseMap('| Lines | First words | To | Also |\n|---|---|---|---|\n| 1 | **Rule.** Keep. Takes | api | root takes "Takes this" |\n'));
    assert.deepEqual(p.problems, [], next);
    assert.equal(p.pieces.find((x) => x.kind === 'part').text, '- **Rule** (from api): Takes this tail', next);
  }
  assert.equal(unwrap('- a\n  b\n  - c\n\nd\ne\n```\nf\ng\n```\n'), '- a b\n  - c\n\nd e\n```\nf\ng\n```\n');
  assert.equal(unwrap('one  \ntwo\n'), 'one  \ntwo\n');
});

test('cut exactly: text that is not in the rule, or that takes all of it, is a finding', () => {
  const one = (also) => plan('- Only words here.\n', parseMap(`| Lines | First words | To | Also |\n|---|---|---|---|\n| 1 | Only words here. | api | ${also} |\n`)).problems;
  assert.deepEqual(one('cut exactly "nowhere"'), ['row 1: cut exactly "nowhere" is not in its rule']);
  assert.deepEqual(one('cut exactly "Only words here."'), ['row 1: its cuts take the whole rule; give it To = drop']);
  assert.match(MOVE_HELP, /cut exactly "<text>"/);
});

test('parseMap: escaped pipes, several Also items, and its problems', () => {
  const m = parseMap([
    '| Lines | First words | To | Also |', '|---|---|---|---|',
    '| 1 | `a \\| b` is the rule | api#top | cut "From session 1 of y"; split at "The web shows" -> web |',
    '| 2 | Gone rule words here | drop | drop (stale: shipped) |',
    '| 3 | Bad place words | Some Area | |',
    '| 4 | No reason words | drop | |',
  ].join('\n'));
  assert.equal(m.rows[0].firstWords, '`a | b` is the rule');
  assert.equal(m.rows[0].slot, 'top');
  assert.deepEqual(m.rows[0].also.map((a) => a.kind), ['cut', 'split']);
  assert.equal(m.rows[0].also[1].to, 'web');
  assert.equal(m.rows[1].also[0].reason, 'stale: shipped');
  assert.ok(m.problems.some((p) => /row 3 .*To "Some Area" is not root, drop or an area name/.test(p)));
  assert.ok(m.problems.some((p) => /row 4 .*a dropped rule needs drop \(<reason>\)/.test(p)));
});

test('the strict frontmatter parser takes what the docs allow, and refuses the rest (R4)', () => {
  const fm = (body) => parseFrontmatter(`---\n${body}\n---\n\n# T\n`);
  const ok = {
    'paths:\n  - "src/api/**"\n  - \'db/**\'\n  - test/**/*.mjs': ['src/api/**', 'db/**', 'test/**/*.mjs'],
    'paths: src/**/*.{ts,tsx}, lib/**': ['src/**/*.{ts,tsx}', 'lib/**'],
    'paths: "src/**/*.{ts,tsx}"': ['src/**/*.{ts,tsx}'],
    'paths: ["src/**", \'e2e/**\']': ['src/**', 'e2e/**'],
    'paths:\n- src/{a,b}/**\n# a comment': ['src/{a,b}/**'],
  };
  for (const [body, want] of Object.entries(ok)) {
    const r = fm(body);
    assert.equal(r.ok, true, `${body}: ${r.problem}`);
    assert.deepEqual(r.paths, want, body);
  }
  const bad = {
    'paths:\n  - "src/**': /unclosed/,
    'paths:\n  - **/*.ts': /unquoted value starting with "\*"/,
    'paths:\n  - {a,b}/**': /unquoted value starting with "\{"/,
    'paths: [src/{a,b}/**]': /in a \[ \] list/,
    'paths:\n\t- "x/**"': /a tab/,
    'description: x\npaths:\n  - "x/**"': /the key "description"/,
    'paths:\n  - "x/**"\n  key: value': /not "paths:"/,
    'paths:': /names no glob/,
    'globs: x': /the key "globs"/,
    'paths: [src/**': /unclosed \[/,
    'paths:\n  - "a"\npaths:\n  - "b"': /paths: twice/,
  };
  for (const [body, re] of Object.entries(bad)) {
    const r = fm(body);
    assert.equal(r.ok, false, body);
    assert.match(r.problem, re, body);
  }
  assert.match(parseFrontmatter('# T\n').problem, /no frontmatter/);
  assert.match(parseFrontmatter('---\npaths: x\n# T\n').problem, /no closing ---/);
});

test('globs: braces expand, and our own matcher agrees with path.matchesGlob (the Node 20 fallback)', () => {
  assert.deepEqual(expandBraces('src/{a,b}/*.{ts,tsx}'), ['src/a/*.ts', 'src/a/*.tsx', 'src/b/*.ts', 'src/b/*.tsx']);
  assert.deepEqual(expandBraces('x/{a,{b,c}}'), ['x/a', 'x/b', 'x/c']);
  assert.deepEqual(expandBraces('x/{a}'), ['x/{a}']);
  const cases = [
    ['src/api/a.js', 'src/api/**', true], ['src/api/x/y/a.js', 'src/api/**', true], ['src/apix/a.js', 'src/api/**', false],
    ['src/a.ts', 'src/**/*.ts', true], ['src/x/y/a.ts', 'src/**/*.ts', true], ['src/a.tsx', 'src/**/*.ts', false],
    ['a.md', '*.md', true], ['d/a.md', '*.md', false], ['d/a.md', '**/*.md', true], ['a.md', '**/*.md', true],
    ['db/m/001.sql', 'db/**', true], ['e2e/j.md', 'e2e/?.md', true], ['e2e/jj.md', 'e2e/?.md', false],
    ['a/b.js', 'a/[ab].js', true], ['a/c.js', 'a/[ab].js', false],
  ];
  for (const [f, g, want] of cases) {
    assert.equal(ownMatch(f, g), want, `own: ${f} ~ ${g}`);
    if (typeof path.matchesGlob === 'function') assert.equal(path.matchesGlob(f, g), want, `node: ${f} ~ ${g}`);
  }
  assert.equal(matchesAny('src/{api,web}/**', ['src/web/x.js'], { useOwn: true }), true);
  assert.equal(matchesAny('src/{db,worker}/*.sql', ['src/web/x.js'], { useOwn: true }), false);
});

test('check-rules reads .claude/budgets.json exactly as measure.mjs does (its own copy, since projects keep it)', () => {
  const d = tmp('split-budgets-');
  fs.mkdirSync(path.join(d, '.claude'));
  const listed = new Set(['.claude/budgets.json']);
  for (const body of [
    '{ "root": { "lines": 120 }, "rules": { "lines": 200 } }', '{ "root": { "bytes": 9000 }, "dueAt": 0.5, "about": "x" }',
    '{ "root": { "words": 1 } }', '{ "rules": { "lines": -1 } }', '{ "dueAt": 2 }', '{ "other": 1 }', '[1]', 'not json', '{}',
  ]) {
    fs.writeFileSync(path.join(d, '.claude/budgets.json'), body);
    const mine = readRulesBudgets(d, listed);
    const theirs = readMeasureBudgets(d, listed);
    assert.deepEqual(mine.budgets, { root: theirs.budgets.root, rules: theirs.budgets.rules }, body);
    assert.equal(Boolean(mine.note), Boolean(theirs.note), body);
  }
  assert.deepEqual(readRulesBudgets(d, new Set()).budgets, { root: { lines: 250, bytes: 20480 }, rules: { lines: 320 } });
});

test('otherParts reads labels, and nothing-lost\'s anchors step around a part taken from the first words', () => {
  const parts = otherParts('# X\n\n## From the other areas\n\n- **Slot times** (from api): text\n- unlabelled\n\n## Next\n\n- **Not a part** (from api): x\n');
  assert.deepEqual(parts.map((p) => [p.name, p.from]), [['Slot times', 'api'], [null, null]]);
  const old = '- **Error answers.** Every error a user sees has a code. The API answers.\n';
  const row = parseMap('| Lines | First words | To | Also |\n|---|---|---|---|\n| 1 | **Error answers.** Every error a user | api | root takes "Every error a user sees" |\n').rows[0];
  assert.deepEqual(anchors(old, row).map((a) => [a.kind, a.words]), [['rule', '**Error answers.**'], ['rootTakes', 'Every error a user sees']]);
  assert.deepEqual(parseAlso('x\n## Also written as\n\n- `a` → `b`: renamed\n- `c` -> d: \n## Next\n- `e` → `f`: no\n', { section: true }).map((e) => [e.name, e.as, e.reason]), [['a', 'b', 'renamed'], ['c', 'd', '']]);
});

test('check-paths: what counts as a path, and the exceptions file', () => {
  const t = (s) => asPath(s)?.path ?? null;
  assert.equal(t('docs/a.md'), 'docs/a.md');
  assert.equal(asPath('docs/a.md:12').from, 12);
  assert.equal(asPath('docs/a.md:12-14').to, 14);
  assert.equal(t('src/'), 'src/');
  assert.equal(t('PLAN.md:40'), 'PLAN.md');
  for (const s of ['README.md', 'npm test', 'https://example.invalid/a/b.md', '~/x/y.md', '/abs/x.md', 'src/**/*.ts', '.planning/<slug>/PLAN.md', '${CLAUDE_PLUGIN_ROOT}/x.mjs', '@scope/pkg', '--flag']) assert.equal(t(s), null, s);
  const found = pathsIn('See `a/b.md` and [c](d/e.md), then f/g.mjs:3.\n```\n`in/fence.md`\n```\n').map((p) => p.raw);
  assert.deepEqual(found, ['a/b.md', 'd/e.md', 'f/g.mjs:3']);
  assert.deepEqual(parseExcept('# c\nx/y.md — later\n`a.md:3`  # why\n\n').map((e) => [e.entry, e.reason]), [['x/y.md', 'later'], ['a.md:3', '']]);
});

test('no tool read the fixture\'s canary: it is in no output and no file they wrote', () => {
  const written = [NEW_ROOT, DROP, ...AREAS.map(ruleFile)].map(read).join('\n');
  assert.equal(written.includes(fx.canary), false);
  assert.equal(outputs.join('\n').includes(fx.canary), false);
});
