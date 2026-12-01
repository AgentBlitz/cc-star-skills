---
model: opus
effort: high
rationale: "move.mjs's cut-never-type and map-both-ways invariants are where a subtle error would hide"
---
Paste everything below into a fresh Claude Code session in the `cc-star-skills` repo (`/Users/kstar/_PRJ/cc-star-skills`). It has a runtime profile in the frontmatter above — set it first with `/model opus` and `/effort high` (autopilot applies it automatically).

---

# tidy-up-skill roadmap — Session 4 of 9: The split tools

> Prefer **`/planning:session .planning/tidy-up-skill`**. It reads this file and handles the context, gate, tracker, commit and hand-off steps. Everything below is what it (or you) must do.

**Decisions this session applies:** D5, D6, D8, D10, D20, R4, R5.
**Standing rules:** PLAN §4 › Standing rules. Read them first; this prompt does not repeat them.

## Read first
1. `.planning/tidy-up-skill/PLAN.md`:
   - §4;
   - §3: D5, D6, D8, D10, D20, R4 and R5;
   - §1.2: the method's step 3 (the split), and "The traps" under "Mapping and splitting";
   - §2.3;
   - §5 Session 4.
2. `.planning/tidy-up-skill/TRACKER.md`: confirm row 3 is ✅, read its Notes, and mark row 4 🟡.
3. `.planning/tidy-up-skill/sources/reference-tidy-up.md` §6 (the rules check) and §7 (the rule map, the drop list, and
   nothing-lost).
4. `node plugins/planning/test/fixture.mjs --help`; the large fixture's `truth.json` (the rules and their places); and
   `node plugins/planning/scripts/measure.mjs --help` (the shared tokenizer).

## Objective
The four tools a split needs, each proven on the fixture with planted failures: `check-rules.mjs`, `nothing-lost.mjs`,
`check-paths.mjs` and `move.mjs`.

## Do
1. **`plugins/planning/skills/tidy-up/scripts/check-rules.mjs`** (copied into projects with consent, D10). It checks:
   - the root is within its budget, in lines and bytes (D6, `.claude/budgets.json`);
   - each `.claude/rules/*.md` is within its budget, and named in the root as `` `.claude/rules/<file>` ``;
   - each file's frontmatter, with a strict parser of its own. It takes what the docs allow (a YAML list, quoted or not, a
     comma-separated string, brace globs) and fails on anything else (R4);
   - every glob, braces expanded, matches at least one tracked file, using its own matcher when Node 20 lacks
     `path.matchesGlob`;
   - each file then has a `# Title`, a blank line, two lines of scope, and a blank line;
   - every part under "From the other areas" is labelled with its rule's name.

   It prints one `check-rules:` line per failure, never a file's contents, and exits 1.
2. **`plugins/planning/skills/tidy-up/scripts/nothing-lost.mjs`** (D20). It takes the old file (`git show <rev>:<file>`), the new
   files, the drop list and the rule map, and checks:
   - every backticked name of the old file is in the new files, on the drop list, or on an "also written as" list with a reason;
   - every rule's first words are in exactly one place.

   It prints the counts the log needs, using the tokenizer `measure.mjs` exports.
3. **`plugins/planning/scripts/check-paths.mjs`:**
   - every path and `path:line` in the given files resolves: the file exists, and the line is within it. Paths on a list of files a
     later session will make are excepted;
   - `--old <prefix>` lists live paths that still point into an old place, including paths built from segments
     (`path.join('.planning', '<slug>', …)`), with an exceptions file.
4. **`plugins/planning/skills/tidy-up/scripts/move.mjs`** (D8).
   - **The rule map** is defined by its `--help`: a markdown table `| Lines | First words | To | Also |`.
     - Lines is advisory.
     - To is `root`, an area, or `drop`.
     - Also takes `cut "<first words>"` (a story, which goes to the drop list), `split at "<first words>" → <area>`,
       `pointer → <what enforces it>`, `root takes "<first words>"`, and `drop (<reason>)`.
   - **Inputs:** the old file, read with `git show HEAD:<file>`, and the skeletons it is given.
   - **Outputs:** the root, the rules files and the drop list, made by cutting and concatenating only.
   - **It fails** when a row's first words are missing or found twice, or when a rule of the old file is in no row.
5. **`plugins/planning/test/split-tools.test.mjs`.** It turns the large fixture's truth into a rule map and runs `move.mjs`. Then
   it checks that `check-rules.mjs` and `nothing-lost.mjs` pass on what it wrote, and that every rule's text is byte-identical to
   the old file's. The planted failures, each restored afterwards:
   - **check-rules:** a glob that matches nothing, frontmatter that doesn't parse, no scope lines, a file the root doesn't name, a
     file over budget;
   - **nothing-lost:** a missing name, a missing rule, a rule placed twice;
   - **check-paths:** a missing file, a line past the end, a path into an old place, a path built from segments, an honoured
     exception;
   - **move:** first words not found, first words found twice, a rule left out of the map.

## Boundaries
- No `SKILL.md` yet (S5).
- The tools never edit the old file, and `move.mjs` writes only the outputs it is told to.
- The fixture's canary is never read.

## Verification gate
- The standing gate (PLAN §4).
- Every planted failure is caught, and `move.mjs`'s output passes both checks on the large fixture.

## Finish
1. **Gate:** run every check above for real. If any fails:
   - set row 4 to ⛔ with a one-line blocker;
   - write the session summary;
   - commit;
   - **stop**.
2. **Record:**
   - Write the session summary to `.planning/sessions/<date>-<slug>.md`, in the `wrapup` skill's format, with
     `**Roadmap:** \`.planning/tidy-up-skill\`` and the `Runtime:` it ran at.
   - In `TRACKER.md`: set row 4 to ✅; fill in Key artifacts, Verification, and Notes (the rule-map format S5's text must point
     at); append a session-log entry with its `Runtime:` line.
   - Make one commit: `SKILLZ-01: Add the split tools (tidy-up-skill S4)`.
3. **Hand off:** print the kickoff prompt from `.planning/tidy-up-skill/prompts/session-5.md` as a copy-pasteable blockquote,
   without its frontmatter, and note its profile (`/model opus`, `/effort high`).
