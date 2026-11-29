#!/usr/bin/env node
// The genericity check (tidy-up-skill PLAN D22), adapted from audit's. This repo is public,
// .planning/ included, and the planning plugin must name no project it was tested against:
//   - the host rule: no host but localhost, 127.0.0.1, 0.0.0.0 and example.* (plus the
//     documented exceptions in ALLOWED_HOSTS, each limited to a path or to files);
//   - the deny-list rule: no term from a git-ignored deny list, so this repo never holds the
//     strings it forbids. The list has two tiers:
//       [everywhere]  people, hosts, product terms: never in the plugin, nor under .planning/
//       [plugins]     never in the plugin; plans and logs may use these
//     A line starting `re:` is a regular expression (any case). Terms before the first tier
//     marker count as [everywhere].
//
// The list is found at .planning/tidy-up-skill/sources/deny.txt or, once that roadmap is
// archived, at .planning/archive/tidy-up-skill/sources/deny.txt. When it is absent the
// deny-list rule is skipped with a note, or, with --require-deny, the run exits 2.
//
//   node test/genericity.mjs                    the plugin's tracked files and new files that
//                                               aren't ignored (host rule, both tiers)
//   node test/genericity.mjs <path>…            those files; a folder means its tracked and new
//                                               unignored files (its own repo's, when it is one).
//                                               Files under this repo's .planning/ get the
//                                               [everywhere] tier only.  --paths <p>… is the
//                                               same, for every argument after it
//   node test/genericity.mjs --added            the lines added under .planning/ since HEAD,
//                                               plus new unignored files there ([everywhere])
//   node test/genericity.mjs --text "<line>"…   those lines (host rule, both tiers);  "-" reads
//                                               lines from stdin
//   --require-deny  exit 2 when the deny list is missing   --deny <file>  another deny list
//   --deny-only  skip the host rule   --quiet  findings only
//
// It never prints a deny-list term: only the rule and where. Exit 0 when clean, 1 with
// findings, 2 on a usage error or a required list that is missing.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PLUGIN_DIR = path.resolve(HERE, '..');
export const REPO_DIR = path.resolve(PLUGIN_DIR, '..', '..');
export const DENY_CANDIDATES = [
  path.join(REPO_DIR, '.planning', 'tidy-up-skill', 'sources', 'deny.txt'),
  path.join(REPO_DIR, '.planning', 'archive', 'tidy-up-skill', 'sources', 'deny.txt'),
];
export const PLANNING_DIR = '.planning';

/** The deny list's path: the first candidate that exists, else the first (for the note). */
export function denyFile() {
  return DENY_CANDIDATES.find((f) => fs.existsSync(f)) ?? DENY_CANDIDATES[0];
}

/** Hosts allowed besides localhost, 127.0.0.1 and example.*, each with its reason. */
/** `at` is a host, optionally with a path prefix; `files` limits it to those repo files. */
export const ALLOWED_HOSTS = [
  { at: 'github.com/AgentBlitz/cc-star-skills', reason: "the plugin's own public repository" },
  {
    at: ['api', 'anthropic', 'com'].join('.'), // built, so that this file does not name it itself
    files: ['plugins/planning/scripts/autopilot.sh'],
    reason: "autopilot's --usage-check reads the signed-in account's own usage",
  },
  {
    at: ['code', 'claude', 'com'].join('.') + '/docs',
    files: ['plugins/planning/skills/tidy-up/reference/loading.md'],
    reason: "Claude Code's public docs, which /tidy-up's loading facts cite, with the date they were checked",
  },
];

// Bare names (no scheme) are matched only on these endings, so that code such as `set.app` passes.
const TLDS = 'com|net|org|io|co|co\\.uk|org\\.uk|eu|de|fr|internal|corp|intranet|lan';
const URL_RE = /\b[a-z][a-z0-9+.-]*:\/\/([^\s/'"<>()`\]\\{},;]+)([^\s'"<>()`\]\\{},;]*)/gi;
const BARE_RE = new RegExp(`(?<![\\w@./-])((?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\\.)+(?:${TLDS}))(?![\\w-])(\\/[^\\s'"<>()\`]*)?`, 'gi');
const EMAIL_RE = /[\w.+-]+@((?:[a-z0-9-]+\.)+[a-z]{2,})/gi;
const IP_RE = /(?<![\d.])(\d{1,3}(?:\.\d{1,3}){3})(?![\d.])/g;

function hostAllowed(host, rest = '', file = null) {
  const h = host.toLowerCase().replace(/^[^@]*@/, '').replace(/:\d*$/, '');
  if (!h || !/^[a-z0-9.[\]:-]+$/.test(h)) return true; // a template such as ${host}, not a host
  if (h === 'localhost' || h === '127.0.0.1' || h === '0.0.0.0' || h === '[::1]') return true;
  if (/(^|\.)example(\.[a-z]+)?$/.test(h) || /^example\./.test(h)) return true;
  for (const a of ALLOWED_HOSTS) {
    const [ah, ...ap] = a.at.split('/');
    if (h !== ah) continue;
    if (a.files && !(file && a.files.includes(file))) continue;
    if (ap.length && !(rest || '').toLowerCase().startsWith('/' + ap.join('/').toLowerCase())) continue;
    return true;
  }
  return false;
}

/** Host findings in one line of text. `file` (repo-relative) unlocks the per-file exceptions. */
export function hostFindings(line, file = null) {
  const out = [];
  const seen = new Set();
  const add = (what) => {
    if (!seen.has(what)) out.push(what);
    seen.add(what);
  };
  for (const m of line.matchAll(URL_RE)) if (!hostAllowed(m[1], m[2], file)) add(m[1].toLowerCase());
  const noUrls = line.replace(URL_RE, ' ');
  for (const m of noUrls.matchAll(EMAIL_RE)) if (!hostAllowed(m[1], '', file)) add(m[1].toLowerCase());
  const noEmails = noUrls.replace(EMAIL_RE, ' ');
  for (const m of noEmails.matchAll(BARE_RE)) if (!hostAllowed(m[1], m[2], file)) add(m[1].toLowerCase());
  for (const m of line.matchAll(IP_RE)) {
    const ip = m[1];
    if (ip !== '127.0.0.1' && ip !== '0.0.0.0' && ip.split('.').every((n) => Number(n) <= 255)) add(ip);
  }
  return out;
}

/**
 * The deny list: { everywhere, plugins }, each a list of { term } or { re } entries, in file
 * order. null when the file is absent. Throws on a `re:` line that does not compile.
 */
export function loadDenyList(file = denyFile()) {
  if (!fs.existsSync(file)) return null;
  const tiers = { everywhere: [], plugins: [] };
  let tier = 'everywhere';
  fs.readFileSync(file, 'utf8')
    .split('\n')
    .forEach((raw, i) => {
      const l = raw.trim();
      if (!l || l.startsWith('#')) return;
      const marker = l.match(/^\[(everywhere|plugins)\]$/);
      if (marker) {
        tier = marker[1];
        return;
      }
      if (l.startsWith('re:')) {
        const src = l.slice(3).trim();
        try {
          tiers[tier].push({ re: new RegExp(src, 'i') });
        } catch {
          throw new Error(`${path.basename(file)}:${i + 1}: a re: line that does not compile`);
        }
      } else tiers[tier].push({ term: l });
    });
  return tiers;
}

const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A matcher over deny entries: line → the matched entries' labels ('term' or 'pattern'). */
export function denyMatcher(entries) {
  if (!entries || !entries.length) return () => [];
  const res = entries.map((e) =>
    e.re
      ? { kind: 'pattern', re: e.re }
      : { kind: 'term', re: new RegExp(`(?<![A-Za-z0-9])${reEsc(e.term).replace(/\\? /g, '[\\s+_-]')}(?![A-Za-z0-9])`, 'i') },
  );
  return (line) => res.filter(({ re }) => re.test(line)).map(({ kind }) => kind);
}

/** The entries for a tier: 'everywhere' gives that tier, 'all' gives both. */
export function tierEntries(deny, tier) {
  if (!deny) return [];
  return tier === 'everywhere' ? deny.everywhere : [...deny.everywhere, ...deny.plugins];
}

/** Text of a file as scanned. plugin.json's author, homepage and repository are left out. */
function scannable(file) {
  const buf = fs.readFileSync(file);
  if (buf.includes(0)) return null; // binary
  let text = buf.toString('utf8');
  if (path.basename(file) === 'plugin.json' && path.basename(path.dirname(file)) === '.claude-plugin') {
    try {
      const m = JSON.parse(text);
      delete m.author;
      delete m.homepage;
      delete m.repository;
      text = JSON.stringify(m, null, 2);
    } catch {
      // scan it as it is
    }
  }
  return text;
}

/** The tier a file in this repo gets: [everywhere] under .planning/, both elsewhere. */
export function tierFor(absFile) {
  const rel = path.relative(REPO_DIR, absFile);
  return !rel.startsWith('..') && rel.split(path.sep)[0] === PLANNING_DIR ? 'everywhere' : 'all';
}

/**
 * Scan named lines: [{ where, text, file?, tier? }] (tier: 'all' or 'everywhere', default 'all').
 * Returns findings [{ where, rule, what }]; `what` is a host, or 'term' / 'pattern', never a term.
 */
export function scanLines(lines, { hosts = true, deny = null } = {}) {
  const matchers = { all: denyMatcher(tierEntries(deny, 'all')), everywhere: denyMatcher(tierEntries(deny, 'everywhere')) };
  const findings = [];
  for (const { where, text, file = null, tier = 'all' } of lines) {
    if (hosts) for (const h of hostFindings(text, file)) findings.push({ where, rule: 'host', what: h });
    for (const k of matchers[tier](text)) findings.push({ where, rule: 'deny-list', what: k });
  }
  return findings;
}

export function scanFiles(files, opts = {}) {
  const lines = [];
  for (const f of files) {
    if (path.basename(f) === 'package-lock.json') continue; // generated: the public npm registry
    const text = scannable(f);
    if (text === null) continue;
    const rel = path.relative(REPO_DIR, f);
    const tier = tierFor(f);
    text.split('\n').forEach((t, i) => lines.push({ where: `${rel}:${i + 1}`, text: t, file: rel, tier }));
  }
  return scanLines(lines, opts);
}

function gitLines(dir, ...args) {
  return execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'pipe'] })
    .split('\n')
    .filter(Boolean);
}

/** A folder's tracked and new unignored files, from the repo that holds it. */
export function folderFiles(dir) {
  return gitLines(dir, 'ls-files', '--cached', '--others', '--exclude-standard', '--', '.')
    .map((f) => path.join(dir, f))
    .filter((f) => fs.existsSync(f) && fs.statSync(f).isFile());
}

/** The plugin's tracked files and its new files that aren't ignored. */
export function pluginFiles() {
  return folderFiles(PLUGIN_DIR);
}

/** Lines added under .planning/ since HEAD (staged or not), plus new unignored files there. */
export function addedPlanningLines(dir = PLANNING_DIR) {
  const out = [];
  let file = null;
  let n = 0;
  for (const l of gitLines(REPO_DIR, 'diff', 'HEAD', '--unified=0', '--no-color', '--', dir)) {
    if (l.startsWith('+++ ')) file = l.slice(4).replace(/^b\//, '');
    else if (l.startsWith('@@')) n = Number((l.match(/\+(\d+)/) || [0, 0])[1]);
    else if (l.startsWith('+') && file) out.push({ where: `${file}:${n++}`, text: l.slice(1), file, tier: 'everywhere' });
  }
  for (const f of gitLines(REPO_DIR, 'ls-files', '--others', '--exclude-standard', '--', dir)) {
    const text = scannable(path.join(REPO_DIR, f));
    if (text !== null) text.split('\n').forEach((t, i) => out.push({ where: `${f}:${i + 1}`, text: t, file: f, tier: 'everywhere' }));
  }
  return out;
}

function main(argv) {
  const o = { paths: [], texts: [], added: false, hosts: true, quiet: false, require: false, deny: null };
  let allPaths = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (allPaths) o.paths.push(path.resolve(a));
    else if (a === '--paths') allPaths = true;
    else if (a === '--added') o.added = true;
    else if (a === '--deny-only') o.hosts = false;
    else if (a === '--quiet') o.quiet = true;
    else if (a === '--require-deny') o.require = true;
    else if (a === '--deny') o.deny = path.resolve(argv[++i] ?? '');
    else if (a === '--text') o.texts.push(argv[++i] ?? '');
    else if (a === '-') o.texts.push(...fs.readFileSync(0, 'utf8').split('\n'));
    else if (a.startsWith('--')) {
      console.error(`genericity: unknown option ${a}`);
      return 2;
    } else o.paths.push(path.resolve(a));
  }
  const listFile = o.deny ?? denyFile();
  const shown = path.relative(REPO_DIR, listFile) || listFile;
  let deny;
  try {
    deny = loadDenyList(listFile);
  } catch (e) {
    console.error(`genericity: ${e.message}`);
    return 2;
  }
  if (!deny && o.require) {
    console.error(`genericity: the deny list is required and ${shown} is absent`);
    return 2;
  }
  const notes = [];
  if (!deny) notes.push(`deny-list rule skipped: ${shown} is absent`);

  const findings = [];
  const scopes = [];
  if (o.added) {
    // D22: only the [everywhere] tier, over what this session adds under .planning/.
    const lines = addedPlanningLines();
    findings.push(...scanLines(lines, { hosts: false, deny }));
    scopes.push(`${lines.length} added line(s) under ${PLANNING_DIR}/`);
  }
  if (o.texts.length) {
    findings.push(...scanLines(o.texts.map((text, i) => ({ where: `text:${i + 1}`, text })), { hosts: o.hosts, deny }));
    scopes.push(`${o.texts.length} line(s) given`);
  }
  if (o.paths.length) {
    const files = [];
    for (const p of o.paths) {
      if (!fs.existsSync(p)) {
        console.error(`genericity: no such file: ${p}`);
        return 2;
      }
      if (fs.statSync(p).isDirectory()) {
        try {
          files.push(...folderFiles(p));
        } catch {
          console.error(`genericity: not inside a git repository: ${p}`);
          return 2;
        }
      } else files.push(p);
    }
    findings.push(...scanFiles(files, { hosts: o.hosts, deny }));
    scopes.push(`${files.length} file(s)`);
  }
  if (!scopes.length) {
    const files = pluginFiles();
    findings.push(...scanFiles(files, { hosts: o.hosts, deny }));
    scopes.push(`${files.length} plugin file(s)`);
  }

  for (const n of notes) console.log(`note: ${n}`);
  // Never echo a deny-list term itself: say which rule and where.
  for (const f of findings) {
    console.log(`${f.where}: ${f.rule === 'host' ? `host "${f.what}" is not allowed` : `a deny-list ${f.what}`}`);
  }
  if (!o.quiet || findings.length) {
    const size = deny ? ` (deny-list: ${deny.everywhere.length} + ${deny.plugins.length} entries)` : '';
    console.log(`genericity: ${findings.length ? `${findings.length} finding(s)` : 'clean'} over ${scopes.join(', ')}${size}`);
  }
  return findings.length ? 1 : 0;
}

if (process.argv[1] && fs.realpathSync(path.resolve(process.argv[1])) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
