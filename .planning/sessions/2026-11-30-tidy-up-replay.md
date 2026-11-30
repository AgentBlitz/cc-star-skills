# Session: Replay /tidy-up against the hand-made tidy-up (tidy-up-skill S8)

**Date:** 2026-11-30
**Branch:** main
**Roadmap:** `.planning/tidy-up-skill`

## Summary

Session 8 ran `/tidy-up`'s audit and plan on a clone of the reference at the commit before its tidy-up, and compared every
row of its rule map and its drop list with the reference's. The skill found the same figures and kept the rule that looked
stale, but its mover could not split a hard-wrapped root, so many parts were moved whole. That, and an over-count in the
reading figure, are fixed with tests.

## Changes

- `plugins/planning/skills/tidy-up/scripts/move.mjs`, `nothing-lost.mjs`: hard-wrapped lines, `cut exactly`, fenced blocks (R38).
- `plugins/planning/scripts/measure.mjs`: sections named before a path (R39).
- `plugins/planning/skills/tidy-up/SKILL.md`, `reference/method.md`, `rule-map.md`, `enforcement.md`: the guidance the replay
  showed was missing.
- `plugins/planning/test/split-tools.test.mjs`, `measure.test.mjs`: 6 new tests.
- `.planning/tidy-up-skill/PLAN.md`: D32–D34, R38–R39 and the status line. `TRACKER.md`: row 8, Review notes, the log.

## Decisions & Rationale

- **The reference was idle, so the replay ran (D32, Kam).**
- **The session drove the replay (D33, Kam: "you do it")** in a detached terminal, with the settings
  file and hooks off. `--strict-mcp-config` left the browser extension's tools offered; nothing called them.
- **The 18 placement differences and the hand-written line are accepted (D34, Kam)**, with no second replay.

## Verification

Standing gate: 199/199 tests, both genericity runs clean with `--require-deny`, `claude plugin validate` passed. On the real root
the replay's map cuts without its workarounds: 107 rules, 1,419 names, 0 missing. `compare.md` covers 83 rows, 29 entries and 22
names; the rows' parts were read by pattern, not sentence by sentence. The clone and settings file are gone, and the reference's
HEAD and refs equal what was recorded at the start.

## Remaining Work

- Session 9: evals and release 1.9.0. The text-only fixes have not been re-run.
- Undecided: `/session` step 2 still reads `PLAN.md` whole.

## Resumption Context

Key files to review when picking this up:
- `.planning/tidy-up-skill/TRACKER.md` (Review notes › Session 8, row 8)
- `.planning/tidy-up-skill/PLAN.md` (§3 D32–D34, R38–R39; §5 Session 9)
- `.planning/tidy-up-skill/prompts/session-9.md`

Suggested opening prompt for next session:
> "Run /planning:session .planning/tidy-up-skill for Session 9 (by hand)."
