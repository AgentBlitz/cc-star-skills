#!/usr/bin/env node
// measure.mjs — a project's context, measured against its budgets, with a verdict (lean, due or needed).
// Node built-ins only; reads only what git ls-files lists, the user's own instruction files (read only),
// and nothing else. It edits nothing.

import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const BUDGETS_FILE = '.claude/budgets.json';
export const DEFAULT_BUDGETS = Object.freeze({
  root: Object.freeze({ lines: 250, bytes: 20480 }),
  rules: Object.freeze({ lines: 320 }),
  dueAt: 0.8,
});
// Story lines: a rule that tells how it came to be. Every pattern lives here, and only here.
export const STORY_PATTERNS = Object.freeze([
  Object.freeze({ name: 'from … session N', source: 'from [^.;)]*session [0-9]+', flags: 'i' }),
]);
export const IMPORT_HOPS = 4;
export const MEMORY_LIMITS = Object.freeze({ lines: 200, bytes: 25 * 1024 });

export const HELP = `usage: measure.mjs [--json | --brief]

Measures the context of the project holding the current folder (its git root) against its budgets, and
gives a verdict. It edits nothing, and reads only what git ls-files lists (--cached --others
--exclude-standard), plus the user's own instruction files, read only. An ignored file is never opened.

  (no flag)  the report, one finding a line
  --json     everything, as JSON (always exit 0)
  --brief    one statement line, for /session and /archive-roadmap, e.g.
             context: due — root 212/250 lines · rules 6 files, largest 281/320 · 1 finished roadmap waiting (x) · register current
  --help     this text

Exit codes: 0 lean, 1 due or needed, 2 a usage error (including no git repository).

WHAT LOADS AT START (lines, bytes, words each):
  the root CLAUDE.md, .claude/CLAUDE.md and CLAUDE.local.md (each only when git lists it; an ignored
  CLAUDE.local.md is named, not read); CLAUDE.md and CLAUDE.local.md in the folders above the project;
  every .claude/rules/**/*.md without paths:, or whose frontmatter does not parse; and the @ imports of
  those files, ${IMPORT_HOPS} hops at most (an import git does not list is named, not read).
  Separately, read only: ~/.claude/CLAUDE.md, ~/.claude/rules/**/*.md and the auto-memory MEMORY.md
  (~/.claude/projects/<the root, each non-alphanumeric character as "-">/memory/), its first
  ${MEMORY_LIMITS.lines} lines or ${MEMORY_LIMITS.bytes / 1024} KB, whichever is less.
WHAT LOADS ON DEMAND: each paths: rules file, with its globs, and each subfolder CLAUDE.md (<folder>/**).

WORDS READ BEFORE A SESSION STARTS, for each live prompt (prompts/session-N.md of a roadmap not finished,
whose tracker row is not ✅, or has no row):
  the prompt (the whole file) + every part its "Read first" section cites + the project's start-up load.
  A cited part is read as lines of the cited file, and overlapping parts are counted once:
    a file, "all of it", or no part named      the whole file
    \`path:N-M\` or "lines N-M"                  those lines
    §N, §N.M                                   the heading numbered N (to the next heading at its level)
    §N Session K                               the heading naming "Session K" inside §N
    §N "Title"                                 the heading naming Title inside §N; else all of §N
    §N: D5, D6 and R7; §N: D03 to D05          those decision rows (from decisions.mjs), one line each
  A cited file loaded at start is counted once, in the start-up load. A cited file git does not list is
  named, not read. Words are runs of non-space characters (as wc -w counts them).

ALSO: finished roadmaps not archived (.planning/<slug>/TRACKER.md with every status row ✅, counted as
autopilot.sh counts: table rows holding ⬜ or 🟡 are pending, ✅ done, ⛔ blocked); the decision rows and
the register's state (decisions.mjs --check --json; a missing register is "none", not stale); story
lines in the root and the rules files (${STORY_PATTERNS.map((p) => `/${p.source}/${p.flags}`).join(', ')});
and live paths into archived roadmaps (".planning/<slug>/" and a path after it, in a listed file outside
.planning/archive/, where <slug> is archived and no longer live). A bare ".planning/<slug>/", with no path
after it (punctuation may follow), names the old place as a scope, not a file that moved, and
/archive-roadmap leaves it: it is listed as a scope mention and does not count toward the verdict.

THE VERDICT: needed when a maximum is passed; due at ${DEFAULT_BUDGETS.dueAt * 100}% of one, or when a finished roadmap waits to be
archived, the register is stale, or a live path points into an archived roadmap; lean otherwise.
Maxima: the root ${DEFAULT_BUDGETS.root.lines} lines and ${DEFAULT_BUDGETS.root.bytes} bytes, a rules file ${DEFAULT_BUDGETS.rules.lines} lines. ${BUDGETS_FILE} overrides them:
  { "root": { "lines": 250, "bytes": 20480 }, "rules": { "lines": 320 }, "dueAt": 0.8 }
(any part may be left out). A file that is not valid, or that git does not list, means the defaults,
with a note.
`;

// ---------- the shared tokenizer (D20) ----------

/** Words, as `wc -w` counts them: runs of non-space characters. */
export function words(text) {
  return String(text).split(/\s+/).filter(Boolean);
}
/** Backticked names: per line, /`([^`\n]+)`/g, unique, in order of first appearance. */
export function names(text) {
  const seen = new Set();
  for (const line of String(text).split('\n')) {
    for (const m of line.matchAll(/`([^`\n]+)`/g)) seen.add(m[1]);
  }
  return [...seen];
}
export function tokenize(text) {
  return { words: words(text), names: names(text) };
}

export function countLines(text) {
  if (!text) return 0;
  const n = text.split('\n').length;
  return text.endsWith('\n') ? n - 1 : n;
}
export function stats(text) {
  return { lines: countLines(text), bytes: Buffer.byteLength(text), words: words(text).length };
}

// ---------- frontmatter ----------

const BAD_PLAIN_START = /^[*&!%@`]/;

function scalarProblem(v) {
  const s = v.replace(/\s+#.*$/, '').trim();
  if (!s) return null;
  if (s[0] === '"') return /^"(?:[^"\\]|\\.)*"$/.test(s) ? null : 'an unclosed quote';
  if (s[0] === "'") return /^'(?:[^']|'')*'$/.test(s) ? null : 'an unclosed quote';
  if (s[0] === '[') {
    if (!s.endsWith(']')) return 'an unclosed [';
    for (const item of s.slice(1, -1).split(',')) {
      const p = scalarProblem(item.trim());
      if (p) return p;
    }
    return null;
  }
  if (BAD_PLAIN_START.test(s)) return `an unquoted value starting with ${s[0]}`;
  return null;
}
const unquote = (s) => {
  const t = s.replace(/\s+#.*$/, '').trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) return t.slice(1, -1);
  return t;
};

/** { has, ok, problem, paths } — paths is null when the frontmatter names none. */
export function frontmatter(text) {
  if (!/^---\r?\n/.test(text)) return { has: false, ok: true, problem: null, paths: null };
  const lines = text.split(/\r?\n/);
  const end = lines.findIndex((l, i) => i > 0 && /^---\s*$/.test(l));
  if (end < 0) return { has: true, ok: false, problem: 'no closing ---', paths: null };
  const keys = {};
  let current = null;
  for (let i = 1; i < end; i++) {
    const l = lines[i];
    if (!l.trim() || /^\s*#/.test(l)) continue;
    let m = l.match(/^([A-Za-z_][\w-]*):(?:\s+(.*)|\s*)$/);
    if (m) {
      current = m[1];
      const v = (m[2] || '').trim();
      if (v) {
        const p = scalarProblem(v);
        if (p) return { has: true, ok: false, problem: `${p} in ${current}:`, paths: null };
        keys[current] = v.startsWith('[') ? v.replace(/\s+#.*$/, '').trim().slice(1, -1).split(',').map(unquote).filter(Boolean) : unquote(v);
      } else keys[current] = [];
      continue;
    }
    m = l.match(/^\s+-\s*(.*)$/) || l.match(/^-\s*(.*)$/);
    if (m && current && Array.isArray(keys[current])) {
      const p = scalarProblem(m[1]);
      if (p) return { has: true, ok: false, problem: `${p} in ${current}:`, paths: null };
      keys[current].push(unquote(m[1]));
      continue;
    }
    return { has: true, ok: false, problem: `line ${i + 1} is not "key: value" or a list item`, paths: null };
  }
  let paths = null;
  if ('paths' in keys) {
    const v = keys.paths;
    paths = (Array.isArray(v) ? v : v.split(',')).map((s) => s.trim()).filter(Boolean);
  }
  return { has: true, ok: true, problem: null, paths };
}

// ---------- git and files ----------

function gitRoot(cwd) {
  try {
    return execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}
export function listFiles(root) {
  const out = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024,
  });
  return [...new Set(out.split('\n').filter(Boolean))].filter((f) => fs.existsSync(path.join(root, f))).sort();
}
const read = (abs) => fs.readFileSync(abs, 'utf8');
const isFile = (abs) => { try { return fs.statSync(abs).isFile(); } catch { return false; } };
const toPosix = (p) => p.split(path.sep).join('/');

// ---------- budgets ----------

export function readBudgets(root, listed) {
  const abs = path.join(root, BUDGETS_FILE);
  if (!listed.has(BUDGETS_FILE)) {
    if (fs.existsSync(abs)) return { budgets: DEFAULT_BUDGETS, source: 'defaults', note: `${BUDGETS_FILE} is not listed by git, so the defaults apply` };
    return { budgets: DEFAULT_BUDGETS, source: 'defaults', note: null };
  }
  let j;
  try {
    j = JSON.parse(read(abs));
  } catch (e) {
    return { budgets: DEFAULT_BUDGETS, source: 'defaults', note: `${BUDGETS_FILE} is not valid JSON, so the defaults apply` };
  }
  const pos = (v) => Number.isFinite(v) && v > 0;
  const bad = (why) => ({ budgets: DEFAULT_BUDGETS, source: 'defaults', note: `${BUDGETS_FILE}: ${why}, so the defaults apply` });
  if (!j || typeof j !== 'object' || Array.isArray(j)) return bad('not an object');
  const b = { root: { ...DEFAULT_BUDGETS.root }, rules: { ...DEFAULT_BUDGETS.rules }, dueAt: DEFAULT_BUDGETS.dueAt };
  for (const [k, v] of Object.entries(j)) {
    if (k === 'about' || k === '$schema') continue;
    if (k === 'dueAt') {
      if (!(Number.isFinite(v) && v > 0 && v < 1)) return bad('dueAt must be a number between 0 and 1');
      b.dueAt = v;
    } else if (k === 'root' || k === 'rules') {
      if (!v || typeof v !== 'object' || Array.isArray(v)) return bad(`${k} must be an object`);
      for (const [kk, vv] of Object.entries(v)) {
        const allowed = k === 'root' ? ['lines', 'bytes'] : ['lines'];
        if (!allowed.includes(kk)) return bad(`${k}.${kk} is not a budget`);
        if (!pos(vv)) return bad(`${k}.${kk} must be a positive number`);
        b[k][kk] = vv;
      }
    } else return bad(`"${k}" is not a budget`);
  }
  return { budgets: b, source: BUDGETS_FILE, note: null };
}

// ---------- imports ----------

function importRefs(text) {
  const refs = [];
  let fence = false;
  for (const line of text.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) { fence = !fence; continue; }
    if (fence) continue;
    const bare = line.replace(/`[^`]*`/g, ' ');
    for (const m of bare.matchAll(/(?:^|\s)@((?:~\/|\.{1,2}\/|\/)?[^\s`'"()<>,;]+)/g)) {
      refs.push(m[1].replace(/[.:]+$/, ''));
    }
  }
  return refs;
}

// ---------- trackers ----------

export function readTracker(text) {
  const lines = text.split('\n');
  const rows = lines.filter((l) => /^\|/.test(l));
  const count = (re) => rows.filter((l) => re.test(l)).length;
  const pending = count(/⬜|🟡/u), done = count(/✅/u), blocked = count(/⛔/u);
  let numField = 1;
  const header = rows[0];
  if (header) {
    const cells = header.split('|');
    const i = cells.findIndex((c, k) => k > 0 && ['#', 'No.', 'Nr'].includes(c.trim()));
    if (i > 0) numField = i;
  }
  const status = {};
  for (const r of rows) {
    const c = (r.split('|')[numField] || '').replace(/[*`_\s]/g, '');
    if (!/^\d+(\.\d+)?$/.test(c)) continue;
    const s = /⛔/u.test(r) ? 'blocked' : /⬜|🟡/u.test(r) ? 'pending' : /✅/u.test(r) ? 'done' : null;
    if (s) status[c] = s;
  }
  return { pending, done, blocked, finished: pending === 0 && blocked === 0 && done > 0, status };
}

// ---------- sections and citations ----------

function headings(lines) {
  const out = [];
  let fence = false;
  lines.forEach((l, i) => {
    if (/^\s*(```|~~~)/.test(l)) { fence = !fence; return; }
    if (fence) return;
    const m = l.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (m) out.push({ i, level: m[1].length, text: m[2] });
  });
  return out;
}
function span(lines, hs, h) {
  const next = hs.find((x) => x.i > h.i && x.level <= h.level);
  return [h.i, next ? next.i - 1 : lines.length - 1];
}
function findSection(lines, num) {
  const hs = headings(lines);
  const re = new RegExp(`^(?:§\\s*)?${num.replace(/\./g, '\\.')}(?:\\.|\\s|:|$)`);
  const h = hs.find((x) => re.test(x.text.replace(/^\*+/, '')));
  return h ? { hs, range: span(lines, hs, h) } : null;
}
function findWithin(lines, hs, range, test) {
  const h = hs.find((x) => x.i > range[0] && x.i <= range[1] && test(x.text));
  return h ? span(lines, hs, h) : null;
}
const addRange = (set, [a, b]) => { for (let i = a; i <= b; i++) set.add(i); };

function idsIn(s) {
  const ids = new Set();
  const rest = s.replace(/\b([DRQ])0*(\d+)\s+(?:to|through|–|-)\s+([DRQ])?0*(\d+)\b/g, (_, l, a, l2, b) => {
    for (let n = Number(a); n <= Number(b); n++) ids.add(`${l}${n}`);
    return ' ';
  });
  for (const m of rest.matchAll(/\b([DRQ])0*(\d+)\b/g)) ids.add(`${m[1]}${m[2]}`);
  return [...ids];
}

/** The "Read first" section of a prompt, as items: { text } (the item's lines, joined). */
export function readFirstItems(text) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => /^#{1,6}\s+.*read first/i.test(l));
  if (start < 0) return [];
  const items = [];
  for (let i = start + 1; i < lines.length; i++) {
    const l = lines[i];
    if (/^#{1,6}\s/.test(l)) break;
    if (/^(\d+[.)]|[-*])\s+/.test(l)) items.push([l.replace(/^(\d+[.)]|[-*])\s+/, '')]);
    else if (items.length && l.trim()) items[items.length - 1].push(l.trim().replace(/^(\d+[.)]|[-*])\s+/, ''));
  }
  return items.map((parts) => ({ text: parts.join('\n') }));
}

/** The parts a phrase before a path names: "sections 1, 3 and 4 of `x`", "Session 13's entry in `x`". */
function partsBefore(before, after) {
  const of = before.match(/(?:\bsections?|§)\s*((?:§?\s*\d+(?:\.\d+)*(?:\s*(?:,|and|&)\s*(?:and\s+)?)?)+)\s*(?:\([^()]*\)\s*)?of\s+$/i);
  if (of) {
    // A list right after another path starts with that path's own parts ("`a` §4, and §2 of `b`").
    const own = !before.slice(0, of.index).trim() && after ? of[1].slice(of[1].lastIndexOf('§')) : of[1];
    return { parts: [...own.matchAll(/\d+(?:\.\d+)*/g)].map((m) => ({ kind: 'section', section: m[0] })) };
  }
  const entry = before.match(/\bSession\s+(\d+)(?:['’]s)?\s+(?:entry|log|row|summary)\s+in\s+$/i);
  if (entry) return { parts: [{ kind: 'entry', session: Number(entry[1]) }] };
  return null;
}

/** Parse one Read-first item into { path, range, parts[] } citations. */
export function parseCitation(itemText, isListed) {
  const tokens = [...itemText.matchAll(/`([^`\n]+)`/g)].map((m) => m[1]);
  const cites = [];
  for (const tok of tokens) {
    if (/\s/.test(tok)) continue;
    const m = tok.match(/^(.+?)(?::(\d+)(?:-(\d+))?)?$/);
    const p = m[1].replace(/^\.\//, '');
    if (!/[./]/.test(p)) continue;
    const listed = isListed(p);
    if (listed === null) continue; // not a file at all
    cites.push({ path: p, tok, listed, lines: m[2] ? [Number(m[2]), Number(m[3] || m[2])] : null });
  }
  if (!cites.length) return [];
  // A phrase before a path names that path's parts. Parts named any other way belong to the first cited file,
  // and the other files are read whole.
  let from = 0;
  for (const c of cites) {
    const at = itemText.indexOf(`\`${c.tok}\``, from);
    const named = partsBefore(itemText.slice(from, at).replace(/\s+/g, ' '), from > 0);
    if (named) c.named = named.parts;
    from = at + c.tok.length + 2;
  }
  const first = cites[0];
  const after = itemText.slice(itemText.indexOf(`\`${first.tok}\``) + first.tok.length + 2)
    .replace(/§\s*\d+(?:\.\d+)*(?:\s*(?:,|and|&)\s*(?:and\s+)?\d+(?:\.\d+)*)*\s*of\s+(?=`)/gi, '');
  const parts = [];
  if (first.lines) parts.push({ kind: 'lines', from: first.lines[0], to: first.lines[1] });
  const segs = after.split(/\n|;/).flatMap((s) => s.split(/,\s*and\s+(?=§)|\s+and\s+(?=§)|,\s*(?=§)/));
  for (const seg of segs) {
    const lm = seg.match(/\blines?\s+(\d+)\s*[-–]\s*(\d+)/i);
    if (lm) parts.push({ kind: 'lines', from: Number(lm[1]), to: Number(lm[2]) });
    const sm = seg.match(/§\s*(\d+(?:\.\d+)*)(.*)$/);
    if (!sm) continue;
    const num = sm[1];
    const rest = sm[2];
    const ss = rest.match(/^\s*,?\s*Session\s+(\d+)\b/i);
    const ids = /^\s*:/.test(rest) ? idsIn(rest) : [];
    const q = rest.match(/"([^"]+)"|“([^”]+)”/);
    if (ids.length) parts.push({ kind: 'rows', section: num, ids });
    else if (ss) parts.push({ kind: 'session', section: num, session: Number(ss[1]) });
    else if (q) parts.push({ kind: 'titled', section: num, title: q[1] || q[2] });
    else parts.push({ kind: 'section', section: num });
  }
  return cites.map((c, i) => ({
    path: c.path, listed: c.listed,
    parts: [...(c.named || []), ...(i === 0 ? parts : (c.lines ? [{ kind: 'lines', from: c.lines[0], to: c.lines[1] }] : []))],
  }));
}

/** Lines (0-based) of a file that a citation's parts select, with how each resolved. */
function selectLines(text, cite, rowsByFile) {
  const lines = text.split('\n');
  if (text.endsWith('\n')) lines.pop();
  const set = new Set();
  const how = [];
  if (!cite.parts.length) { addRange(set, [0, lines.length - 1]); how.push('whole'); return { lines, set, how }; }
  for (const p of cite.parts) {
    if (p.kind === 'lines') { addRange(set, [Math.max(0, p.from - 1), Math.min(lines.length - 1, p.to - 1)]); how.push(`lines ${p.from}-${p.to}`); continue; }
    if (p.kind === 'entry') {
      const r = findWithin(lines, headings(lines), [-1, lines.length - 1], (t) => new RegExp(`\\bSession\\s+${p.session}\\b`, 'i').test(t));
      addRange(set, r || [0, lines.length - 1]);
      how.push(r ? `Session ${p.session}` : `Session ${p.session} not found: whole file`);
      continue;
    }
    const sec = findSection(lines, p.section);
    if (!sec) { addRange(set, [0, lines.length - 1]); how.push(`§${p.section} not found: whole file`); continue; }
    if (p.kind === 'section') { addRange(set, sec.range); how.push(`§${p.section}`); continue; }
    if (p.kind === 'session') {
      const r = findWithin(lines, sec.hs, sec.range, (t) => new RegExp(`\\bSession\\s+${p.session}\\b`, 'i').test(t));
      addRange(set, r || sec.range);
      how.push(r ? `§${p.section} Session ${p.session}` : `§${p.section} (Session ${p.session} not found)`);
      continue;
    }
    if (p.kind === 'titled') {
      const r = findWithin(lines, sec.hs, sec.range, (t) => t.toLowerCase().includes(p.title.toLowerCase()));
      addRange(set, r || sec.range);
      how.push(r ? `§${p.section} "${p.title}"` : `§${p.section} (all of it, for "${p.title}")`);
      continue;
    }
    if (p.kind === 'rows') {
      const rows = (rowsByFile.get(cite.path) || []).filter((r) => p.ids.includes(`${r.letter}${r.number}`));
      if (!rows.length) { addRange(set, sec.range); how.push(`§${p.section} (rows not found: all of it)`); continue; }
      for (const r of rows) set.add(r.line - 1);
      how.push(`§${p.section}: ${rows.length} of ${p.ids.length} rows`);
    }
  }
  return { lines, set, how };
}

// ---------- the measure ----------

export function encodeProject(root) {
  return root.replace(/[^A-Za-z0-9]/g, '-');
}

function runDecisions(root) {
  const cli = path.join(path.dirname(fileURLToPath(import.meta.url)), 'decisions.mjs');
  const r = spawnSync(process.execPath, [cli, '--check', '--json'], { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  try {
    return JSON.parse(r.stdout);
  } catch {
    return null;
  }
}

export function measure({ root, home = os.homedir() }) {
  const files = listFiles(root);
  const listed = new Set(files);
  const notes = [];
  const { budgets, source: budgetSource, note } = readBudgets(root, listed);
  if (note) notes.push(note);

  // --- start, the project ---
  const start = [];
  const notRead = [];
  const seen = new Set();
  const addStart = (rel, kind, from = null) => {
    if (seen.has(rel)) return;
    seen.add(rel);
    const text = read(path.join(root, rel));
    start.push({ file: rel, kind, from, ...stats(text) });
    return text;
  };
  const fileRoot = listed.has('CLAUDE.md') ? 'CLAUDE.md' : null;
  for (const [rel, kind] of [['CLAUDE.md', 'root'], ['.claude/CLAUDE.md', 'project'], ['CLAUDE.local.md', 'local']]) {
    if (listed.has(rel)) addStart(rel, kind);
    else if (fs.existsSync(path.join(root, rel))) notRead.push({ file: rel, why: 'not listed by git (ignored)' });
  }
  const rules = [];
  for (const f of files.filter((x) => /^\.claude\/rules\/.+\.md$/.test(x))) {
    const text = read(path.join(root, f));
    const fm = frontmatter(text);
    const onDemand = fm.ok && fm.paths && fm.paths.length > 0;
    const r = { file: f, ...stats(text), parses: fm.ok, problem: fm.problem, paths: fm.ok ? fm.paths : null, loads: onDemand ? 'on demand' : 'start' };
    rules.push(r);
    if (!onDemand) addStart(f, fm.ok ? 'rules' : 'rules (frontmatter does not parse)');
  }
  // @ imports, from the project's start files, up to IMPORT_HOPS hops
  const imports = [];
  let frontier = start.map((s) => s.file);
  for (let hop = 1; hop <= IMPORT_HOPS && frontier.length; hop++) {
    const next = [];
    for (const from of frontier) {
      const text = read(path.join(root, from));
      for (const ref of importRefs(text)) {
        let abs;
        if (ref.startsWith('~/')) abs = path.join(home, ref.slice(2));
        else if (path.isAbsolute(ref)) abs = ref;
        else abs = path.resolve(root, path.dirname(from), ref);
        const rel = toPosix(path.relative(root, abs));
        const inside = !rel.startsWith('..') && !path.isAbsolute(rel);
        if (inside) {
          if (!listed.has(rel)) {
            if (fs.existsSync(abs)) notRead.push({ file: rel, why: `imported by ${from}, not listed by git` });
            continue;
          }
          if (seen.has(rel)) continue;
          addStart(rel, 'import', from);
          imports.push({ file: rel, from, hop });
          next.push(rel);
        } else if (isFile(abs) && !seen.has(abs)) {
          seen.add(abs);
          const t = read(abs);
          imports.push({ file: abs, from, hop, outside: true, ...stats(t) });
        }
      }
    }
    frontier = next;
  }
  // folders above the project
  const parents = [];
  for (let d = path.dirname(root); ; d = path.dirname(d)) {
    for (const name of ['CLAUDE.md', 'CLAUDE.local.md']) {
      const abs = path.join(d, name);
      if (isFile(abs) && abs !== path.join(home, '.claude', 'CLAUDE.md')) parents.push({ file: abs, ...stats(read(abs)) });
    }
    if (d === path.dirname(d)) break;
  }
  // --- start, the user's own (read only) ---
  const user = [];
  const uClaude = path.join(home, '.claude', 'CLAUDE.md');
  if (isFile(uClaude)) user.push({ file: '~/.claude/CLAUDE.md', kind: 'user', ...stats(read(uClaude)) });
  const uRules = path.join(home, '.claude', 'rules');
  if (fs.existsSync(uRules)) {
    for (const f of fs.readdirSync(uRules, { recursive: true }).map(String).filter((x) => x.endsWith('.md')).sort()) {
      const abs = path.join(uRules, f);
      if (!isFile(abs)) continue;
      const text = read(abs);
      const fm = frontmatter(text);
      const onDemand = fm.ok && fm.paths && fm.paths.length > 0;
      user.push({ file: `~/.claude/rules/${toPosix(f)}`, kind: onDemand ? 'user rules (on demand)' : 'user rules', paths: onDemand ? fm.paths : null, ...stats(text) });
    }
  }
  const mem = path.join(home, '.claude', 'projects', encodeProject(root), 'memory', 'MEMORY.md');
  if (isFile(mem)) {
    let t = read(mem).split('\n').slice(0, MEMORY_LIMITS.lines).join('\n');
    if (Buffer.byteLength(t) > MEMORY_LIMITS.bytes) t = Buffer.from(t).subarray(0, MEMORY_LIMITS.bytes).toString('utf8');
    user.push({ file: `~/.claude/projects/${encodeProject(root)}/memory/MEMORY.md`, kind: 'memory (the part that loads)', ...stats(t) });
  }

  // --- on demand ---
  const onDemand = [
    ...rules.filter((r) => r.loads === 'on demand').map((r) => ({ file: r.file, kind: 'rules', globs: r.paths, lines: r.lines, bytes: r.bytes, words: r.words })),
    ...files.filter((f) => /\/CLAUDE(\.local)?\.md$/.test(f) && !f.startsWith('.claude/')).map((f) => {
      const s = stats(read(path.join(root, f)));
      return { file: f, kind: 'subfolder', globs: [`${path.posix.dirname(f)}/**`], ...s };
    }),
  ];

  const sum = (arr) => arr.reduce((a, x) => ({ lines: a.lines + x.lines, bytes: a.bytes + x.bytes, words: a.words + x.words }), { lines: 0, bytes: 0, words: 0 });
  const startTotal = sum([...start, ...parents, ...imports.filter((i) => i.outside)]);

  // --- roadmaps ---
  const roadmapDirs = [...new Set(files.map((f) => f.match(/^\.planning\/([^/]+)\/TRACKER\.md$/)).filter(Boolean).map((m) => m[1]))]
    .filter((s) => s !== 'archive' && s !== 'sessions').sort();
  const roadmaps = roadmapDirs.map((slug) => {
    const t = readTracker(read(path.join(root, `.planning/${slug}/TRACKER.md`)));
    return { slug, pending: t.pending, done: t.done, blocked: t.blocked, finished: t.finished, status: t.status };
  });
  const finished = roadmaps.filter((r) => r.finished).map((r) => r.slug);
  const archived = [...new Set(files.map((f) => f.match(/^\.planning\/archive\/([^/]+)\//)).filter(Boolean).map((m) => m[1]))].sort();
  const liveSlugs = new Set(files.map((f) => f.match(/^\.planning\/([^/]+)\//)).filter(Boolean).map((m) => m[1]));

  // --- decisions ---
  const dj = runDecisions(root);
  const decisions = dj
    ? {
        counts: dj.counts,
        problems: dj.problems,
        register: { ...dj.register, state: !dj.register.exists ? 'none' : dj.register.current ? 'current' : 'stale' },
        next: dj.next,
      }
    : { counts: null, problems: [], register: { state: 'unknown' }, next: null, error: 'decisions.mjs gave no JSON' };
  if (!dj) notes.push('decisions.mjs gave no JSON, so the register was not checked');
  const rowsByFile = new Map();
  for (const r of dj?.rows || []) {
    if (!rowsByFile.has(r.file)) rowsByFile.set(r.file, []);
    rowsByFile.get(r.file).push(r);
  }

  // --- live prompts, and the words each makes a session read ---
  const isListed = (p) => {
    if (listed.has(p)) return true;
    const abs = path.join(root, p);
    if (fs.existsSync(abs)) return isFile(abs) ? false : null;
    return null;
  };
  const startSet = new Set(start.map((s) => s.file));
  const prompts = [];
  for (const r of roadmaps.filter((x) => !x.finished)) {
    for (const f of files.filter((x) => x.startsWith(`.planning/${r.slug}/prompts/`) && /\/session-\d+(\.\d+)?\.md$/.test(x))) {
      const n = f.match(/session-(\d+(?:\.\d+)?)\.md$/)[1];
      const st = r.status[n] || null;
      if (st === 'done') continue;
      const text = read(path.join(root, f));
      const cites = readFirstItems(text).flatMap((it) => parseCitation(it.text, isListed));
      const byFile = new Map();
      const cited = [];
      for (const c of cites) {
        if (!c.listed) { cited.push({ path: c.path, read: false, why: 'not listed by git', words: 0 }); continue; }
        if (startSet.has(c.path)) { cited.push({ path: c.path, read: false, why: 'loaded at start', words: 0 }); continue; }
        const content = read(path.join(root, c.path));
        const sel = selectLines(content, c, rowsByFile);
        if (!byFile.has(c.path)) byFile.set(c.path, { lines: sel.lines, set: new Set(), how: [] });
        const b = byFile.get(c.path);
        sel.set.forEach((i) => b.set.add(i));
        b.how.push(...sel.how);
      }
      for (const [p, b] of byFile) {
        const t = [...b.set].sort((x, y) => x - y).map((i) => b.lines[i]).join('\n');
        cited.push({ path: p, read: true, parts: b.how, lines: b.set.size, words: words(t).length });
      }
      const promptWords = words(text).length;
      const citedWords = cited.reduce((a, c) => a + c.words, 0);
      prompts.push({ file: f, roadmap: r.slug, session: n, status: st || 'no row', promptWords, cited, citedWords, startWords: startTotal.words, total: promptWords + citedWords + startTotal.words });
    }
  }

  // --- story lines ---
  const storyFiles = [...(fileRoot ? [fileRoot] : []), ...rules.map((r) => r.file)];
  const stories = [];
  const res = STORY_PATTERNS.map((p) => ({ name: p.name, re: new RegExp(p.source, p.flags) }));
  for (const f of storyFiles) {
    read(path.join(root, f)).split('\n').forEach((l, i) => {
      const hit = res.find((p) => p.re.test(l));
      if (hit) stories.push({ file: f, line: i + 1, pattern: hit.name });
    });
  }

  // --- live paths into archived roadmaps ---
  const livePaths = [];
  const scopeMentions = [];
  const gone = archived.filter((s) => !liveSlugs.has(s));
  if (gone.length) {
    const re = new RegExp(`(?<![\\w/])\\.planning/(${gone.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})/`, 'g');
    for (const f of files.filter((x) => !x.startsWith('.planning/archive/'))) {
      const abs = path.join(root, f);
      let buf;
      try { if (fs.statSync(abs).size > 4 * 1024 * 1024) continue; buf = fs.readFileSync(abs); } catch { continue; }
      if (buf.includes(0)) continue;
      buf.toString('utf8').split('\n').forEach((l, i) => {
        for (const m of l.matchAll(re)) {
          const rest = l.slice(m.index + m[0].length);
          (/^(?:[\w*~-]|\.[\w./*])/.test(rest) ? livePaths : scopeMentions).push({ file: f, line: i + 1, roadmap: m[1] });
        }
      });
    }
  }

  // --- the verdict ---
  const rootStats = fileRoot ? start.find((s) => s.file === fileRoot) : null;
  const needed = [], due = [];
  const pct = Math.round(budgets.dueAt * 100);
  const judge = (label, value, max, unit) => {
    if (value > max) needed.push(`${label} ${value} ${unit}, over ${max}`);
    else if (value >= Math.ceil(max * budgets.dueAt)) due.push(`${label} ${value} ${unit}, at ${pct}% of ${max}`);
  };
  if (rootStats) {
    judge('root', rootStats.lines, budgets.root.lines, 'lines');
    judge('root', rootStats.bytes, budgets.root.bytes, 'bytes');
  }
  for (const r of rules) judge(r.file, r.lines, budgets.rules.lines, 'lines');
  if (finished.length) due.push(`${finished.length} finished roadmap${finished.length === 1 ? '' : 's'} not archived (${finished.join(', ')})`);
  if (decisions.register.state === 'stale') due.push('the register is stale');
  if (livePaths.length) due.push(`${livePaths.length} live path${livePaths.length === 1 ? '' : 's'} into archived roadmaps (${[...new Set(livePaths.map((p) => p.roadmap))].join(', ')})`);
  const verdict = needed.length ? 'needed' : due.length ? 'due' : 'lean';

  return {
    root,
    budgets: { ...budgets, source: budgetSource },
    notes,
    start: { project: start, parents, outsideImports: imports.filter((i) => i.outside), total: startTotal, notRead },
    user,
    onDemand,
    rules,
    imports,
    prompts,
    roadmaps: roadmaps.map(({ status, ...r }) => r),
    finished,
    archived,
    decisions,
    stories: { patterns: STORY_PATTERNS.map((p) => `/${p.source}/${p.flags}`), count: stories.length, lines: stories },
    livePaths,
    scopeMentions,
    verdict,
    reasons: [...needed, ...due],
  };
}

// ---------- output ----------

export function brief(m) {
  const parts = [];
  const rootS = m.start.project.find((s) => s.kind === 'root');
  if (rootS) {
    let s = `root ${rootS.lines}/${m.budgets.root.lines} lines`;
    if (rootS.bytes >= Math.ceil(m.budgets.root.bytes * m.budgets.dueAt)) s += `, ${rootS.bytes}/${m.budgets.root.bytes} bytes`;
    parts.push(s);
  } else parts.push('no root CLAUDE.md');
  if (m.rules.length) {
    const big = m.rules.reduce((a, r) => (r.lines > a.lines ? r : a));
    parts.push(`rules ${m.rules.length} file${m.rules.length === 1 ? '' : 's'}, largest ${big.lines}/${m.budgets.rules.lines}`);
  } else parts.push('no rules files');
  if (m.finished.length) parts.push(`${m.finished.length} finished roadmap${m.finished.length === 1 ? '' : 's'} waiting (${m.finished.join(', ')})`);
  if (m.livePaths.length) parts.push(`${m.livePaths.length} live path${m.livePaths.length === 1 ? '' : 's'} into archived roadmaps`);
  const reg = m.decisions.register.state;
  parts.push(reg === 'none' ? 'no register' : `register ${reg}`);
  if (m.budgets.source === 'defaults' && m.notes.some((n) => n.startsWith(BUDGETS_FILE))) parts.push('budgets: the defaults (budgets file unreadable)');
  return `context: ${m.verdict} — ${parts.join(' · ')}`.replace(/\?/g, '');
}

const fig = (s) => `${s.lines} lines, ${s.bytes} bytes, ${s.words} words`;

export function report(m) {
  const out = [];
  out.push(`verdict: ${m.verdict}`);
  for (const r of m.reasons) out.push(`  reason: ${r}`);
  for (const n of m.notes) out.push(`note: ${n}`);
  out.push(`budgets (${m.budgets.source}): root ${m.budgets.root.lines} lines and ${m.budgets.root.bytes} bytes; a rules file ${m.budgets.rules.lines} lines; due at ${Math.round(m.budgets.dueAt * 100)}%`);
  for (const s of m.start.project) out.push(`start: ${s.file} (${s.kind}${s.from ? `, from ${s.from}` : ''}): ${fig(s)}`);
  for (const s of m.start.parents) out.push(`start: ${s.file} (a folder above): ${fig(s)}`);
  for (const s of m.start.outsideImports) out.push(`start: ${s.file} (import from ${s.from}): ${fig(s)}`);
  out.push(`start, in all: ${fig(m.start.total)}`);
  for (const s of m.start.notRead) out.push(`not read: ${s.file} (${s.why})`);
  for (const s of m.user) out.push(`user: ${s.file} (${s.kind}): ${fig(s)}`);
  for (const s of m.onDemand) out.push(`on demand: ${s.file} (${s.globs.join(', ')}): ${fig(s)}`);
  for (const r of m.rules.filter((x) => !x.parses)) out.push(`rules: ${r.file} frontmatter does not parse (${r.problem}), so it loads at start`);
  for (const p of m.prompts) out.push(`prompt: ${p.file} (${p.status}): ${p.total} words before it starts (prompt ${p.promptWords}, cited ${p.citedWords}, start ${p.startWords})`);
  for (const r of m.roadmaps) out.push(`roadmap: ${r.slug}: ${r.done} done, ${r.pending} pending, ${r.blocked} blocked${r.finished ? ' (finished, not archived)' : ''}`);
  const d = m.decisions;
  if (d.counts) out.push(`decisions: ${d.counts.D} D, ${d.counts.R} R, ${d.counts.Q} Q (${d.counts.legacy} legacy); register ${d.register.state}; ${d.problems.length} problem${d.problems.length === 1 ? '' : 's'}`);
  out.push(`story lines: ${m.stories.count}`);
  for (const s of m.stories.lines) out.push(`  story: ${s.file}:${s.line}`);
  for (const p of m.livePaths) out.push(`live path into archived ${p.roadmap}: ${p.file}:${p.line}`);
  for (const p of m.scopeMentions) out.push(`scope mention of archived ${p.roadmap} (not counted): ${p.file}:${p.line}`);
  return out.join('\n') + '\n';
}

export function main(argv, { cwd = process.cwd(), home = os.homedir(), stdout = (s) => process.stdout.write(s), stderr = (s) => process.stderr.write(s) } = {}) {
  let mode = 'report';
  for (const a of argv) {
    if (a === '--help' || a === '-h') mode = 'help';
    else if (a === '--json' || a === '--brief') {
      if (mode !== 'report' && mode !== 'help') { stderr('measure.mjs: give one of --json and --brief\n'); return 2; }
      if (mode !== 'help') mode = a.slice(2);
    } else { stderr(`measure.mjs: unknown argument: ${a}\n${HELP.split('\n')[0]}\n`); return 2; }
  }
  if (mode === 'help') { stdout(HELP); return 0; }
  const root = gitRoot(cwd);
  if (!root) { stderr('measure.mjs: not in a git repository, so it cannot list what to measure\n'); return 2; }
  const m = measure({ root, home });
  if (mode === 'json') { stdout(JSON.stringify(m, null, 2) + '\n'); return 0; }
  stdout(mode === 'brief' ? brief(m) + '\n' : report(m));
  return m.verdict === 'lean' ? 0 : 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
