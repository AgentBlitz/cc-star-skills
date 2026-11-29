// The family's contracts (tidy-up-skill PLAN §1.3, D23): what the skills say matches what scripts/autopilot.sh greps and
// parses (the four status emoji, "Needs decision:", the prompt frontmatter), and THE RULE reads the same in /roadmap and
// in every tracker, live or archived. A contract changes in one place that every skill refers to, and this test says
// where it drifted.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PLUGIN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(PLUGIN, '..', '..');
const read = (f) => fs.readFileSync(f, 'utf8');
const skill = (name) => read(path.join(PLUGIN, 'skills', name, 'SKILL.md'));
const AUTOPILOT = read(path.join(PLUGIN, 'scripts', 'autopilot.sh'));
const SKILL_NAMES = fs.readdirSync(path.join(PLUGIN, 'skills'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
const EMOJI = /[⬜🟡✅⛔]/gu;

/** Folders one level under <dir> that hold a TRACKER.md (the depth-1 glob), as paths. */
const trackersIn = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : [])
  .filter((e) => e.isDirectory() && fs.existsSync(path.join(dir, e.name, 'TRACKER.md')))
  .map((e) => path.join(dir, e.name, 'TRACKER.md'));
const LIVE = trackersIn(path.join(REPO, '.planning'));
const ARCHIVED = trackersIn(path.join(REPO, '.planning', 'archive'));

// ---------- the four emoji ----------

/** autopilot.sh's counters: { PENDING, DONE, BLOCKED } → the grep pattern each one runs. */
function counters() {
  const out = {};
  for (const m of AUTOPILOT.matchAll(/^\s*(PENDING|DONE|BLOCKED)=\$\(grep -Ec '([^']+)' "\$TRACKER"/gm)) out[m[1]] = m[2];
  return out;
}

test('the legend in /roadmap names the four emoji autopilot.sh counts, each in its bucket', () => {
  const legend = skill('roadmap').match(/^- \*\*Legend:\*\* `([^`]+)`/m);
  assert.ok(legend, '/roadmap step 5 has the legend');
  assert.equal(legend[1], '⬜ Not started · 🟡 In progress · ✅ Done · ⛔ Blocked');
  const c = counters();
  assert.deepEqual(Object.keys(c).sort(), ['BLOCKED', 'DONE', 'PENDING']);
  assert.deepEqual(c.PENDING.match(EMOJI), ['⬜', '🟡'], 'pending is ⬜ or 🟡');
  assert.deepEqual(c.DONE.match(EMOJI), ['✅']);
  assert.deepEqual(c.BLOCKED.match(EMOJI), ['⛔']);
  for (const p of Object.values(c)) assert.ok(p.startsWith('^\\|'), `${p}: autopilot counts table rows only`);
  const pending = AUTOPILOT.match(/next_pending_row\(\) \{ grep -Em1 '([^']+)'/);
  assert.ok(pending, 'next_pending_row');
  assert.equal(pending[1], c.PENDING, 'the next pending row is found as the pending rows are counted');
});

test('/archive-roadmap counts the rows with autopilot.sh\'s own patterns', () => {
  const m = skill('archive-roadmap').match(/`grep -Ec '([^']+)'`, `'([^']+)'`, `'([^']+)'`/);
  assert.ok(m, '/archive-roadmap states its three counts');
  const c = counters();
  assert.deepEqual(m.slice(1, 4), [c.PENDING, c.DONE, c.BLOCKED]);
});

test('the skills that read a tracker use only the four emoji, and /session names all four', () => {
  for (const name of SKILL_NAMES) {
    const t = skill(name);
    for (const ch of t.match(/[⬛-⬜\u{1F7E0}-\u{1F7EB}✅⛔❌✔☑]/gu) || []) {
      assert.ok(['⬜', '🟡', '✅', '⛔'].includes(ch), `${name}: a status mark autopilot does not count: ${ch}`);
    }
  }
  const s = skill('session');
  for (const e of ['⬜', '🟡', '✅', '⛔']) assert.ok(s.includes(e), `/session names ${e}`);
});

// ---------- "Needs decision:" ----------

test('"Needs decision:" is written the way autopilot.sh greps it, everywhere', () => {
  assert.match(AUTOPILOT, /grep -q 'Needs decision:'/);
  const rule = skill('roadmap').match(/^> The last action of every session[^\n]*$/m)[0];
  assert.ok(rule.includes('`Needs decision: <question — options>`'), 'THE RULE gives the form');
  for (const name of SKILL_NAMES) {
    const t = skill(name);
    for (const m of t.matchAll(/needs decision\b(.?)/gi)) {
      if (m[0].startsWith('Needs decision')) assert.equal(m[1], ':', `${name}: "Needs decision" without its colon`);
    }
  }
  for (const name of ['session', 'autopilot', 'roadmap']) assert.ok(skill(name).includes('Needs decision:'), `${name} names it`);
});

// ---------- the prompt frontmatter ----------

/** What /calibrate-roadmap step 5c says the block holds. */
function stated() {
  const t = skill('calibrate-roadmap');
  const para = t.match(/This block is what `autopilot\.sh` parses[^\n]*/);
  assert.ok(para, '/calibrate-roadmap step 5c states the block');
  const p = para[0];
  const keys = [...p.match(/keys are ([^;]+);/)[1].matchAll(/`(\w+)`/g)].map((m) => m[1]);
  const models = [...p.match(/`model` is ([^;]+);/)[1].matchAll(/`(\w+)`/g)].map((m) => m[1]);
  const efforts = [...p.match(/`effort` is ([^;]+);/)[1].matchAll(/`(\w+)`/g)].map((m) => m[1]);
  return { keys, models, efforts, lineOne: /line 1 is `---`/.test(p) };
}

/** The values autopilot.sh accepts: the efforts its frontmatter check lets through, and the model ladder. */
function accepted() {
  const effortCase = AUTOPILOT.match(/case "\$fm_effort" in\n\s*""\|([\w|]+)\)/);
  assert.ok(effortCase, 'autopilot.sh checks the frontmatter effort');
  const ladder = AUTOPILOT.match(/next_model\(\) \{[^\n]*\n\s*case "\$1" in\n([\s\S]*?)\n\s*esac/);
  assert.ok(ladder, 'autopilot.sh has a model ladder');
  const models = new Set();
  for (const m of ladder[1].matchAll(/^\s*(\w+)\)\s+echo (\w+)/gm)) { models.add(m[1]); models.add(m[2]); }
  const keys = [...AUTOPILOT.matchAll(/frontmatter_field "\$RT_FILE" (\w+)/g)].map((m) => m[1]);
  return { efforts: effortCase[1].split('|'), models: [...models], keys };
}

test('the frontmatter /calibrate-roadmap states is the frontmatter autopilot.sh parses', () => {
  const s = stated();
  const a = accepted();
  assert.deepEqual(s.keys, ['model', 'effort', 'rationale']);
  assert.ok(s.lineOne, 'line 1 is ---');
  assert.deepEqual(a.keys.sort(), ['effort', 'model'], 'autopilot reads model and effort');
  for (const k of a.keys) assert.ok(s.keys.includes(k), `the skill states the key ${k}`);
  assert.deepEqual(s.models, ['sonnet', 'opus', 'fable']);
  for (const m of s.models) assert.ok(a.models.includes(m), `autopilot's ladder has ${m}`);
  assert.deepEqual(s.efforts, ['low', 'medium', 'high', 'max']);
  for (const e of s.efforts) assert.ok(a.efforts.includes(e), `autopilot accepts effort ${e}`);
  // /roadmap writes the block in the same form, and says so by pointing at /calibrate-roadmap.
  assert.match(skill('roadmap'), /`---`, `model:`, `effort:`, `rationale:`, `---`/);
});

/** autopilot.sh's own frontmatter_field, run on a file. */
const FIELD_FN = AUTOPILOT.match(/^frontmatter_field\(\) \{[\s\S]*?\n\}\n/m)[0];
const autopilotField = (file, key) => spawnSync('bash', ['-c', `${FIELD_FN}\nfrontmatter_field "$1" "$2"`, 'x', file, key], { encoding: 'utf8' }).stdout.trim();

test('every live prompt and every tidy-up prompt template carries a profile autopilot.sh reads as stated', () => {
  const s = stated();
  const files = [
    ...LIVE.flatMap((t) => {
      const dir = path.join(path.dirname(t), 'prompts');
      return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^session-\d+\.md$/.test(f)).map((f) => path.join(dir, f)) : [];
    }),
    ...['session-retire.md', 'session-register.md', 'session-split.md'].map((f) => path.join(PLUGIN, 'skills/tidy-up/templates/roadmap', f)),
  ];
  assert.ok(files.length >= 3, `only ${files.length} prompts`);
  for (const f of files) {
    const rel = path.relative(REPO, f);
    const t = read(f);
    assert.ok(t.startsWith('---\n'), `${rel}: line 1 is ---`);
    const block = t.slice(4, t.indexOf('\n---\n', 4));
    const keys = block.split('\n').map((l) => l.replace(/:.*/, ''));
    assert.deepEqual(keys, s.keys, `${rel}: the keys, in order`);
    const model = autopilotField(f, 'model');
    const effort = autopilotField(f, 'effort');
    assert.ok(s.models.includes(model), `${rel}: autopilot reads model "${model}"`);
    assert.ok(s.efforts.includes(effort), `${rel}: autopilot reads effort "${effort}"`);
  }
});

// ---------- THE RULE ----------

test('THE RULE reads the same in /roadmap and in every tracker, live and archived', () => {
  const rule = skill('roadmap').match(/^> The last action of every session[^\n]*$/m);
  assert.ok(rule, '/roadmap step 5 states THE RULE');
  assert.ok(LIVE.length + ARCHIVED.length >= 1, 'there is a tracker to check');
  for (const t of [...LIVE, ...ARCHIVED]) {
    const lines = read(t).split('\n');
    const line = lines.find((l) => l.includes('The last action of every session'));
    assert.equal(line, rule[0], `${path.relative(REPO, t)}: THE RULE, word for word`);
  }
});

test('no tracker has a table above its status board', () => {
  // autopilot.sh reads the session number from the tracker's first table row.
  for (const t of [...LIVE, ...ARCHIVED]) {
    const first = read(t).split('\n').find((l) => l.startsWith('|'));
    assert.match(first, /^\| # \| Session \| Status \|/, `${path.relative(REPO, t)}: the first table is the status board`);
  }
});
