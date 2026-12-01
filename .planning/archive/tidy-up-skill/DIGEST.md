> **Archived:** 2026-12-01 · **Sessions:** 9/9 ✅ · **Outcome:** `/tidy-up`, its scripts and the growth guards shipped in `planning` 1.9.0

# tidy-up-skill: digest

## What was built

- `/tidy-up`, a new `planning` skill: it measures what a project's sessions load, says *needed*, *due* or *lean*, then tidies in the session or writes a tidy-up roadmap.
- Scripts (Node built-ins only): `decisions.mjs`, `measure.mjs` and `check-paths.mjs`, shared by the plugin; `check-rules.mjs`, `nothing-lost.mjs` and `move.mjs`, the skill's own.
- Growth guards: several roadmaps in one `/archive-roadmap` run, with steps after the move; numbered decisions, a generated register, rule placement, cited reads and a budget line in `/roadmap` and `/session`.
- The dev side: a test harness, a fixture, a genericity check, a skill lint, a contract test and evals. The trials were the fixture, this repo, and a replay against the reference's hand-made tidy-up.

## Key decisions

- **D2, D9, D11, D12:** decisions are numbered across the project and indexed in a generated `.planning/DECISIONS.md`; links are kept by hand in `decision-links.json`, as they can't be inferred. Legacy restarting numbers are indexed by roadmap, never renumbered.
- **D6, R5, R36:** the maxima are 250 lines / 20,480 bytes (root) and 320 lines (a rules file), overridable in `.claude/budgets.json`; due at 80%. A tidy aims at 200/256, so that it then measures lean.
- **D7:** in the session when the root is under about 400 lines and no component needs retiring, otherwise a roadmap. Headless `/tidy-up` reports and writes nothing.
- **D8, R8, R38:** `move.mjs` cuts text from HEAD by first words and never retypes it, and checks the map both ways. Session 8 made it handle hard-wrapped roots.
- **D13, D14, D15:** lasting rules go in their area's rules file, without their story; prompts cite instead of restating; the budget line is a statement, because a `?` near the end of a no-progress autopilot run reads as needs-human.
- **D16, D35:** an archive batch has one manifest, one question and one commit, and any guard that trips stops it all. A log's `**Roadmap:**` field outranks the Shared tier. Headless prints the manifest and moves nothing.
- **D17, R3:** deny rules only with consent, anchored and probed. Bash denies are best effort, so the prose rules stay.
- **D18, D19, D20, R37:** a tidy never changes what a project does: gates compare before and after, `nothing-lost.mjs` accounts for names, and a quiz by a fresh subagent repeats until 10/10. The ignored set is listed without opening ignored folders.
- **D22:** the genericity check finds its git-ignored deny list at the live or the archived path, and gates use `--require-deny`, so a lost list fails.
- **D23, D24:** `autopilot.sh`, `/autopilot`, `/wrapup`, `/handoff` and `/calibrate-roadmap` stay unchanged, with a contract test on what autopilot parses.
- **D31, D34:** the autopilot guard counts only this project's (or an unreadable working folder). The replay's 18 placement differences in 83 map rows, and one hand-written line, were accepted.
- From the logs: `check-rules.mjs` keeps its own `readBudgets`, because it is copied into projects (a test proves it agrees with `measure.mjs`); the register step is skipped when `.planning` is git-ignored, or it would write an empty one; the plugin's text cites none of this roadmap's decision numbers, held by a lint test.

## Gate results

Every session also ran both genericity checks and `claude plugin validate`, all clean.

| # | Session | Result |
|---|---|---|
| 1 | The harness and the fixture | ✅ 44/44 |
| 2 | The register | ✅ 70/70; every planted `--check` failure caught |
| 3 | The measure | ✅ 105/105 |
| 4 | The split tools | ✅ 139/139; large fixture: 291 rules placed, 0 names missing, rules reassemble byte for byte |
| 5 | `/tidy-up` itself | ✅ 174/174; `SKILL.md` 143 lines (cap 200) |
| 6 | The hooks | ✅ 187/187; guards word for word against `6fa2f65`; 10 planted failures caught |
| 7 | Trial: fixture and this repo (by hand) | ✅ 188/188; quiz 10/10; 245/289 rules agree with the truth, the rest ruled on (D29); audit 105/105 |
| 8 | The replay (by hand) | ✅ 199/199; verdicts for 83 rows, 29 drop-list entries and 22 names; reference unchanged |
| 9 | Evals and release 1.9.0 (by hand) | ✅ 219/219; tag `planning--v1.9.0`; no billed eval run |

Autopilot: 6 runs — log at `autopilot/autopilot.log`

## Deviations from PLAN.md

- **S4:** `check-rules.mjs` does not import `measure.mjs`'s `readBudgets`; `move.mjs --help` gives the drop-list form, not §5's (R8).
- **S5:** D23's "Not for" lint became a per-skill `notFor` flag; the genericity check allows `code.claude.com/docs` in `loading.md` only.
- **S7:** the autopilot attempt stopped by design (D26) and was redone by hand (D28). The live archive of platform-audit (`51e99fd`) ran in a second terminal, as the session's installed 1.8.0 had the old skill text.
- **S8:** the first attempt was stopped before the replay. In the second, the session drove the replay (D33), both attempts read the reference with git commands outside §4's three, and `--strict-mcp-config` left the browser extension's tools offered (not called). No second replay followed (D34), so that session's skill-text fixes were not re-run by one.
- **Left open at S9:** `/session` step 2 still reads `PLAN.md` whole; user-guides' deny list is still lost; the eval graders and the trigger set are unscored; `planning-archive-batch` is to be run when no other autopilot is running.

## Final file map

- `.claude-plugin/marketplace.json`, `README.md`, `.gitignore`
- `plugins/planning/`: `package.json` (new), `.claude-plugin/plugin.json`
- `plugins/planning/scripts/` (new): `decisions.mjs`, `measure.mjs`, `check-paths.mjs`
- `plugins/planning/skills/tidy-up/` (new): `SKILL.md`; `scripts/` (`check-rules.mjs`, `move.mjs`, `nothing-lost.mjs`); `reference/` (`method`, `rule-map`, `enforcement`, `loading`, `quiz`, `register`); `templates/` (`root.md`, `rules-file.md`, `roadmap/` `plan`, `session-retire`, `session-register`, `session-split`)
- `plugins/planning/skills/{archive-roadmap,roadmap,session}/SKILL.md`
- `plugins/planning/test/` (new): `fixture.mjs`, `genericity.mjs`, ten `*.test.mjs` files, `frozen/`
- `plugins/planning/evals/` (new): `run.sh`, `bin/git`, `lib/scaffold.mjs`, three cases, `triggers/tidy-up.json`
- `plugins/audit/test/`: `genericity.mjs`, `genericity.test.mjs`; `.planning/archive/platform-audit/` (its archive, `51e99fd`)

Drift: every file PLAN.md §6 listed was touched. Touched but not listed: `plugins/audit/test/genericity.test.mjs` (D30), and this roadmap's own `PLAN.md`, `TRACKER.md` and `prompts/session-7.md`.

## Where everything went

- `.planning/tidy-up-skill/` → `.planning/archive/tidy-up-skill/`, whole.
- From `.planning/sessions/` → `sessions/` here (11 logs):
  - `2026-11-29-context-measure-script.md`
  - `2026-11-29-decision-register-script.md`
  - `2026-11-29-planning-test-harness.md`
  - `2026-11-29-roadmap-family-hooks.md`
  - `2026-11-29-split-tools-scripts.md`
  - `2026-11-29-tidy-up-skill-text.md`
  - `2026-11-29-tidy-up-trial-stop.md`
  - `2026-11-30-tidy-up-replay-stop.md`
  - `2026-11-30-tidy-up-replay.md`
  - `2026-11-30-tidy-up-trial-fixture.md`
  - `2026-12-01-tidy-up-evals-release.md`
- Fixed: the `.gitignore` rule for `sources/`, re-anchored. Left: `plugins/planning/test/genericity.mjs:13,:43` and `genericity.test.mjs:115`, which look in both places (D22).
- Ignored by git and moved with the folder, so git has no copy: `sources/` (the deny list, the source notes, the replay) and `autopilot/`.
- `git log --follow <path>` recovers a moved file's history. To reverse the archive, `git mv` it back (and the `.gitignore` rule); never delete this folder.
- Archive commit: see `git log -- .planning/archive/tidy-up-skill`.
