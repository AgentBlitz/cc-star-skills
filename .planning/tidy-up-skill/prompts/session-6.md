---
model: opus
effort: high
rationale: "edits beside the family's contracts and the archive's guards, where the gate catches form, not meaning"
---
Paste everything below into a fresh Claude Code session in the `cc-star-skills` repo (`/Users/kstar/_PRJ/cc-star-skills`). It has a runtime profile in the frontmatter above — set it first with `/model opus` and `/effort high` (autopilot applies it automatically).

---

# tidy-up-skill roadmap — Session 6 of 9: The hooks

> Prefer **`/planning:session .planning/tidy-up-skill`**. It reads this file and handles the context, gate, tracker, commit and hand-off steps. Everything below is what it (or you) must do.

**Decisions this session applies:** D2, D11, D13, D14, D15, D16, D23, D24.
**Standing rules:** PLAN §4 › Standing rules. Read them first; this prompt does not repeat them.

## Read first
1. `.planning/tidy-up-skill/PLAN.md`:
   - §4;
   - §3: D2, D11, D13, D14, D15, D16, D23 and D24;
   - §1.2: "The planning plugin" and "Found while planning";
   - §1.3;
   - §2.5;
   - §5 Session 6.
2. `.planning/tidy-up-skill/TRACKER.md`: confirm row 5 is ✅, read its Notes, and mark row 6 🟡.
3. `.planning/tidy-up-skill/sources/plugin-contracts.md` §3–§7: the contracts, and every hook point, with line numbers as of
   `6fa2f65`. Re-find each one before you edit it.
4. In slices of at most 150 lines:
   - `plugins/planning/skills/archive-roadmap/SKILL.md`;
   - `plugins/planning/skills/roadmap/SKILL.md`;
   - `plugins/planning/skills/session/SKILL.md`;
   - `README.md` lines 14–257 (the planning sections).
5. `plugins/planning/skills/tidy-up/SKILL.md` (its archive step), and the `--help` of `decisions.mjs`, `measure.mjs` and
   `check-paths.mjs`.

## Objective
`/archive-roadmap`, `/roadmap` and `/session` gain the steps and rules of D2 and D13–D16. They point at `/tidy-up`'s scripts, with
every family contract held.

## Do
1. **`/archive-roadmap`** (D16):
   - **Batch:**
     - several plan dirs, in the argument and in step 1;
     - the repo-wide guards run once: not a repo or `.planning` ignored; a merge or rebase; the `pgrep` half of the autopilot
       guard;
     - the per-roadmap guards run for each roadmap;
     - any guard that trips stops the batch before anything moves;
     - in the Shared tier, "still live" means "not in this batch".
   - **Precedence:** the log's own `**Roadmap:**` field outranks the Shared tier. The Shared row, the "authoritative in both
     directions" text and the rule on shared logs say so, and the tier text counts four tiers.
   - **One manifest and one question.** The manifest has a section per roadmap, then the live paths into the old places, each
     with its proposed action (fix, or leave with a reason):
     - found with `git grep -n -F '.planning/<slug>'`, and the slug as a quoted segment beside `'.planning'`, outside the moving
       dirs and the archive;
     - grouped as docs, code, config, and logs that stay;
     - leaving out any path inside an archived roadmap.
   - **A step after the move:**
     - fix the listed paths with Edit;
     - write the register again when `.planning/DECISIONS.md` exists (otherwise say it was skipped);
     - run `check-paths.mjs --old .planning/<slug>`;
     - print the budget line (`measure.mjs --brief`);
     - list the story lines that name an archived roadmap, as `/tidy-up` candidates (report only).
   - **The commit:** its pathspec adds the fixed files, `.planning/DECISIONS.md`, `.planning/decision-links.json` and
     `.gitignore`, and `Edit` joins `allowed-tools`.
   - **What stays:** the guards, and "the manifest prints before anything moves", word for word.
2. **`/roadmap`:**
   - **Step 1:** the next free numbers from `decisions.mjs --next`, and the earlier decisions from the register. With no register,
     from the `PLAN.md` files, the archive's included, scanned apart from the depth-1 glob. Never every older §3.
   - **Step 3:**
     - §3 as numbered rows, in the form defined here (D11);
     - links in `decision-links.json` for a row that replaces, amends or adds to an earlier one;
     - the register written again, when there is one;
     - the §4 text every plan inherits carries D13;
     - Do lists name the rules file a lasting rule goes in, never "`CLAUDE.md`: <rule>" with its story.
   - **Step 6** (D14):
     - "Read first" as citations;
     - a "Decisions this session applies" line;
     - one line pointing at the root for the standing rules;
     - Boundaries cite numbers.
   - **The Rules:** `.planning/DECISIONS.md` and `decision-links.json` are allowed beside the plan's own files. Without Node, use
     the `git grep` for the highest number (D24).
3. **`/session`:**
   - **Step 1:** a `Needs decision:` answer becomes the next numbered row in §3, and the register is written again when there is
     one; the On-FAIL commit stages both.
   - **Step 2:** look up a number the prompt cites in the register, or with `git grep` when there is none.
   - **Step 4:** between b and c, a lasting rule goes where `/roadmap` says (D13). In d and in the report, the budget line, when
     the roadmap finishes (D15).
4. **See also:** `/tidy-up` joins the see-also blocks of these three skills, and `/tidy-up`'s archive step points at the
   batch-mode section.
5. **README drafts** (final in S9):
   - a `/tidy-up` row in the planning table, and a "Which one?" clause;
   - "Numbered decisions and the register";
   - "Tidying a project's context";
   - in the archive section: batch mode, the steps after the move, and the `**Roadmap:**` precedence.
6. **Tests:**
   - skill-lint checks that the README lists the eight skills;
   - a round-trip test writes rows in `/roadmap`'s documented form and parses them with `decisions.mjs`;
   - a test asserts that THE RULE, the emoji legend, the frontmatter spec and the depth-1 glob are unchanged, and that every
     guard line of `/archive-roadmap` at `6fa2f65` still appears word for word.

## Boundaries
- `/wrapup`, `/handoff`, `/calibrate-roadmap`, `/autopilot` and `autopilot.sh` stay unchanged (D23).
- The family's contracts (PLAN §1.3) hold.
- No version bump (S9).

## Verification gate
- The standing gate (PLAN §4), with the skill-lint, contract and round-trip tests included.
- Each of `/archive-roadmap`'s guard lines at `6fa2f65` still appears word for word, and so does THE RULE.

## Finish
1. **Gate:** run every check above for real. If any fails:
   - set row 6 to ⛔ with a one-line blocker;
   - write the session summary;
   - commit;
   - **stop**.
2. **Record:**
   - Write the session summary to `.planning/sessions/<date>-<slug>.md`, in the `wrapup` skill's format, with
     `**Roadmap:** \`.planning/tidy-up-skill\`` and the `Runtime:` it ran at.
   - In `TRACKER.md`: set row 6 to ✅; fill in Key artifacts, Verification, and Notes (what S7's trial must exercise); append a
     session-log entry with its `Runtime:` line.
   - Make one commit: `SKILLZ-01: Hook the register and the budgets into archive, roadmap and session (tidy-up-skill S6)`.
3. **Hand off:** print the kickoff prompt from `.planning/tidy-up-skill/prompts/session-7.md` as a copy-pasteable blockquote,
   without its frontmatter. Note its profile (`/model opus`, `/effort high`), and that Session 7 is **by hand**: autopilot stops
   there by design (D26).
