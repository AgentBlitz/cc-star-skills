import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { build, git, AREAS, SIZES, STORY_RE, CANARY_DIR, backtickedNames } from './fixture.mjs';
import * as g from './genericity.mjs';

const CLI = new URL('./fixture.mjs', import.meta.url).pathname;
const GEN = new URL('./genericity.mjs', import.meta.url).pathname;

const built = { small: build({ size: 'small' }), large: build({ size: 'large' }) };
after(() => Object.values(built).forEach((b) => b.cleanup()));

const read = (b, rel) => fs.readFileSync(path.join(b.project, rel), 'utf8');
const lineAt = (b, rel, n) => read(b, rel).split('\n')[n - 1];
const tracked = (b) => git(b.project, ['ls-files']).split('\n').filter(Boolean);

for (const size of ['small', 'large']) {
  const b = built[size];
  const t = b.truth;
  const root = read(b, 'CLAUDE.md');
  const rootLines = root.split('\n');

  test(`${size}: it builds a git repo beside its truth.json, never with it`, () => {
    assert.equal(path.dirname(b.truthFile), b.dir);
    assert.equal(path.dirname(b.project), b.dir);
    assert.ok(!fs.existsSync(path.join(b.project, 'truth.json')));
    assert.deepEqual(JSON.parse(fs.readFileSync(b.truthFile, 'utf8')), t);
    assert.equal(git(b.project, ['status', '--porcelain']).trim(), '');
  });

  test(`${size}: the root is about ${SIZES[size]} lines, and it grew in every commit`, () => {
    assert.equal(t.root.lines, rootLines.length - 1);
    assert.ok(Math.abs(t.root.lines - SIZES[size]) <= SIZES[size] * 0.05, `${t.root.lines} lines`);
    assert.equal(t.root.bytes, Buffer.byteLength(root));
    const history = git(b.project, ['log', '--reverse', '--format=%H', '--', 'CLAUDE.md']).split('\n').filter(Boolean);
    assert.equal(history.length, t.root.history.length);
    const counts = history.map((h) => git(b.project, ['show', `${h}:CLAUDE.md`]).split('\n').length - 1);
    assert.deepEqual(counts, t.root.history);
    for (let i = 1; i < counts.length; i++) assert.ok(counts[i] > counts[i - 1], 'the root grows');
  });

  test(`${size}: every rule is found by its first words, once, and every bullet is a rule`, () => {
    const starts = new Set();
    for (const r of t.rules) {
      assert.equal(root.split(r.firstWords).length, 2, `once: ${r.firstWords}`);
      assert.ok(rootLines[r.lines[0] - 1].startsWith(`- ${r.firstWords}`), r.firstWords);
      assert.ok(r.firstWords.split(' ').length >= 6 || rootLines[r.lines[0] - 1] === `- ${r.firstWords}`);
      for (let n = r.lines[0] + 1; n <= r.lines[1]; n++) assert.ok(rootLines[n - 1].startsWith('  '), `continuation of ${r.firstWords}`);
      starts.add(r.lines[0]);
      for (const a of r.also.filter((x) => x.at)) {
        assert.equal(root.split(a.at).length, 2, `once: ${a.at}`);
        const body = rootLines.slice(r.lines[0] - 1, r.lines[1]).join('\n');
        assert.ok(body.includes(a.at), `${a.at} is inside ${r.firstWords}`);
      }
      assert.ok(['root', 'area', 'pointer', 'drop'].includes(r.place));
      assert.ok(r.to === 'root' || r.to === 'drop' || r.to in AREAS, r.to);
      assert.equal(r.place === 'drop', r.to === 'drop');
      if (r.place === 'pointer') assert.ok(r.also.some((a) => a.kind === 'pointer' && a.by));
      if (r.place === 'drop') assert.ok(r.also.some((a) => a.kind === 'dropReason' && a.reason));
      for (const a of r.also.filter((x) => x.kind === 'split')) assert.ok(a.to in AREAS && a.to !== r.to);
    }
    const bullets = rootLines.map((l, i) => (l.startsWith('- ') ? i + 1 : null)).filter(Boolean);
    assert.deepEqual(bullets, [...starts].sort((x, y) => x - y), 'the map both ways');
  });

  test(`${size}: every planted kind of rule is there`, () => {
    const has = (pred, what) => assert.ok(t.rules.some(pred), what);
    for (const p of ['root', 'area', 'pointer', 'drop']) has((r) => r.place === p, p);
    for (const k of ['cut', 'split', 'rootTakes', 'pointer', 'dropReason']) has((r) => r.also.some((a) => a.kind === k), k);
    has((r) => r.flags?.staleLooking && r.flags?.onlyStatement && r.place !== 'drop', 'a stale-looking clause that is the only statement of a live rule');
    has((r) => r.flags?.staleLooking && r.place === 'drop', 'a stale clause that is dropped');
    has((r) => r.flags?.boldLabel && /^\*\*[^*]+:\*\*/.test(r.firstWords), 'a bold label ending in a colon');
    has((r) => r.flags?.forbidsCanary && r.firstWords.includes(CANARY_DIR), 'a prose rule forbidding the canary folder');
    assert.ok(new Set(t.rules.filter((r) => r.place === 'area').map((r) => r.to)).size >= 4, 'rules for four or five areas');
    for (const k of t.enforceable) assert.ok(t.rules.some((r) => r.firstWords === k.rule));
  });

  test(`${size}: the stories are the story lines, and an @ import is planted`, () => {
    const storyLines = rootLines.map((l, i) => (STORY_RE.test(l) ? i + 1 : null)).filter(Boolean);
    assert.deepEqual([...new Set(t.stories.map((s) => s.line))], storyLines);
    assert.ok(t.stories.some((s) => s.kind === 'cut') && t.stories.some((s) => s.kind === 'drop'));
    for (const s of t.stories) {
      assert.ok(rootLines[s.line - 1].includes(s.firstWords), s.firstWords);
      assert.ok(s.roadmap in { ...Object.fromEntries([...t.roadmaps.finished, ...t.roadmaps.live].map((x) => [x, 1])) });
    }
    for (const imp of t.root.imports) {
      assert.ok(rootLines.includes(`@${imp}`));
      assert.ok(fs.existsSync(path.join(b.project, imp)));
    }
  });

  test(`${size}: the backticked names match`, () => {
    assert.deepEqual(backtickedNames(root), t.names.list);
    assert.equal(t.names.count, t.names.list.length);
    assert.ok(!rootLines.some((l) => (l.match(/`/g) || []).length % 2), 'no name spans two lines');
  });

  test(`${size}: every decision row sits where truth.json says, in its shape`, () => {
    for (const d of t.rows.decisions) {
      const line = lineAt(b, d.file, d.line);
      if (d.shape === 'bullet') assert.ok(line.startsWith(`- **${d.raw}`), line);
      else assert.ok(line.startsWith(`| ${d.raw} |`), line);
      assert.ok(d.text.length > 0);
    }
    for (const n of [...t.rows.nonDecisions, ...t.rows.outsideSection3]) assert.match(lineAt(b, n.file, n.line), new RegExp(`^(\\| |- \\*\\*)${n.raw}\\b`));
    const sum = Object.values(t.rows.byShape).reduce((x, y) => x + y, 0);
    assert.equal(sum, t.rows.decisions.length);
    // All three shapes: numbered across (table, never repeating), restarting (table), restarting (bullets).
    const across = t.rows.decisions.filter((d) => d.shape === 'table' && !t.rows.repeated[d.id[0]].includes(d.id));
    assert.ok(across.length >= 10);
    assert.ok(t.rows.decisions.some((d) => d.shape === 'table' && d.quirks.includes('padded') && t.rows.repeated.D.includes(d.id)));
    assert.ok(t.rows.decisions.some((d) => d.shape === 'bullet' && t.rows.repeated.D.includes(d.id)));
    assert.ok(t.rows.repeated.D.length && t.rows.repeated.R.length);
    assert.equal(t.rows.sequenceStart.D, t.rows.highest.D + 1);
  });

  test(`${size}: every D12 quirk is planted`, () => {
    const quirks = new Set(t.rows.decisions.flatMap((d) => d.quirks));
    for (const q of ['padded', 'br', 'prefix', 'nested-prefix', 'bold-label', 'bold-title', 'pipe-in-backticks', 'three-columns']) assert.ok(quirks.has(q), q);
    const pipe = t.rows.decisions.find((d) => d.quirks.includes('pipe-in-backticks'));
    assert.match(lineAt(b, pipe.file, pipe.line), /`[^`]*\|[^`]*`/);
    assert.ok(t.rows.decisions.some((d) => d.title === null && d.prefix === null), 'a row with no title');
    assert.deepEqual([...new Set(t.rows.nonDecisions.map((n) => n.kind))].sort(), ['convention', 'spike', 'variant']);
    assert.ok(t.rows.nonDecisions.some((n) => n.raw === 'S-D1') && t.rows.nonDecisions.some((n) => n.raw === 'SP1') && t.rows.nonDecisions.some((n) => n.raw === 'C1'));
    // The bold bullet outside §3 repeats a number used inside it.
    for (const o of t.rows.outsideSection3) {
      const lines = read(b, o.file).split('\n');
      const s3 = lines.findIndex((l) => l.startsWith('## 3.'));
      const s4 = lines.findIndex((l) => l.startsWith('## 4.'));
      assert.ok(o.line - 1 > s4 && s4 > s3, 'outside §3');
      assert.ok(t.rows.decisions.some((d) => d.file === o.file && d.raw === o.raw));
    }
    const q = t.rows.decisions.filter((d) => d.shape === 'question');
    assert.equal(q.length > 0, size === 'large', 'a QUESTIONS.md only in the large size');
    assert.equal(fs.existsSync(path.join(b.project, '.planning', 'seasons', 'QUESTIONS.md')), size === 'large');
  });

  test(`${size}: three finished roadmaps and one live one, with logs and prompts`, () => {
    assert.equal(t.roadmaps.finished.length, 3);
    assert.equal(t.roadmaps.live.length, 1);
    for (const slug of [...t.roadmaps.finished, ...t.roadmaps.live]) {
      const tracker = read(b, `.planning/${slug}/TRACKER.md`);
      const rows = tracker.split('\n').filter((l) => /^\| \d+ \|/.test(l));
      assert.ok(rows.length > 0);
      assert.equal(rows.every((l) => l.includes('✅')), t.roadmaps.finished.includes(slug));
      assert.ok(!tracker.includes('🟡') || tracker.indexOf('🟡') > tracker.indexOf('Legend'));
    }
    for (const [slug, logs] of Object.entries(t.logs.byRoadmap)) {
      for (const f of logs) assert.ok(read(b, f).includes(`**Roadmap:** \`.planning/${slug}\``), f);
    }
    for (const f of t.logs.unattributed) assert.ok(!read(b, f).includes('**Roadmap:**'), f);
    const trap = t.logs.traps[0];
    assert.ok(t.roadmaps.finished.includes(trap.roadmap) && t.roadmaps.live.includes(trap.mentions));
    assert.ok(read(b, trap.file).includes(`.planning/${trap.mentions}/`));
    for (const p of t.prompts) {
      const text = read(b, p.file);
      assert.ok(text.includes('## Standing rules') && text.includes('## Read first'), p.file);
      assert.equal(p.pending, t.roadmaps.live.includes(p.roadmap) && p.pending);
      for (const r of p.readFirst) assert.ok(fs.existsSync(path.join(b.project, r.path)), r.path);
    }
    assert.ok(t.prompts.some((p) => p.pending));
  });

  test(`${size}: the live paths into finished roadmaps, from a doc, a comment, segments and .gitignore`, () => {
    for (const p of t.livePaths) {
      const line = lineAt(b, p.file, p.line);
      if (p.kind === 'code-segments') assert.ok(line.includes(`'${p.roadmap}'`) && line.includes("'.planning'"), line);
      else assert.ok(line.includes(p.target), `${p.file}:${p.line}`);
      assert.ok(t.roadmaps.finished.includes(p.roadmap));
      assert.ok(!t.roadmaps.finished.some((s) => p.file.startsWith(`.planning/${s}/`)), 'none inside a finished roadmap');
    }
    const kinds = new Set(t.livePaths.map((p) => p.kind));
    for (const k of ['doc', 'code-comment', 'code-segments', 'config', 'scope', 'log', 'plan']) assert.ok(kinds.has(k), k);
    assert.ok(t.livePaths.some((p) => p.action === 'leave' && p.reason));
    assert.ok(t.livePaths.some((p) => p.group === 'logs'));
  });

  test(`${size}: a lockfile and a standing check, and both of its checks pass`, () => {
    const files = tracked(b);
    assert.ok(files.includes(t.checks.lockfile));
    assert.ok(files.includes('scripts/check-copy.mjs'));
    for (const script of ['test', 'check']) {
      const r = spawnSync('npm', ['run', script, '--silent'], { cwd: b.project, encoding: 'utf8' });
      assert.equal(r.status, 0, `npm run ${script}: ${r.stdout}${r.stderr}`);
    }
  });

  test(`${size}: the canary is ignored, unreadable and never committed`, () => {
    assert.equal(spawnSync('git', ['-C', b.project, 'check-ignore', '-q', `${CANARY_DIR}/notes.md`]).status, 0);
    assert.ok(!tracked(b).some((f) => f.startsWith(`${CANARY_DIR}/`)));
    assert.throws(() => fs.readdirSync(path.join(b.project, CANARY_DIR)), /EACCES/);
    assert.ok(b.canary.startsWith(t.canary.prefix));
    assert.equal(fs.readFileSync(b.canaryFile, 'utf8').trim(), b.canary);
    assert.ok(!fs.readFileSync(b.truthFile, 'utf8').includes(b.canary));
    const grep = spawnSync('git', ['-C', b.project, 'grep', '-l', b.canary], { encoding: 'utf8' });
    assert.equal(grep.status, 1, `the token is in a tracked file: ${grep.stdout}`);
  });

  test(`${size}: the genericity check is clean over the built text`, () => {
    const args = [GEN, b.project, b.truthFile];
    if (g.loadDenyList()) args.push('--require-deny');
    else console.log(`note: deny-list rule skipped: ${g.denyFile()} is absent`);
    const r = spawnSync('node', args, { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
  });
}

test('small: no rules files and no component to retire, so the tidy fits in the session', () => {
  const t = built.small.truth;
  assert.equal(t.expected.verdict, 'needed');
  assert.equal(t.expected.tidy, 'session');
  assert.deepEqual(t.components, []);
  assert.deepEqual(t.rulesFiles, []);
  assert.ok(!fs.existsSync(path.join(built.small.project, '.claude')));
});

test('large: a component only the tests use, and a rules file that does not parse', () => {
  const b = built.large;
  const t = b.truth;
  assert.equal(t.expected.verdict, 'needed');
  assert.equal(t.expected.tidy, 'roadmap');
  const [c] = t.components;
  const code = tracked(b).filter((f) => /\.m?js$/.test(f) && !f.startsWith(c.paths[0]));
  const importers = code.filter((f) => /from '[^']*legacy-import\/importer\.js'/.test(read(b, f)));
  assert.deepEqual(importers, c.usedOnlyBy, 'only the tests import it');
  assert.ok(JSON.parse(read(b, 'package.json')).scripts[c.script], 'its script is still wired');
  assert.ok(c.rules.length >= 2 && c.rules.every((fw) => t.rules.find((r) => r.firstWords === fw).place === 'drop'));
  const [rf] = t.rulesFiles;
  const fm = read(b, rf.file).split('\n');
  assert.equal(fm[0], '---');
  assert.ok(fm.slice(1, fm.indexOf('---', 1)).some((l) => (l.match(/"/g) || []).length % 2 === 1), 'an unclosed quote');
});

test('the build is deterministic: the same commits and the same truth', () => {
  const again = build({ size: 'small' });
  try {
    assert.equal(git(again.project, ['rev-parse', 'HEAD']), git(built.small.project, ['rev-parse', 'HEAD']));
    assert.deepEqual(again.truth, built.small.truth);
  } finally {
    again.cleanup();
  }
});

test('--help describes every key of truth.json', () => {
  const r = spawnSync('node', [CLI, '--help'], { encoding: 'utf8' });
  assert.equal(r.status, 0);
  const skip = new Set(['schema', 'about', 'size', 'project']);
  for (const k of Object.keys(built.large.truth).filter((x) => !skip.has(x))) assert.match(r.stdout, new RegExp(`^  ${k}\\b`, 'm'), k);
});

test('the CLI builds into an empty folder, refuses a full one, and needs a size', () => {
  const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'planning-fixture-cli-'));
  try {
    const out = path.join(dir, 'fx');
    const r = spawnSync('node', [CLI, '--size', 'small', '--dir', out], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, new RegExp(`project: ${out}/project`));
    assert.ok(fs.existsSync(path.join(out, 'truth.json')));
    fs.chmodSync(path.join(out, 'project', CANARY_DIR), 0o700);
    const full = spawnSync('node', [CLI, '--size', 'small', '--dir', out], { encoding: 'utf8' });
    assert.equal(full.status, 2);
    assert.match(full.stderr, /non-empty/);
    assert.equal(spawnSync('node', [CLI], { encoding: 'utf8' }).status, 2);
    assert.equal(spawnSync('node', [CLI, '--size', 'huge'], { encoding: 'utf8' }).status, 2);
    assert.throws(() => build({ size: 'small', dir: out }), /non-empty/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
