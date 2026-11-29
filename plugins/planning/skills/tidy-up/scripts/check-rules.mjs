#!/usr/bin/env node
// check-rules.mjs, from the planning plugin 1.9.0 (/tidy-up). It checks a project's root CLAUDE.md and its
// .claude/rules/ files: their budgets, their frontmatter (with a strict parser of its own), that every glob
// matches a tracked file, their opening lines, and the labels of the parts that came from other areas.
// Self-contained (Node built-ins only, Node 20 or later), so a project can keep a copy. It reads only what
// `git ls-files` lists, and edits nothing. One "check-rules:" line per failure, never a file's contents.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULTS = Object.freeze({ root: Object.freeze({ lines: 250, bytes: 20480 }), rules: Object.freeze({ lines: 320 }) });
export const BUDGETS_FILE = '.claude/budgets.json';
export const RULES_DIR = '.claude/rules';
export const OTHER_HEADING = '## From the other areas';

export const HELP = `usage: check-rules.mjs [--root <file>]

Checks, from the top of the git repository it runs in:
  - the root (default CLAUDE.md) is within its budget: ${DEFAULTS.root.lines} lines and ${DEFAULTS.root.bytes} bytes;
  - every .claude/rules/**/*.md git lists is within its budget (${DEFAULTS.rules.lines} lines), and the root names it
    as \`.claude/rules/<file>\`, in backticks;
  - each rules file's frontmatter: a "paths:" key and nothing else, as a YAML block list (items quoted with
    "" or '', or plain), a flow list ["a", "b"], or a comma-separated string; brace globs are allowed. A block
    that will not parse is a failure: Claude Code would load that file in every session;
  - every glob, its braces expanded, matches at least one file git lists;
  - each rules file then opens with "# Title", a blank line, two lines of scope (not a heading, a list item or
    a code fence), and a blank line;
  - every part under "${OTHER_HEADING}" (in the root or a rules file) reads
    "- **<rule name>** (from <root|area>): …", and that place holds a rule of that name.
Budgets come from ${BUDGETS_FILE} ({ "root": { "lines", "bytes" }, "rules": { "lines" } }, any part optional)
when git lists it; otherwise the defaults apply.
Exit 0 when clean; 1 with one "check-rules:" line per failure; 2 on a usage error.
`;

// ---------- frontmatter: a strict parser ----------

const PLAIN_BAD_START = /^[-?:,[\]{}#&*!|>'"%@`]/;

/** One scalar: { value } or { problem }. flow: inside [ ], where , [ ] { } may not appear unquoted. */
export function scalar(raw, { flow = false } = {}) {
  const s = raw.trim();
  if (!s) return { problem: 'an empty value' };
  if (s[0] === '"') {
    const m = s.match(/^"((?:[^"\\]|\\.)*)"$/);
    if (!m) return { problem: 'an unclosed or broken "quote"' };
    try { return { value: JSON.parse(`"${m[1]}"`) }; } catch { return { problem: 'a bad escape in a "quoted" value' }; }
  }
  if (s[0] === "'") {
    const m = s.match(/^'((?:[^']|'')*)'$/);
    if (!m) return { problem: "an unclosed or broken 'quote'" };
    return { value: m[1].replace(/''/g, "'") };
  }
  if (PLAIN_BAD_START.test(s)) return { problem: `an unquoted value starting with "${s[0]}" (quote it)` };
  if (/:\s|:$/.test(s)) return { problem: 'an unquoted value holding ": " (quote it)' };
  if (/\s#/.test(s)) return { problem: 'an unquoted value holding " #" (quote it)' };
  if (flow && /[,[\]{}]/.test(s)) return { problem: 'an unquoted value in a [ ] list holding , [ ] { } (quote it)' };
  return { value: s };
}

/** Split on commas outside braces, brackets and quotes. */
function splitCommas(s) {
  const out = [];
  let cur = '';
  let depth = 0;
  let q = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      cur += c;
      if (c === '\\' && q === '"' && i + 1 < s.length) cur += s[++i];
      else if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if (c === '{' || c === '[') depth++;
    if (c === '}' || c === ']') depth--;
    if (c === ',' && depth === 0) { out.push(cur); cur = ''; continue; }
    cur += c;
  }
  out.push(cur);
  return out;
}

/** { has, ok, problem, paths, end } — end is the index of the closing --- line. */
export function parseFrontmatter(text) {
  const lines = text.split('\n').map((l) => l.replace(/\r$/, ''));
  if (lines[0] !== '---') return { has: false, ok: false, problem: 'no frontmatter (it needs paths:, or the file loads in every session)', paths: null, end: -1 };
  const end = lines.findIndex((l, i) => i > 0 && l === '---');
  if (end < 0) return { has: true, ok: false, problem: 'the frontmatter has no closing ---', paths: null, end: -1 };
  let paths = null;
  let inList = false;
  for (let i = 1; i < end; i++) {
    const l = lines[i];
    const at = `frontmatter line ${i + 1}`;
    if (/\t/.test(l)) return { has: true, ok: false, problem: `${at}: a tab`, paths: null, end };
    if (!l.trim() || /^\s*#/.test(l)) continue;
    const key = l.match(/^([^\s:#][^:]*):(?:\s+(.*?))?\s*$/);
    if (key && !/^\s/.test(l) && !/^-(\s|$)/.test(l)) {
      if (key[1] !== 'paths') return { has: true, ok: false, problem: `${at}: the key "${key[1]}" (only paths: is allowed)`, paths: null, end };
      if (paths) return { has: true, ok: false, problem: `${at}: paths: twice`, paths: null, end };
      const v = (key[2] || '').replace(/\s+#.*$/, '');
      if (!v) { paths = []; inList = true; continue; }
      inList = false;
      if (v.startsWith('[')) {
        if (!v.endsWith(']')) return { has: true, ok: false, problem: `${at}: an unclosed [`, paths: null, end };
        paths = [];
        const inner = v.slice(1, -1).trim();
        if (!inner) return { has: true, ok: false, problem: `${at}: an empty [ ] list`, paths: null, end };
        for (const item of splitCommas(inner)) {
          const r = scalar(item, { flow: true });
          if (r.problem) return { has: true, ok: false, problem: `${at}: ${r.problem}`, paths: null, end };
          paths.push(r.value);
        }
        continue;
      }
      const r = scalar(v);
      if (r.problem) return { has: true, ok: false, problem: `${at}: ${r.problem}`, paths: null, end };
      paths = splitCommas(r.value).map((p) => p.trim()).filter(Boolean);
      continue;
    }
    const item = l.match(/^(\s*)-(?:\s+(.*?))?\s*$/);
    if (item && inList) {
      const r = scalar(item[2] || '');
      if (r.problem) return { has: true, ok: false, problem: `${at}: ${r.problem}`, paths: null, end };
      paths.push(r.value);
      continue;
    }
    return { has: true, ok: false, problem: `${at}: not "paths:" or a list item under it`, paths: null, end };
  }
  if (!paths) return { has: true, ok: false, problem: 'the frontmatter has no paths:', paths: null, end };
  if (!paths.length) return { has: true, ok: false, problem: 'paths: names no glob', paths: null, end };
  return { has: true, ok: true, problem: null, paths, end };
}

// ---------- globs ----------

/** Expand braces: "src/{a,b}/*.{ts,tsx}" → four globs. Nested braces too; "{x}" with no comma stays. */
export function expandBraces(glob) {
  let depth = 0;
  let open = -1;
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '\\') { i++; continue; }
    if (c === '{') { if (depth++ === 0) open = i; }
    else if (c === '}' && depth > 0 && --depth === 0) {
      const inner = glob.slice(open + 1, i);
      const parts = [];
      let d = 0;
      let cur = '';
      for (let j = 0; j < inner.length; j++) {
        const ch = inner[j];
        if (ch === '{') d++;
        if (ch === '}') d--;
        if (ch === ',' && d === 0) { parts.push(cur); cur = ''; continue; }
        cur += ch;
      }
      parts.push(cur);
      if (parts.length < 2) continue;
      const head = glob.slice(0, open);
      const tail = glob.slice(i + 1);
      return parts.flatMap((p) => expandBraces(head + p + tail));
    }
  }
  return [glob];
}

/** A glob (braces already expanded) as a RegExp: ** spans folders, * and ? stay within one, [..] a class. */
export function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') {
        const before = i === 0 || glob[i - 1] === '/';
        let j = i + 2;
        if (before && glob[j] === '/') { re += '(?:[^/]+/)*'; i = j; continue; }
        if (before && j === glob.length) { re += '.*'; i = j - 1; continue; }
        re += '[^/]*';
        i++;
        continue;
      }
      re += '[^/]*';
    } else if (c === '?') re += '[^/]';
    else if (c === '[') {
      const close = glob.indexOf(']', i + 2);
      if (close < 0) { re += '\\['; continue; }
      let body = glob.slice(i + 1, close);
      if (body[0] === '!') body = `^${body.slice(1)}`;
      re += `[${body.replace(/\\/g, '\\\\')}]`;
      i = close;
    } else if (c === '\\' && i + 1 < glob.length) {
      re += glob[++i].replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
    } else re += c.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

export function ownMatch(file, glob) {
  return globToRegExp(glob).test(file);
}

/** Does any listed file match the glob? path.matchesGlob where Node has it; otherwise our own matcher. */
export function matchesAny(glob, files, { useOwn = typeof path.matchesGlob !== 'function' } = {}) {
  const globs = expandBraces(glob);
  return files.some((f) => globs.some((g) => (useOwn ? ownMatch(f, g) : path.matchesGlob(f, g))));
}

// ---------- the checks ----------

function countLines(text) {
  if (!text) return 0;
  const n = text.split('\n').length;
  return text.endsWith('\n') ? n - 1 : n;
}

/** The budgets, read as measure.mjs reads them (a copy, so this file stands alone): any fault means the defaults. */
export function readBudgets(root, listed) {
  const defaults = () => ({ root: { ...DEFAULTS.root }, rules: { ...DEFAULTS.rules } });
  const bad = (why) => ({ budgets: defaults(), note: `${BUDGETS_FILE}: ${why}, so the defaults apply` });
  if (!listed.has(BUDGETS_FILE)) return { budgets: defaults(), note: null };
  let j;
  try { j = JSON.parse(fs.readFileSync(path.join(root, BUDGETS_FILE), 'utf8')); } catch { return bad('not valid JSON'); }
  if (!j || typeof j !== 'object' || Array.isArray(j)) return bad('not an object');
  const b = defaults();
  for (const [k, v] of Object.entries(j)) {
    if (k === 'about' || k === '$schema') continue;
    if (k === 'dueAt') {
      if (!(Number.isFinite(v) && v > 0 && v < 1)) return bad('dueAt must be a number between 0 and 1');
      continue;
    }
    if (k !== 'root' && k !== 'rules') return bad(`"${k}" is not a budget`);
    if (!v || typeof v !== 'object' || Array.isArray(v)) return bad(`${k} must be an object`);
    for (const [kk, vv] of Object.entries(v)) {
      if (!(k === 'root' ? ['lines', 'bytes'] : ['lines']).includes(kk)) return bad(`${k}.${kk} is not a budget`);
      if (!(Number.isFinite(vv) && vv > 0)) return bad(`${k}.${kk} must be a positive number`);
      b[k][kk] = vv;
    }
  }
  return { budgets: b, note: null };
}

const isProse = (l) => l.trim() && !/^\s*(#|[-*+]\s|\d+[.)]\s|```|~~~|<!--)/.test(l);

/** The opening after the frontmatter: # Title, blank, two lines of scope, blank. */
export function openingProblem(lines, from) {
  let i = from;
  while (i < lines.length && !lines[i].trim()) i++;
  if (!/^# \S/.test(lines[i] || '')) return 'no "# Title" after the frontmatter';
  if ((lines[i + 1] ?? '').trim()) return 'no blank line after the title';
  if (!isProse(lines[i + 2] ?? '') || !isProse(lines[i + 3] ?? '')) return 'no two lines of scope after the title';
  if ((lines[i + 4] ?? '').trim()) return 'more than two lines of scope, or no blank line after them';
  return null;
}

/** The names of a file's rules: the bold titles of its top-level items. */
export function ruleNames(text) {
  const out = new Set();
  for (const l of text.split('\n')) {
    const m = l.match(/^[-*+] \*\*([^*\n]+?)\*\*/);
    if (m) out.add(m[1].replace(/[\s.:]+$/, ''));
  }
  return out;
}

/** The parts under "From the other areas": [{ line, label | null, name, from }]. */
export function otherParts(text) {
  const lines = text.split('\n');
  const out = [];
  let inside = false;
  lines.forEach((l, i) => {
    if (/^#{1,6}\s/.test(l)) { inside = l.trim() === OTHER_HEADING; return; }
    if (!inside || !/^[-*+]\s/.test(l)) return;
    const m = l.match(/^[-*+] \*\*([^*\n]+?)\*\* \(from ([a-z0-9][a-z0-9-]*)\): \S/);
    out.push(m ? { line: i + 1, name: m[1], from: m[2] } : { line: i + 1, name: null, from: null });
  });
  return out;
}

export function check({ root: top, rootFile = 'CLAUDE.md', files }) {
  const findings = [];
  const listed = new Set(files);
  const { budgets, note } = readBudgets(top, listed);
  const read = (f) => fs.readFileSync(path.join(top, f), 'utf8');
  if (!listed.has(rootFile)) {
    findings.push(`${rootFile}: not found among the files git lists`);
    return { findings, note, rulesFiles: [] };
  }
  const rootText = read(rootFile);
  const rl = countLines(rootText);
  const rb = Buffer.byteLength(rootText);
  if (rl > budgets.root.lines) findings.push(`${rootFile}: ${rl} lines, over its budget of ${budgets.root.lines}`);
  if (rb > budgets.root.bytes) findings.push(`${rootFile}: ${rb} bytes, over its budget of ${budgets.root.bytes}`);

  const rulesFiles = files.filter((f) => f.startsWith(`${RULES_DIR}/`) && f.endsWith('.md')).sort();
  if (!rulesFiles.length) findings.push(`${RULES_DIR}/: no rules files`);
  const texts = new Map([[rootFile, rootText]]);
  for (const f of rulesFiles) {
    const text = read(f);
    texts.set(f, text);
    const n = countLines(text);
    if (n > budgets.rules.lines) findings.push(`${f}: ${n} lines, over its budget of ${budgets.rules.lines}`);
    if (!rootText.includes(`\`${f}\``)) findings.push(`${f}: the root does not name it as \`${f}\``);
    const fm = parseFrontmatter(text);
    if (!fm.ok) { findings.push(`${f}: ${fm.problem}`); continue; }
    for (const g of fm.paths) {
      if (!matchesAny(g, files)) findings.push(`${f}: the glob "${g}" matches no file git lists`);
    }
    const op = openingProblem(text.split('\n'), fm.end + 1);
    if (op) findings.push(`${f}: ${op}`);
  }
  const namesOf = new Map();
  const placeFile = (place) => (place === 'root' ? rootFile : `${RULES_DIR}/${place}.md`);
  for (const [f, text] of texts) {
    for (const p of otherParts(text)) {
      if (!p.name) { findings.push(`${f}:${p.line}: a part under "${OTHER_HEADING}" without a "**<rule name>** (from <place>):" label`); continue; }
      const src = placeFile(p.from);
      if (!texts.has(src)) { findings.push(`${f}:${p.line}: "${p.name}" is labelled from ${p.from}, and there is no ${src}`); continue; }
      if (!namesOf.has(src)) namesOf.set(src, ruleNames(texts.get(src)));
      const want = p.name.replace(/…$/, '');
      const found = p.name.endsWith('…')
        ? texts.get(src).split('\n').some((l) => l.replace(/^[-*+]\s+/, '').replace(/\*/g, '').startsWith(want))
        : namesOf.get(src).has(p.name);
      if (!found) findings.push(`${f}:${p.line}: "${p.name}" is labelled from ${p.from}, and ${src} has no rule of that name`);
    }
  }
  return { findings, note, rulesFiles };
}

// ---------- the command line ----------

function gitTop(cwd) {
  try {
    return execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

export function listFiles(top) {
  const out = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: top, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  return [...new Set(out.split('\n').filter(Boolean))].filter((f) => fs.existsSync(path.join(top, f))).sort();
}

export function main(argv, { cwd = process.cwd(), stdout = (s) => process.stdout.write(s), stderr = (s) => process.stderr.write(s) } = {}) {
  let rootArg = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--help' || argv[i] === '-h') { stdout(HELP); return 0; }
    if (argv[i] === '--root' && argv[i + 1] && !argv[i + 1].startsWith('--')) { rootArg = argv[++i]; continue; }
    stderr(`check-rules.mjs: unknown argument ${argv[i]}\n${HELP.split('\n')[0]}\n`);
    return 2;
  }
  const top = gitTop(cwd);
  if (!top) { stderr('check-rules.mjs: not in a git repository\n'); return 2; }
  const rootFile = rootArg ? path.relative(top, path.resolve(cwd, rootArg)).split(path.sep).join('/') : 'CLAUDE.md';
  const { findings, note, rulesFiles } = check({ root: top, rootFile, files: listFiles(top) });
  if (note) stderr(`check-rules: note: ${note}\n`);
  for (const f of findings) stdout(`check-rules: ${f}\n`);
  if (!findings.length) stdout(`check-rules: ${rootFile} and ${rulesFiles.length} rules file${rulesFiles.length === 1 ? '' : 's'} pass\n`);
  return findings.length ? 1 : 0;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
