---
model: opus
effort: medium
rationale: "the evals mirror audit's, the release is a checklist, and Kam is present"
---
Paste everything below into a fresh Claude Code session in the `cc-star-skills` repo (`/Users/kstar/_PRJ/cc-star-skills`), started with `claude`. It has a runtime profile in the frontmatter above — set it first with `/model opus` and `/effort medium` (autopilot applies it automatically). **Run this session by hand**, with Kam present: under autopilot it stops at once, by design.

---

# tidy-up-skill roadmap — Session 9 of 9: Evals and release 1.9.0 (by hand)

> Prefer **`/planning:session .planning/tidy-up-skill`**. It reads this file and handles the context, gate, tracker, commit and hand-off steps. Everything below is what it (or you) must do.

**Decisions this session applies:** D4, D26, D27.
**Standing rules:** PLAN §4 › Standing rules, and its by-hand protocol. Read them first; this prompt does not repeat them.

## Headless?
If this runs without AskUserQuestion (autopilot, `claude -p`):
1. Set row 9 to ⛔ `Needs decision: run Session 9 interactively — Kam decides the billed evals and pushes the release (D26)`.
2. Write the session summary.
3. Commit `SKILLZ-01: Stop at Session 9 for the by-hand run (tidy-up-skill S9)`.
4. Stop.

## Read first
1. `.planning/tidy-up-skill/PLAN.md`:
   - §4;
   - §3: D4, D26 and D27;
   - §5 Session 9.
2. `.planning/tidy-up-skill/TRACKER.md`: confirm row 8 is ✅, read its Notes, and mark row 9 🟡.
3. `.planning/tidy-up-skill/sources/test-patterns.md` §3 (evals) and §5 (releasing).
4. The code to model on:
   - `plugins/audit/evals/`: `run.sh`, one `case.yaml` and its `scaffold.sh`, and `triggers/*.json`;
   - `plugins/user-guides/evals/bin/git`, and the lines of its `run.sh` that put it on PATH;
   - `plugins/audit/test/evals-lint.test.mjs`.
5. `README.md`: the planning sections (S6's drafts), "Install", "Updating" and "Layout".

## Objective
Eval cases and trigger sets for `/tidy-up` and the new archive steps; the final README; and `planning` 1.9.0, released and tagged.

## Do
1. **The evals** (D27), mirroring `plugins/audit/evals/`:
   - `plugins/planning/evals/run.sh`: a staged copy, `--no-publish --scaffold --trust-plugin`, results to `evals/results/`, and
     user-guides' git wrapper (`evals/bin/git`) on PATH;
   - `evals/lib/scaffold.mjs`, which builds the fixture, with no network;
   - the cases, each opening with an `edited-copy-ran` grader:
     - `planning-tidy-up-measure`: on the small fixture, it measures, reports *needed*, and writes nothing;
     - `planning-tidy-up-lean`: on a lean project, it reports lean and stops;
     - `planning-archive-batch`: with two finished roadmaps, it shows one manifest, and nothing moves headless;
   - `evals/triggers/tidy-up.json`: 20 queries, 10 that should trigger, and 10 that belong to `/archive-roadmap`, `/roadmap` or the
     built-in `/init`;
   - `plugins/planning/test/evals-lint.test.mjs`, adapted from audit's;
   - in `.gitignore`: `plugins/planning/evals/results/`.
2. **Billed runs:** ask Kam with AskUserQuestion. Run them only on Kam's word, and record the scores in the release commit's
   message.
3. **The final README:** the planning sections (from S6's drafts), Install, Updating and Layout.
4. **Release:**
   1. Put 1.9.0 in `plugins/planning/.claude-plugin/plugin.json` and in the `planning` entry of `.claude-plugin/marketplace.json`.
   2. Run `claude plugin validate plugins/planning`.
   3. Make the release commit: `SKILLZ-01: Release planning 1.9.0 (tidy-up-skill S9)`.
   4. Run `claude plugin tag plugins/planning`, which makes the tag `planning--v1.9.0`.
   5. Print the push command, `git push origin main refs/tags/planning--v1.9.0`, and the same for `GITLAB`. Kam pushes; the
      session doesn't.
   6. Make the close commit: `SKILLZ-01: Close the tidy-up-skill roadmap (tidy-up-skill S9)`, with the tracker row ✅ and the
      summary.

## Boundaries
- No billed run without Kam's word, given in this session (D27).
- The release changes only the versions, the README and the evals; any fix goes in a commit before it.
- Never push (PLAN §4).

## Verification gate
- The standing gate (PLAN §4), with evals-lint included.
- `git tag -l planning--v1.9.0` prints the tag, and both versions say 1.9.0.
- The README lists `/tidy-up` in the planning table and in Layout.
- Nothing is pushed until Kam does it.

## Finish
1. **Gate:** run every check above for real. If any fails:
   - set row 9 to ⛔ with a one-line blocker;
   - write the session summary;
   - commit;
   - **stop**.
2. **Record:**
   - Write the session summary to `.planning/sessions/<date>-<slug>.md`, in the `wrapup` skill's format, with
     `**Roadmap:** \`.planning/tidy-up-skill\`` and the `Runtime:` it ran at.
   - In `TRACKER.md`: set row 9 to ✅, fill in Key artifacts, Verification and Notes, and append a session-log entry with its
     `Runtime:` line. Tick the open items that are done.
   - Commit as in Do 4 (the release commit, then the close commit).
3. **Hand off:** this is the last session. Declare the roadmap complete, and summarise what was built. Mention that
   `/archive-roadmap` retires the roadmap: its `sources/` moves with it, and the genericity check finds the list there (D22).
