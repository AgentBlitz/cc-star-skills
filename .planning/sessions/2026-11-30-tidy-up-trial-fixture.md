# Session: Trial of /tidy-up on the fixture, and the live archive of platform-audit

**Date:** 2026-11-30
**Branch:** main
**Roadmap:** `.planning/tidy-up-skill`
**Runtime:** `opus, by hand (effort not recorded)`

## Summary

Ran Session 7 of the tidy-up-skill roadmap by hand. The user answered its `Needs decision` by running it now (D28). Preflight
was green (187/187, plugin 1.8.0). The user ran `/planning:tidy-up` with the working copy in a second terminal on the small
fixture. It archived the three finished roadmaps in one batch commit and split the root (353 → 46 lines, 5 rules files,
register of 38 rows). From here, the following were all clean: `nothing-lost` (192 names, 148 first words once each),
`check-rules`, `check-paths --old`, `decisions.mjs --check`, the lockfile, both standing checks' counts, and the canary
(never in the transcript). The quiz scored 10 of 10. The run measured *due*, not *lean*, because `measure.mjs` counted the
scope mention the archive rightly left; that is fixed. On the large fixture it wrote a valid three-session tidy-up roadmap.
The autopilot dry-run resolves session 1, every prompt's frontmatter parses, and `move.mjs --check` finds every rule. It
proposes retiring `legacy-import` first. 245 of 289 rules matched `truth.json`, and the user ruled on the two kinds of miss
(D29). The user then ran the new `/archive-roadmap` on `.planning/platform-audit` in this repo. The manifest listed every
item the prompt names, and a conflict it raised (audit's `--added` test) was settled by fixing the test (D30). It committed
`51e99fd`, with audit's tests at 105/105 and its deny-list rule active. Seven findings were fixed in the plugin and recorded,
with the rest, in `TRACKER.md` › Review notes; the user approved them as they are.

## Changes

- `plugins/planning/scripts/measure.mjs` — a bare `.planning/<slug>/` is a scope mention, listed and not counted (R36); `--help` says so
- `plugins/planning/skills/tidy-up/scripts/nothing-lost.mjs` — ends with a verdict line, so a cut-off output still shows the result
- `plugins/planning/skills/tidy-up/SKILL.md` — step 2 names pointers; step 5's commit follows `/archive-roadmap`'s own
- `plugins/planning/skills/tidy-up/reference/method.md` — the ignored set by `git ls-files … --directory`; confirmed code-path fixes allowed (R37)
- `plugins/planning/skills/tidy-up/reference/enforcement.md` — the same ignored-set command when narrowing an ignore rule
- `plugins/planning/skills/tidy-up/reference/rule-map.md` — every rule about a retired component drops, the data it left included (D29)
- `plugins/planning/skills/tidy-up/templates/roadmap/session-split.md` — the ignored-set command and wording
- `plugins/planning/test/measure.test.mjs` — a scope-mention test; the "this repo" test now holds after the archive instead of skipping
- `plugins/planning/test/skill-lint.test.mjs` — expects the new ignored-set command in `enforcement.md`
- `.planning/tidy-up-skill/PLAN.md` — D28, D29, D30, R36, R37
- `.planning/tidy-up-skill/TRACKER.md` — row 7 ✅, Review notes, open items, session-log entry
- (in `51e99fd`, the archive's own commit) `.planning/platform-audit/` and its 12 logs → `.planning/archive/platform-audit/`, `DIGEST.md`; `.gitignore:21`; `plugins/audit/test/genericity.mjs:6,:30`; `plugins/audit/test/genericity.test.mjs` (D30)

## Decisions & Rationale

- A bare folder mention is a scope, not a live path (R36) → it is deterministic, matches D16's "leave" reason, and lets a
  correctly archived project measure *lean*. A full stop after the slash still counts as bare (audit's `:194`).
- `git ls-files --others --ignored --exclude-standard --directory` for the ignored set (R37) → it lists an ignored folder
  without opening it, where `git status --ignored` tried to open the forbidden `vault/` and compared two empty lists.
- The large fixture's area `tests` was accepted, and "Legacy rows" drops (D29, the user's rulings).
- audit's `--added` test makes and removes its probe folder (D30, the user's choice over re-pointing the scope or dropping the test).
- The live archive ran in a second terminal with `--plugin-dir`, because this session's installed 1.8.0 has the old
  `/archive-roadmap` text.

## Remaining Work

- Session 8 (the replay, by hand), started with `--add-dir /Users/kstar/_Dev/campaign-brief`.
- Outside this roadmap: user-guides' two live paths and showcase's README still point into archived roadmaps.
- For S8: `/session` step 2 still says to read `PLAN.md` whole.

## Resumption Context

Key files to review when picking this up:
- `.planning/tidy-up-skill/TRACKER.md` (Review notes › Session 7)
- `.planning/tidy-up-skill/prompts/session-8.md`
- `plugins/planning/scripts/measure.mjs`, `plugins/planning/skills/tidy-up/reference/method.md`

Suggested opening prompt for next session:
> "/planning:session .planning/tidy-up-skill"
