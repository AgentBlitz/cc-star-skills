// The record option (planning 1.10.0): scripts/record.mjs's check and release on small git fixtures, the rule template
// /roadmap writes, and what /roadmap, /session, /wrapup, /archive-roadmap and the README say about it.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readRule, unreleased, addedEntries, release, says } from '../scripts/record.mjs';

const PLUGIN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(PLUGIN, '..', '..');
const RECORD = path.join(PLUGIN, 'scripts', 'record.mjs');
const DECISIONS = path.join(PLUGIN, 'scripts', 'decisions.mjs');
const TEMPLATE = path.join(PLUGIN, 'skills', 'roadmap', 'templates', 'record.md');
const read = (f) => fs.readFileSync(f, 'utf8');
const skill = (name) => read(path.join(PLUGIN, 'skills', name, 'SKILL.md'));
const flat = (t) => t.replace(/\s+/g, ' ');

const temps = [];
after(() => temps.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

const ENV = {
  ...process.env,
  GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.com',
  GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.com',
  GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1',
};
const git = (cwd, ...args) => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: ENV });
  assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout;
};
const run = (cwd, ...args) => spawnSync(process.execPath, [RECORD, ...args], { cwd, encoding: 'utf8', env: ENV });

/** The rule as /roadmap writes it: the template, filled in. */
const rule = (spec = 'docs/spec.md') => read(TEMPLATE).replaceAll('<spec>', spec).replaceAll('<D-number>', 'D1');

/** A project keeping the record, with one commit: the rule, the spec, the app, and an empty ## Unreleased. */
function project({ withRule = true, spec = 'docs/spec.md', commit = true } = {}) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'record-')));
  temps.push(dir);
  git(dir, 'init', '-q');
  const write = (f, text) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), text); };
  if (withRule) write('.claude/rules/record.md', rule(spec));
  write(spec, '# Spec\n\nThe app lists leave.\n');
  write('src/app.js', 'export const app = 1;\n');
  write('CHANGELOG.md', '# Changelog\n\n## Unreleased\n\n## 2026-01-01 — First\n\n- The first list\n');
  if (commit) { git(dir, 'add', '-A'); git(dir, 'commit', '-q', '-m', 'start'); }
  return { dir, write, append: (f, text) => fs.appendFileSync(path.join(dir, f), text) };
}

const addEntry = (p, line = '- Leave can be cancelled') => {
  const t = read(path.join(p.dir, 'CHANGELOG.md')).replace('## Unreleased\n', `## Unreleased\n\n${line}\n`);
  p.write('CHANGELOG.md', t);
};

// ---------- the check ----------

test('no rule: nothing to check, PASS', () => {
  const p = project({ withRule: false });
  p.append('src/app.js', '// more\n');
  const r = run(p.dir);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /^PASS: no \.claude\/rules\/record\.md here/);
});

test('the app changed with no change-log line and no spec change: FAIL, with both reasons', () => {
  const p = project();
  p.append('src/app.js', '// cancel leave\n');
  const r = run(p.dir);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /^FAIL {2}the change log: src\/app\.js changed, and CHANGELOG\.md gained no line under ## Unreleased/m);
  assert.match(r.stdout, /^FAIL {2}the spec: docs\/spec\.md did not change/m);
  assert.match(r.stdout, /^FAIL: 2 of 2 checks$/m);
});

test('a line under ## Unreleased and a changed spec: PASS', () => {
  const p = project();
  p.append('src/app.js', '// cancel leave\n');
  p.append('docs/spec.md', '\nLeave can be cancelled.\n');
  addEntry(p);
  const r = run(p.dir);
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /^PASS {2}the change log: 1 new line under ## Unreleased/m);
  assert.match(r.stdout, /^PASS {2}the spec: docs\/spec\.md changed$/m);
  assert.match(r.stdout, /^PASS$/m);
});

test('a line under a dated heading is not a line under ## Unreleased', () => {
  const p = project();
  p.append('src/app.js', '// cancel leave\n');
  p.append('CHANGELOG.md', '- Leave can be cancelled\n');
  p.write('.planning/sessions/2026-02-02-cancel.md', '# Session\n\nSpec unchanged: a fix the spec already describes\n');
  const r = run(p.dir);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /FAIL {2}the change log/);
  assert.match(r.stdout, /PASS {2}the spec: a summary says "Spec unchanged:"/);
});

test('"Spec unchanged: <why>" in the session log among the changes, bare or in bold; a bare label is not enough', () => {
  for (const [line, ok] of [
    ['Spec unchanged: a refactor, no behaviour moved', true],
    ['- **Spec unchanged:** the tests only', true],
    ['Spec unchanged:', false],
    ['The spec is unchanged', false],
  ]) {
    const p = project();
    p.append('src/app.js', '// tidy\n');
    addEntry(p, '- Faster list');
    p.write('.planning/sessions/2026-02-02-tidy.md', `# Session: tidy\n\n## Summary\n\n${line}\n`);
    const r = run(p.dir);
    assert.equal(r.status, ok ? 0 : 1, `${line}\n${r.stdout}`);
  }
});

test('--summary names the summary when it is not among the changes', () => {
  const p = project();
  p.append('src/app.js', '// tidy\n');
  addEntry(p);
  const elsewhere = path.join(p.dir, '..', `${path.basename(p.dir)}-summary.md`);
  fs.writeFileSync(elsewhere, 'Spec unchanged: a refactor\n');
  temps.push(elsewhere);
  assert.equal(run(p.dir).status, 1);
  assert.equal(run(p.dir, '--summary', elsewhere).status, 0);
});

test('"Changelog unchanged: <why>" stands in for a line', () => {
  const p = project();
  p.append('src/app.js', '// rename a variable\n');
  p.write('.planning/sessions/2026-02-02-rename.md', 'Spec unchanged: a rename\nChangelog unchanged: nothing a user can see\n');
  const r = run(p.dir);
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /PASS {2}the change log: a summary says "Changelog unchanged:"/);
});

test('docs/, .planning/ and .claude/ need no change-log line; the spec still needs its line', () => {
  const p = project();
  p.write('docs/notes.md', 'notes\n');
  p.write('.planning/demo/PLAN.md', '# Plan\n');
  p.write('.claude/rules/api.md', 'a rule\n');
  const r = run(p.dir);
  assert.match(r.stdout, /PASS {2}the change log: nothing outside docs\/, \.planning\/ and \.claude\/ changed/);
  assert.match(r.stdout, /FAIL {2}the spec/);
});

test('a new file git does not ignore counts; an ignored one does not', () => {
  const p = project();
  p.write('.gitignore', 'build/\n');
  git(p.dir, 'add', '.gitignore');
  git(p.dir, 'commit', '-q', '-m', 'ignore');
  p.write('build/out.js', 'x\n');
  p.write('.planning/sessions/2026-02-02-x.md', 'Spec unchanged: no change\n');
  assert.equal(run(p.dir).status, 0);
  p.write('src/new.js', 'x\n');
  const r = run(p.dir);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /src\/new\.js changed/);
});

test('--base counts what was committed since it', () => {
  const p = project();
  const base = git(p.dir, 'rev-parse', 'HEAD').trim();
  p.append('src/app.js', '// cancel leave\n');
  git(p.dir, 'commit', '-q', '-am', 'cancel');
  assert.equal(run(p.dir).status, 1, 'from HEAD: nothing changed, but the spec has no line');
  assert.match(run(p.dir).stdout, /PASS {2}the change log: nothing outside/);
  const r = run(p.dir, '--base', base);
  assert.match(r.stdout, /FAIL {2}the change log: src\/app\.js changed/);
  addEntry(p);
  p.append('docs/spec.md', 'Leave can be cancelled.\n');
  git(p.dir, 'commit', '-q', '-am', 'record');
  assert.equal(run(p.dir, '--base', base).status, 0);
  assert.equal(run(p.dir, '--base', 'no-such-commit').status, 2);
});

test('a repository with no commit yet: everything is new', () => {
  const p = project({ commit: false });
  const r = run(p.dir);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /PASS {2}the spec: docs\/spec\.md changed/);
  assert.match(r.stdout, /FAIL {2}the change log: \.?[\w/.]+ (and \d+ more )?changed, and CHANGELOG\.md gained no line/);
});

test('the spec\'s path comes from the rule', () => {
  const p = project({ spec: 'SPEC.md' });
  p.append('SPEC.md', 'More.\n');
  const r = run(p.dir);
  assert.match(r.stdout, /PASS {2}the spec: SPEC\.md changed/);
  assert.match(r.stdout, /PASS {2}the change log: nothing outside/, 'the spec needs no change-log line of its own');
});

test('the register: checked when it exists, FAIL when stale', () => {
  const p = project();
  p.write('.planning/demo/PLAN.md', '# Plan\n\n## 3. Decisions\n\n| # | Decision |\n|---|---|\n| D1 | **Keep the record.** The spec is docs/spec.md |\n');
  assert.equal(spawnSync(process.execPath, [DECISIONS], { cwd: p.dir, encoding: 'utf8' }).status, 0);
  p.write('.planning/sessions/2026-02-02-x.md', 'Spec unchanged: planning only\n');
  let r = run(p.dir);
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /PASS {2}the register: .*is current/);
  p.append('.planning/demo/PLAN.md', '| D2 | **Another.** text |\n');
  r = run(p.dir);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /FAIL {2}the register: .*stale.*write it again with decisions\.mjs/);
});

// ---------- the parts ----------

test('readRule reads the template the way /roadmap fills it in, with the defaults when a line is missing', () => {
  assert.deepEqual(readRule(rule('docs/product/spec.md')), { spec: 'docs/product/spec.md', changelog: 'CHANGELOG.md' });
  assert.deepEqual(readRule('# nothing here\n'), { spec: 'docs/spec.md', changelog: 'CHANGELOG.md' });
});

test('unreleased and addedEntries: only entries under ## Unreleased, [Unreleased] too, counted once each', () => {
  const before = '# Changelog\n\n## [Unreleased]\n\n- A\n\n## 2026-01-01 — One\n\n- B\n';
  assert.deepEqual(unreleased(before).entries, ['- A']);
  assert.equal(unreleased('# Changelog\n'), null);
  const now = before.replace('- A\n', '- A\n- A\n### Added\n- C\n');
  assert.deepEqual(addedEntries(before, now), ['- A', '- C']);
  assert.deepEqual(addedEntries(before, before), []);
  assert.ok(says('x\n> **Changelog unchanged:** tests only\n', 'Changelog unchanged'));
});

// ---------- the release ----------

test('--release dates ## Unreleased, under a new empty one; empty is left alone; no heading fails', () => {
  const p = project();
  addEntry(p);
  let r = run(p.dir, '--release', 'Leave planner, release 1', '--date', '2026-12-09');
  assert.equal(r.status, 0, r.stdout);
  const t = read(path.join(p.dir, 'CHANGELOG.md'));
  assert.equal(t, '# Changelog\n\n## Unreleased\n\n## 2026-12-09 — Leave planner, release 1\n\n- Leave can be cancelled\n\n## 2026-01-01 — First\n\n- The first list\n');
  r = run(p.dir, '--release', 'Again', '--date', '2026-12-10');
  assert.equal(r.status, 0);
  assert.match(r.stdout, /nothing to release/);
  assert.equal(read(path.join(p.dir, 'CHANGELOG.md')), t, 'a second run changes nothing');
  p.write('CHANGELOG.md', '# Changelog\n');
  assert.equal(run(p.dir, '--release', 'X').status, 1);
  assert.equal(run(p.dir, '--release', 'X', '--date', '9 Dec').status, 2);
  assert.equal(release('## Unreleased\n- a\n', 'T', '2026-01-02').text, '## Unreleased\n\n## 2026-01-02 — T\n- a\n');
});

// ---------- the skills ----------

test('/roadmap asks the record question once, takes it up front, and writes the rule, the change log and the register', () => {
  const t = skill('roadmap');
  const step2 = t.slice(t.indexOf('## 2. Clarify'), t.indexOf('## 3. Write'));
  assert.ok(step2.includes('*"Keep the record: a living spec, a decision register and a change log?"*'), 'the question, word for word');
  for (const w of ['`record=yes`', '`record=no`', '`spec=<path>`', 'Never ask when `.claude/rules/record.md` exists', 'default is yes when a spec is given']) {
    assert.ok(step2.includes(w), `step 2 says ${w}`);
  }
  const keep = t.slice(t.indexOf('### Keep the record'), t.indexOf('## 4. Calibrate'));
  for (const w of ['`templates/record.md`', '`.claude/rules/record.md`', '`CHANGELOG.md`', '`## Unreleased`', 'scripts/decisions.mjs"`, then `--check`', 'A project that answers no']) {
    assert.ok(keep.includes(w), `Keep the record names ${w}`);
  }
  assert.match(t, /^argument-hint: .*record=yes\|no.*spec=<path>/m);
});

test('the rule template names what each session does, and the two paths record.mjs reads', () => {
  const t = read(TEMPLATE);
  for (const w of ['Spec unchanged: <why>', 'Changelog unchanged: <why>', '## Unreleased', '.planning/DECISIONS.md', 'record.mjs', 'decisions.mjs']) {
    assert.ok(t.includes(w), `the rule says ${w}`);
  }
  assert.ok(t.includes('`<spec>`') && t.includes('<D-number>'), 'its two placeholders');
  assert.ok(!/\$\{CLAUDE_PLUGIN_ROOT\}/.test(t), 'the rule lives in the project, where the plugin root is not set');
});

test('/session and /wrapup keep the record only under the rule, and run the check', () => {
  for (const name of ['session', 'wrapup']) {
    const t = flat(skill(name));
    assert.ok(t.includes('`.claude/rules/record.md` exists; without it, skip'), `${name}: only under the rule`);
    assert.ok(t.includes('node "${CLAUDE_PLUGIN_ROOT}/scripts/record.mjs"'), `${name}: runs the check`);
    for (const w of ['Spec unchanged: <why>', 'Changelog unchanged: <why>', '## Unreleased', 'scripts/decisions.mjs', '--base <commit>']) {
      assert.ok(t.includes(w), `${name} says ${w}`);
    }
  }
  assert.match(flat(skill('session')), /the gate has one more check:\*\* `node "\$\{CLAUDE_PLUGIN_ROOT\}\/scripts\/record\.mjs"`\. Run it once the summary is written \(step a\) and before the commit/);
});

test('/archive-roadmap: answer=certain answers the manifest headless and nothing else; the release heading under the rule', () => {
  const t = skill('archive-roadmap');
  const step3 = flat(t.split('## 3. Confirm the manifest')[1].split('### The live paths')[0]);
  assert.match(step3, /nobody can confirm, so nothing moves\./);
  assert.match(step3, /The one exception is `answer=certain`, typed in `\$ARGUMENTS`: it answers \*Certain only\*/);
  assert.match(step3, /It answers nothing else: a guard that wants a confirmation, or incomplete rows without `force`, still stops it/);
  const step6 = flat(t.split('## 6. After the move')[1].split('## 7.')[0]);
  assert.match(step6, /only when `\.claude\/rules\/record\.md` exists: run `node "\$\{CLAUDE_PLUGIN_ROOT\}\/scripts\/record\.mjs" --release "<title>" --date <date \+%F>`/);
  assert.ok(step6.includes('`## <YYYY-MM-DD> — <title>`'));
  assert.match(t, /^argument-hint: .*answer=certain/m);
  assert.match(t, /\.planning\/decision-links\.json CHANGELOG\.md \.gitignore/, 'the commit carries the change log');
});

test('the README keeps the record, and the version is 1.10.0 in both manifests', () => {
  const readme = read(path.join(REPO, 'README.md'));
  assert.match(readme, /^### Keep the record$/m);
  assert.ok(readme.includes('record=yes spec=docs/spec.md'));
  assert.ok(readme.includes('scripts/record.mjs'));
  const plugin = JSON.parse(read(path.join(PLUGIN, '.claude-plugin', 'plugin.json')));
  const market = JSON.parse(read(path.join(REPO, '.claude-plugin', 'marketplace.json'))).plugins.find((p) => p.name === 'planning');
  assert.equal(plugin.version, '1.10.0');
  assert.equal(market.version, plugin.version);
});
