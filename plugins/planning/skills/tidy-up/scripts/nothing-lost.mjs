#!/usr/bin/env node
// nothing-lost.mjs: after a split, proves that nothing of the old file was lost. Every backticked name of the
// old file is in the new files, on the drop list, or on an "also written as" list with a reason; and every
// rule of the rule map is in exactly one place. It prints the counts a session log needs. Part of the planning
// plugin (/tidy-up). Node built-ins only; it reads the old file with `git show`, and the paths it is given.
// It counts with the tokenizer measure.mjs exports (D20), so the two never disagree.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { names, words, stats } from '../../../scripts/measure.mjs';
import { parseMap, gitShow, occurrences, flat, unwrap } from './move.mjs';

/** The backticked names of a text, a name that wraps included (both sides are read the same way). */
const namesOf = (text) => names(unwrap(text));

export const HELP = `usage: nothing-lost.mjs --old <file> [--rev <rev>] --map <rule-map.md> --drop <drop-list.md>
                       [--also <file>] [--json] <new file>...

Checks a split against the old file as it is at <rev> (default HEAD; read with git show):
  names  every backticked name of the old file (per line, a wrapped line joined, unique) is in one of
         three buckets: the new files, the drop list, or an "also written as" list with a reason;
  rules  every row of the rule map (move.mjs --help defines it) is in exactly one place across the new files
         and the drop list: its first words, and the first words of each cut, split and "root takes". When
         one of those starts inside the row's own first words, the row is checked by the words before it.
         A "cut exactly" is on the drop list, and the row is checked by its words without it.
The "also written as" list: the --also file, and the "## Also written as" section of the drop list, holding
lines "- \`<old name>\` → \`<new form>\`: <reason>" ("->" too). The new form must be in the new files.
It prints the counts (names by bucket, rules, and lines, bytes and words before and after), then one
"nothing-lost:" line per finding, and last a verdict line ("nothing-lost: clean", or the number of findings),
so a cut-off output still ends with the result. Exit 0 when nothing is lost; 1 on findings; 2 on a usage error.
`;

const ALSO_LINE = /^[-*+]\s+`([^`\n]+)`\s*(?:→|->)\s*(.+?)\s*:\s*(.*)$/;

/** "Also written as" entries: [{ name, as, reason, line }]. section: only under "## Also written as". */
export function parseAlso(text, { section = false } = {}) {
  const out = [];
  let inside = !section;
  text.split('\n').forEach((l, i) => {
    if (section && /^#{1,6}\s/.test(l)) { inside = /^#{1,6}\s+also written as\s*$/i.test(l); return; }
    if (!inside) return;
    const m = l.match(ALSO_LINE);
    if (m) out.push({ name: m[1], as: m[2].replace(/^`([^`]*)`$/, '$1'), reason: m[3].trim(), line: i + 1 });
  });
  return out;
}

const count = (text, s) => occurrences(text, s).length;

/** The anchors of a map row: its first words, and those of each cut, split and root takes. */
export function anchors(old, row) {
  const out = [];
  const text = flat(old);
  const at = occurrences(text, row.firstWords)[0]?.i ?? -1;
  let head = row.firstWords;
  let body = row.firstWords;
  // What "cut exactly" took out of the first words is not in the new file: check the words that are left.
  const exact = row.also.filter((a) => a.kind === 'exact');
  if (at >= 0 && exact.length) {
    let rest = text.slice(at, at + 2000);
    let touched = false;
    for (const a of exact) {
      const hit = occurrences(rest, a.at)[0];
      if (!hit) continue;
      if (hit.i < row.firstWords.length) touched = true;
      rest = rest.slice(0, hit.i) + rest.slice(hit.i + hit.len);
    }
    if (touched) { body = rest; head = rest.split(/\s+/).slice(0, Math.max(6, row.firstWords.split(/\s+/).length)).join(' '); }
  }
  for (const a of row.also) {
    if (!a.at || a.kind === 'exact') continue;
    out.push({ row: row.n, kind: a.kind, words: a.at });
    const s = body === row.firstWords
      ? (at < 0 ? -1 : occurrences(text.slice(at), a.at)[0]?.i ?? -1)
      : occurrences(body, a.at)[0]?.i ?? -1;
    if (s >= 0 && s < head.length) {
      const cut = body.slice(0, s).trim();
      if (cut.length < head.length) head = cut;
    }
  }
  if (head) out.unshift({ row: row.n, kind: 'rule', words: head });
  return out;
}

export function nothingLost({ old, map, newFiles, drop, also = [] }) {
  const findings = [];
  const newText = newFiles.map((f) => f.text).join('\n');
  const newNames = new Set(newFiles.flatMap((f) => namesOf(f.text)));
  const dropNames = new Set(namesOf(drop.text));
  const alsoByName = new Map();
  for (const e of also) {
    if (!e.reason) { findings.push(`also written as, ${e.file}:${e.line}: \`${e.name}\` has no reason`); continue; }
    if (!newText.includes(e.as)) { findings.push(`also written as, ${e.file}:${e.line}: \`${e.name}\` is written as ${e.as}, and no new file holds that`); continue; }
    alsoByName.set(e.name, e);
  }
  const oldNames = namesOf(old);
  const bucket = { new: 0, drop: 0, also: 0, missing: 0 };
  for (const n of oldNames) {
    if (newNames.has(n)) bucket.new++;
    else if (dropNames.has(n)) bucket.drop++;
    else if (alsoByName.has(n)) bucket.also++;
    else { bucket.missing++; findings.push(`the name \`${n}\` is in no new file, not on the drop list, and not on an also-written-as list`); }
  }

  const everywhere = [...newFiles, drop];
  const rules = { rows: map.rows.length, anchors: 0, once: 0, missing: 0, twice: 0 };
  for (const row of map.rows) {
    for (const a of anchors(old, row)) {
      rules.anchors++;
      const where = everywhere.map((f) => ({ file: f.file, n: count(f.text, a.words) })).filter((x) => x.n);
      const total = where.reduce((s, x) => s + x.n, 0);
      const what = a.kind === 'rule' ? `the rule of row ${row.n}` : `row ${row.n}'s ${a.kind === 'cut' ? 'cut' : a.kind === 'split' ? 'split part' : 'root-takes part'}`;
      if (total === 1) rules.once++;
      else if (!total) { rules.missing++; findings.push(`${what} is in no new file and not on the drop list: "${a.words}"`); }
      else { rules.twice++; findings.push(`${what} is in ${total} places (${where.map((x) => (x.n > 1 ? `${x.file} ×${x.n}` : x.file)).join(', ')}): "${a.words}"`); }
    }
  }
  const exact = new Map();
  for (const row of map.rows) for (const a of row.also) if (a.kind === 'exact') exact.set(a.at.trim(), (exact.get(a.at.trim()) || 0) + 1);
  for (const [text, n] of exact) {
    const have = count(drop.text, text);
    if (have < n) findings.push(`"cut exactly" ${n} time${n === 1 ? '' : 's'}, but on the drop list ${have}: "${text}"`);
  }
  const before = stats(old);
  const after = newFiles.map((f) => ({ file: f.file, ...stats(f.text) }));
  return {
    ok: !findings.length,
    findings,
    names: { old: oldNames.length, ...bucket },
    rules,
    before,
    after,
    drop: { file: drop.file, ...stats(drop.text) },
    newWords: newFiles.reduce((s, f) => s + words(f.text).length, 0),
  };
}

// ---------- the command line ----------

function parseArgs(argv) {
  const o = { rev: 'HEAD', also: [], files: [], json: false };
  const need = (i, flag) => {
    if (!argv[i + 1] || argv[i + 1].startsWith('--')) throw new Error(`${flag} needs a value`);
    return argv[i + 1];
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') o.help = true;
    else if (a === '--json') o.json = true;
    else if (a === '--old') o.old = need(i, a), i++;
    else if (a === '--rev') o.rev = need(i, a), i++;
    else if (a === '--map') o.map = need(i, a), i++;
    else if (a === '--drop') o.drop = need(i, a), i++;
    else if (a === '--also') o.also.push(need(i, a)), i++;
    else if (a.startsWith('--')) throw new Error(`unknown flag ${a}`);
    else o.files.push(a);
  }
  if (o.help) return o;
  for (const k of ['old', 'map', 'drop']) if (!o[k]) throw new Error(`--${k} is required`);
  if (!o.files.length) throw new Error('give the new files (the root and the rules files)');
  return o;
}

const fig = (s) => `${s.lines} lines, ${s.bytes} bytes, ${s.words} words`;

export function main(argv, { cwd = process.cwd(), stdout = (s) => process.stdout.write(s), stderr = (s) => process.stderr.write(s) } = {}) {
  let o;
  try {
    o = parseArgs(argv);
  } catch (e) {
    stderr(`nothing-lost.mjs: ${e.message}\n${HELP.split('\n').slice(0, 2).join('\n')}\n`);
    return 2;
  }
  if (o.help) { stdout(HELP); return 0; }
  let old;
  try { old = gitShow(cwd, o.rev, o.old); } catch { stderr(`nothing-lost.mjs: cannot read ${o.old} at ${o.rev} with git show\n`); return 2; }
  const readGiven = (p) => {
    const abs = path.resolve(cwd, p);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) throw new Error(`no such file: ${p}`);
    return { file: p, text: fs.readFileSync(abs, 'utf8') };
  };
  let map;
  let drop;
  let newFiles;
  const also = [];
  try {
    map = parseMap(readGiven(o.map).text);
    drop = readGiven(o.drop);
    newFiles = o.files.map(readGiven);
    for (const p of o.also) also.push(...parseAlso(readGiven(p).text).map((e) => ({ ...e, file: p })));
  } catch (e) {
    stderr(`nothing-lost.mjs: ${e.message}\n`);
    return 2;
  }
  also.push(...parseAlso(drop.text, { section: true }).map((e) => ({ ...e, file: o.drop })));
  if (map.problems.length || !map.rows.length) {
    for (const p of map.problems) stdout(`nothing-lost: the map: ${p}\n`);
    if (!map.rows.length) stdout('nothing-lost: the map has no "| Lines | First words | To | Also |" rows\n');
    return 1;
  }
  const r = nothingLost({ old, map, newFiles, drop, also });
  if (o.json) { stdout(JSON.stringify({ old: o.old, rev: o.rev, ...r }, null, 2) + '\n'); return r.ok ? 0 : 1; }
  const n = r.names;
  stdout(`nothing-lost: before: ${o.old} at ${o.rev}: ${fig(r.before)}, ${n.old} names, ${r.rules.rows} rules in the map\n`);
  for (const a of r.after) stdout(`nothing-lost: after: ${a.file}: ${fig(a)}\n`);
  stdout(`nothing-lost: after: ${r.drop.file} (the drop list): ${fig(r.drop)}\n`);
  stdout(`nothing-lost: names: ${n.old} = ${n.new} in the new files + ${n.drop} on the drop list + ${n.also} also written as; ${n.missing} missing\n`);
  stdout(`nothing-lost: rules: ${r.rules.rows} rows, ${r.rules.anchors} first words checked: ${r.rules.once} in one place, ${r.rules.missing} missing, ${r.rules.twice} in more than one\n`);
  for (const f of r.findings) stdout(`nothing-lost: ${f}\n`);
  stdout(r.ok ? 'nothing-lost: clean\n' : `nothing-lost: FAILED, ${r.findings.length} finding${r.findings.length === 1 ? '' : 's'}\n`);
  return r.ok ? 0 : 1;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
