# Session: tidy-up-skill S3 — the context measure

**Date:** 2026-11-29
**Branch:** main
**Roadmap:** `.planning/tidy-up-skill`
**Runtime:** `opus/medium (autopilot attempt 1)`

## Summary

Session 3 of the tidy-up-skill roadmap added `plugins/planning/scripts/measure.mjs`. It measures a project's context against
its budgets and gives a verdict of lean, due or needed (D6). It reports what loads at start and on demand, the user's own files
(read only), the words each live prompt makes a session read (R7), finished roadmaps not yet archived, the register's state
through `decisions.mjs`, story lines, and live paths into archived roadmaps. `--brief` prints the one-line budget statement (D15).
It also exports the shared tokenizer (D20) for S4's `nothing-lost.mjs`. 35 new tests cover both fixture sizes against
`truth.json`, hand-made lean, due and needed projects, `.claude/budgets.json` (honoured, and four kinds of bad file), a fake HOME
that is never written, ignored files that are never opened, and this repo. The standing gate passed: 105/105 tests, both
genericity runs clean, validate passed. On this repo `--brief` prints one line naming platform-audit, with no `?`.

## Changes

- `plugins/planning/scripts/measure.mjs` — new: the measure, its `--json`, `--brief` and `--help`, and the exported tokenizer.
- `plugins/planning/test/measure.test.mjs` — new: 35 tests.
- `.planning/tidy-up-skill/TRACKER.md` — row 3 ✅, an open item for S7 (live paths), and the Session 3 log entry.
- `.planning/sessions/2026-11-29-context-measure-script.md` — this summary.

## Decisions & Rationale

- `.claude/budgets.json` takes the shape `{ root: { lines, bytes }, rules: { lines }, dueAt }`, with every part optional. A bad
  file means the defaults, with a note. The plan named the file but not its shape; this one mirrors D6's three maxima and its 80%.
- A missing register is "none" rather than stale. D6 makes only a stale register a due reason, and the fixture's expected
  verdict lists no register reason.
- An ignored `CLAUDE.local.md` is named but not read, because D5 (never open an ignored file) outranks completeness.
- In the reading figure, a cited file that already loads at start is counted once, and the user's own files are kept apart.
  This keeps the figure about the project itself and comparable across machines.
- Exit codes follow §2.3: 0 lean, 1 due or needed, 2 a usage error. `--json` always exits 0, as `decisions.mjs` does.

## Remaining Work

- S4: the split tools (`check-paths.mjs`, `nothing-lost.mjs` using `words` and `names` from `measure.mjs`, `move.mjs`).
- S7: decide which of the 5 live paths into archived roadmaps on this repo to fix, and which to leave (TRACKER open item).

## Resumption Context

Key files to review when picking this up:
- `plugins/planning/scripts/measure.mjs`
- `plugins/planning/test/measure.test.mjs`
- `.planning/tidy-up-skill/prompts/session-4.md`

Suggested opening prompt for next session:
> "/planning:session .planning/tidy-up-skill"
