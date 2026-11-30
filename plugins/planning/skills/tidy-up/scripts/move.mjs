#!/usr/bin/env node
// move.mjs: splits an instruction file (a root CLAUDE.md) into a new root, rules files and a drop list, by the
// rule map. It cuts and concatenates the old text and never types a rule: the only new text is the skeletons',
// the labels of moved parts, the pointer lines and the drop list's headings. It reads the old file with
// `git show <rev>:<file>`, so it never reads or edits the working copy, and it writes only the outputs it is
// told to, and only when the map holds both ways. Part of the planning plugin (/tidy-up). Node built-ins only.
// `--help` defines the rule-map format.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const HELP = `usage: move.mjs --map <rule-map.md> --old <file> [--rev <rev>] --skeletons <dir>
                --root <out> --rules-dir <dir> --drop <out>
       move.mjs --map <rule-map.md> --old <file> [--rev <rev>] --skeletons <dir> --check [--json]

Splits <file> as it is at <rev> (default HEAD; read with git show, never from the working copy) into a new
root, one rules file per area and a drop list, by cutting its text. It checks the map both ways first:
every row's first words are found exactly once, each at the start of a rule, and every rule of the old file
is in exactly one row. On any finding it prints one "move:" line each, writes nothing, and exits 1.
--check validates and prints the counts without writing; --json prints them as JSON. Exit 2: a usage error.

THE OLD FILE'S RULES. A rule is a top-level list item ("- ", "* ", "+ ", "1. ") with its indented and
continuation lines, or a paragraph (lines up to a blank line). Headings, blank lines and "---" are structure,
not rules. A fenced code block belongs to the rule it sits in, or is a rule of its own.

THE RULE MAP: a markdown file holding one or more tables with this header (other text is ignored):

  | Lines | First words | To | Also |
  |---|---|---|---|
  | 12 | **Pushing.** Never push; the owner | root | |
  | 40-42 | **Slot times.** The API stores slot | api | split at "The web client shows" → web |
  | 77 | **Retry limits.** A job retries three | worker | cut "From session 4 of" |
  | 90 | **The old importer.** It reads the | drop | drop (a retired component) |

  Lines        advisory: the rule's old lines, which may have moved; rules are found by their first words.
  First words  the rule's opening words, as written (\\| for a "|"), found exactly once in the old file, at
               the start of the rule (after its list marker). Six or more words is usually enough. A fenced
               block that is a rule of its own is found by its first line inside the fence.
  To           root, an area (a-z, 0-9 and -), or drop. "<place>#<slot>" picks a named slot of its skeleton.
  Also         empty, or items separated by ";":
    cut "<first words>" [(<reason>)]   cut that sentence (a story) out of the rule, to the drop list; the
                                       reason defaults to "a story". A whole sub-item line goes with it.
    cut exactly "<text>" [(<reason>)]  cut just that text, as written and nothing more, such as
                                       " (from session 4)" in a title, or "from session 4; " before a number.
    split at "<first words>" → <area>  move the rule's text from those words to the end of their line to
                                       <area>, under "From the other areas", labelled with the rule's name.
    root takes "<first words>"         move that sentence up to the root, under "From the other areas",
                                       labelled with the rule's name.
    pointer → <what enforces it>       something enforces the rule: its text goes to the drop list, and its
                                       place gets one line, "- **<name>.** <what> enforces this rule; …".
    drop (<reason>)                    the reason for a To = drop row; every dropped rule needs one.
  "->" may stand for "→". A sentence ends at ". ", "! " or "? " outside backticks, or at the end of its line.
  A hard-wrapped line counts with the lines that continue it: a line, here, runs to the next sub-item, table
  row, fence, blank line or hard break. Words match across a wrap, and a part that moves is joined into one
  line; a rule that moves whole keeps its own line breaks.
  A rule's name is its bold title (**Name.**), else its first three words and "…". A label reads
  "- **<name>** (from <place>): <the moved text>", where <place> is where the rest of the rule now lives.

THE SKELETONS (--skeletons <dir>): root.md, <area>.md for every area the map names, and optionally drop.md.
  Each is the new file's own text, with slots on lines of their own:
    <!-- move: rules -->          the file's rules, in the old file's order
    <!-- move: rules <slot> -->   the rules of rows whose To is "<place>#<slot>"
    <!-- move: other -->          "## From the other areas" and the moved parts (removed when there are none)
    <!-- move: dropped -->        drop.md only: the drop list's entries
  A slot the map fills must exist; a slot left empty is removed with its blank line.

THE OUTPUTS: --root <out> (from root.md), --rules-dir <dir> (<dir>/<area>.md each), --drop <out>: a title
and one entry per dropped text, "## Line <n>: <reason>", a blank line, then the text exactly as it was.
`;

// ---------- the old file's rules ----------

const ITEM = /^([-*+]|\d+[.)])[ \t]+/;
const HEADING = /^#{1,6}(\s|$)/;
const RULE_LINE = /^(-{3,}|\*{3,}|_{3,})\s*$/;
const FENCE = /^\s*(```|~~~)/;

function lineTable(text) {
  const lines = [];
  let at = 0;
  for (const l of text.split('\n')) {
    lines.push({ start: at, end: at + l.length, text: l });
    at += l.length + 1;
  }
  return lines;
}

/** The rules of a file: [{ start, end, contentStart, line, lastLine, kind: item|para }], offsets into text. */
export function parseUnits(text) {
  const lines = lineTable(text);
  const units = [];
  let cur = null;
  let fence = false;
  const close = () => { cur = null; };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const t = l.text;
    if (fence) {
      if (cur) { cur.end = l.end; cur.lastLine = i + 1; }
      if (FENCE.test(t)) fence = false;
      continue;
    }
    const blank = !t.trim();
    if (blank) {
      if (cur && cur.kind === 'item') {
        // A blank line ends an item unless the next non-blank line is indented under it.
        let j = i + 1;
        while (j < lines.length && !lines[j].text.trim()) j++;
        if (j < lines.length && /^[ \t]{2,}\S/.test(lines[j].text)) continue;
      }
      close();
      continue;
    }
    if (HEADING.test(t) || RULE_LINE.test(t)) { close(); continue; }
    const item = t.match(ITEM);
    if (item) {
      cur = { start: l.start, end: l.end, contentStart: l.start + item[0].length, line: i + 1, lastLine: i + 1, kind: 'item' };
      units.push(cur);
    } else if (cur) {
      cur.end = l.end;
      cur.lastLine = i + 1;
    } else {
      cur = { start: l.start, end: l.end, contentStart: l.start, line: i + 1, lastLine: i + 1, kind: 'para' };
      if (FENCE.test(t) && lines[i + 1]) cur.fenceStart = lines[i + 1].start;
      units.push(cur);
    }
    if (FENCE.test(t)) fence = true;
  }
  return units;
}

export function lineOf(text, offset) {
  let n = 1;
  for (let i = 0; i < offset && i < text.length; i++) if (text[i] === '\n') n++;
  return n;
}

/** One line's text: each wrap (a line break and the indent around it) as one space. */
export const flat = (s) => s.replace(/[ \t]*\n[ \t]*/g, ' ');

/** Where s is found in text, its spaces matching a wrap too: [{ i, len }]. */
export function occurrences(text, s) {
  if (!s) return [];
  const re = s.split(/[ \t]+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(?:[ \\t]+|[ \\t]*\\n[ \\t]*)');
  return [...text.matchAll(new RegExp(re, 'g'))].map((m) => ({ i: m.index, len: m[0].length }));
}

const ROW = /^\s*\|/;
/** Does this line continue the one before it (a soft wrap)? */
function continues(line, prev) {
  return Boolean(prev.trim()) && Boolean(line.trim()) && !/^\s*(?:[-*+]|\d+[.)])[ \t]/.test(line) && !ROW.test(line) && !ROW.test(prev)
    && !FENCE.test(line) && !FENCE.test(prev) && !/^\s*(?:>|<!--)/.test(line) && !HEADING.test(line) && !RULE_LINE.test(line)
    && !HEADING.test(prev) && !RULE_LINE.test(prev) && !/(?: {2}|\\)$/.test(prev);
}
/** The wrapped line around offset s, in the rule u: { start, end }. */
function wrappedLine(text, u, s) {
  let fence = false;
  let cur = null;
  let prev = '';
  for (const l of lineTable(text.slice(u.start, u.end))) {
    const isFence = FENCE.test(l.text);
    if (cur && !fence && continues(l.text, prev)) cur.end = u.start + l.end;
    else {
      if (cur && s >= cur.start && s <= cur.end) return cur;
      cur = { start: u.start + l.start, end: u.start + l.end };
    }
    if (isFence) fence = !fence;
    prev = l.text;
  }
  return cur;
}
/** The text with every soft wrap joined, so a name or a sentence that wraps is in one line. */
export function unwrap(text) {
  const out = [];
  let fence = false;
  let prev = '';
  for (const line of text.split('\n')) {
    if (out.length && !fence && continues(line, prev)) out[out.length - 1] += ` ${line.trim()}`;
    else out.push(line);
    if (FENCE.test(line)) fence = !fence;
    prev = line;
  }
  return out.join('\n');
}

/** Where the sentence that starts at s ends: after its ". ", "! " or "? " (outside backticks), or at the end
 *  of its line (limit, when its line wraps). The end is never inside the first words themselves (minEnd). */
export function sentenceEnd(text, s, minEnd = s, limit = -1) {
  let eol = limit >= 0 ? limit : text.indexOf('\n', s);
  if (eol < 0) eol = text.length;
  let tick = false;
  for (let i = s; i < eol; i++) {
    const c = text[i];
    if (c === '`') { tick = !tick; continue; }
    if (tick || !'.!?'.includes(c)) continue;
    let e = i + 1;
    while (e < eol && ')"\'*_'.includes(text[e])) e++;
    if (e < minEnd) continue;
    if (e === eol || /\s/.test(text[e])) return e;
  }
  return eol;
}

// ---------- the rule map ----------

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
  return cells.map((c) => c.replace(/\\\|/g, '|'));
}

const MAP_HEADER = ['lines', 'first words', 'to', 'also'];
const PLACE = /^[a-z0-9][a-z0-9-]*$/;
const QUOTED = '"((?:[^"\\\\]|\\\\.)+)"';
const unq = (s) => s.replace(/\\(.)/g, '$1');
const ALSO = [
  { kind: 'cut', re: new RegExp(`^cut\\s+${QUOTED}\\s*(?:\\((.+)\\))?$`, 'i'), take: (m) => ({ at: unq(m[1]), reason: m[2] ? m[2].trim() : 'a story' }) },
  { kind: 'exact', re: new RegExp(`^cut\\s+exactly\\s+${QUOTED}\\s*(?:\\((.+)\\))?$`, 'i'), take: (m) => ({ at: unq(m[1]), reason: m[2] ? m[2].trim() : 'a story' }) },
  { kind: 'split', re: new RegExp(`^split\\s+at\\s+${QUOTED}\\s*(?:→|->)\\s*([^\\s]+)$`, 'i'), take: (m) => ({ at: unq(m[1]), to: m[2].replace(/`/g, '') }) },
  { kind: 'rootTakes', re: new RegExp(`^root\\s+takes:?\\s+${QUOTED}$`, 'i'), take: (m) => ({ at: unq(m[1]) }) },
  { kind: 'pointer', re: /^pointer\s*(?:→|->)\s*(.+)$/i, take: (m) => ({ by: m[1].trim() }) },
  { kind: 'drop', re: /^drop\s*\((.+)\)$/i, take: (m) => ({ reason: m[1].trim() }) },
];

/** Split an Also cell on ";"s outside quotes, parentheses and backticks. */
function alsoItems(cell) {
  const items = [];
  let cur = '';
  let q = false;
  let tick = false;
  let depth = 0;
  for (let i = 0; i < cell.length; i++) {
    const c = cell[i];
    if (c === '\\' && i + 1 < cell.length) { cur += c + cell[++i]; continue; }
    if (c === '"' && !tick) q = !q;
    else if (c === '`' && !q) tick = !tick;
    else if (!q && !tick && c === '(') depth++;
    else if (!q && !tick && c === ')') depth = Math.max(0, depth - 1);
    if (c === ';' && !q && !tick && depth === 0) { items.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim()) items.push(cur.trim());
  return items.filter(Boolean);
}

/** { rows: [{ n, mapLine, lines, firstWords, to, slot, also[] }], problems[] } */
export function parseMap(text) {
  const rows = [];
  const problems = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const head = splitCells(lines[i]).map((c) => c.toLowerCase());
    if (!/^\s*\|/.test(lines[i]) || head.join('|') !== MAP_HEADER.join('|')) continue;
    if (!/^\s*\|?\s*:?-{3,}/.test(lines[i + 1] || '')) continue;
    for (i += 2; i < lines.length && /^\s*\|/.test(lines[i]); i++) {
      const n = rows.length + 1;
      const cells = splitCells(lines[i]);
      const where = `row ${n} (map line ${i + 1})`;
      if (cells.length < 3 || cells.length > 4) { problems.push(`${where}: has ${cells.length} cells, not 4`); rows.push(null); continue; }
      let [lineCell, fw, to, also = ''] = cells;
      if (/^"[^]*"$/.test(fw)) fw = fw.slice(1, -1);
      const row = { n, mapLine: i + 1, lines: lineCell, firstWords: fw, to: null, slot: null, also: [] };
      const toCell = to.replace(/`/g, '').trim();
      const [place, slot, extra] = toCell.split('#');
      if (!fw) problems.push(`${where}: has no first words`);
      if (extra !== undefined || !PLACE.test(place || '') || (slot !== undefined && !PLACE.test(slot))) {
        problems.push(`${where}: To "${toCell}" is not root, drop or an area name`);
      } else {
        row.to = place;
        row.slot = slot || null;
        if (place === 'drop' && slot) problems.push(`${where}: drop takes no slot`);
      }
      for (const item of alsoItems(also)) {
        const kind = ALSO.find((k) => k.re.test(item));
        if (!kind) { problems.push(`${where}: Also item not understood: ${item}`); continue; }
        const a = { kind: kind.kind, ...kind.take(item.match(kind.re)) };
        if (a.kind === 'split' && (!PLACE.test(a.to) || a.to === 'drop')) { problems.push(`${where}: split at goes to "${a.to}", not an area or root`); continue; }
        row.also.push(a);
      }
      if (row.to === 'drop') {
        if (!row.also.some((a) => a.kind === 'drop')) problems.push(`${where}: a dropped rule needs drop (<reason>)`);
        if (row.also.some((a) => a.kind !== 'drop')) problems.push(`${where}: a dropped rule takes only drop (<reason>)`);
      } else if (row.to && row.also.some((a) => a.kind === 'drop')) {
        problems.push(`${where}: drop (<reason>) needs To = drop`);
      }
      if (row.also.filter((a) => a.kind === 'pointer').length > 1) problems.push(`${where}: more than one pointer`);
      rows.push(row);
    }
    i--;
  }
  return { rows: rows.filter(Boolean), problems };
}

// ---------- the plan: every piece of text and where it goes ----------

/** A rule's name, from its text without what "cut exactly" took out of it. */
function ruleName(body, firstWords) {
  const m = body.match(/^\*\*([^*\n]+?)\*\*/);
  if (m) return m[1].replace(/[\s.:]+$/, '');
  const w = firstWords.replace(/\*/g, '').split(/\s+/).filter(Boolean);
  return w.length > 3 ? `${w.slice(0, 3).join(' ')}…` : w.join(' ');
}

/** Lay every row onto the old file. Returns { units, pieces, problems, counts }. Pieces carry their text:
 *  kind rule|pointer|part|drop, file (root, an area, or drop), slot, order (old offset), line, row, item. */
export function plan(old, map) {
  const problems = [];
  const units = parseUnits(old);
  const byStart = new Map();
  for (const u of units) { byStart.set(u.start, u); byStart.set(u.contentStart, u); if (u.fenceStart) byStart.set(u.fenceStart, u); }
  const claimed = new Map();
  const pieces = [];
  const rowAt = (r) => `row ${r.n}`;

  for (const r of map.rows) {
    const hits = occurrences(old, r.firstWords);
    if (!hits.length) { problems.push(`${rowAt(r)}: first words not found: "${r.firstWords}"`); continue; }
    if (hits.length > 1) {
      problems.push(`${rowAt(r)}: first words found ${hits.length} times (lines ${hits.map((h) => lineOf(old, h.i)).join(', ')}): "${r.firstWords}"`);
      continue;
    }
    const u = byStart.get(hits[0].i);
    if (!u) { problems.push(`${rowAt(r)}: first words do not start a rule (line ${lineOf(old, hits[0].i)}): "${r.firstWords}"`); continue; }
    if (claimed.has(u)) { problems.push(`line ${u.line}: a rule in two rows (rows ${claimed.get(u).n} and ${r.n})`); continue; }
    claimed.set(u, r);
    r.unit = u;
  }
  for (const u of units) {
    if (claimed.has(u)) continue;
    const words = old.slice(u.contentStart, u.end).split(/\s+/).filter(Boolean).slice(0, 8).join(' ');
    problems.push(`line ${u.line}: a rule in no row: "${words}…"`);
  }

  for (const r of map.rows) {
    const u = r.unit;
    if (!u || !r.to) continue;
    const removals = [];
    for (const a of r.also) {
      if (!a.at) continue;
      const hits = occurrences(old, a.at).filter((h) => h.i >= u.start && h.i < u.end);
      const label = { rootTakes: 'root takes', split: 'split at', exact: 'cut exactly', cut: 'cut' }[a.kind];
      if (!hits.length) { problems.push(`${rowAt(r)}: ${label} "${a.at}" is not in its rule`); continue; }
      if (hits.length > 1) { problems.push(`${rowAt(r)}: ${label} "${a.at}" is in its rule ${hits.length} times`); continue; }
      const s = hits[0].i;
      const atEnd = s + hits[0].len;
      if (a.kind === 'exact') { removals.push({ a, from: s, to: atEnd, s, text: old.slice(s, atEnd).trim() }); continue; }
      const { start: ls, end: eol } = wrappedLine(old, u, s);
      // The whitespace before s goes with what is cut there (a wrap's line break and indent too).
      let back = s;
      while (back > ls && /\s/.test(old[back - 1])) back--;
      const lineText = old.slice(ls, eol);
      const lead = lineText.match(/^[ \t]*(?:(?:[-*+]|\d+[.)])[ \t]+)?/)[0];
      const cs = ls + lead.length;
      const firstLine = ls === u.start;
      let from;
      let to;
      let text;
      if (a.kind === 'split') {
        let end = eol;
        while (end > s && /\s/.test(old[end - 1])) end--;
        text = flat(old.slice(s, end));
        if (s === cs) {
          if (firstLine) { problems.push(`${rowAt(r)}: split at "${a.at}" takes the whole rule; give it To = ${a.to}`); continue; }
          from = ls - 1; to = eol;
        } else {
          from = back; to = end;
        }
      } else {
        const e = sentenceEnd(old, s, atEnd, eol);
        const raw = old.slice(s, e);
        const body = a.kind === 'cut' ? raw : flat(raw);
        const restBlank = !old.slice(e, eol).trim();
        if (s === cs && restBlank) {
          if (firstLine) {
            problems.push(`${rowAt(r)}: ${label} "${a.at}" takes the whole rule; ${a.kind === 'cut' ? 'give it To = drop' : 'give it To = root'}`);
            continue;
          }
          from = ls - 1; to = eol;
          text = a.kind === 'cut' ? old.slice(ls, eol) : body;
        } else if (!restBlank) {
          const wrapsAfter = /^[ \t]*\n/.test(old.slice(e, eol));
          if (s === cs) { from = s; to = e; while (/\s/.test(old[to])) to++; }
          else if (wrapsAfter) { from = back; to = e; }
          else { from = s; to = e + 1; }
          text = body;
        } else {
          from = back; to = e;
          text = body;
        }
      }
      removals.push({ a, from, to, s, text });
    }
    removals.sort((x, y) => x.from - y.from);
    let overlap = false;
    for (let i = 1; i < removals.length; i++) {
      // Two neighbours may both claim the space between them.
      if (removals[i].from < removals[i - 1].to && !old.slice(removals[i].from, removals[i - 1].to).trim()) removals[i].from = removals[i - 1].to;
      if (removals[i].from < removals[i - 1].to) { problems.push(`${rowAt(r)}: "${removals[i - 1].a.at}" and "${removals[i].a.at}" overlap`); overlap = true; }
    }
    if (overlap) continue;
    let head = '';
    let at = u.start;
    for (const x of removals) { head += old.slice(at, x.from); at = x.to; }
    head += old.slice(at, u.end);
    if (removals.length) head = head.trimEnd();
    const exact = removals.filter((x) => x.a.kind === 'exact');
    let nameBody = '';
    at = u.contentStart;
    for (const x of exact) { nameBody += old.slice(at, x.from); at = x.to; }
    nameBody = flat(nameBody + old.slice(at, u.end));
    const fwEnd = u.contentStart + (occurrences(old, r.firstWords)[0]?.len || 0);
    const name = ruleName(nameBody, exact.some((x) => x.from < fwEnd) ? nameBody.split(/\s+/).slice(0, 6).join(' ') : r.firstWords);
    if (!head.replace(/^([-*+]|\d+[.)])(\s+|$)/, '').trim()) { problems.push(`${rowAt(r)}: its cuts take the whole rule; give it To = drop`); continue; }
    const pointer = r.also.find((a) => a.kind === 'pointer');
    const item = u.kind === 'item';
    const base = { row: r.n, order: u.start, line: u.line };
    if (r.to === 'drop') {
      pieces.push({ ...base, kind: 'drop', file: 'drop', reason: r.also.find((a) => a.kind === 'drop').reason, text: head, item });
    } else if (pointer) {
      pieces.push({ ...base, kind: 'drop', file: 'drop', reason: `enforced by ${pointer.by}`, text: head, item });
      pieces.push({ ...base, kind: 'pointer', file: r.to, slot: r.slot ? `rules ${r.slot}` : 'rules', text: `- **${name}.** ${pointer.by} enforces this rule; its full text is on the drop list.`, item: true });
    } else {
      pieces.push({ ...base, kind: 'rule', file: r.to, slot: r.slot ? `rules ${r.slot}` : 'rules', text: head, item });
    }
    for (const x of removals) {
      const line = lineOf(old, x.s);
      if (x.a.kind === 'cut' || x.a.kind === 'exact') {
        pieces.push({ row: r.n, order: x.s, line, kind: 'drop', file: 'drop', reason: x.a.reason, text: x.text, item: /^\s*[-*+]\s/.test(x.text) });
      } else {
        const target = x.a.kind === 'split' ? x.a.to : 'root';
        if (target === r.to) { problems.push(`${rowAt(r)}: ${x.a.kind === 'split' ? 'split at' : 'root takes'} "${x.a.at}" moves text to where the rule already goes`); continue; }
        pieces.push({ row: r.n, order: x.s, line, kind: 'part', file: target, slot: 'other', source: r.to, text: `- **${name}** (from ${r.to}): ${x.text}`, item: true });
      }
    }
  }

  const count = (k) => pieces.filter((p) => p.kind === k).length;
  const counts = {
    rows: map.rows.length,
    rules: units.length,
    to: {},
    cuts: map.rows.reduce((n, r) => n + r.also.filter((a) => a.kind === 'cut' || a.kind === 'exact').length, 0),
    splits: map.rows.reduce((n, r) => n + r.also.filter((a) => a.kind === 'split').length, 0),
    rootTakes: map.rows.reduce((n, r) => n + r.also.filter((a) => a.kind === 'rootTakes').length, 0),
    pointers: count('pointer'),
    dropEntries: count('drop'),
    parts: count('part'),
  };
  for (const r of map.rows) if (r.to) counts.to[r.to] = (counts.to[r.to] || 0) + 1;
  return { units, pieces, problems, counts };
}

// ---------- rendering ----------

const SLOT = /^<!-- move: (rules|other|dropped)(?: ([a-z0-9][a-z0-9-]*))? -->$/;

/** The slots of a skeleton: { key → line index }, plus problems. */
export function slotsOf(skeleton, label) {
  const slots = new Map();
  const problems = [];
  skeleton.split('\n').forEach((l, i) => {
    const m = l.trim().match(SLOT);
    if (!m) return;
    const key = m[2] ? `${m[1]} ${m[2]}` : m[1];
    if (slots.has(key)) problems.push(`${label}: the slot "${key}" appears twice`);
    slots.set(key, i);
  });
  return { slots, problems };
}

function joinPieces(list) {
  let out = '';
  list.forEach((p, i) => {
    if (i) out += list[i - 1].item && p.item ? '\n' : '\n\n';
    out += p.text;
  });
  return out;
}

/** Fill a skeleton's slots. fills: { key → text or '' }. An empty slot goes, with one of the blank lines
 *  around it. */
export function fill(skeleton, fills) {
  const lines = skeleton.replace(/\n+$/, '').split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].trim().match(SLOT);
    if (!m) { out.push(lines[i]); continue; }
    const key = m[2] ? `${m[1]} ${m[2]}` : m[1];
    const text = fills[key] || '';
    if (text) { out.push(text); continue; }
    if (out.length && !out[out.length - 1].trim() && i + 1 < lines.length && !lines[i + 1].trim()) i++;
    else if (out.length && !out[out.length - 1].trim() && i + 1 === lines.length) out.pop();
  }
  return out.join('\n') + '\n';
}

export function defaultDropSkeleton(file, rev) {
  return `# Drop list\n\nWhat the split took out of \`${file}\` (at ${rev}), and why: each entry gives the old line, the reason, and the text exactly as it was.\n\n<!-- move: dropped -->\n`;
}

/** Render every output. skeletons: { root, drop?, [area] }. Returns { files: { key → text }, problems }. */
export function render(p, skeletons, { file = 'CLAUDE.md', rev = 'HEAD' } = {}) {
  const problems = [];
  const files = {};
  const targets = new Set(['root']);
  for (const x of p.pieces) if (x.file !== 'drop') targets.add(x.file);
  for (const t of [...targets].sort()) {
    const label = t === 'root' ? 'root.md' : `${t}.md`;
    const sk = skeletons[t];
    if (sk == null) { problems.push(`no skeleton ${label} for ${t === 'root' ? 'the root' : `the area "${t}"`}`); continue; }
    const { slots, problems: sp } = slotsOf(sk, label);
    problems.push(...sp);
    const mine = p.pieces.filter((x) => x.file === t).sort((a, b) => a.order - b.order);
    const fills = {};
    for (const key of new Set(mine.map((x) => x.slot))) {
      if (!slots.has(key)) { problems.push(`${label} has no "<!-- move: ${key} -->" slot, and the map fills it`); continue; }
      const list = mine.filter((x) => x.slot === key);
      fills[key] = key === 'other' ? `## From the other areas\n\n${joinPieces(list)}` : joinPieces(list);
    }
    files[t] = fill(sk, fills);
  }
  const drops = p.pieces.filter((x) => x.file === 'drop').sort((a, b) => a.order - b.order);
  const dsk = skeletons.drop ?? defaultDropSkeleton(file, rev);
  const { slots, problems: dp } = slotsOf(dsk, 'drop.md');
  problems.push(...dp);
  if (!slots.has('dropped')) problems.push('drop.md has no "<!-- move: dropped -->" slot');
  files.drop = fill(dsk, { dropped: drops.map((x) => `## Line ${x.line}: ${x.reason}\n\n${x.text}`).join('\n\n') });
  return { files, problems };
}

// ---------- the command line ----------

function parseArgs(argv) {
  const o = { check: false, json: false, rev: 'HEAD' };
  const need = (i, flag) => {
    if (!argv[i + 1] || argv[i + 1].startsWith('--')) throw new Error(`${flag} needs a value`);
    return argv[i + 1];
  };
  const keys = { '--map': 'map', '--old': 'old', '--rev': 'rev', '--skeletons': 'skeletons', '--root': 'root', '--rules-dir': 'rulesDir', '--drop': 'drop' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') o.help = true;
    else if (a === '--check') o.check = true;
    else if (a === '--json') o.json = true;
    else if (keys[a]) { o[keys[a]] = need(i, a); i++; }
    else throw new Error(`unknown argument ${a}`);
  }
  if (o.help) return o;
  for (const k of ['map', 'old', 'skeletons']) if (!o[k]) throw new Error(`--${k} is required`);
  if (!o.check && !o.json) for (const [k, f] of [['root', '--root'], ['rulesDir', '--rules-dir'], ['drop', '--drop']]) if (!o[k]) throw new Error(`${f} is required (or --check)`);
  return o;
}

export function gitShow(cwd, rev, file) {
  return execFileSync('git', ['show', `${rev}:./${file}`], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
}

function shortRev(cwd, rev) {
  try {
    return execFileSync('git', ['rev-parse', '--short', rev], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return rev;
  }
}

export function main(argv, { cwd = process.cwd(), stdout = (s) => process.stdout.write(s), stderr = (s) => process.stderr.write(s) } = {}) {
  let o;
  try {
    o = parseArgs(argv);
  } catch (e) {
    stderr(`move.mjs: ${e.message}\n${HELP.split('\n').slice(0, 3).join('\n')}\n`);
    return 2;
  }
  if (o.help) { stdout(HELP); return 0; }
  const abs = (p) => path.resolve(cwd, p);
  let old;
  try {
    old = gitShow(cwd, o.rev, o.old);
  } catch (e) {
    stderr(`move.mjs: cannot read ${o.old} at ${o.rev} with git show\n`);
    return 2;
  }
  let mapText;
  try { mapText = fs.readFileSync(abs(o.map), 'utf8'); } catch { stderr(`move.mjs: cannot read the map ${o.map}\n`); return 2; }
  if (!fs.existsSync(abs(o.skeletons)) || !fs.statSync(abs(o.skeletons)).isDirectory()) { stderr(`move.mjs: no skeletons folder ${o.skeletons}\n`); return 2; }

  const map = parseMap(mapText);
  const problems = [...map.problems];
  if (!map.rows.length && !map.problems.length) problems.push(`the map has no "| Lines | First words | To | Also |" table`);
  const p = plan(old, map);
  problems.push(...p.problems);
  const skeletons = {};
  for (const f of fs.readdirSync(abs(o.skeletons))) {
    if (!f.endsWith('.md')) continue;
    skeletons[f.slice(0, -3)] = fs.readFileSync(path.join(abs(o.skeletons), f), 'utf8');
  }
  const rev = shortRev(cwd, o.rev);
  const r = render(p, skeletons, { file: o.old, rev });
  problems.push(...r.problems);

  const summary = Object.entries(r.files).map(([k, text]) => ({
    output: k, lines: text.replace(/\n$/, '').split('\n').length, bytes: Buffer.byteLength(text),
    pieces: p.pieces.filter((x) => x.file === k).length,
  }));
  if (o.json) {
    stdout(JSON.stringify({
      ok: !problems.length, old: o.old, rev, problems, counts: p.counts, outputs: summary,
      pieces: p.pieces.map(({ text, ...x }) => x),
    }, null, 2) + '\n');
    return problems.length ? 1 : 0;
  }
  if (problems.length) {
    for (const f of problems) stdout(`move: ${f}\n`);
    stdout(`move: wrote nothing (${problems.length} finding${problems.length === 1 ? '' : 's'})\n`);
    return 1;
  }
  const c = p.counts;
  stdout(`move: ${c.rows} rows place all ${c.rules} rules of ${o.old} at ${rev}: ${Object.entries(c.to).map(([k, v]) => `${k} ${v}`).join(', ')}; ${c.cuts} cut, ${c.splits} split, ${c.rootTakes} root takes, ${c.pointers} pointers\n`);
  if (o.check) return 0;
  const dest = { root: abs(o.root), drop: abs(o.drop) };
  for (const k of Object.keys(r.files)) if (!dest[k]) dest[k] = path.join(abs(o.rulesDir), `${k}.md`);
  for (const [k, text] of Object.entries(r.files)) {
    fs.mkdirSync(path.dirname(dest[k]), { recursive: true });
    fs.writeFileSync(dest[k], text);
    const s = summary.find((x) => x.output === k);
    stdout(`move: wrote ${path.relative(cwd, dest[k]) || dest[k]}: ${s.lines} lines, ${s.bytes} bytes, ${s.pieces} pieces\n`);
  }
  return 0;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
