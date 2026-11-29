#!/usr/bin/env node
// check-paths.mjs: every path and path:line in the given files resolves; with --old, which live paths still
// point into an old place (a roadmap that moved), literal or built from segments. Part of the planning plugin
// (/tidy-up, /archive-roadmap). Node built-ins only; it reads only the files it is given, or, with --old and
// no files, what `git ls-files` lists. It edits nothing, and prints one finding per line, never a file's text.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const HELP = `usage: check-paths.mjs [--except <file>] <file>...
       check-paths.mjs --old <prefix> [--old <prefix>]... [--except <file>] [<file>...]

Without --old: every path in the given files resolves, from the top of the repository or from the file's own
folder. A path is a backticked name, a markdown link target, or a bare word with a "/" and an extension,
when it holds a "/" (a bare "name.ext" is too loose to check, except as a link target), or is "name.ext:<line>". Placeholders,
globs, URLs, absolute and home paths are skipped. "path:N" and "path:N-M" also need line N (and M) to be
within the file. A path on disk that git does not list resolves, but its lines are not read.

With --old <prefix> (e.g. .planning/<slug>): lists every line that still points into that place: the prefix
written out, or a path built from segments, where the parts of the prefix are consecutive quoted arguments
('.planning', '<slug>'), as path.join(...) writes them. With no files it searches every text
file git lists, except those under the prefix itself and under .planning/archive/.

--except <file>: one entry a line ("#" starts a comment; " — <reason>" may follow an entry). An entry excepts
a finding when it names its target (a path a later session will make; a folder ending in "/" covers all
under it), or its place: "<file>" or "<file>:<line>" (a mention to leave, e.g. one that names the old place
as a scope, not a file that moved).
Exit 0 when clean; 1 with one "check-paths:" line per finding; 2 on a usage error.
`;

// ---------- files ----------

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
const toPosix = (p) => p.split(path.sep).join('/');
function countLines(text) {
  if (!text) return 0;
  const n = text.split('\n').length;
  return text.endsWith('\n') ? n - 1 : n;
}
function readText(abs) {
  const st = fs.statSync(abs);
  if (!st.isFile() || st.size > 4 * 1024 * 1024) return null;
  const buf = fs.readFileSync(abs);
  if (buf.subarray(0, 8000).includes(0)) return null;
  return buf.toString('utf8');
}

// ---------- the exceptions ----------

/** [{ entry, reason, line }] */
export function parseExcept(text) {
  const out = [];
  text.split('\n').forEach((raw, i) => {
    const l = raw.replace(/\s+#.*$/, '').replace(/^#.*$/, '');
    if (!l.trim()) return;
    const [entry, ...rest] = l.split(/\s+—\s+/);
    out.push({ entry: entry.trim().replace(/^`|`$/g, '').replace(/^\.\//, ''), reason: rest.join(' — ').trim(), line: i + 1 });
  });
  return out;
}
/** Does an entry except a finding at file:line with this target? */
export function excepted(list, { file, line, target }) {
  return list.some(({ entry }) => {
    if (entry === file || entry === `${file}:${line}`) return true;
    if (!target) return false;
    if (entry === target) return true;
    const t = target.replace(/:\d+(-\d+)?$/, '');
    return entry === t || (entry.endsWith('/') && t.startsWith(entry));
  });
}

// ---------- paths in text ----------

const SKIP = /[<>*?{}$~\s|"'()[\],]|^\/|^[a-z][a-z0-9+.-]*:\/\/|^@|^-|^#/i;
const EXT = /\.[A-Za-z0-9]{1,8}$/;

/** A candidate token → { path, from, to } or null. */
export function asPath(token, { link = false } = {}) {
  let t = token.trim().replace(/[.,;:!)]+$/, (m) => (/^:\d/.test(m) ? m : ''));
  if (!t || /^[a-z][a-z0-9+.-]*:\/\//i.test(t) || t.startsWith('mailto:')) return null;
  const m = t.match(/^(.*?)(?::(\d+)(?:-(\d+))?)?$/);
  const p = m[1].replace(/#.*$/, '');
  if (!p || SKIP.test(p) || p.includes('//')) return null;
  const from = m[2] ? Number(m[2]) : null;
  const to = m[3] ? Number(m[3]) : null;
  if (p.includes('/')) {
    if (!/^[\w.@+-]+(\/[\w.@+-]*)*$/.test(p)) return null;
    return { path: p, from, to };
  }
  if ((from !== null || link) && EXT.test(p) && /^[\w.@+-]+$/.test(p)) return { path: p, from, to };
  return null;
}

/** Every path a text names: [{ line, raw, path, from, to }]. */
export function pathsIn(text) {
  const out = [];
  let fence = false;
  text.split('\n').forEach((l, i) => {
    if (/^\s*(```|~~~)/.test(l)) { fence = !fence; return; }
    if (fence) return;
    const seen = new Set();
    const add = (raw, link = false) => {
      if (seen.has(raw)) return;
      const p = asPath(raw, { link });
      if (p) { seen.add(raw); out.push({ line: i + 1, raw, ...p }); }
    };
    let rest = l;
    for (const m of l.matchAll(/`([^`\n]+)`/g)) add(m[1]);
    rest = rest.replace(/`[^`\n]*`/g, ' ');
    for (const m of rest.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) add(m[1], true);
    rest = rest.replace(/\]\([^)]*\)/g, ' ');
    for (const m of rest.matchAll(/(?<![\w/:.@-])((?:\.{0,2}[\w@+-][\w.@+-]*\/)+[\w@+-][\w.@+-]*\.[A-Za-z0-9]{1,8}(?::\d+(?:-\d+)?)?)(?![\w/])/g)) add(m[1]);
  });
  return out;
}

/** Check the given files. Returns { findings[], checked, excepted, unlisted }. */
export function checkFiles({ top, files, listed, except = [] }) {
  const findings = [];
  const dirs = new Set();
  for (const f of listed) { const parts = f.split('/'); for (let i = 1; i < parts.length; i++) dirs.add(parts.slice(0, i).join('/')); }
  const lineCount = new Map();
  let checked = 0;
  let skipped = 0;
  let unlisted = 0;
  for (const file of files) {
    const text = readText(path.join(top, file));
    if (text == null) continue;
    for (const ref of pathsIn(text)) {
      checked++;
      const target = ref.from === null ? ref.path : `${ref.path}:${ref.from}${ref.to ? `-${ref.to}` : ''}`;
      const at = { file, line: ref.line, target };
      const bare = ref.path.replace(/\/$/, '');
      const candidates = [path.posix.normalize(bare), path.posix.normalize(path.posix.join(path.posix.dirname(file), bare))]
        .filter((c) => !c.startsWith('..'));
      const hit = candidates.find((c) => listed.has(c) || dirs.has(c));
      const onDisk = !hit && candidates.find((c) => fs.existsSync(path.join(top, c)));
      if (!hit && !onDisk) {
        if (excepted(except, at)) { skipped++; continue; }
        findings.push(`${file}:${ref.line}: ${target}: no such file`);
        continue;
      }
      if (ref.from === null) continue;
      if (!hit || dirs.has(hit) && !listed.has(hit)) { if (onDisk) unlisted++; continue; }
      if (!lineCount.has(hit)) lineCount.set(hit, countLines(fs.readFileSync(path.join(top, hit), 'utf8')));
      const n = lineCount.get(hit);
      const last = Math.max(ref.from, ref.to || 0);
      if (ref.from < 1 || last > n) {
        if (excepted(except, at)) { skipped++; continue; }
        findings.push(`${file}:${ref.line}: ${target}: line ${last} is past the end (${n} lines)`);
      }
    }
  }
  return { findings, checked, excepted: skipped, unlisted };
}

// ---------- --old ----------

const reEscape = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/** Lines that point into any of the prefixes: [{ file, line, prefix, how }]. */
export function findOld({ top, files, prefixes, except = [] }) {
  const hits = [];
  let skipped = 0;
  for (const file of files) {
    const text = readText(path.join(top, file));
    if (text == null) continue;
    const lines = text.split('\n');
    for (const prefix of prefixes) {
      const literal = new RegExp(`(?<![\\w.-])${reEscape(prefix)}(?![\\w-])`);
      const segs = prefix.split('/').filter(Boolean);
      const found = new Map();
      lines.forEach((l, i) => { if (literal.test(l)) found.set(i, 'written out'); });
      if (segs.length > 1) {
        // The segments as consecutive quoted arguments, at most two line breaks apart: path.join('.planning', '<slug>', …).
        const q = (s) => `(?:'${reEscape(s)}'|"${reEscape(s)}"|\`${reEscape(s)}\`)`;
        const built = new RegExp(segs.map(q).join('[ \\t]*,(?:[ \\t]*\\n){0,2}[ \\t]*'), 'g');
        for (const m of text.matchAll(built)) {
          const i = text.slice(0, m.index + m[0].length).split('\n').length - 1;
          if (!found.has(i)) found.set(i, 'built from segments');
        }
      }
      for (const [i, how] of [...found].sort((a, b) => a[0] - b[0])) {
        if (excepted(except, { file, line: i + 1, target: prefix })) { skipped++; continue; }
        hits.push({ file, line: i + 1, prefix, how });
      }
    }
  }
  return { hits, excepted: skipped };
}

// ---------- the command line ----------

function parseArgs(argv) {
  const o = { old: [], files: [], except: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const need = () => {
      if (!argv[i + 1] || argv[i + 1].startsWith('--')) throw new Error(`${a} needs a value`);
      return argv[++i];
    };
    if (a === '--help' || a === '-h') o.help = true;
    else if (a === '--old') o.old.push(need().replace(/^\.\//, '').replace(/\/+$/, ''));
    else if (a === '--except') o.except = need();
    else if (a.startsWith('--')) throw new Error(`unknown flag ${a}`);
    else o.files.push(a);
  }
  if (!o.help && !o.old.length && !o.files.length) throw new Error('give the files to check, or --old <prefix>');
  if (o.old.some((p) => !p)) throw new Error('--old needs a non-empty prefix');
  return o;
}

export function main(argv, { cwd = process.cwd(), stdout = (s) => process.stdout.write(s), stderr = (s) => process.stderr.write(s) } = {}) {
  let o;
  try {
    o = parseArgs(argv);
  } catch (e) {
    stderr(`check-paths.mjs: ${e.message}\n${HELP.split('\n').slice(0, 2).join('\n')}\n`);
    return 2;
  }
  if (o.help) { stdout(HELP); return 0; }
  const top = gitTop(cwd);
  if (!top) { stderr('check-paths.mjs: not in a git repository\n'); return 2; }
  const listedList = listFiles(top);
  const listed = new Set(listedList);
  const rel = (p) => toPosix(path.relative(top, path.resolve(cwd, p)));
  const files = o.files.map(rel);
  const missing = files.filter((f) => !fs.existsSync(path.join(top, f)) || !fs.statSync(path.join(top, f)).isFile());
  if (missing.length) { stderr(`check-paths.mjs: no such file: ${missing.join(', ')}\n`); return 2; }
  let except = [];
  if (o.except) {
    try { except = parseExcept(fs.readFileSync(path.resolve(cwd, o.except), 'utf8')); } catch { stderr(`check-paths.mjs: cannot read ${o.except}\n`); return 2; }
  }

  if (o.old.length) {
    const under = (f, p) => f === p || f.startsWith(`${p}/`);
    const scope = files.length ? files : listedList.filter((f) => !o.old.some((p) => under(f, p)) && !under(f, '.planning/archive'));
    const r = findOld({ top, files: scope, prefixes: o.old, except });
    for (const h of r.hits) stdout(`check-paths: ${h.file}:${h.line}: points into ${h.prefix} (${h.how})\n`);
    if (!r.hits.length) stdout(`check-paths: no live path points into ${o.old.join(', ')} (${scope.length} files searched, ${r.excepted} excepted)\n`);
    else stdout(`check-paths: ${r.hits.length} live path${r.hits.length === 1 ? '' : 's'} into ${o.old.join(', ')} (${r.excepted} excepted)\n`);
    return r.hits.length ? 1 : 0;
  }
  const r = checkFiles({ top, files, listed, except });
  for (const f of r.findings) stdout(`check-paths: ${f}\n`);
  const tail = `${r.excepted} excepted${r.unlisted ? `, ${r.unlisted} not listed by git, so their lines were not read` : ''}`;
  if (!r.findings.length) stdout(`check-paths: ${r.checked} paths in ${files.length} file${files.length === 1 ? '' : 's'} resolve (${tail})\n`);
  else stdout(`check-paths: ${r.findings.length} of ${r.checked} paths do not resolve (${tail})\n`);
  return r.findings.length ? 1 : 0;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
