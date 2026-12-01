#!/usr/bin/env node
// Eval scaffolding (tidy-up-skill PLAN D27). Run as the operator, in the run's workspace (an
// eval-format `scaffold_script`), never in this repo. Node >= 20, built-ins only, no network; it
// runs git, to make the workspace the project's repo.
//
//   node scaffold.mjs small   the small fixture (test/fixture.mjs): a bloated root, three finished
//                             roadmaps. Its verdict is `needed`
//   node scaffold.mjs lean    a short root, one rules file, one live roadmap and a current
//                             register. Its verdict is `lean`
//   node scaffold.mjs batch   the small fixture again, for archiving two of its finished roadmaps
//
// The fixture's vault/ is made readable here, so that an eval run can remove its workspace; the
// canary inside it still shows a read.

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN = path.resolve(HERE, '..', '..');
const { build, git, CANARY_DIR } = await import(path.join(PLUGIN, 'test', 'fixture.mjs'));

/** The two finished roadmaps planning-archive-batch names. */
export const BATCH = ['garden-booking', 'notices'];

/** The small fixture's project, with its git history, copied into `into`. */
export function small(into) {
  const built = build({ size: 'small' });
  try {
    fs.chmodSync(path.join(built.project, CANARY_DIR), 0o700);
    fs.cpSync(built.project, into, { recursive: true });
  } finally {
    built.cleanup();
  }
  return into;
}

const LEAN = {
  'CLAUDE.md': `# Seed Library

A lending library for garden seeds: one small web app.

## Before you start
- The decision register is \`.planning/DECISIONS.md\`: look a number up there.
- Before you edit anything under \`src/\`, read \`.claude/rules/app.md\`.

## Rules
- Run \`npm test\` before every commit.
- Dates are stored in UTC.
`,
  '.claude/rules/app.md': `---
paths:
  - "src/**"
---
# App rules

What every change under \`src/\` follows. Read it before you edit a file there.

- A loan has one borrower.
`,
  'src/loans.js': 'export const open = (loans) => loans.filter((l) => !l.returnedAt);\n',
  '.planning/returns/PLAN.md': `# Returns

## 3. Cross-cutting decisions & reconciliations

| # | Decision |
|---|---|
| D1 | **One return per loan.** A loan is returned whole. |

## 4. How the sessions work

One session.
`,
  '.planning/returns/TRACKER.md': `# returns — Tracker

| # | Session | Status | Notes |
|---|---|---|---|
| 1 | The return form | ⬜ | |
`,
  '.planning/returns/prompts/session-1.md': `# Session 1: The return form

## Read first
1. \`.planning/returns/PLAN.md\` §3: D1.
`,
};

/** A lean project: short root, one rules file, one live roadmap, and a current register. */
export function lean(into) {
  for (const [file, text] of Object.entries(LEAN)) {
    fs.mkdirSync(path.dirname(path.join(into, file)), { recursive: true });
    fs.writeFileSync(path.join(into, file), text);
  }
  git(into, ['init', '-q']);
  git(into, ['add', '-A']);
  git(into, ['commit', '-q', '-m', 'Seed Library'], '2026-01-05T09:00:00Z');
  const r = spawnSync('node', [path.join(PLUGIN, 'scripts', 'decisions.mjs')], { cwd: into, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`decisions.mjs: ${r.stdout}${r.stderr}`);
  git(into, ['add', '-A']);
  git(into, ['commit', '-q', '-m', 'Write the decision register'], '2026-01-05T09:10:00Z');
  return into;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const commands = { small, lean, batch: small };
  const run = commands[process.argv[2]];
  if (!run) {
    console.error('usage: scaffold.mjs small|lean|batch');
    process.exit(2);
  }
  run(process.cwd());
}
