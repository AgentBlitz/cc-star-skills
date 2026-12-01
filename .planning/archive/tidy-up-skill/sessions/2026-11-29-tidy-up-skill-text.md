# Session: The /tidy-up skill, its references and templates, and the planning skill-lint and contract tests

**Date:** 2026-11-29
**Branch:** main
**Roadmap:** `.planning/tidy-up-skill`
**Runtime:** `opus/high (autopilot attempt 1)`

## Summary

Session 5 of the tidy-up-skill roadmap, run headless under autopilot. It wrote the `/tidy-up` skill in the `planning` plugin:
`SKILL.md` (143 lines, description 1,034 characters), six reference files (the method, the rule map, the quiz, the loading
facts, enforcement and the register) and the templates (the root, a rules file, and a tidy-up roadmap's PLAN §5 and §8 with
three session prompts). It also added the plugin's skill-lint test, covering all eight skills, and a contract test that
holds the skills' text to what `autopilot.sh` parses and holds THE RULE to its wording in every tracker. Both manifests now
name `tidy-up`. The standing gate passed: 174/174 tests, both genericity runs clean with `--require-deny`, and
`claude plugin validate` passed.

## Changes

- `plugins/planning/skills/tidy-up/SKILL.md`: new. Frontmatter, the `$P`/`$T` script folders, the route table, the Never
  list, steps 0–5 (guards, measure, map, ask, tidy in the session or as a roadmap, report), headless, old projects.
- `plugins/planning/skills/tidy-up/reference/method.md`: new. The ground rules, the guards, and each step's detail,
  including the gate and the before-and-after comparison.
- `plugins/planning/skills/tidy-up/reference/rule-map.md`: new. The four places, stale-looking clauses, splits, "From the
  other areas", "Root takes", and the drop list's groups. It points at `move.mjs --help` for the format.
- `plugins/planning/skills/tidy-up/reference/quiz.md`: new. The setup, picking the ten questions, scoring, and the log.
- `plugins/planning/skills/tidy-up/reference/loading.md`: new. The Claude Code facts with their doc links, checked
  29 Nov 2026, and how to re-check them (the `claude-code-guide` agent, an `InstructionsLoaded` hook, `/context all`).
- `plugins/planning/skills/tidy-up/reference/enforcement.md`: new. Anchored deny rules and their probes, the push-rule trap,
  and narrowing an ignore rule while keeping the ignored set unchanged.
- `plugins/planning/skills/tidy-up/reference/register.md`: new. What the register is for, creating it, and the links checked
  pair by pair.
- `plugins/planning/skills/tidy-up/templates/root.md`, `templates/rules-file.md`: new skeletons with `move.mjs` slots.
- `plugins/planning/skills/tidy-up/templates/roadmap/plan.md`, `session-retire.md`, `session-register.md`,
  `session-split.md`: new. The tidy-up roadmap's §5 and §8, and its three prompts in D14's form.
- `plugins/planning/test/skill-lint.test.mjs`: new, 26 tests, including the templates run through `move.mjs`,
  `check-rules.mjs` and `nothing-lost.mjs` on the large fixture.
- `plugins/planning/test/contract.test.mjs`: new, 8 tests.
- `plugins/planning/test/genericity.mjs`, `genericity.test.mjs`: allow `code.claude.com/docs` in `loading.md` only, with a
  test.
- `plugins/planning/scripts/decisions.mjs`: the header names planning 1.9.0, as a copied check's must.
- `plugins/planning/.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`: the descriptions name `tidy-up`.
- `.planning/tidy-up-skill/TRACKER.md`: row 5 ✅, with notes for S6, a session-log entry, and an open item updated.
- `.planning/tidy-up-skill/PLAN.md`: the status line.

## Decisions & Rationale

- **The plugin's text cites none of this roadmap's decision numbers.** A user's project has its own register, where a
  "(D18)" would read as one of its own rows. A lint test holds this.
- **D23's "Not for" check is a per-skill flag**, set where a clause exists today (handoff, tidy-up). D23 also keeps
  `/calibrate-roadmap` and `/autopilot` unchanged, and the Boundaries forbid editing the other skills.
- **The 🟡 guard greps table rows only**, because every tracker's legend line holds 🟡.
- **The roadmap path orders its sessions** retire → register and archive → split: recording comes before deleting, and the
  root moves last.
- **The templates are tested end to end** on the fixture, not only for form. A skeleton that `move.mjs` or `check-rules.mjs`
  rejects would otherwise surface only in S7's trial.

## Remaining Work

- Session 6 (the hooks): `/archive-roadmap` batch mode and the steps after a move, `/roadmap` and `/session` changes, the
  README drafts, and the skill-lint README check. `/tidy-up` step 4's archive line gets its section pointer then.
- Sessions 7–9 are by hand (D26).

## Resumption Context

Key files to review when picking this up:
- `.planning/tidy-up-skill/prompts/session-6.md`
- `.planning/tidy-up-skill/TRACKER.md` (row 5's Notes)
- `plugins/planning/test/skill-lint.test.mjs` (the `SKILLS` table) and `plugins/planning/test/contract.test.mjs`
- `plugins/planning/skills/tidy-up/SKILL.md`

Suggested opening prompt for next session:
> "/planning:session .planning/tidy-up-skill"
