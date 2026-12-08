// The flow plugin's own checks: the manifest and the marketplace agree, the four skills are there
// with their credit, the third-party notice carries upstream's licence, our notes are in place,
// and nothing names a host or an address it should not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN = path.resolve(HERE, '..');
const REPO = path.resolve(PLUGIN, '..', '..');
const SKILLS = ['grill-me', 'prototype', 'tdd', 'to-spec'];
const UPSTREAM = 'https://github.com/mattpocock/skills';

const read = (...p) => fs.readFileSync(path.join(PLUGIN, ...p), 'utf8');
const json = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

/** Frontmatter as flat keys, with one level of nesting ("metadata.original-author"). */
function frontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  assert.ok(m, 'SKILL.md opens with frontmatter');
  const out = {};
  let parent = null;
  for (const line of m[1].split('\n')) {
    const nested = line.match(/^ {2}([\w-]+):\s*(.*)$/);
    const top = line.match(/^([\w-]+):\s*(.*)$/);
    if (nested && parent) out[`${parent}.${nested[1]}`] = unquote(nested[2]);
    else if (top) {
      parent = top[2] === '' ? top[1] : null;
      if (!parent) out[top[1]] = unquote(top[2]);
    } else assert.fail(`a frontmatter line is neither "key: value" nor nested: ${line.slice(0, 60)}`);
  }
  return { fields: out, body: text.slice(m[0].length) };
}
const unquote = (v) => v.replace(/^"(.*)"$/, '$1');

/** Every file in the plugin, as a path relative to it. */
function files(dir = PLUGIN) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name === 'node_modules' || e.name === '.out') return [];
    const p = path.join(dir, e.name);
    return e.isDirectory() ? files(p) : [path.relative(PLUGIN, p)];
  });
}

const manifest = json(path.join(PLUGIN, '.claude-plugin', 'plugin.json'));
const skills = Object.fromEntries(SKILLS.map((s) => [s, frontmatter(read('skills', s, 'SKILL.md'))]));
const notices = read('THIRD-PARTY-NOTICES.md');

test('the manifest and the marketplace entry agree', () => {
  assert.equal(manifest.name, 'flow');
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
  assert.equal(manifest.license, 'MIT');
  const entry = json(path.join(REPO, '.claude-plugin', 'marketplace.json')).plugins.find((p) => p.name === 'flow');
  assert.ok(entry, 'marketplace.json lists flow');
  assert.equal(entry.source, './plugins/flow');
  assert.equal(entry.version, manifest.version);
  assert.equal(entry.license, manifest.license);
});

test('exactly the four skills, each named for its folder', () => {
  assert.deepEqual(fs.readdirSync(path.join(PLUGIN, 'skills')).sort(), SKILLS);
  for (const [name, { fields }] of Object.entries(skills)) {
    assert.equal(fields.name, name);
    assert.ok(fields.description && fields.description.length > 20, `${name} has a description`);
  }
});

test('each skill credits upstream at one pinned commit', () => {
  const commits = new Set();
  for (const [name, { fields }] of Object.entries(skills)) {
    assert.equal(fields.license, 'MIT', `${name}: license`);
    assert.equal(fields['metadata.original-author'], 'Matt Pocock', `${name}: author`);
    assert.equal(fields['metadata.original-repository'], UPSTREAM, `${name}: repository`);
    assert.equal(fields['metadata.original-license'], 'MIT', `${name}: original licence`);
    assert.match(fields['metadata.original-commit'] ?? '', /^[0-9a-f]{40}$/, `${name}: commit`);
    assert.ok(fields['metadata.adaptation'], `${name}: adaptation notes`);
    commits.add(fields['metadata.original-commit']);
  }
  assert.equal(commits.size, 1, 'one pinned commit for all four');
  assert.ok(notices.includes([...commits][0]), 'the notice names the same commit');
});

test('the notice carries the MIT text and the copyright line', () => {
  assert.match(notices, /Copyright \(c\) \d{4} Matt Pocock/);
  assert.match(notices, /Permission is hereby granted, free of charge/);
  assert.match(notices, /THE SOFTWARE IS PROVIDED "AS IS"/);
  assert.ok(notices.includes(UPSTREAM));
});

test('every relative link in a skill resolves', () => {
  for (const s of SKILLS) {
    for (const f of fs.readdirSync(path.join(PLUGIN, 'skills', s))) {
      for (const [, target] of read('skills', s, f).matchAll(/\]\(([^)#\s]+)\)/g)) {
        if (/^[a-z]+:/i.test(target)) continue;
        assert.ok(fs.existsSync(path.join(PLUGIN, 'skills', s, target)), `${s}/${f} links ${target}`);
      }
    }
  }
});

test('our notes are in place', () => {
  const spec = skills['to-spec'].body;
  assert.match(skills['to-spec'].fields.description, /docs\/spec\.md/);
  assert.match(spec, /docs\/spec\.md/);
  assert.match(spec, /one living spec/i);
  assert.doesNotMatch(spec, /setup-matt-pocock-skills|ready-for-agent|triage label/);
  assert.match(spec, /<spec-template>[\s\S]*## Problem Statement[\s\S]*## Further Notes[\s\S]*<\/spec-template>/);

  const proto = skills.prototype.body;
  assert.match(proto, /\/\.dockerenv/);
  assert.match(proto, /own start command/);
  assert.match(proto, /before the real build/);
  assert.match(proto, /NOTES\.md/);
  assert.doesNotMatch(proto, /\bissue\b/);

  const tdd = skills.tdd.body;
  assert.match(tdd, /\/\.dockerenv/);
  assert.match(tdd, /one end-to-end test for each thing a user can do/);

  assert.match(skills['grill-me'].body, /design tree/);
  assert.doesNotMatch(skills['grill-me'].body, /Call the Skill tool/);
});

test('no host but the two repositories, and no address but the author\'s', () => {
  const allowedUrls = [UPSTREAM, 'https://github.com/AgentBlitz/cc-star-skills'];
  for (const f of files()) {
    if (!/\.(md|json|mjs)$/.test(f)) continue;
    const text = read(f);
    for (const [url] of text.matchAll(/https?:\/\/[^\s)'"`<>\]]+/g)) {
      assert.ok(allowedUrls.some((a) => url === a || url.startsWith(a + '/')), `${f}: ${url}`);
    }
    for (const [addr] of text.matchAll(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g)) {
      assert.ok(f === path.join('.claude-plugin', 'plugin.json') && addr === manifest.author.email, `${f}: ${addr}`);
    }
  }
});
