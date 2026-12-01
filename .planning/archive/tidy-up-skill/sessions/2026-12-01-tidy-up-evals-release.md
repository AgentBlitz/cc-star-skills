# Session: Evals and release of planning 1.9.0 (tidy-up-skill S9)

**Date:** 2026-12-01
**Branch:** main
**Roadmap:** `.planning/tidy-up-skill`
**Runtime:** opus (claude-opus-5-5), interactive

## Summary

The last session of the tidy-up-skill roadmap. It wrote the evals for `/tidy-up` and the batch archive, fixed a gap they exposed (`/archive-roadmap` had no headless rule), finished the README, and released `planning` 1.9.0 with the tag `planning--v1.9.0`. No billed eval was run, by the owner's choice. Nothing is pushed.

## Changes

- `plugins/planning/evals/` — `run.sh`, `bin/git`, `lib/scaffold.mjs`, three cases (`planning-tidy-up-measure`, `planning-tidy-up-lean`, `planning-archive-batch`) and `triggers/tidy-up.json`
- `plugins/planning/test/evals-lint.test.mjs` — new: lints the cases, runs the scaffolds, checks the graders against real output
- `plugins/planning/test/hooks.test.mjs` — a test for the headless rule
- `plugins/planning/skills/archive-roadmap/SKILL.md` — headless: print the manifest, move nothing, stop
- `plugins/planning/skills/tidy-up/templates/roadmap/session-register.md` — the archive session stops headless
- `plugins/planning/.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json` — 1.9.0
- `README.md` — planning table, Install, Layout, evals and tests
- `.gitignore` — `plugins/planning/evals/results/`
- `.planning/tidy-up-skill/PLAN.md` — D35, the status line, the file map
- `.planning/tidy-up-skill/TRACKER.md` — row 9, open items, review notes, the log entry

## Decisions & Rationale

- Headless archiving moves nothing (D35) → a run with nobody to ask could otherwise take the default answer and move files
- No billed evals → the owner's choice; the cases stay for a later run

## Remaining Work

- The owner pushes `main` and `planning--v1.9.0` to `origin` and `GITLAB`
- `/archive-roadmap .planning/tidy-up-skill` retires the roadmap
- Not decided: whether `/session` step 2 should read only the parts of `PLAN.md` a prompt cites

## Resumption Context

Key files to review when picking this up:
- `.planning/tidy-up-skill/TRACKER.md`
- `plugins/planning/evals/run.sh`

Suggested opening prompt for next session:
> "/archive-roadmap .planning/tidy-up-skill"
