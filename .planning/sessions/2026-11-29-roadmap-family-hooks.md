# Session: The hooks in /archive-roadmap, /roadmap and /session, with their tests and README drafts

**Date:** 2026-11-29
**Branch:** main
**Roadmap:** `.planning/tidy-up-skill`
**Runtime:** `opus/high (autopilot attempt 1)`

## Summary

Session 6 of the tidy-up-skill roadmap. `/archive-roadmap` takes several roadmaps in one run and, after a move, fixes the live paths its manifest listed, writes the decision register again, checks the old places and prints the budget line. `/roadmap` writes numbered decision rows, carries the numbers on across roadmaps, says where a lasting rule goes, and writes prompts that cite instead of repeating. `/session` records a `Needs decision:` answer as the next row, looks cited numbers up, and prints the budget line when a roadmap finishes. Every guard line and contract stayed word for word. The gate passed: 187 tests, both genericity runs, the plugin validation, and 10 planted failures caught.

## Changes

- `plugins/planning/skills/archive-roadmap/SKILL.md` — batch mode, the field's precedence over Shared, the live paths in the manifest, the step after the move, the wider commit pathspec, `Edit`
- `plugins/planning/skills/roadmap/SKILL.md` — the next free numbers, numbered rows, the links and the register, where a lasting rule goes, reading lists as citations
- `plugins/planning/skills/session/SKILL.md` — the numbered answer, the number lookup, the lasting rule, the budget line
- `plugins/planning/skills/tidy-up/SKILL.md`, `plugins/planning/skills/tidy-up/reference/method.md` — the archive step points at batch mode
- `plugins/planning/test/hooks.test.mjs` — new: the frozen text, the row form's round trip, the skills' commands on the fixture
- `plugins/planning/test/frozen/archive-guards.txt`, `plugins/planning/test/frozen/contracts.txt` — new: the guard lines and contracts at `6fa2f65`
- `plugins/planning/test/skill-lint.test.mjs` — the README check; "Not for" on the three skills; the archive cap at 400
- `README.md` — drafts of the planning sections
- `.planning/tidy-up-skill/PLAN.md` — the status, and the new test files in the file map
- `.planning/tidy-up-skill/TRACKER.md` — row 6, two open items, the session log
- `.planning/sessions/2026-11-29-roadmap-family-hooks.md` — this summary

## Decisions & Rationale

- The frozen text is embedded in `test/frozen/` and also compared with `6fa2f65` → the test still works in a clone without that commit
- The register step is skipped when `.planning` is git-ignored → the script would write an empty register over the real one
- A fixed file that was already modified stays out of the archive's commit → a pathspec commit would take the other work with it
- With no register, a row that replaces an earlier one names it in its text and gets no link → only `/tidy-up` makes the links file, with the sequence start it needs
- The step after the move is a numbered step 6, and the two after it moved up one → nothing else referred to their numbers

## Remaining Work

- Session 7 (by hand): the trial on the fixture, and the live archive of platform-audit. Autopilot stops there by design
- The trial must run batch mode, the precedence and the commit for real: the tests read that text, and run only its commands
- Two open items in `TRACKER.md`: paths to session logs that move, and `/session` step 2 reading `PLAN.md` whole

## Resumption Context

Key files to review when picking this up:
- `.planning/tidy-up-skill/TRACKER.md`
- `.planning/tidy-up-skill/prompts/session-7.md`
- `plugins/planning/skills/archive-roadmap/SKILL.md`

Suggested opening prompt for next session:
> "/planning:session .planning/tidy-up-skill (Session 7, by hand, started with `claude` in this repo)"
