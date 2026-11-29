import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import * as g from './genericity.mjs';

// Every host and term below is made up, and the hosts are built at run time so that this file
// never holds a disallowed host itself. The real deny list's terms never appear here.
const corp = ['portal', 'acme-corp', 'com'].join('.');
const usage = ['api', 'anthropic', 'com'].join('.');
const CLI = new URL('./genericity.mjs', import.meta.url).pathname;
const run = (...args) => spawnSync('node', [CLI, ...args], { encoding: 'utf8', cwd: g.REPO_DIR });

const BODY = [
  '# made-up terms',
  'Loose Term', // before any marker: [everywhere]
  '[everywhere]',
  'ZORBLAX',
  'Quux Person',
  're:\\bzz-\\d{3}\\b',
  '[plugins]',
  'FROBNITZ',
  're:\\bab12cd3\\b',
  '',
].join('\n');

function tempDeny(body = BODY) {
  const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'planning-deny-'));
  const file = path.join(dir, 'deny.txt');
  fs.writeFileSync(file, body);
  return { dir, file };
}

test('the host rule allows only localhost, 127.0.0.1, 0.0.0.0, example.* and the listed exceptions', () => {
  assert.deepEqual(
    g.hostFindings('http://localhost:3000/x http://127.0.0.1:4310 http://0.0.0.0:80 https://app.example.com/a fixture@example.org'),
    [],
  );
  assert.deepEqual(g.hostFindings('`http://${host}:${port}` and set.app and probe.js and 1.63.0'), []);
  assert.deepEqual(g.hostFindings(`see https://${corp}/admin and ${corp}`), [corp]);
  const ip = [10, 1, 2, 3].join('.');
  assert.deepEqual(g.hostFindings(`ssh ${ip}`), [ip]);
  const repo = ['github', 'com'].join('.');
  assert.deepEqual(g.hostFindings(`https://${repo}/AgentBlitz/cc-star-skills`), []);
  assert.deepEqual(g.hostFindings(`https://${repo}/someone/else`), [repo]);
});

test("autopilot's usage host is allowed in autopilot.sh only", () => {
  const line = `USAGE="https://${usage}/api/oauth/usage"`;
  assert.deepEqual(g.hostFindings(line, 'plugins/planning/scripts/autopilot.sh'), []);
  assert.deepEqual(g.hostFindings(line, 'plugins/planning/skills/session/SKILL.md'), [usage]);
  assert.deepEqual(g.hostFindings(line), [usage]);
});

test("Claude Code's docs host is allowed in /tidy-up's loading.md only, and only under /docs", () => {
  const docs = ['code', 'claude', 'com'].join('.');
  const file = 'plugins/planning/skills/tidy-up/reference/loading.md';
  assert.deepEqual(g.hostFindings(`[memory](https://${docs}/docs/en/memory.md)`, file), []);
  assert.deepEqual(g.hostFindings(`https://${docs}/elsewhere`, file), [docs]);
  assert.deepEqual(g.hostFindings(`https://${docs}/docs/en/memory.md`, 'plugins/planning/skills/tidy-up/SKILL.md'), [docs]);
});

test('the deny list has two tiers, and re: lines are regular expressions', () => {
  const { dir, file } = tempDeny();
  const d = g.loadDenyList(file);
  assert.deepEqual(d.everywhere.filter((e) => e.term).map((e) => e.term), ['Loose Term', 'ZORBLAX', 'Quux Person']);
  assert.deepEqual(d.plugins.filter((e) => e.term).map((e) => e.term), ['FROBNITZ']);
  assert.equal(d.everywhere.filter((e) => e.re).length, 1);
  assert.equal(d.plugins.filter((e) => e.re).length, 1);
  const all = g.denyMatcher(g.tierEntries(d, 'all'));
  const everywhere = g.denyMatcher(g.tierEntries(d, 'everywhere'));
  assert.deepEqual(all('space zorblax here'), ['term']);
  for (const form of ['quux person', 'quux-person', 'QUUX_PERSON', 'quux+person']) assert.deepEqual(all(`by ${form}`), ['term']);
  assert.deepEqual(all('ZORBLAXES quuxperson'), []);
  assert.deepEqual(all('ticket ZZ-042 done'), ['pattern']);
  assert.deepEqual(all('ticket zz-0421 done'), []);
  assert.deepEqual(all('see ab12cd3'), ['pattern']);
  assert.deepEqual(all('frobnitz'), ['term']);
  assert.deepEqual(everywhere('frobnitz and ab12cd3'), [], 'the [plugins] tier stays out of .planning/');
  assert.deepEqual(everywhere('loose term'), ['term']);
  fs.rmSync(dir, { recursive: true });
});

test('a re: line that does not compile is a usage error', () => {
  const { dir, file } = tempDeny('[everywhere]\nre:(unclosed\n');
  assert.throws(() => g.loadDenyList(file), /does not compile/);
  assert.equal(run('--deny', file, '--text', 'x').status, 2);
  fs.rmSync(dir, { recursive: true });
});

test('findings never print the term or the pattern', () => {
  const { dir, file } = tempDeny();
  const r = run('--deny', file, '--text', 'a ZORBLAX b', '--text', 'see ab12cd3');
  assert.equal(r.status, 1);
  assert.match(r.stdout, /text:1: a deny-list term/);
  assert.match(r.stdout, /text:2: a deny-list pattern/);
  assert.doesNotMatch(r.stdout, /ZORBLAX|ab12cd3/i);
  fs.rmSync(dir, { recursive: true });
});

test('with no deny list the rule is skipped with a note, and --require-deny exits 2', () => {
  assert.equal(g.loadDenyList('/nonexistent/deny.txt'), null);
  const r = run('--deny', '/nonexistent/deny.txt', '--text', 'plain');
  assert.equal(r.status, 0);
  assert.match(r.stdout, /note: deny-list rule skipped/);
  const req = run('--require-deny', '--deny', '/nonexistent/deny.txt', '--text', 'plain');
  assert.equal(req.status, 2);
  assert.match(req.stderr, /required/);
});

test('the list is looked for in the live roadmap, then in its archived place', () => {
  assert.equal(g.DENY_CANDIDATES.length, 2);
  assert.ok(g.DENY_CANDIDATES[0].endsWith(path.join('.planning', 'tidy-up-skill', 'sources', 'deny.txt')));
  assert.ok(g.DENY_CANDIDATES[1].endsWith(path.join('.planning', 'archive', 'tidy-up-skill', 'sources', 'deny.txt')));
  assert.ok(g.DENY_CANDIDATES.includes(g.denyFile()));
});

test('--text checks the lines given, and - reads them from stdin', () => {
  const { dir, file } = tempDeny();
  assert.equal(run('--deny', file, '--text', 'clean', '--text', `see ${corp}`).status, 1);
  const r = spawnSync('node', [CLI, '--deny', file, '-'], { encoding: 'utf8', input: 'one\nzorblax two\n' });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /text:2: a deny-list term/);
  assert.equal(run('--deny', file, '--deny-only', '--text', `see ${corp}`).status, 0);
  assert.equal(run('--bogus').status, 2);
  fs.rmSync(dir, { recursive: true });
});

test('<path>… and --paths check the files given, both rules and both tiers', () => {
  const { dir, file } = tempDeny();
  const dirty = path.join(dir, 'dirty.md');
  const clean = path.join(dir, 'clean.md');
  fs.writeFileSync(dirty, `line one\nby Quux Person at ${corp}\nand frobnitz\n`);
  fs.writeFileSync(clean, 'nothing to see on http://127.0.0.1:4000\n');
  const r = run('--deny', file, dirty, clean);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /dirty\.md:2: host/);
  assert.match(r.stdout, /dirty\.md:2: a deny-list term/);
  assert.match(r.stdout, /dirty\.md:3: a deny-list term/);
  assert.match(r.stdout, /3 finding\(s\) over 2 file\(s\)/);
  assert.equal(run('--deny', file, '--paths', clean).status, 0);
  assert.equal(run('--deny', file, '--paths', clean, dirty).status, 1);
  assert.equal(run('--deny', file, path.join(dir, 'missing.md')).status, 2);
  assert.equal(run('--deny', file, dir).status, 2, 'a folder outside any git repo is a usage error');
  fs.rmSync(dir, { recursive: true });
});

test('a folder that is its own git repo is scanned through its own ls-files', () => {
  const { dir, file } = tempDeny();
  const repo = path.join(dir, 'repo');
  fs.mkdirSync(repo);
  spawnSync('git', ['init', '-q', repo]);
  fs.writeFileSync(path.join(repo, '.gitignore'), 'secret/\n');
  fs.mkdirSync(path.join(repo, 'secret'));
  fs.writeFileSync(path.join(repo, 'secret', 'x.md'), 'zorblax\n');
  fs.writeFileSync(path.join(repo, 'a.md'), 'fine\n');
  const ok = run('--deny', file, repo);
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.match(ok.stdout, /over 2 file\(s\)/, 'the ignored folder is not scanned');
  fs.writeFileSync(path.join(repo, 'b.md'), 'zorblax\n');
  assert.equal(run('--deny', file, repo).status, 1);
  fs.rmSync(dir, { recursive: true });
});

test('a file under .planning/ gets the [everywhere] tier only', () => {
  assert.equal(g.tierFor(path.join(g.REPO_DIR, '.planning', 'x', 'PLAN.md')), 'everywhere');
  assert.equal(g.tierFor(path.join(g.REPO_DIR, 'plugins', 'planning', 'x.md')), 'all');
  assert.equal(g.tierFor(path.join(os.tmpdir(), '.planning', 'x.md')), 'all');
});

test('--added checks the lines added under all of .planning/, sessions included, with the [everywhere] tier', () => {
  const { dir, file } = tempDeny();
  const probes = [
    path.join(g.REPO_DIR, g.PLANNING_DIR, `.genericity-test-${process.pid}.md`),
    path.join(g.REPO_DIR, g.PLANNING_DIR, 'sessions', `.genericity-test-${process.pid}.md`),
  ];
  try {
    for (const p of probes) fs.writeFileSync(p, 'fine\nnamed zorblax here\nand frobnitz, which plans may name\n');
    const lines = g.addedPlanningLines();
    for (const p of probes) assert.ok(lines.some((l) => l.where.endsWith(`${path.basename(p)}:2`)));
    const r = run('--deny', file, '--added');
    assert.equal(r.status, 1);
    for (const p of probes) {
      const rel = path.relative(g.REPO_DIR, p).replace(/\./g, '\\.');
      assert.match(r.stdout, new RegExp(`${rel}:2: a deny-list term`));
      assert.doesNotMatch(r.stdout, new RegExp(`${rel}:3:`));
    }
  } finally {
    for (const p of probes) fs.rmSync(p, { force: true });
    fs.rmSync(dir, { recursive: true });
  }
});

test('the default mode covers the plugin and its new unignored files, and the plugin is generic', () => {
  const files = g.pluginFiles();
  assert.ok(files.some((f) => f.endsWith(path.join('scripts', 'autopilot.sh'))));
  assert.ok(files.some((f) => f.endsWith(path.join('skills', 'session', 'SKILL.md'))));
  assert.ok(files.some((f) => f.endsWith('genericity.mjs')));
  assert.ok(!files.some((f) => f.includes(`${path.sep}node_modules${path.sep}`) || f.includes(`${path.sep}.out${path.sep}`)));
  const deny = g.loadDenyList();
  if (!deny) console.log(`note: deny-list rule skipped: ${g.denyFile()} is absent`);
  const findings = g.scanFiles(files, { hosts: true, deny });
  assert.deepEqual(findings.map((f) => `${f.where}: ${f.rule}`), []);
});
