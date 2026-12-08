#!/usr/bin/env node
// record.mjs, from the planning plugin 1.10.0. The record option's check and its release step, for a project with
// the rule .claude/rules/record.md (which /roadmap writes when the record is kept). Node built-ins and git only.
// The check reads; only --release writes, and only the change log. `--help` gives the rule file's two lines.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { main as decisions } from './decisions.mjs';

export const RULE = '.claude/rules/record.md';
export const DEFAULTS = { spec: 'docs/spec.md', changelog: 'CHANGELOG.md' };
const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';

export const HELP = `usage: record.mjs [--base <commit>] [--summary <file> ...]
       record.mjs --release "<title>" [--date YYYY-MM-DD]

Keeps the record in a project with the rule ${RULE}. Run it from the project, before the commit.

THE CHECK (no --release). The changes are everything that differs from --base (default HEAD): commits since it,
staged and unstaged edits, and new files git does not ignore. It prints a PASS or FAIL line per check, then
PASS or FAIL. Three checks:
  the change log  a file outside docs/, .planning/ and .claude/ changed (the spec and the change log aside):
                  the change log must gain a line under "## Unreleased", or a summary must say
                  "Changelog unchanged: <why>"
  the spec        the spec did not change: a summary must say "Spec unchanged: <why>"
  the register    when .planning/DECISIONS.md exists, decisions.mjs --check must pass
The summaries are the --summary files, or else the session logs under .planning/sessions/ among the changes.

THE RELEASE (--release). Turns "## Unreleased" into "## <date> — <title>", with a new empty "## Unreleased"
above it. An empty "## Unreleased" is left as it is: nothing to release. --date defaults to today.

THE RULE FILE gives the two paths, each on a line of its own (the defaults are ${DEFAULTS.spec} and
${DEFAULTS.changelog}):
  - **The spec:** \`docs/spec.md\` ...
  - **The change log:** \`CHANGELOG.md\` ...

Exit codes: 0 PASS (or released, or no rule file: nothing to check), 1 FAIL, 2 a usage error.`;

const git = (root, args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

/** The spec's and the change log's paths, as the rule file gives them. */
export function readRule(text) {
  const pick = (label, fallback) => {
    const m = text.match(new RegExp(`^\\s*[-*]\\s+\\*\\*${label}:\\*\\*\\s+\`([^\`]+)\``, 'm'));
    return m ? m[1].replace(/^\.\//, '') : fallback;
  };
  return { spec: pick('The spec', DEFAULTS.spec), changelog: pick('The change log', DEFAULTS.changelog) };
}

/** The lines of the "## Unreleased" section ([Unreleased] too), or null when there is none. */
export function unreleased(text) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => /^##\s+\[?unreleased\]?\s*$/i.test(l));
  if (start < 0) return null;
  let end = lines.findIndex((l, i) => i > start && /^##\s/.test(l));
  if (end < 0) end = lines.length;
  return { start, end, entries: lines.slice(start + 1, end).filter((l) => l.trim() && !/^#/.test(l.trim())) };
}

/** The entries under "## Unreleased" now that were not there at the base. */
export function addedEntries(before, now) {
  const was = new Map();
  for (const l of unreleased(before)?.entries ?? []) was.set(l.trim(), (was.get(l.trim()) ?? 0) + 1);
  const added = [];
  for (const l of unreleased(now)?.entries ?? []) {
    const n = was.get(l.trim()) ?? 0;
    if (n) was.set(l.trim(), n - 1); else added.push(l);
  }
  return added;
}

/** A line that says "<label>: <why>", bare, bulleted, quoted or in bold. */
export const says = (text, label) => new RegExp(`^\\s*(?:[-*>]\\s+)?(?:\\*\\*|__)?${label}:(?:\\*\\*|__)?[ \\t]*\\S`, 'mi').test(text);

/** Does this path need a change-log line? Not docs/, .planning/, .claude/, the spec or the change log. */
export const needsLine = (file, { spec, changelog }) => !/^(docs|\.planning|\.claude)\//.test(file) && file !== spec && file !== changelog;

function changed(root, base) {
  const tracked = git(root, ['diff', '--name-only', '--no-renames', base, '--']).split('\n');
  const fresh = git(root, ['ls-files', '--others', '--exclude-standard']).split('\n');
  return [...new Set([...tracked, ...fresh].filter(Boolean))].sort();
}

function atBase(root, base, file) {
  if (base === EMPTY_TREE) return '';
  try { return git(root, ['show', `${base}:${file}`]); } catch { return ''; }
}

export function check(root, { base, summaries }) {
  const paths = readRule(fs.readFileSync(path.join(root, RULE), 'utf8'));
  const files = changed(root, base);
  const logs = summaries.length ? summaries : files.filter((f) => /^\.planning\/sessions\/[^/]+\.md$/.test(f));
  const summaryText = logs.map((f) => { try { return fs.readFileSync(path.resolve(root, f), 'utf8'); } catch { return ''; } }).join('\n');
  const results = [];

  const visible = files.filter((f) => needsLine(f, paths));
  const logNow = fs.existsSync(path.join(root, paths.changelog)) ? fs.readFileSync(path.join(root, paths.changelog), 'utf8') : '';
  const added = addedEntries(atBase(root, base, paths.changelog), logNow);
  if (!visible.length) results.push([true, 'the change log', 'nothing outside docs/, .planning/ and .claude/ changed']);
  else if (added.length) results.push([true, 'the change log', `${added.length} new ${added.length === 1 ? 'line' : 'lines'} under ## Unreleased in ${paths.changelog}`]);
  else if (says(summaryText, 'Changelog unchanged')) results.push([true, 'the change log', 'a summary says "Changelog unchanged:"']);
  else {
    const why = !logNow ? `${paths.changelog} does not exist` : !unreleased(logNow) ? `${paths.changelog} has no ## Unreleased` : `${paths.changelog} gained no line under ## Unreleased`;
    results.push([false, 'the change log', `${visible[0]}${visible.length > 1 ? ` and ${visible.length - 1} more` : ''} changed, and ${why}; add a line for each change a user can see, or write "Changelog unchanged: <why>" in the summary`]);
  }

  if (files.includes(paths.spec)) results.push([true, 'the spec', `${paths.spec} changed`]);
  else if (says(summaryText, 'Spec unchanged')) results.push([true, 'the spec', 'a summary says "Spec unchanged:"']);
  else results.push([false, 'the spec', `${paths.spec} did not change, and ${logs.length ? `no summary (${logs.join(', ')})` : 'there is no session summary among the changes, and none was given, so nothing'} says "Spec unchanged: <why>"`]);

  if (fs.existsSync(path.join(root, '.planning', 'DECISIONS.md'))) {
    let out = '';
    const code = decisions(['--check'], { cwd: root, stdout: (s) => { out += s; }, stderr: (s) => { out += s; } });
    const first = out.trim().split('\n')[0];
    results.push([code === 0, 'the register', code === 0 ? first : `${first}; write it again with decisions.mjs`]);
  }
  return results;
}

export function release(text, title, date) {
  const u = unreleased(text);
  if (!u) return { ok: false, message: 'no "## Unreleased" heading' };
  if (!u.entries.length) return { ok: true, text, message: '"## Unreleased" is empty: nothing to release' };
  const lines = text.split('\n');
  lines.splice(u.start, 1, '## Unreleased', '', `## ${date} — ${title}`);
  return { ok: true, text: lines.join('\n'), message: `released ${u.entries.length} ${u.entries.length === 1 ? 'line' : 'lines'} as "## ${date} — ${title}"` };
}

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function parseArgs(argv) {
  const opts = { base: 'HEAD', baseGiven: false, summaries: [], release: null, date: null, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => {
      if (i + 1 >= argv.length) throw new Error(`${a} needs a value`);
      return argv[++i];
    };
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--base') { opts.base = value(); opts.baseGiven = true; }
    else if (a === '--summary') opts.summaries.push(value());
    else if (a === '--release') opts.release = value();
    else if (a === '--date') opts.date = value();
    else throw new Error(`unknown argument: ${a}`);
  }
  if (opts.date && !/^\d{4}-\d{2}-\d{2}$/.test(opts.date)) throw new Error(`--date is YYYY-MM-DD, not ${opts.date}`);
  if (opts.release !== null && !opts.release.trim()) throw new Error('--release needs a title');
  return opts;
}

export function main(argv, { cwd = process.cwd(), stdout = (s) => process.stdout.write(s), stderr = (s) => process.stderr.write(s) } = {}) {
  let opts;
  try { opts = parseArgs(argv); } catch (e) {
    stderr(`record.mjs: ${e.message}\n${HELP.split('\n')[0]}\n`);
    return 2;
  }
  if (opts.help) { stdout(`${HELP}\n`); return 0; }
  let root;
  try { root = git(cwd, ['rev-parse', '--show-toplevel']).trim(); } catch {
    stderr('record.mjs: not inside a git repository\n');
    return 2;
  }
  if (!fs.existsSync(path.join(root, RULE))) {
    stdout(`PASS: no ${RULE} here, so the record is not kept: nothing to check\n`);
    return 0;
  }

  if (opts.release !== null) {
    const { changelog } = readRule(fs.readFileSync(path.join(root, RULE), 'utf8'));
    const file = path.join(root, changelog);
    if (!fs.existsSync(file)) { stdout(`FAIL: ${changelog} does not exist\n`); return 1; }
    const r = release(fs.readFileSync(file, 'utf8'), opts.release.trim(), opts.date ?? today());
    if (!r.ok) { stdout(`FAIL: ${changelog} has ${r.message}\n`); return 1; }
    if (r.text !== undefined) fs.writeFileSync(file, r.text);
    stdout(`${changelog}: ${r.message}\n`);
    return 0;
  }

  let base = opts.base;
  try { base = git(root, ['rev-parse', '--verify', '--quiet', `${base}^{commit}`]).trim(); } catch {
    if (opts.baseGiven) { stderr(`record.mjs: --base ${opts.base} is not a commit\n`); return 2; }
    base = EMPTY_TREE; // a repository with no commit yet
  }
  const results = check(root, { base, summaries: opts.summaries.map((f) => path.resolve(cwd, f)) });
  for (const [ok, name, why] of results) stdout(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${why}\n`);
  const failed = results.filter(([ok]) => !ok).length;
  stdout(failed ? `FAIL: ${failed} of ${results.length} checks\n` : 'PASS\n');
  return failed ? 1 : 0;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
