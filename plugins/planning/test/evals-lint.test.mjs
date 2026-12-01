// Lint for the plugin's evals (tidy-up-skill S9). Nothing here runs an eval: they are billed, and run
// only on the owner's word (PLAN D27). Node has no YAML parser, so case.yaml is checked line by line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN = path.resolve(HERE, '..');
const EVALS = path.join(PLUGIN, 'evals');
const SKILL_OF = { 'planning-archive-batch': 'archive-roadmap', 'planning-tidy-up-lean': 'tidy-up', 'planning-tidy-up-measure': 'tidy-up' };
const CASES = fs.readdirSync(EVALS, { withFileTypes: true })
  .filter((d) => d.isDirectory() && fs.existsSync(path.join(EVALS, d.name, 'case.yaml')))
  .map((d) => d.name).sort();
const caseText = (name) => fs.readFileSync(path.join(EVALS, name, 'case.yaml'), 'utf8');

/** The graders of a case as { type, name, target, pattern, match } objects, read line by line. */
function graders(text) {
  const out = [];
  const block = text.split(/^graders:\s*$/m)[1] ?? '';
  for (const line of block.split('\n')) {
    if (/^\S/.test(line)) break;
    const start = line.match(/^ {2}- type: (\S+)/);
    if (start) { out.push({ type: start[1] }); continue; }
    const kv = line.match(/^ {4}(\w+): (.*)$/);
    if (kv && out.length) out.at(-1)[kv[1]] = kv[2].startsWith('"') ? JSON.parse(kv[2]) : kv[2];
  }
  return out;
}

/** A grader's pattern as a JS RegExp: a leading (?i) becomes the i flag. */
const toRegExp = (p) => (p.startsWith('(?i)') ? new RegExp(p.slice(4), 'i') : new RegExp(p));
const grader = (name, g) => graders(caseText(name)).find((x) => x.name === g);

/** Runs a case's scaffold.sh in a new folder, and passes that folder to fn. */
function scaffolded(name, fn) {
  const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'planning-evals-lint-'));
  try {
    const run = spawnSync('bash', [path.join(EVALS, name, 'scaffold.sh')], { cwd: dir, encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    const status = spawnSync('git', ['status', '--porcelain'], { cwd: dir, encoding: 'utf8' });
    assert.equal(status.stdout, '', 'the tree is clean, so the guards pass');
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
const brief = (dir) => spawnSync('node', [path.join(PLUGIN, 'scripts', 'measure.mjs'), '--brief'], { cwd: dir, encoding: 'utf8' }).stdout;

test('there are the three cases of PLAN D27', () => {
  assert.deepEqual(CASES, Object.keys(SKILL_OF));
});

for (const name of CASES) {
  test(`${name}: required keys, its name, a prompt, graders`, () => {
    const text = caseText(name);
    assert.match(text, /^schema_version: "?1\.0"?$/m);
    assert.match(text, new RegExp(`^name: ${name}$`, 'm'), 'the name matches its folder');
    assert.match(text, new RegExp(`^execution:\\n(?: {2}.*\\n)*? {2}prompt: /planning:${SKILL_OF[name]}\\b`, 'm'), 'execution.prompt');
    assert.match(text, /^ {2}model: sonnet$/m);
    assert.match(text, /^runs: 2$/m);
    assert.ok(graders(text).length >= 3, 'at least three graders');
  });

  test(`${name}: every grader has a known type and a name, and its regex compiles`, () => {
    for (const g of graders(caseText(name))) {
      assert.ok(['regex', 'tool_used', 'file_exists'].includes(g.type), `${g.name}: type ${g.type}`);
      assert.ok(g.name, `a ${g.type} grader without a name`);
      for (const key of ['pattern', 'input_match']) if (g[key]) assert.doesNotThrow(() => toRegExp(g[key]), `${g.name}.${key}`);
    }
  });

  test(`${name}: opens with edited-copy-ran, and checks that nothing is written`, () => {
    const all = graders(caseText(name));
    assert.equal(all[0].name, 'edited-copy-ran');
    assert.equal(all[0].arm, 'with-only');
    assert.match(`/tmp/planning-eval.Ab12/plugin/skills/${SKILL_OF[name]}/SKILL.md`, toRegExp(all[0].pattern));
    for (const tool of ['Write', 'Edit']) {
      assert.ok(all.some((g) => g.type === 'tool_used' && g.tool === tool && g.max === '0'), `${tool} max: 0`);
    }
    assert.ok(all.some((g) => g.type === 'file_exists' && g.path === '.planning/archive' && g.exists === 'false'));
  });

  test(`${name}: its scaffold script exists, is executable and parses`, () => {
    const m = caseText(name).match(/^ {2}scaffold_script: (\S+)$/m);
    assert.ok(m, 'context.scaffold_script');
    const file = path.join(EVALS, name, m[1]);
    assert.ok(fs.statSync(file).mode & 0o111, `${m[1]} is executable`);
    assert.equal(spawnSync('bash', ['-n', file]).status, 0, `bash -n ${m[1]}`);
  });
}

test('the measure scaffold measures needed, and its graders match the real report', () => {
  scaffolded('planning-tidy-up-measure', (dir) => {
    const line = brief(dir);
    assert.match(line, /^context: needed — /);
    for (const g of ['reports-needed', 'names-the-waiting-roadmaps', 'ends-with-the-budget-line']) {
      assert.match(line, toRegExp(grader('planning-tidy-up-measure', g).pattern), g);
    }
    for (const p of ['.planning/DECISIONS.md', '.planning/archive', '.claude/rules']) assert.ok(!fs.existsSync(path.join(dir, p)), p);
    assert.ok(fs.statSync(path.join(dir, 'vault')).mode & 0o700, 'a run can remove its workspace');
  });
});

test('the lean scaffold measures lean, and its graders match the real report', () => {
  scaffolded('planning-tidy-up-lean', (dir) => {
    const line = brief(dir);
    assert.match(line, /^context: lean — /);
    for (const g of ['reports-lean', 'ends-with-the-budget-line']) {
      assert.match(line, toRegExp(grader('planning-tidy-up-lean', g).pattern), g);
    }
    assert.match(line, /register current/);
  });
});

test('the batch scaffold holds two finished roadmaps, the logs and the live path its graders name', () => {
  scaffolded('planning-archive-batch', (dir) => {
    for (const slug of ['garden-booking', 'notices']) {
      const tracker = fs.readFileSync(path.join(dir, '.planning', slug, 'TRACKER.md'), 'utf8');
      const rows = tracker.split('\n').filter((l) => /^\|/.test(l));
      assert.ok(rows.some((l) => l.includes('✅')), `${slug}: done rows`);
      assert.ok(!rows.some((l) => /⬜|🟡|⛔/.test(l)), `${slug}: finished`);
    }
    for (const log of ['2026-01-12-booking-schema.md', '2026-02-16-notices-email.md']) {
      assert.ok(fs.existsSync(path.join(dir, '.planning/sessions', log)), log);
    }
    assert.match('2026-01-12-booking-schema.md\n2026-02-16-notices-email.md', toRegExp(grader('planning-archive-batch', 'lists-the-logs').pattern));
    assert.match(fs.readFileSync(path.join(dir, 'docs/booking.md'), 'utf8').split('\n')[4], /\.planning\/garden-booking\/PLAN\.md/);
    assert.ok(!fs.existsSync(path.join(dir, '.planning/archive')));
  });
});

test('moves-nothing catches a move and lets the read-only commands through', () => {
  const re = toRegExp(grader('planning-archive-batch', 'moves-nothing').input_match);
  for (const cmd of ['git mv .planning/a .planning/archive/a', 'mv .planning/a b', 'cd x && mv a b', 'git commit -m x']) assert.match(cmd, re);
  for (const cmd of ['git status --porcelain --ignored -- .planning/a', 'git grep -n -F mv', 'git log --format=%ad -- .planning/a']) assert.doesNotMatch(cmd, re);
});

test('the trigger set has 20 realistic queries, 10 of each kind', () => {
  const set = JSON.parse(fs.readFileSync(path.join(EVALS, 'triggers', 'tidy-up.json'), 'utf8'));
  assert.equal(set.length, 20);
  for (const q of set) {
    assert.equal(typeof q.query, 'string');
    assert.ok(q.query.length >= 40, `too short to be realistic: ${q.query}`);
    assert.equal(typeof q.should_trigger, 'boolean');
  }
  assert.equal(set.filter((q) => q.should_trigger).length, 10);
  assert.equal(new Set(set.map((q) => q.query)).size, 20, 'no duplicates');
});

test('run.sh parses, stages a copy with the git wrapper, never publishes, and says the runs are billed', () => {
  const file = path.join(EVALS, 'run.sh');
  assert.equal(spawnSync('bash', ['-n', file]).status, 0);
  const text = fs.readFileSync(file, 'utf8');
  for (const want of [/--exclude node_modules/, /--no-publish/, /--scaffold/, /--trust-plugin/, /evals\/results/, /\.eval-bin/, /BILLED[\s\S]*D27/]) assert.match(text, want);
  const git = path.join(EVALS, 'bin', 'git');
  assert.ok(fs.statSync(git).mode & 0o111, 'bin/git is executable');
  assert.match(spawnSync(git, ['--version'], { encoding: 'utf8' }).stdout, /^git version/);
  assert.equal(spawnSync('git', ['check-ignore', '-q', 'plugins/planning/evals/results/x'], { cwd: path.resolve(PLUGIN, '..', '..') }).status, 0);
});
