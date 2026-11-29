---
model: opus
effort: medium
rationale: "a specified report, gated by the fixture's truth and planted cases"
---
Paste everything below into a fresh Claude Code session in the `cc-star-skills` repo (`/Users/kstar/_PRJ/cc-star-skills`). It has a runtime profile in the frontmatter above — set it first with `/model opus` and `/effort medium` (autopilot applies it automatically).

---

# tidy-up-skill roadmap — Session 3 of 9: The measure

> Prefer **`/planning:session .planning/tidy-up-skill`**. It reads this file and handles the context, gate, tracker, commit and hand-off steps. Everything below is what it (or you) must do.

**Decisions this session applies:** D5, D6, D15, D20, R5, R7.
**Standing rules:** PLAN §4 › Standing rules. Read them first; this prompt does not repeat them.

## Read first
1. `.planning/tidy-up-skill/PLAN.md`:
   - §4;
   - §3: D5, D6, D15, D20, R5 and R7;
   - §1.2: "Claude Code" (what loads when);
   - §2.3;
   - §5 Session 3.
2. `.planning/tidy-up-skill/TRACKER.md`: confirm row 2 is ✅, read its Notes, and mark row 3 🟡.
3. `.planning/tidy-up-skill/sources/claude-code-facts.md` §1 and §2.
4. `.planning/tidy-up-skill/sources/reference-tidy-up.md` §4: the figures, and how the reference measured them.
5. `node plugins/planning/scripts/decisions.mjs --help` and `node plugins/planning/test/fixture.mjs --help`.
6. `plugins/planning/scripts/autopilot.sh:160-202` (how it counts status rows).

## Objective
`measure.mjs` reports a project's context and a verdict (lean, due or needed) by the budgets (D6). It has `--json`, and a one-line
`--brief` that `/session` and `/archive-roadmap` print (D15).

## Do
1. **`plugins/planning/scripts/measure.mjs`** reports:
   - **What loads at start,** each in lines, bytes and words:
     - the root, `.claude/CLAUDE.md`, `CLAUDE.local.md`, and the `CLAUDE.md` files in parent folders;
     - the rules files without `paths:`, or with frontmatter that doesn't parse;
     - `@` imports.

     Separately, and read only: the user's `~/.claude/CLAUDE.md`, `~/.claude/rules/` and `MEMORY.md` (its first 200 lines or 25
     KB).
   - **What loads on demand:** each `paths:` rules file and subfolder `CLAUDE.md`, with its globs.
   - **The words each live prompt makes a session read before it starts:** the prompt; the files, sections, line ranges and
     decision rows its "Read first" cites; and the start-up load. `--help` states the method (R7).
   - **Finished roadmaps not archived:** every status row ✅, counted as `autopilot.sh` counts.
   - **The decision rows and the register's state,** through `decisions.mjs --check --json`.
   - **Story lines** in the root and the rules files, with the patterns kept in one place; the reference's
     `from [^.;)]*session [0-9]+` is among them.
   - **Live paths into archived roadmaps.**
   - **The verdict** (D6): *needed* over a maximum; *due* at 80% of one, or when a finished roadmap waits, the register is stale, or
     a live path points into an archived roadmap; *lean* otherwise. It reads `.claude/budgets.json` when present, and falls back
     to the defaults, with a note, when the file is bad.

   **Flags:**
   - `--json` gives everything.
   - `--brief` gives one statement line, for example
     `context: due — root 212/250 lines · rules 6 files, largest 281/320 · 1 finished roadmap waiting (platform-audit) · register current`.
     It is never a question.

   It exports the shared tokenizer for backticked names and words (D20).
2. **`test/measure.test.mjs`:**
   - both fixture sizes, against `truth.json`;
   - a lean case, a due case and a needed case (small hand-made projects, in temp folders);
   - `.claude/budgets.json` honoured, and a bad one noted;
   - a fake `HOME`, never written to;
   - the canary never opened;
   - a run on this repo whose verdict is due, naming platform-audit as waiting.

## Boundaries
- It edits nothing, anywhere; the user's own files are measured, never edited.
- It reads only what `git ls-files` lists and the paths it is given, and never opens an ignored file (D5).

## Verification gate
- The standing gate (PLAN §4).
- `node plugins/planning/scripts/measure.mjs --brief` on this repo prints one line, which names platform-audit and has no `?`.

## Finish
1. **Gate:** run every check above for real. If any fails:
   - set row 3 to ⛔ with a one-line blocker;
   - write the session summary;
   - commit;
   - **stop**.
2. **Record:**
   - Write the session summary to `.planning/sessions/<date>-<slug>.md`, in the `wrapup` skill's format, with
     `**Roadmap:** \`.planning/tidy-up-skill\`` and the `Runtime:` it ran at.
   - In `TRACKER.md`: set row 3 to ✅; fill in Key artifacts, Verification, and Notes (the tokenizer's export, for S4); append a
     session-log entry with its `Runtime:` line.
   - Make one commit: `SKILLZ-01: Add the context measure and the budget line (tidy-up-skill S3)`.
3. **Hand off:** print the kickoff prompt from `.planning/tidy-up-skill/prompts/session-4.md` as a copy-pasteable blockquote,
   without its frontmatter, and note its profile (`/model opus`, `/effort high`).
