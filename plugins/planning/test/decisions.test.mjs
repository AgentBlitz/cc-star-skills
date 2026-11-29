import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { build } from './fixture.mjs';
import { firstWords, splitCells, cleanText, HELP, KINDS } from '../scripts/decisions.mjs';

const CLI = new URL('../scripts/decisions.mjs', import.meta.url).pathname;
const REPO = path.resolve(new URL('../../..', import.meta.url).pathname);

const built = { small: build({ size: 'small' }), large: build({ size: 'large' }) };
const temps = [];
after(() => {
  Object.values(built).forEach((b) => b.cleanup());
  temps.forEach((d) => fs.rmSync(d, { recursive: true, force: true }));
});
const tmp = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'decisions-test-'));
  temps.push(d);
  return d;
};

const run = (cwd, ...args) => {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
};
const json = (cwd, ...args) => JSON.parse(run(cwd, '--json', ...args).out);
const REG = '.planning/DECISIONS.md';
const LINKS = '.planning/decision-links.json';
const sorted = (a) => [...a].sort();

// ---------- parsing, against the fixture's truth ----------

for (const size of ['small', 'large']) {
  const b = built[size];
  const t = b.truth.rows;
  const j = json(b.project);
  const all = [...j.rows, ...j.questions];

  test(`${size}: the rows per shape and per roadmap equal truth.json`, () => {
    const byShape = { table: 0, bullet: 0, question: 0 };
    for (const r of all) byShape[r.shape]++;
    assert.deepEqual(byShape, t.byShape);
    const byRoadmap = {};
    for (const r of all) {
      byRoadmap[r.roadmap] ??= { D: 0, R: 0, Q: 0 };
      byRoadmap[r.roadmap][r.letter]++;
    }
    assert.deepEqual(byRoadmap, t.byRoadmap);
    assert.equal(all.length, t.decisions.length);
  });

  test(`${size}: every row parses as the truth says, quirks included`, () => {
    const seenQuirks = new Set();
    for (const d of t.decisions) {
      const r = all.find((x) => x.file === d.file && x.line === d.line);
      assert.ok(r, `${d.roadmap}/${d.raw} at ${d.file}:${d.line} was not found`);
      const want = { raw: d.raw, roadmap: d.roadmap, shape: d.shape, columns: d.columns, prefix: d.prefix, title: d.title, text: d.text };
      const got = { raw: r.raw, roadmap: r.roadmap, shape: r.shape, columns: r.columns, prefix: r.prefix, title: r.title, text: r.text };
      assert.deepEqual(got, want, `${d.file}:${d.line}`);
      assert.deepEqual(sorted(r.quirks), sorted(d.quirks), `quirks of ${d.file}:${d.line}`);
      assert.equal(`${r.letter}${r.number}`, d.id);
      d.quirks.forEach((q) => seenQuirks.add(q));
    }
    for (const q of ['pipe-in-backticks', 'three-columns', 'br', 'bold-title', 'bold-label', 'prefix', 'nested-prefix', 'padded']) {
      assert.ok(seenQuirks.has(q), `the fixture plants ${q}`);
    }
  });

  test(`${size}: spike, variant and convention rows, and bold bullets outside section 3, are not decisions`, () => {
    for (const n of [...t.nonDecisions, ...t.outsideSection3]) {
      assert.ok(!all.some((r) => r.file === n.file && r.line === n.line), `${n.raw} at ${n.file}:${n.line}`);
    }
  });

  test(`${size}: legacy rows are indexed by roadmap, and the sequence starts after the highest number`, () => {
    assert.deepEqual(j.sequenceStart, t.sequenceStart);
    assert.deepEqual(j.next, t.sequenceStart);
    assert.ok(j.rows.every((r) => r.legacy && r.id === `${r.roadmap}/${r.letter}${r.number}`));
    assert.deepEqual(j.problems, []);
    assert.equal(j.register.exists, t.register !== null);
  });
}

test('first words: the first sentence between the 4th and 15th word, else 15 words and an ellipsis', () => {
  assert.equal(firstWords('Plots are booked per season. A booking holds one plot.'), 'Plots are booked per season.');
  assert.equal(firstWords('Export. The waitlist exports as CSV, with the columns the admin page shows.'),
    'Export. The waitlist exports as CSV, with the columns the admin page shows.');
  const long = 'Templates. A settings section `a.b` lists the templates; it has its own card and a page of its own too.';
  assert.equal(firstWords(long), 'Templates. A settings section `a.b` lists the templates; it has its own card and a…');
  assert.equal(firstWords('Scope: session 13 comes off hold and is the only session to run.'),
    'Scope: session 13 comes off hold and is the only session to run.');
  assert.equal(firstWords('Keys like `x. y z` stay whole here. Then more.'), 'Keys like `x. y z` stay whole here.');
});

test('cells split on unescaped pipes outside backticks', () => {
  assert.deepEqual(splitCells('| R4 | keep `a|b` and \\| this | x |'), ['R4', 'keep `a|b` and \\| this', 'x']);
  assert.deepEqual(splitCells('| D1 | odd ` tick | y |'), ['D1', 'odd ` tick', 'y']);
  assert.equal(cleanText('(A (b)) **Title.** rest<br>more').text, 'Title. rest more');
});

// ---------- the register and --next ----------

test('it writes the register, which --check then passes, and --next is the same with or without it', () => {
  const b = built.large;
  const before = run(b.project, '--next');
  assert.equal(before.out.trim(), `D${b.truth.rows.sequenceStart.D} R${b.truth.rows.sequenceStart.R}`);
  const w = run(b.project);
  assert.equal(w.code, 0, w.out + w.err);
  const reg = fs.readFileSync(path.join(b.project, REG), 'utf8');
  assert.match(reg, /register format 1/);
  assert.match(reg, /^## Decisions \(29\)$/m);
  assert.match(reg, /^## Reconciliations \(9\)$/m);
  assert.match(reg, /^\| # \| First words \| Status \| Source \|$/m);
  assert.match(reg, /Q1–Q3 \(3\) in `\.planning\/seasons\/QUESTIONS\.md`/);
  assert.match(reg, /`status=open\\\|held`/, 'a pipe in a cell is escaped');
  for (const line of reg.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| # '))) {
    assert.equal(splitCells(line).length, 4, line);
  }
  assert.equal(run(b.project, '--check').code, 0);
  assert.equal(run(b.project, '--next').out, before.out);
  assert.equal(json(b.project).register.current, true);
  fs.rmSync(path.join(b.project, REG));
});

test('the small fixture has no Q ranges in its register', () => {
  const b = built.small;
  const out = path.join(tmp(), 'reg.md');
  assert.equal(run(b.project, '--out', out).code, 0);
  assert.doesNotMatch(fs.readFileSync(out, 'utf8'), /Questions:/);
  assert.equal(run(b.project, '--check', '--out', out).code, 0);
  assert.ok(!fs.existsSync(path.join(b.project, REG)));
});

test('a project whose numbers never repeat is all sequence', () => {
  const d = tmp();
  fs.mkdirSync(path.join(d, '.planning/one'), { recursive: true });
  fs.mkdirSync(path.join(d, '.planning/two'), { recursive: true });
  fs.writeFileSync(path.join(d, '.planning/one/PLAN.md'), '## 3. Decisions\n\n| # | Decision |\n|---|---|\n| D1 | **One.** First. |\n| D2 | Two. |\n');
  fs.writeFileSync(path.join(d, '.planning/two/PLAN.md'), '## 3. Decisions\n\n| # | Decision |\n|---|---|\n| D3 | Three. |\n\n| # | Reconciliation |\n|---|---|\n| R1 | One. |\n');
  execFileSync('git', ['init', '-q'], { cwd: d });
  const j = json(d);
  assert.deepEqual(j.sequenceStart, { D: 1, R: 1 });
  assert.deepEqual(j.rows.map((r) => r.id), ['D1', 'D2', 'D3', 'R1']);
  assert.equal(run(d, '--next').out.trim(), 'D4 R2');
});

// ---------- planted failures ----------

/** Plant a change, expect the failures, check a write is refused (or not), restore, and expect a pass. */
function planted(b, { plant, restore, expect, refusesWrite = true }) {
  assert.equal(run(b.project).code, 0, 'the register is written first');
  const reg = path.join(b.project, REG);
  const good = fs.readFileSync(reg, 'utf8');
  plant();
  const c = run(b.project, '--check');
  assert.equal(c.code, 1, c.out);
  for (const e of [].concat(expect)) assert.match(c.out, e);
  if (refusesWrite) {
    const w = run(b.project);
    assert.equal(w.code, 1, w.out);
    assert.match(w.out, /not written/);
  }
  if (refusesWrite) assert.equal(fs.readFileSync(reg, 'utf8'), good, 'a refused write leaves the register alone');
  else {
    assert.equal(run(b.project).code, 0, 'staleness alone does not refuse a write');
    assert.equal(fs.readFileSync(reg, 'utf8'), good);
  }
  restore();
  if (!fs.existsSync(reg)) fs.writeFileSync(reg, good);
  const ok = run(b.project, '--check');
  assert.equal(ok.code, 0, ok.out);
  fs.rmSync(reg);
}

const edit = (b, rel, fn) => {
  const p = path.join(b.project, rel);
  const old = fs.readFileSync(p, 'utf8');
  fs.writeFileSync(p, fn(old));
  return () => fs.writeFileSync(p, old);
};
const writeLinks = (b, obj) => fs.writeFileSync(path.join(b.project, LINKS), JSON.stringify(obj, null, 2));
const dropLinks = (b) => fs.rmSync(path.join(b.project, LINKS), { force: true });

test('planted: a stale register names the first line that differs, and a write still goes ahead', () => {
  const b = built.large;
  let undo;
  planted(b, {
    plant: () => { undo = edit(b, REG, (s) => s.replace('| notices/D3 |', '| notices/D3x |')); },
    restore: () => undo(),
    expect: /DECISIONS\.md is stale \(first difference at line \d+\)/,
    refusesWrite: false,
  });
});

test('planted: the stale line number is the first line that differs', () => {
  const b = built.large;
  run(b.project);
  const p = path.join(b.project, REG);
  const lines = fs.readFileSync(p, 'utf8').split('\n');
  const n = lines.findIndex((l) => l.startsWith('| notices/D3 |')) + 1;
  undoAndCheck(b, p, lines, n);
});
function undoAndCheck(b, p, lines, n) {
  const copy = [...lines];
  copy[n - 1] += ' ';
  fs.writeFileSync(p, copy.join('\n'));
  assert.match(run(b.project, '--check').out, new RegExp(`first difference at line ${n}\\)`));
  fs.writeFileSync(p, lines.join('\n'));
  assert.equal(run(b.project, '--check').code, 0);
  fs.rmSync(p);
}

test('planted: a missing register', () => {
  const b = built.large;
  const c = run(b.project, '--check');
  assert.equal(c.code, 1);
  assert.match(c.out, /DECISIONS\.md is missing/);
  assert.equal(run(b.project).code, 0);
  assert.equal(run(b.project, '--check').code, 0);
  fs.rmSync(path.join(b.project, REG));
});

const NEW_PLAN = '.planning/frost/PLAN.md';
const planWith = (...rows) => `# frost\n\n## 3. Cross-cutting decisions\n\n| # | Decision |\n|---|---|\n${rows.map((r) => `| ${r} | **Frost ${r}.** Text for ${r}. |`).join('\n')}\n`;

test('planted: a number in the sequence with no row (an uncommitted plan counts)', () => {
  const b = built.large;
  writeLinks(b, { about: 'test', kinds: KINDS, links: [], sequence: { D: 19, R: 6 } });
  fs.mkdirSync(path.join(b.project, '.planning/frost'), { recursive: true });
  fs.writeFileSync(path.join(b.project, NEW_PLAN), planWith('D19'));
  const j = json(b.project);
  assert.ok(j.rows.some((r) => r.id === 'D19' && !r.legacy), 'the untracked plan is listed');
  assert.equal(run(b.project, '--next').out.trim(), 'D20 R6');
  planted(b, {
    plant: () => fs.writeFileSync(path.join(b.project, NEW_PLAN), planWith('D19', 'D21')),
    restore: () => fs.writeFileSync(path.join(b.project, NEW_PLAN), planWith('D19')),
    expect: /^D20 has no row$/m,
  });
  fs.rmSync(path.join(b.project, '.planning/frost'), { recursive: true });
  dropLinks(b);
});

test('planted: a number in the sequence twice', () => {
  const b = built.large;
  writeLinks(b, { about: 'test', kinds: KINDS, links: [], sequence: { D: 19, R: 6 } });
  fs.mkdirSync(path.join(b.project, '.planning/frost'), { recursive: true });
  fs.writeFileSync(path.join(b.project, NEW_PLAN), planWith('D19'));
  let undo;
  planted(b, {
    plant: () => { undo = edit(b, '.planning/seasons/PLAN.md', (s) => s.replace('## 4.', '| # | Decision |\n|---|---|\n| D19 | Again. |\n\n## 4.')); },
    restore: () => undo(),
    expect: /^D19 appears 2 times: \.planning\/frost\/PLAN\.md:\d+, \.planning\/seasons\/PLAN\.md:\d+$/m,
  });
  fs.rmSync(path.join(b.project, '.planning/frost'), { recursive: true });
  dropLinks(b);
});

test('planted: a legacy number twice in one roadmap', () => {
  const b = built.large;
  let undo;
  planted(b, {
    plant: () => { undo = edit(b, '.planning/garden-booking/PLAN.md', (s) => s.replace('| D10 |', '| D3 |')); },
    restore: () => undo(),
    expect: /^garden-booking\/D3 appears 2 times in one roadmap: /m,
  });
});

for (const [name, link, re] of [
  ['an unknown kind', { from: 'notices/D1', kind: 'overrides', to: ['notices/D2'] }, /^link 1: unknown kind "overrides"$/m],
  ['no "to"', { from: 'notices/D1', kind: 'amends', to: [] }, /^link 1: no "to"$/m],
  ['naming no row', { from: 'notices/D1', kind: 'amends', to: ['notices/D99'] }, /^link 1 names notices\/D99, which has no row$/m],
]) {
  test(`planted: a link with ${name}`, () => {
    const b = built.large;
    writeLinks(b, { about: 'test', kinds: KINDS, links: [] });
    planted(b, {
      plant: () => writeLinks(b, { about: 'test', kinds: KINDS, links: [link] }),
      restore: () => writeLinks(b, { about: 'test', kinds: KINDS, links: [] }),
      expect: re,
    });
    dropLinks(b);
  });
}

test('the links set each row\'s status', () => {
  const b = built.large;
  writeLinks(b, {
    about: 'test', kinds: KINDS, sequence: { D: 19, R: 6 },
    links: [
      { from: 'plot-waitlist/D13', kind: 'replaces', to: ['garden-booking/D7'] },
      { from: 'notices/D04', kind: 'replaces in part', to: ['notices/D3'] },
      { from: 'notices/D5', kind: 'amends', to: ['notices/D3'] },
      { from: 'seasons/D4', kind: 'adds to', to: ['garden-booking/D4'] },
    ],
  });
  const st = Object.fromEntries(json(b.project).rows.map((r) => [r.id, r.status]));
  assert.equal(st['garden-booking/D7'], 'replaced by plot-waitlist/D13');
  assert.equal(st['notices/D3'], 'in force; replaced in part by notices/D4; amended by notices/D5');
  assert.equal(st['notices/D5'], 'in force; amends notices/D3');
  assert.equal(st['seasons/D4'], 'in force; adds to garden-booking/D4');
  assert.equal(st['garden-booking/D4'], 'in force');
  assert.equal(st['plot-waitlist/D13'], 'in force');
  dropLinks(b);
});

// ---------- listing ----------

test('it skips autopilot/, reads given paths without git, and says so with neither', () => {
  const b = built.large;
  const ap = path.join(b.project, '.planning/autopilot/x');
  fs.mkdirSync(ap, { recursive: true });
  fs.writeFileSync(path.join(ap, 'PLAN.md'), planWith('D1'));
  assert.ok(!json(b.project).files.some((f) => f.includes('autopilot')));
  fs.rmSync(path.join(b.project, '.planning/autopilot'), { recursive: true });

  const d = tmp();
  fs.mkdirSync(path.join(d, '.planning/frost'), { recursive: true });
  fs.writeFileSync(path.join(d, NEW_PLAN), planWith('D1', 'D2'));
  const none = run(d);
  assert.equal(none.code, 2);
  assert.match(none.err, /not in a git repository/);
  const given = json(d, NEW_PLAN);
  assert.deepEqual(given.rows.map((r) => r.id), ['D1', 'D2']);
  assert.equal(run(d, '--next', NEW_PLAN).out.trim(), 'D3 R1');
  assert.equal(run(d, '--bogus').code, 2);
});

test('--help defines the register and the links file', () => {
  const h = run(REPO, '--help');
  assert.equal(h.code, 0);
  assert.equal(h.out, HELP);
  for (const s of ['THE LINKS FILE', 'THE REGISTER', '| # | First words | Status | Source |', '"sequence"', ...KINDS, 'replaced in part by', 'adds to']) {
    assert.ok(h.out.includes(s), s);
  }
});

// ---------- this repo, read only ----------

test('this repo: a read-only run indexes every roadmap, and --next follows the highest number', () => {
  const status = () => execFileSync('git', ['status', '--porcelain'], { cwd: REPO, encoding: 'utf8' });
  const before = status();
  const out = path.join(tmp(), 'DECISIONS.md');
  assert.equal(run(REPO, '--out', out).code, 0);
  assert.equal(run(REPO, '--check', '--out', out).code, 0);
  assert.ok(!fs.existsSync(path.join(REPO, REG)), 'this repo gets no register (D9)');
  assert.equal(status(), before, 'the run changed nothing in the repo');

  const plans = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', '.planning'], { cwd: REPO, encoding: 'utf8' })
    .split('\n').filter((f) => /(^|\/)PLAN\.md$/.test(f) && !f.includes('/autopilot/'));
  const j = json(REPO);
  const roadmaps = new Set(j.rows.map((r) => r.roadmap));
  for (const f of plans) assert.ok(roadmaps.has(path.basename(path.dirname(f))), f);
  assert.ok(roadmaps.has('tidy-up-skill'));
  assert.ok(j.rows.every((r) => r.legacy && r.id.startsWith(`${r.roadmap}/`)));

  const highest = { D: 0, R: 0 };
  for (const f of plans) {
    for (const m of fs.readFileSync(path.join(REPO, f), 'utf8').matchAll(/^(?:\|\s*|- \*\*)([DR])0*(\d+)\b/gm)) {
      highest[m[1]] = Math.max(highest[m[1]], Number(m[2]));
    }
  }
  assert.equal(run(REPO, '--next').out.trim(), `D${highest.D + 1} R${highest.R + 1}`);
});
