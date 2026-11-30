// Lint for the planning plugin's skill text (tidy-up-skill PLAN Session 5, D23): one table of the eight skills, their
// frontmatter, descriptions and line caps; every file and script a SKILL.md names; /planning:<x> references; the
// manifests. Then /tidy-up's own shape, and its templates run through move.mjs and check-rules.mjs on the fixture.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { build } from './fixture.mjs';
import { slotsOf } from '../skills/tidy-up/scripts/move.mjs';
import { parseFrontmatter, openingProblem } from '../skills/tidy-up/scripts/check-rules.mjs';

const PLUGIN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(PLUGIN, '..', '..');
const SKILLS_DIR = path.join(PLUGIN, 'skills');
const TIDY = path.join(SKILLS_DIR, 'tidy-up');

// The eight skills. cap: the line cap (its length at S5 plus headroom for S6's edits, at most 500). triggers: the
// description lists trigger phrases. notFor: the description says what it is not for. wrapup is exempt from both: it
// stays as it is (D23). The others without a "Not for" clause are those D23 leaves unchanged.
const SKILLS = [
  { name: 'archive-roadmap', cap: 400, triggers: true, notFor: true },
  { name: 'autopilot', cap: 120, triggers: true, notFor: false },
  { name: 'calibrate-roadmap', cap: 150, triggers: true, notFor: false },
  { name: 'handoff', cap: 90, triggers: true, notFor: true },
  { name: 'roadmap', cap: 220, triggers: true, notFor: true },
  { name: 'session', cap: 180, triggers: true, notFor: true },
  { name: 'tidy-up', cap: 200, triggers: true, notFor: true },
  { name: 'wrapup', cap: 120, triggers: false, notFor: false, exempt: true },
];

const read = (f) => fs.readFileSync(f, 'utf8');
const skillText = (name) => read(path.join(SKILLS_DIR, name, 'SKILL.md'));
const lineCount = (t) => t.replace(/\n$/, '').split('\n').length;

function frontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  assert.ok(m, 'SKILL.md opens with frontmatter');
  const fields = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([\w-]+):\s*(.*)$/);
    assert.ok(kv, `a frontmatter line is not "key: value" on one line: ${line.slice(0, 60)}`);
    fields[kv[1]] = kv[2].replace(/^"(.*)"$/, '$1').replace(/\\"/g, '"');
  }
  return { fields, body: text.slice(m[0].length) };
}

/** The text under a heading, up to the next heading of the same or a higher level. */
function section(text, heading) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => /^#+ /.test(l) && l.replace(/^#+ /, '').trim() === heading);
  assert.ok(start >= 0, `no heading "${heading}"`);
  const level = lines[start].match(/^#+/)[0].length;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    const m = lines[i].match(/^(#+) /);
    if (m && m[1].length <= level) { end = i; break; }
  }
  return lines.slice(start + 1, end).join('\n');
}

/** Every file under a folder, as paths relative to the skill folder. */
function filesUnder(dir) {
  const out = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p); else out.push(path.relative(TIDY, p));
    }
  };
  walk(dir);
  return out.sort();
}

/** The files a SKILL.md names: ${CLAUDE_PLUGIN_ROOT}/<path>, $P/<x> and $T/<x> (tidy-up's two folders), and backticked
 *  reference/, templates/ and scripts/ paths relative to its own folder. Paths are relative to the plugin. */
function namedFiles(name, text) {
  const named = new Set();
  for (const m of text.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([\w./-]+[\w-])/g)) named.add(m[1]);
  for (const m of text.matchAll(/\$P\/([\w.-]+\.m?js)/g)) named.add(`scripts/${m[1]}`);
  for (const m of text.matchAll(/\$T\/([\w.-]+\.m?js)/g)) named.add(`skills/tidy-up/scripts/${m[1]}`);
  for (const m of text.matchAll(/`((?:reference|templates|scripts)\/[\w./-]+\.\w+)`/g)) named.add(`skills/${name}/${m[1]}`);
  return named;
}

test('the table is the skills folder', () => {
  const dirs = fs.readdirSync(SKILLS_DIR, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
  assert.deepEqual(SKILLS.map((s) => s.name).sort(), dirs);
  for (const s of SKILLS) assert.ok(s.cap <= 500, `${s.name}: a cap of at most 500 lines`);
});

for (const s of SKILLS) {
  test(`${s.name}: its name, description and line cap`, () => {
    const text = skillText(s.name);
    const { fields } = frontmatter(text);
    assert.equal(fields.name, s.name, 'the name is the folder');
    const d = fields.description;
    assert.ok(d, 'a description');
    assert.ok(d.length <= 1536, `the skill listing cuts a description at 1,536 characters (this is ${d.length})`);
    if (!s.exempt) {
      const trig = d.slice(d.indexOf('Triggers on'));
      assert.ok(d.includes('Triggers on'), 'it lists its triggers');
      assert.ok((trig.match(/"[^"]+"/g) || []).length >= 3, 'at least three quoted trigger phrases');
    }
    if (s.notFor) assert.ok(d.includes('Not for'), 'it says what it is not for');
    const n = lineCount(text);
    assert.ok(n <= s.cap, `${n} lines, over its cap of ${s.cap}`);
  });

  test(`${s.name}: every file it names exists, and every script it names runs --help`, () => {
    const named = namedFiles(s.name, skillText(s.name));
    for (const f of named) assert.ok(fs.existsSync(path.join(PLUGIN, f)), `SKILL.md names ${f}, which doesn't exist`);
    for (const f of [...named].filter((x) => /\.m?js$/.test(x))) {
      const r = spawnSync(process.execPath, [path.join(PLUGIN, f), '--help'], { encoding: 'utf8' });
      assert.equal(r.status, 0, `${f} --help exits 0`);
      assert.match(r.stdout, /^usage: /, `${f} --help prints its usage`);
    }
  });
}

test('every /planning:<x> in the skills, the README and the manifests names a real skill', () => {
  const names = new Set(SKILLS.map((s) => s.name));
  const texts = [
    ...SKILLS.map((s) => skillText(s.name)),
    ...filesUnder(TIDY).filter((f) => f.endsWith('.md')).map((f) => read(path.join(TIDY, f))),
    read(path.join(REPO, 'README.md')),
    read(path.join(PLUGIN, '.claude-plugin', 'plugin.json')),
  ];
  let seen = 0;
  for (const t of texts) {
    for (const m of t.matchAll(/\/planning:([a-z][\w-]*)/g)) {
      seen++;
      assert.ok(names.has(m[1]), `/planning:${m[1]} names no skill`);
    }
  }
  assert.ok(seen >= 3, `found only ${seen} /planning:<x> references`);
});

test('plugin.json and the marketplace entry list every skill', () => {
  const plugin = JSON.parse(read(path.join(PLUGIN, '.claude-plugin', 'plugin.json')));
  const market = JSON.parse(read(path.join(REPO, '.claude-plugin', 'marketplace.json'))).plugins.find((p) => p.name === 'planning');
  assert.ok(market, 'the marketplace has a planning entry');
  for (const s of SKILLS) {
    const word = new RegExp(`(^|[\\s,(/])${s.name}([\\s,).:/]|$)`);
    assert.match(plugin.description, word, `plugin.json's description names ${s.name}`);
    assert.match(market.description, word, `the marketplace's description names ${s.name}`);
  }
});

test('the README lists the eight skills: a row each in the planning table, and a clause in "Which one?"', () => {
  // Not section(): the README's code blocks hold "# comment" lines.
  const planning = read(path.join(REPO, 'README.md')).split(/^## /m).find((p) => p.startsWith('The `planning` plugin\n'));
  const rows = [...planning.slice(0, planning.indexOf('\n### ')).matchAll(/^\| `\/([\w-]+)` *\|/gm)].map((m) => m[1]);
  assert.deepEqual(rows.sort(), SKILLS.map((s) => s.name).sort());
  const which = planning.match(/\*\*Which one\?\*\*[\s\S]*?\n\n/)[0];
  for (const s of SKILLS) assert.ok(which.includes(`\`/${s.name}\``), `"Which one?" names /${s.name}`);
  for (const h of ['Numbered decisions and the register', 'Archiving finished roadmaps', 'Tidying a project\'s context']) {
    assert.match(planning, new RegExp(`^### ${h}$`, 'm'));
  }
});

// ---------- /tidy-up ----------

const TIDY_SKILL = skillText('tidy-up');

test('tidy-up: the frontmatter the plan gives it', () => {
  const { fields } = frontmatter(TIDY_SKILL);
  assert.equal(fields['allowed-tools'], '[Read, Write, Edit, Glob, Grep, Bash, Agent, AskUserQuestion]');
  assert.ok(fields['argument-hint'], 'an argument-hint');
  const d = fields.description;
  for (const phrase of ['tidy up', 'CLAUDE.md is too big', 'slim the context', '/tidy-up']) {
    assert.ok(d.includes(`"${phrase}"`), `a trigger: ${phrase}`);
  }
  const not = d.slice(d.indexOf('Not for'));
  for (const away of ['/archive-roadmap', '/init']) assert.ok(not.includes(away), `it turns away to ${away}`);
});

test('tidy-up: every file under reference/, templates/ and scripts/ is named, and nothing named is missing', () => {
  const named = namedFiles('tidy-up', TIDY_SKILL);
  for (const f of ['reference', 'templates', 'scripts'].flatMap((d) => filesUnder(path.join(TIDY, d)))) {
    assert.ok(named.has(`skills/tidy-up/${f}`), `SKILL.md never names ${f}`);
  }
  for (const s of ['measure.mjs', 'decisions.mjs', 'check-paths.mjs']) assert.ok(named.has(`scripts/${s}`), `SKILL.md names $P/${s}`);
  const { body } = frontmatter(TIDY_SKILL);
  assert.match(body, /`\$P` is `\$\{CLAUDE_PLUGIN_ROOT\}\/scripts`/);
  assert.match(body, /`\$T` is `\$\{CLAUDE_PLUGIN_ROOT\}\/skills\/tidy-up\/scripts`/);
});

test('tidy-up: the route, the Never list, steps 0 to 5 each with its reference file, headless, and old projects', () => {
  const route = section(TIDY_SKILL, 'Route by `$ARGUMENTS`');
  for (const arg of ['(none)', '`measure`', '`roadmap`']) assert.ok(route.includes(`| ${arg}`), `route: ${arg}`);
  const never = section(TIDY_SKILL, 'Never').replace(/\s+/g, ' ');
  for (const w of ['Change what the project does', 'Lose a rule', 'kept, moved, cut to a pointer', 'dropped with a reason',
    'Reopen, renumber or reword a decision', 'Edit an archived roadmap', 'Retype text it moves', 'Read a session log whole',
    'Open what the project forbids', 'consent']) {
    assert.ok(never.includes(w), `Never: ${w}`);
  }
  const steps = section(TIDY_SKILL, 'The steps');
  const at = (n) => steps.search(new RegExp(`^\\*\\*${n}\\. `, 'm'));
  for (let n = 0; n <= 5; n++) {
    assert.ok(at(n) >= 0, `step ${n}`);
    const part = steps.slice(at(n), n < 5 ? at(n + 1) : steps.length);
    assert.match(part, /`reference\/[\w-]+\.md`/, `step ${n} names its reference file`);
  }
  const tidy = steps.slice(at(4), at(5)).replace(/\s+/g, ' ');
  for (const g of ['nothing-lost.mjs', 'check-rules.mjs', 'check-paths.mjs', 'decisions.mjs --check', 'before-and-after', 'quiz']) {
    assert.ok(tidy.includes(g), `the in-session gate: ${g}`);
  }
  assert.match(tidy, /\/archive-roadmap/);
  assert.match(tidy, /`\/calibrate-roadmap`'s steps 2–4, then its step 5/);
  assert.match(steps, /\*\*Headless\*\*[^\n]*\n?[^\n]*steps 0 and 1[^]*write nothing/);
  const old = section(TIDY_SKILL, 'Old projects');
  for (const w of ['Node', 'git', 'CLAUDE.md', '.planning/', 'numbered decision rows', '.claude/rules/', 'a register']) {
    assert.ok(old.includes(w), `old projects: ${w}`);
  }
});

test('tidy-up: the reference files point at the formats\' homes and hold what the plan gives them', () => {
  const ref = (f) => read(path.join(TIDY, 'reference', f)).replace(/\s+/g, ' ');
  assert.match(ref('rule-map.md'), /`move\.mjs --help`/);
  for (const w of ['Pointer', 'Drop', 'Area', 'Root', 'only** statement', 'Split at the sentence', 'From the other areas', 'Root takes', 'The drop list']) {
    assert.ok(ref('rule-map.md').includes(w), `rule-map.md: ${w}`);
  }
  assert.match(ref('register.md'), /`decisions\.mjs --help`/);
  assert.match(ref('register.md'), /cannot be inferred/);
  assert.match(ref('quiz.md'), /fresh subagent/);
  assert.match(ref('quiz.md'), /register lookup/);
  assert.match(ref('quiz.md'), /right or wrong against the old file/);
  const loading = ref('loading.md');
  assert.match(loading, /Checked against the docs on \d{1,2} \w+ \d{4}/);
  assert.match(loading, /https:\/\/code\.claude\.com\/docs\//);
  for (const w of ['claude-code-guide', 'InstructionsLoaded']) assert.ok(loading.includes(w), `loading.md: ${w}`);
  const enf = ref('enforcement.md');
  for (const w of ['`//x`', '`/x`', '`**/x`', 'probe', 'push-rule trap', '`git ls-files --others --ignored --exclude-standard --directory', '`git ls-files -ci --exclude-standard`']) {
    assert.ok(enf.includes(w), `enforcement.md: ${w}`);
  }
});

test('tidy-up: the skill text cites none of this roadmap\'s decision numbers', () => {
  // A user's project has its own D and R numbers; a "(D18)" in the skill would read as theirs.
  for (const f of ['SKILL.md', ...filesUnder(path.join(TIDY, 'reference'))]) {
    const t = read(path.join(TIDY, f));
    assert.ok(!/\((?:D|R)\d+\)|\b(?:D|R)\d+'s\b/.test(t), `${f} cites a decision number`);
  }
});

test('tidy-up: the roadmap templates', () => {
  const plan = read(path.join(TIDY, 'templates/roadmap/plan.md'));
  assert.match(plan, /^## 5\. /m);
  assert.match(plan, /^## 8\. The rule map/m);
  for (const s of ['Retire', 'The register and the archive', 'The split']) assert.match(plan, new RegExp(`^### Session \\d+: ${s}`, 'm'));
  assert.match(plan.replace(/\s+/g, ' '), /found by its first words/);
  assert.match(plan, /^\| Lines \| First words \| To \| Also \|$/m);
  for (const f of ['session-retire.md', 'session-register.md', 'session-split.md']) {
    const t = read(path.join(TIDY, 'templates/roadmap', f));
    for (const h of ['## Read first', '## Objective', '## Do', '## Boundaries', '## Verification gate', '## Finish']) {
      assert.ok(t.includes(`\n${h}\n`), `${f}: ${h}`);
    }
    assert.match(t, /^\*\*Decisions this session applies:\*\* /m, `${f}: the decisions line`);
    assert.match(t, /^\*\*Standing rules:\*\* the root `CLAUDE\.md`/m, `${f}: the standing rules as one line`);
    assert.match(t, /\/planning:session/, `${f}: the /session alternative`);
  }
});

// ---------- the templates, run through move.mjs and check-rules.mjs on the fixture ----------

const fx = build({ size: 'large' });
const temps = [];
after(() => {
  fx.cleanup();
  temps.forEach((d) => fs.rmSync(d, { recursive: true, force: true }));
});

test('tidy-up: templates/root.md and templates/rules-file.md are skeletons move.mjs fills, and check-rules passes', () => {
  const rootTpl = read(path.join(TIDY, 'templates/root.md'));
  const rulesTpl = read(path.join(TIDY, 'templates/rules-file.md'));
  const rs = slotsOf(rootTpl, 'root.md');
  assert.deepEqual(rs.problems, []);
  for (const k of ['rules intro', 'rules', 'other']) assert.ok(rs.slots.has(k), `root.md has the "${k}" slot`);
  const fs1 = slotsOf(rulesTpl, 'rules-file.md');
  assert.deepEqual(fs1.problems, []);
  assert.deepEqual([...fs1.slots.keys()].sort(), ['other', 'rules']);
  const fm = parseFrontmatter(rulesTpl);
  assert.ok(fm.ok, fm.problem);
  assert.equal(openingProblem(rulesTpl.split('\n'), fm.end + 1), null);

  // Fill the placeholders as a tidy would, then split the large fixture with them.
  const P = fx.project;
  const T = fx.truth;
  const areas = Object.keys(T.areas);
  const W = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'skill-lint-')));
  temps.push(W);
  const SK = path.join(W, 'skeletons');
  fs.mkdirSync(SK);
  const routing = areas.map((a) => `  - before you edit anything under ${T.areas[a].globs.map((g) => `\`${g.replace(/\*\*$/, '')}\``).join(' or ')}: read \`.claude/rules/${a}.md\`;`);
  const root = rootTpl
    .replace('# <Project name>', '# The project')
    .replace(/^- \*\*Decisions:\*\*[^\n]*\n[^\n]*\n/m, '') // the fixture has no register
    .replace(/^ {2}- before you edit anything under `<globs>`[^\n]*$/m, routing.join('\n'));
  assert.ok(!/<[A-Z][^>]*>/.test(root.replace(/<!--[^>]*-->/g, '')), 'no placeholder is left in the root');
  fs.writeFileSync(path.join(SK, 'root.md'), root);
  for (const a of areas) {
    const t = rulesTpl
      .replace(/^paths:\n[\s\S]*?\n---$/m, `paths:\n${T.areas[a].globs.map((g) => `  - "${g}"`).join('\n')}\n---`)
      .replace('# <Area title>', `# ${T.areas[a].heading}`)
      .replace(/^<Line 1[^\n]*$/m, `The rules for ${T.areas[a].globs.map((g) => `\`${g}\``).join(' and ')}.`)
      .replace(/^<Line 2[^\n]*$/m, 'The rules that hold in every session are in the root CLAUDE.md.');
    assert.ok(!/<[A-Z][^>]*>/.test(t.replace(/<!--[^>]*-->/g, '')), `no placeholder is left in ${a}.md`);
    fs.writeFileSync(path.join(SK, `${a}.md`), t);
  }
  const esc = (s) => s.replace(/\|/g, '\\|');
  const alsoCell = (r) => (r.also || []).map((x) => ({
    cut: () => `cut "${x.at}"`,
    split: () => `split at "${x.at}" → ${x.to}`,
    rootTakes: () => `root takes "${x.at}"`,
    pointer: () => `pointer → ${x.by}`,
    dropReason: () => `drop (${x.reason})`,
  }[x.kind])()).join('; ');
  // The old root's opening and its import line are rules too (as in split-tools.test.mjs); they go to the intro slot.
  const opening = ['| 3-4 | Plotbook books community garden plots: gardeners | root#intro | |', '| 6 | @docs/house-style.md | root#intro | |'];
  const map = path.join(W, 'rule-map.md');
  fs.writeFileSync(map, `| Lines | First words | To | Also |\n|---|---|---|---|\n${[
    ...opening,
    ...T.rules.map((r) => `| ${r.lines[0]}-${r.lines[1]} | ${esc(r.firstWords)} | ${r.to} | ${esc(alsoCell(r))} |`),
  ].join('\n')}\n`);
  const run = (cli, args) => spawnSync(process.execPath, [cli, ...args], { cwd: P, encoding: 'utf8' });
  const drop = path.join(W, 'drop-list.md');
  const mv = run(path.join(TIDY, 'scripts/move.mjs'), ['--map', map, '--old', 'CLAUDE.md', '--skeletons', SK,
    '--root', path.join(P, 'CLAUDE.md'), '--rules-dir', path.join(P, '.claude/rules'), '--drop', drop]);
  assert.equal(mv.status, 0, mv.stdout + mv.stderr);
  const newRoot = read(path.join(P, 'CLAUDE.md'));
  assert.ok(lineCount(newRoot) <= 200, `the root from the template: ${lineCount(newRoot)} lines`);
  assert.match(newRoot, /^## Before you start$/m);
  const rules = run(path.join(TIDY, 'scripts/check-rules.mjs'), []);
  assert.equal(rules.status, 0, rules.stdout + rules.stderr);
  const lost = run(path.join(TIDY, 'scripts/nothing-lost.mjs'), ['--old', 'CLAUDE.md', '--map', map, '--drop', drop,
    path.join(P, 'CLAUDE.md'), ...areas.map((a) => path.join(P, '.claude/rules', `${a}.md`))]);
  assert.equal(lost.status, 0, lost.stdout + lost.stderr);
});
