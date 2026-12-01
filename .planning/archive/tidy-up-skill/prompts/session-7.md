---
model: opus
effort: high
rationale: "it supervises Kam's runs, judges what they find, and fixes it across text and scripts"
---
Paste everything below into a fresh Claude Code session in the `cc-star-skills` repo (`/Users/kstar/_PRJ/cc-star-skills`), started with `claude`. It has a runtime profile in the frontmatter above — set it first with `/model opus` and `/effort high` (autopilot applies it automatically). **Run this session by hand**, with Kam present: under autopilot it stops at once, by design.

---

# tidy-up-skill roadmap — Session 7 of 9: Trial — the fixture and this repo (by hand)

> Prefer **`/planning:session .planning/tidy-up-skill`**. It reads this file and handles the context, gate, tracker, commit and hand-off steps. Everything below is what it (or you) must do.

**Decisions this session applies:** D7, D16, D18, D19, D21, D26.
**Standing rules:** PLAN §4 › Standing rules, and its by-hand protocol. Read them first; this prompt does not repeat them.

## Headless?
If this runs without AskUserQuestion (autopilot, `claude -p`):
1. Set row 7 to ⛔ `Needs decision: run Session 7 interactively — Kam starts it with claude in cc-star-skills, then runs the fixture sessions in a second terminal with --plugin-dir (D26)`.
2. Write the session summary.
3. Commit `SKILLZ-01: Stop at Session 7 for the by-hand run (tidy-up-skill S7)`.
4. Stop.

## Read first
1. `.planning/tidy-up-skill/PLAN.md`:
   - §4 (the by-hand protocol, and the working copy);
   - §3: D7, D16, D18, D19, D21 and D26;
   - §1.2: "Found while planning";
   - §5 Session 7.
2. `.planning/tidy-up-skill/TRACKER.md`: confirm row 6 is ✅, read its Notes and the Review notes, and mark row 7 🟡.
3. `plugins/planning/skills/tidy-up/SKILL.md`, and in `plugins/planning/skills/archive-roadmap/SKILL.md` the batch mode and the
   step after the move.
4. `node plugins/planning/test/fixture.mjs --help`; then, once each fixture is built, its `truth.json`.

## Objective
Prove `/tidy-up` end to end on the fixture: in the session (small), and as a roadmap (large). Prove the new `/archive-roadmap`
live, on this repo's finished platform-audit roadmap. Fix what they find.

## Do
1. **Preflight:** the standing gate is green, and `plugin.json` is still 1.8.0.
2. **The small fixture, in the session.**
   1. Build it in this session's scratchpad:
      `node plugins/planning/test/fixture.mjs --size small --dir <scratchpad>/fixture-small`.
   2. Give Kam the exact commands for a second terminal: `cd <scratchpad>/fixture-small/project`, then
      `claude --plugin-dir /Users/kstar/_PRJ/cc-star-skills/plugins/planning`, then `/planning:tidy-up`. Kam answers its forks as
      `truth.json` suggests.
   3. Ask with AskUserQuestion until Kam reports back; never end the turn to wait. Then check, from this session:
      - the transcript shows the working copy ran ("Base directory for this skill"), and no tool call names the canary folder;
      - the three finished roadmaps were archived in one batch, with one manifest and one commit;
      - `measure.mjs` gives *lean* after, and its before and after figures match `truth.json`;
      - nothing-lost, check-rules, check-paths and `decisions.mjs --check` are clean in the fixture;
      - D18 holds: comment-only code diffs, the lockfile byte-identical, the ignored set unchanged, and the standing-check
        script's count unchanged;
      - the log holds the figures, the drop list and the quiz with its answers, ten of ten.
3. **The large fixture, as a roadmap.** Build it the same way, at `<scratchpad>/fixture-large`; Kam runs `/planning:tidy-up`
   in its `project/`, and it writes a tidy-up roadmap. Check that:
   - `bash plugins/planning/scripts/autopilot.sh --plan <dir> --dry-run` resolves its first session;
   - every prompt's frontmatter parses as `autopilot.sh` parses it;
   - its §8 rule map places every rule as `truth.json` does; each miss is fixed, or ruled on by Kam;
   - it proposes a retire-it session for the component only the tests use.
4. **The live archive.** Run the new `/archive-roadmap` on `.planning/platform-audit` in this repo; Kam confirms the manifest.
   - **The manifest must list:**
     - the moved dir, with its ignored `sources/` and the `.gitignore:21` rule to change;
     - the 12 platform-audit logs, chosen by their `**Roadmap:**` field;
     - the deny-list path at `plugins/audit/test/genericity.mjs:30` (built with `path.join` from segments) and its comment at
       `:6`, to fix;
     - the `--added` scope at `:31`, its comments at `:14`, `:152` and `:194`, and the test name at
       `plugins/audit/test/genericity.test.mjs:92`, to leave, with the reason;
     - not `.planning/platform-audit/PLAN.md:54`, which moves with the roadmap.
   - **After the move:**
     - `npm test` in `plugins/audit` is green;
     - `node plugins/audit/test/genericity.mjs` runs with its deny-list rule active (no "skipped" note);
     - the missing register is reported as skipped;
     - the budget line prints.
5. **Fix** what the runs find, within scope (scripts, skill text, templates, tests), and re-run the affected step. Record every
   finding in `TRACKER.md` › Review notes. Then show them to Kam and ask: Approve as-is · I have notes.

## Boundaries
- Nothing is written outside this repo and this session's scratchpad.
- No release, no version bump, no billed evals (D27).
- The fixture runs happen in Kam's second terminal; this session never runs `/tidy-up` on this repo.
- The archive's own commit comes first; the session's commit follows it (PLAN §4).

## Verification gate
- The small fixture is tidied in the session to *lean*, with every gate clean.
- The large fixture's roadmap is valid, and its rule map agrees with `truth.json` on every rule, or Kam rules on each miss.
- platform-audit is archived in one commit, with `plugins/audit`'s tests green and its deny-list rule active.
- The standing gate (PLAN §4), after the fixes.

## Finish
1. **Gate:** run every check above for real. If any fails:
   - set row 7 to ⛔ with a one-line blocker;
   - write the session summary;
   - commit;
   - **stop**.
2. **Record:**
   - Write the session summary to `.planning/sessions/<date>-<slug>.md`, in the `wrapup` skill's format, with
     `**Roadmap:** \`.planning/tidy-up-skill\`` and the `Runtime:` it ran at.
   - In `TRACKER.md`: set row 7 to ✅; fill in Key artifacts, Verification, and Notes (what S8's replay should watch for); append
     a session-log entry with its `Runtime:` line.
   - Commit: `SKILLZ-01: Record the trial on the fixture and this repo (tidy-up-skill S7)`, after the archive's own commit.
3. **Hand off:** print the kickoff prompt from `.planning/tidy-up-skill/prompts/session-8.md` as a copy-pasteable blockquote,
   without its frontmatter. Note its profile (`/model opus`, `/effort high`), and that Session 8 is by hand and starts with
   `--add-dir /Users/kstar/_Dev/campaign-brief`.
