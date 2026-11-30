# Session: Stop Session 8 before the replay; narrow the autopilot guard (tidy-up-skill S8)

**Date:** 2026-11-30
**Branch:** main
**Roadmap:** `.planning/tidy-up-skill`

## Summary

Session 8, the replay, was started by hand and stopped by Kam before the replay ran. An autopilot started in the reference
46 seconds after its HEAD and refs were recorded, so the gate's "unchanged" comparison could not be trusted. Kam chose to wait,
then to stop for the day. Row 8 is ⛔ `Needs decision:`. One generic fault was found on the way and fixed: `/tidy-up`'s
autopilot guard tripped on any project's autopilot on the machine.

## Changes

- `plugins/planning/skills/tidy-up/SKILL.md`, `reference/method.md`: the autopilot guard counts only a process whose working
  folder is inside this project, or can't be read.
- `plugins/planning/test/tidy-guard.test.mjs`: 5 tests that run the documented check with stand-ins for `pgrep` and `lsof`.
- `.planning/tidy-up-skill/PLAN.md`: D31, the file map, and the status line.
- `.planning/tidy-up-skill/TRACKER.md`: row 8 is ⛔, with the finding, an open item and a log entry.

## Decisions & Rationale

- **The guard is narrowed (D31, Kam)** → another project's autopilot can't race a tidy here. A folder that can't be read still
  counts, so the check errs towards stopping. `/archive-roadmap`'s guard stays word for word (D16).
- **Wait rather than explain the moved refs (Kam)** → the gate compares the reference's HEAD and refs.
- **The clone and the settings file were deleted** → Kam's choice when stopping. The next attempt makes them again in minutes.
- **The reference was not read again after the wait began** → so its HEAD and refs were last compared at 11:17:25, unchanged.

## Verification

Standing gate after the fix: 193/193 tests, both genericity runs clean with `--require-deny`, `claude plugin validate` passed.
Three planted failures in the guard were caught and restored. The check printed nothing in the clone while two other projects'
autopilots were running. Session 8's own gate was not run: there is no `compare.md`.

## Remaining Work

- Session 8 from the start, once the reference's autopilot has finished. Then Session 9.

## Resumption Context

Key files to review when picking this up:
- `.planning/tidy-up-skill/TRACKER.md` (row 8, the Session 8 log entry's "For the next attempt", the open items)
- `.planning/tidy-up-skill/PLAN.md` (§3 D3, D25, D26, D31, R3, R7; §4; §5 Session 8)
- `.planning/tidy-up-skill/prompts/session-8.md`

Suggested opening prompt for next session:
> "The campaign-brief autopilot has finished. Run /planning:session .planning/tidy-up-skill to start Session 8 again."
