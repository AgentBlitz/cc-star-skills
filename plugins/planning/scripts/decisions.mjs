#!/usr/bin/env node
// decisions.mjs, from the planning plugin 1.9.0 (/tidy-up copies it into a project, with consent). It writes and
// checks a project's decision register, .planning/DECISIONS.md, from the numbered rows of every PLAN.md (and
// QUESTIONS.md) under .planning/, and the hand-kept .planning/decision-links.json. Node built-ins only; it reads
// only what `git ls-files` lists, or the paths it is given, and writes only the register (or the --out path).
// `--help` defines both file formats.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const FORMAT_VERSION = 1;
export const KINDS = ['replaces', 'replaces in part', 'amends', 'adds to'];
export const REGISTER = '.planning/DECISIONS.md';
export const LINKS = '.planning/decision-links.json';

export const HELP = `usage: decisions.mjs [--check | --next | --json] [--out <path>] [<PLAN.md or QUESTIONS.md> ...]

Writes .planning/DECISIONS.md, the project's decision register, from the numbered rows of every PLAN.md and
QUESTIONS.md under .planning/ (listed with git ls-files --cached --others --exclude-standard, skipping
autopilot/), or from the files given. It never edits a PLAN.md.

  (no flag)     write the register; refused (exit 1) when a problem below other than staleness is found
  --check       exit 1 if the register is missing or stale (naming the first line that differs), or if:
                  a number in the sequence has no row, or appears more than once;
                  a legacy number appears twice in one roadmap;
                  a link has an unknown kind, no "to", or names no row
  --next        print the next free numbers, as "D<n> R<n>" (scans the files; a register is not needed)
  --json        print the rows, links, problems and register state as JSON
  --out <path>  write or check this path instead of .planning/DECISIONS.md
  --help        this text

Exit codes: 0 clean, 1 findings, 2 a usage error (including no git and no paths).

ROWS. Three shapes are read:
  table rows    | D<n> | ... |  or  | R<n> | ... |  under a "| # |" header, anywhere in a PLAN.md. With two
                columns the text is the second cell; with three or more, the second cell (the topic).
  bold bullets  - **D<n>.** text,  - **D<n> Title.** text  -- only inside the plan's section 3
                (a "## 3." heading, or a "##" heading naming decisions), since plans name decisions in bold
                bullets elsewhere too.
  questions     | Q<n> | question | ... |  rows of a QUESTIONS.md.
  Handled: a "|" inside backticks, "\\|", <br>, a leading "(...)" prefix (nested parentheses too), a bold title
  (a bold label ending in ":" is kept as text), padded numbers (D01 is D1). S-D1, SP1, C1 and the like are not
  decisions. First words: the first sentence when it ends between the 4th and the 15th word; else the whole text
  when it has at most 15 words; else 15 words and "…".

NUMBERS. The project-wide sequence starts at decision-links.json's "sequence" ({ "D": <n>, "R": <n> }). A row
numbered below the start is a legacy row, indexed by its roadmap (the folder holding its PLAN.md):
<slug>/D4. Rows at or above it are the sequence: D28. With no "sequence": a project whose numbers never repeat
across roadmaps is all sequence (from 1); otherwise every row is legacy and the sequence would start after the
highest number found. Within the sequence a number may not be missing or appear twice; a legacy number may not
appear twice in one roadmap.

THE LINKS FILE, .planning/decision-links.json, kept by hand:
  {
    "about": "Links between decision rows, kept by hand. The register is generated from them.",
    "kinds": ["replaces", "replaces in part", "amends", "adds to"],
    "links": [ { "from": "D30", "kind": "replaces", "to": ["D12"], "note": "why" } ],
    "sequence": { "D": 28, "R": 36 }
  }
  "from" and "to" name rows as the register does (D30, or <slug>/D4 for a legacy row). Only "links" and
  "sequence" are read; the kinds that count are the four above.

THE REGISTER, .planning/DECISIONS.md, format version ${FORMAT_VERSION}, generated (never edit it by hand):
  a header: the format version, the script and the links file, and how to use it; the sequence start;
  the Q ranges, one line per QUESTIONS.md, when there are any;
  then "## Decisions (n)" and "## Reconciliations (n)", each a table:
    | # | First words | Status | Source |
  # is the row's id; Source is \`<file>:<line>\`; every "|" in a cell is escaped as "\\|". Status is
  "in force", or "replaced by X" when a row is replaced whole, followed by any of "; replaced in part by X",
  "; amended by X", "; amends X", "; adds to X". A row replaced in part still binds.
  Legacy rows come first, by roadmap and number, then the sequence by number.
`;

// ---------- listing ----------

function gitRoot(cwd) {
  try {
    return execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

export function listFiles(root) {
  const out = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', '.planning'], {
    cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
  });
  return [...new Set(out.split('\n').filter(Boolean))]
    .filter((f) => !f.split('/').some((seg) => seg === 'autopilot' || seg === 'node_modules'))
    .filter((f) => /(^|\/)(PLAN|QUESTIONS)\.md$/.test(f))
    .filter((f) => fs.existsSync(path.join(root, f)))
    .sort();
}

const roadmapOf = (file) => path.basename(path.dirname(file));

// ---------- parsing ----------

/** Split a table line into cells on "|"s that are neither escaped nor inside backticks. */
export function splitCells(line) {
  const split = (honourTicks) => {
    const cells = [];
    let cur = '';
    let tick = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '\\' && line[i + 1] === '|') { cur += '\\|'; i++; continue; }
      if (c === '`' && honourTicks) tick = !tick;
      if (c === '|' && !tick) { cells.push(cur); cur = ''; continue; }
      cur += c;
    }
    cells.push(cur);
    return { cells, balanced: !tick };
  };
  let r = split(true);
  if (!r.balanced) r = split(false);
  const cells = r.cells.map((c) => c.trim());
  if (cells.length && cells[0] === '') cells.shift();
  if (cells.length && cells[cells.length - 1] === '' && /\|\s*$/.test(line)) cells.pop();
  return cells;
}

/** Strip a leading "(…)" prefix, nested parentheses included. */
function takePrefix(s) {
  if (!s.startsWith('(')) return { prefix: null, rest: s, nested: false };
  let depth = 0;
  let nested = false;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') { depth++; if (depth > 1) nested = true; }
    else if (s[i] === ')') {
      depth--;
      if (depth === 0) return { prefix: s.slice(0, i + 1), rest: s.slice(i + 1).trim(), nested };
    }
  }
  return { prefix: null, rest: s, nested: false };
}

/** Clean a cell's text: <br>, prefix, bold title or label. Returns { text, prefix, title, quirks }. */
export function cleanText(raw) {
  const quirks = [];
  let s = raw;
  if (/<br\s*\/?>/i.test(s)) { quirks.push('br'); s = s.replace(/\s*<br\s*\/?>\s*/gi, ' '); }
  const p = takePrefix(s.trim());
  if (p.prefix) quirks.push(p.nested ? 'nested-prefix' : 'prefix');
  s = p.rest;
  let title = null;
  const m = s.match(/^\*\*(.+?)\*\*/);
  if (m) {
    title = m[1].trim();
    quirks.push(title.endsWith(':') ? 'bold-label' : 'bold-title');
  }
  s = s.replace(/\*\*/g, '').replace(/\\\|/g, '|').replace(/\s+/g, ' ').trim();
  return { text: s, prefix: p.prefix, title, quirks };
}

/** First words (D12): the first sentence if it ends between the 4th and the 15th word, else the whole text
 *  when it has at most 15 words, else 15 words and "…". A full stop inside backticks ends nothing. */
export function firstWords(text) {
  const words = text.split(/\s+/).filter(Boolean);
  let tick = false;
  let end = -1;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const ticks = (w.match(/`/g) || []).length;
    if (ticks % 2) tick = !tick;
    if (!tick && /[.!?]["')\]`*]*$/.test(w) && !/^(e\.g\.|i\.e\.|etc\.)$/i.test(w)) { end = i + 1; break; }
  }
  if (end >= 4 && end <= 15) return words.slice(0, end).join(' ');
  if (words.length <= 15) return words.join(' ');
  return words.slice(0, 15).join(' ') + '…';
}

const ROW_RE = /^\|\s*([DRQ])0*(\d+)\s*\|/;
const RAW_RE = /^\|\s*([DRQ]\d+)\s*\|/;
const BULLET_RE = /^\s*[-*]\s+\*\*([DR])0*(\d+)(\.?)(?:\s+([^*]*?))?\*\*(.*)$/;

function isSection3Heading(line) {
  return /^##\s+3[.\s]/.test(line) || (/^##\s/.test(line) && !/^###/.test(line) && /decision/i.test(line));
}

/** Parse one file's text into rows. */
export function parseFile(file, text) {
  const isQuestions = path.basename(file) === 'QUESTIONS.md';
  const roadmap = roadmapOf(file);
  const lines = text.split('\n');
  const rows = [];
  let columns = null; // set by a "| # |" header, cleared by a non-table line
  let inS3 = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^##\s/.test(line) && !/^###/.test(line)) inS3 = isSection3Heading(line);
    if (/^\|\s*#\s*\|/.test(line)) { columns = splitCells(line).length; continue; }
    if (!line.trim().startsWith('|')) columns = null;
    const m = line.match(ROW_RE);
    if (m && columns) {
      const letter = m[1];
      if (isQuestions !== (letter === 'Q')) continue;
      const cells = splitCells(line);
      const cell = columns > 2 ? cells[1] ?? '' : cells.slice(1).join(' | ');
      const c = cleanText(cell);
      const quirks = [];
      const raw = line.match(RAW_RE)[1];
      if (/^[DRQ]0\d/.test(raw)) quirks.push('padded');
      quirks.push(...c.quirks);
      if (/`[^`]*\|[^`]*`/.test(cell)) quirks.push('pipe-in-backticks');
      if (columns > 2) quirks.push('three-columns');
      rows.push({
        letter, number: Number(m[2]), raw, roadmap, file, line: i + 1,
        shape: letter === 'Q' ? 'question' : 'table', columns,
        prefix: c.prefix, title: c.title, text: c.text, firstWords: firstWords(c.text), quirks,
      });
      continue;
    }
    if (isQuestions || !inS3) continue;
    const b = line.match(BULLET_RE);
    if (b) {
      const [, letter, num, , titlePart, after] = b;
      const rest = after.trim();
      let title = titlePart ? titlePart.trim() : null;
      const quirks = [];
      const rawId = line.match(/\*\*([DR]\d+)/)[1];
      if (/^[DR]0\d/.test(rawId)) quirks.push('padded');
      const p = takePrefix(rest);
      let body = rest;
      if (!title && p.prefix) { quirks.push(p.nested ? 'nested-prefix' : 'prefix'); body = p.rest; }
      if (title) quirks.push(title.endsWith(':') ? 'bold-label' : 'bold-title');
      if (/<br\s*\/?>/i.test(body)) quirks.push('br');
      body = body.replace(/\s*<br\s*\/?>\s*/gi, ' ');
      let t = title ? (body && !/^[,;:.)]/.test(body) ? `${title} ${body}` : `${title}${body}`) : body;
      t = t.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
      if (title === '') title = null;
      rows.push({
        letter, number: Number(num), raw: rawId, roadmap, file, line: i + 1, shape: 'bullet', columns: null,
        prefix: !titlePart && p.prefix ? p.prefix : null, title, text: t, firstWords: firstWords(t), quirks,
      });
    }
  }
  return rows;
}

// ---------- the model ----------

const normId = (id) => {
  const m = String(id).match(/^(?:(.+)\/)?([DRQ])0*(\d+)$/);
  return m ? `${m[1] ? m[1] + '/' : ''}${m[2]}${m[3]}` : String(id);
};

export function readLinks(root) {
  const p = path.join(root, LINKS);
  if (!fs.existsSync(p)) return { exists: false, links: [], sequence: null, error: null };
  try {
    const j = JSON.parse(fs.readFileSync(p, 'utf8'));
    const seq = j.sequence && Number.isInteger(j.sequence.D) && Number.isInteger(j.sequence.R)
      ? { D: j.sequence.D, R: j.sequence.R } : null;
    return { exists: true, links: Array.isArray(j.links) ? j.links : [], sequence: seq, error: null };
  } catch (e) {
    return { exists: true, links: [], sequence: null, error: `${LINKS} does not parse: ${e.message}` };
  }
}

/** Build the whole model: rows with ids and statuses, the sequence, the next numbers, and the problems. */
export function analyse({ root, files, links }) {
  const all = [];
  for (const f of files) all.push(...parseFile(f, fs.readFileSync(path.resolve(root, f), 'utf8')));
  const rows = all.filter((r) => r.letter !== 'Q');
  const questions = all.filter((r) => r.letter === 'Q');
  const problems = [];
  if (links.error) problems.push(links.error);

  const highest = { D: 0, R: 0 };
  for (const r of rows) highest[r.letter] = Math.max(highest[r.letter], r.number);
  let sequenceStart = links.sequence;
  let inferred = null;
  if (!sequenceStart) {
    const repeats = ['D', 'R'].some((L) => {
      const seen = new Map();
      for (const r of rows.filter((x) => x.letter === L)) {
        if (!seen.has(r.number)) seen.set(r.number, new Set());
        seen.get(r.number).add(r.roadmap);
      }
      return [...seen.values()].some((s) => s.size > 1);
    });
    sequenceStart = repeats ? { D: highest.D + 1, R: highest.R + 1 } : { D: 1, R: 1 };
    inferred = repeats ? 'numbers repeat across roadmaps: every row is legacy' : 'numbers never repeat: every row is in the sequence';
  }
  for (const r of rows) {
    r.legacy = r.number < sequenceStart[r.letter];
    r.id = r.legacy ? `${r.roadmap}/${r.letter}${r.number}` : `${r.letter}${r.number}`;
  }

  // Uniqueness and gaps.
  const byId = new Map();
  for (const r of rows) {
    if (!byId.has(r.id)) byId.set(r.id, []);
    byId.get(r.id).push(r);
  }
  for (const [id, rs] of byId) {
    if (rs.length > 1) {
      const where = rs.map((r) => `${r.file}:${r.line}`).join(', ');
      problems.push(rs[0].legacy
        ? `${id} appears ${rs.length} times in one roadmap: ${where}`
        : `${id} appears ${rs.length} times: ${where}`);
    }
  }
  const next = {};
  for (const L of ['D', 'R']) {
    const seq = rows.filter((r) => r.letter === L && !r.legacy).map((r) => r.number);
    const max = seq.length ? Math.max(...seq) : sequenceStart[L] - 1;
    for (let n = sequenceStart[L]; n <= max; n++) if (!seq.includes(n)) problems.push(`${L}${n} has no row`);
    next[L] = Math.max(max, highest[L], sequenceStart[L] - 1) + 1;
  }

  // Links and statuses.
  const status = new Map(rows.map((r) => [r.id, { replacedBy: [], parts: [] }]));
  (links.links || []).forEach((l, i) => {
    const n = i + 1;
    if (!l || !KINDS.includes(l.kind)) { problems.push(`link ${n}: unknown kind${l && l.kind ? ` "${l.kind}"` : ''}`); return; }
    const to = Array.isArray(l.to) ? l.to : l.to ? [l.to] : [];
    if (!to.length) { problems.push(`link ${n}: no "to"`); return; }
    const from = normId(l.from);
    let bad = false;
    for (const id of [from, ...to.map(normId)]) {
      if (!status.has(id)) { problems.push(`link ${n} names ${id}, which has no row`); bad = true; }
    }
    if (bad) return;
    for (const t of to.map(normId)) {
      const s = status.get(t);
      if (l.kind === 'replaces') s.replacedBy.push(from);
      else if (l.kind === 'replaces in part') s.parts.push(`replaced in part by ${from}`);
      else if (l.kind === 'amends') s.parts.push(`amended by ${from}`);
    }
    if (l.kind === 'amends') status.get(from).parts.push(`amends ${to.map(normId).join(', ')}`);
    if (l.kind === 'adds to') status.get(from).parts.push(`adds to ${to.map(normId).join(', ')}`);
  });
  const order = ['replaced in part by', 'amended by', 'amends', 'adds to'];
  for (const r of rows) {
    const s = status.get(r.id);
    const parts = [...s.parts].sort((a, b) => order.findIndex((o) => a.startsWith(o)) - order.findIndex((o) => b.startsWith(o)));
    const head = s.replacedBy.length ? `replaced by ${s.replacedBy.join(', ')}` : 'in force';
    r.status = [head, ...parts].join('; ');
  }

  rows.sort((a, b) => a.letter.localeCompare(b.letter) || (a.legacy === b.legacy ? 0 : a.legacy ? -1 : 1)
    || (a.legacy ? a.roadmap.localeCompare(b.roadmap) : 0) || a.number - b.number || a.file.localeCompare(b.file) || a.line - b.line);

  const qRanges = [];
  for (const f of [...new Set(questions.map((q) => q.file))]) {
    const ns = questions.filter((q) => q.file === f).map((q) => q.number).sort((a, b) => a - b);
    qRanges.push({ file: f, roadmap: roadmapOf(f), from: ns[0], to: ns[ns.length - 1], count: ns.length });
  }
  return { rows, questions, qRanges, sequenceStart, inferred, highest, next, problems };
}

// ---------- the register ----------

const esc = (s) => String(s).replace(/\\\|/g, '|').replace(/\|/g, '\\|');

export function render(model) {
  const { rows, qRanges, sequenceStart } = model;
  const out = [];
  out.push('# Decision register');
  out.push('');
  out.push(`<!-- Generated by the planning plugin's decisions.mjs (register format ${FORMAT_VERSION}). Never edit it by hand. -->`);
  out.push('');
  out.push('Generated from the numbered rows of every `PLAN.md` and `QUESTIONS.md` under `.planning/`, and the links in');
  out.push('`.planning/decision-links.json`, which is kept by hand. Write it again after adding a row or a link, and after');
  out.push('every archive; `decisions.mjs --check` says when it is stale.');
  out.push('');
  out.push('How to use it: find a decision by its number or its first words, then read the full row at its Source.');
  out.push('A row is in force unless it is replaced whole; a row replaced in part still binds. The links file says');
  out.push('what replaced, amended or added to what. `decisions.mjs --next` gives the next free numbers.');
  out.push('');
  out.push(`- **Sequence:** D${sequenceStart.D} and R${sequenceStart.R} onward are numbered across the project. Rows below`);
  out.push('  those numbers are legacy rows, indexed by their roadmap (`<roadmap>/D4`).');
  for (const q of qRanges) {
    out.push(`- **Questions:** Q${q.from}–Q${q.to} (${q.count}) in \`${q.file}\`.`);
  }
  for (const [L, heading] of [['D', 'Decisions'], ['R', 'Reconciliations']]) {
    const rs = rows.filter((r) => r.letter === L);
    out.push('');
    out.push(`## ${heading} (${rs.length})`);
    out.push('');
    out.push('| # | First words | Status | Source |');
    out.push('|---|---|---|---|');
    for (const r of rs) out.push(`| ${esc(r.id)} | ${esc(r.firstWords)} | ${esc(r.status)} | \`${esc(`${r.file}:${r.line}`)}\` |`);
  }
  return out.join('\n') + '\n';
}

/** The first line at which two texts differ (1-based), or 0 when they are equal. */
export function firstDifference(a, b) {
  if (a === b) return 0;
  const x = a.split('\n');
  const y = b.split('\n');
  for (let i = 0; i < Math.max(x.length, y.length); i++) if (x[i] !== y[i]) return i + 1;
  return 0;
}

// ---------- the command line ----------

function parseArgs(argv) {
  const opts = { mode: 'write', out: null, paths: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.mode = 'help';
    else if (a === '--check') opts.mode = 'check';
    else if (a === '--next') opts.mode = 'next';
    else if (a === '--json') opts.mode = 'json';
    else if (a === '--out') {
      if (!argv[i + 1] || argv[i + 1].startsWith('--')) throw new Error('--out needs a path');
      opts.out = argv[++i];
    } else if (a.startsWith('--')) throw new Error(`unknown flag ${a}`);
    else opts.paths.push(a);
  }
  return opts;
}

export function main(argv, { cwd = process.cwd(), stdout = (s) => process.stdout.write(s), stderr = (s) => process.stderr.write(s) } = {}) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (e) {
    stderr(`decisions.mjs: ${e.message}\n${HELP.split('\n')[0]}\n`);
    return 2;
  }
  if (opts.mode === 'help') { stdout(HELP); return 0; }

  const gr = gitRoot(cwd);
  const root = gr || cwd;
  let files;
  if (opts.paths.length) {
    files = opts.paths.map((p) => path.relative(root, path.resolve(cwd, p)).split(path.sep).join('/'));
    const missing = files.filter((f) => !fs.existsSync(path.join(root, f)));
    if (missing.length) { stderr(`decisions.mjs: no such file: ${missing.join(', ')}\n`); return 2; }
  } else if (!gr) {
    stderr('decisions.mjs: not in a git repository, so it cannot list .planning/; give the PLAN.md and QUESTIONS.md paths\n');
    return 2;
  } else {
    files = listFiles(root);
  }

  const links = readLinks(root);
  const model = analyse({ root, files, links });
  const target = opts.out ? path.resolve(cwd, opts.out) : path.join(root, REGISTER);
  const text = render(model);
  const existing = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : null;
  const diffAt = existing === null ? null : firstDifference(existing, text);
  const rel = path.relative(cwd, target);
  const shown = !rel || rel.startsWith('..') || path.isAbsolute(rel) ? target : rel;

  if (opts.mode === 'next') { stdout(`D${model.next.D} R${model.next.R}\n`); return 0; }
  if (opts.mode === 'json') {
    stdout(JSON.stringify({
      formatVersion: FORMAT_VERSION, root, files,
      links: { file: LINKS, exists: links.exists, count: links.links.length, sequence: links.sequence },
      sequenceStart: model.sequenceStart, inferred: model.inferred, highest: model.highest, next: model.next,
      counts: {
        D: model.rows.filter((r) => r.letter === 'D').length, R: model.rows.filter((r) => r.letter === 'R').length,
        Q: model.questions.length, legacy: model.rows.filter((r) => r.legacy).length,
      },
      register: { path: shown, exists: existing !== null, current: diffAt === 0, firstDifference: diffAt || null },
      problems: model.problems, qRanges: model.qRanges, rows: model.rows, questions: model.questions,
    }, null, 2) + '\n');
    return 0;
  }
  if (opts.mode === 'check') {
    const findings = [...model.problems];
    if (existing === null) findings.push(`${shown} is missing`);
    else if (diffAt) findings.push(`${shown} is stale (first difference at line ${diffAt})`);
    for (const f of findings) stdout(`${f}\n`);
    if (!findings.length) stdout(`${shown} is current: ${model.rows.length} rows, from ${files.length} files\n`);
    return findings.length ? 1 : 0;
  }
  // write
  if (model.problems.length) {
    for (const f of model.problems) stdout(`${f}\n`);
    stdout(`not written: fix the ${model.problems.length === 1 ? 'problem' : 'problems'} above first\n`);
    return 1;
  }
  if (diffAt === 0) { stdout(`${shown} is already current: ${model.rows.length} rows\n`); return 0; }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, text);
  stdout(`wrote ${shown}: ${model.rows.length} rows, from ${files.length} files\n`);
  return 0;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
