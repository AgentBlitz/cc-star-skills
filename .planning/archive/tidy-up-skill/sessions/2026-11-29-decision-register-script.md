# Session: tidy-up-skill S2 — the decision register script

**Date:** 2026-11-29
**Branch:** main
**Roadmap:** `.planning/tidy-up-skill`
**Runtime:** `opus/medium (autopilot attempt 1)`

## Summary

Session 2 of the tidy-up-skill roadmap added `plugins/planning/scripts/decisions.mjs`. It writes and checks the generated
decision register, `.planning/DECISIONS.md`, from every `PLAN.md` and `QUESTIONS.md` under `.planning/` and the hand-kept
`decision-links.json`. It parses the three row shapes and their quirks (D12), indexes legacy rows by roadmap (D9), lists files
with `git ls-files` (R6), and has `--check`, `--next`, `--json`, `--out` and `--help`; the help text defines both file formats
(D11). `test/decisions.test.mjs` scores the parser against both fixture sizes' `truth.json`, plants one failure per `--check`
kind and restores it, and does a read-only run over this repo. That run indexes all four plans by roadmap, and `--next` gives
D28 R36. The gate passed: 70/70 tests, both genericity runs clean with `--require-deny`, and plugin validation passed.

## Changes

- `plugins/planning/scripts/decisions.mjs` — new: the register writer and checker (Node built-ins only).
- `plugins/planning/test/decisions.test.mjs` — new: 26 tests (the fixture's truth, first words, planted failures, links
  statuses, listing, help, and a read-only run on this repo).
- `.planning/tidy-up-skill/TRACKER.md` — row 2 set to ✅, with the session-log entry.
- `.planning/sessions/2026-11-29-decision-register-script.md` — this summary.

## Decisions & Rationale

- **No `sequence` in the links file:** if any D or R number repeats across roadmaps, every row is legacy and the sequence would
  start after the highest number. If none repeats, every row is in the sequence from 1. This applies D9 literally. The script
  never writes the links file itself (Boundaries), so the first `/tidy-up` (S5) records `sequence`.
- **Ids:** sequence rows are `D28`, legacy rows `<slug>/D4`. Links name rows the same way, and padded numbers normalise
  (`D01` → `D1`).
- **Bold bullets:** these count only under a `## 3.` heading, or a `##` heading that names decisions.
- **Table text:** with two columns, the text is everything after the id cell. With three or more, it is the second cell (the
  topic).
- **First words:** the first sentence when it ends between word 4 and word 15. Otherwise the whole text when it has 15 words
  or fewer, and otherwise 15 words and "…". A full stop inside backticks doesn't end a sentence.
- **Status vocabulary:** as in the reference. `replaces` marks only the target ("replaced by X"). `amends` marks both sides,
  and `adds to` marks only the source.
- **Register order:** D rows, then R rows. Within each, legacy rows come first, by roadmap and number, then the sequence. R
  numbers are not padded (padding was specific to the reference project).
- **Exit codes:** `--json` always exits 0 and lists any problems. A stale register alone never refuses a write.

## Remaining Work

- S3 (the measure) reads `decisions.mjs --check` / `--json`: `register.{exists,current,firstDifference}`, `problems[]`,
  `counts`, `next`.
- S5 writes `decision-links.json` (with `sequence`) on a project's first tidy. S6 wires the hooks.

## Resumption Context

Key files to review when picking this up:
- `plugins/planning/scripts/decisions.mjs`
- `plugins/planning/test/decisions.test.mjs`
- `.planning/tidy-up-skill/prompts/session-3.md`

Suggested opening prompt for next session:
> "/planning:session .planning/tidy-up-skill"
