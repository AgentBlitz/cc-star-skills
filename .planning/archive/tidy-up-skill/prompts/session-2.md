---
model: opus
effort: medium
rationale: "a parser whose quirks are known, pinned by the fixture's truth and a planted failure per check (the reference ran this work at opus / medium)"
---
Paste everything below into a fresh Claude Code session in the `cc-star-skills` repo (`/Users/kstar/_PRJ/cc-star-skills`). It has a runtime profile in the frontmatter above — set it first with `/model opus` and `/effort medium` (autopilot applies it automatically).

---

# tidy-up-skill roadmap — Session 2 of 9: The register

> Prefer **`/planning:session .planning/tidy-up-skill`**. It reads this file and handles the context, gate, tracker, commit and hand-off steps. Everything below is what it (or you) must do.

**Decisions this session applies:** D2, D5, D9, D11, D12, R6.
**Standing rules:** PLAN §4 › Standing rules. Read them first; this prompt does not repeat them.

## Read first
1. `.planning/tidy-up-skill/PLAN.md`:
   - §4;
   - §3: D2, D5, D9, D11, D12 and R6;
   - §2.3 (the scripts table);
   - §5 Session 2.
2. `.planning/tidy-up-skill/TRACKER.md`: confirm row 1 is ✅, read its Notes, and mark row 2 🟡.
3. `.planning/tidy-up-skill/sources/reference-tidy-up.md` §5: the register's header, rows and links schema, the parser's rules,
   and every `--check` failure.
4. `node plugins/planning/test/fixture.mjs --help`, and the keys of a built `truth.json` that list rows by shape.
5. This repo's decision rows, by search only (for the read-only run):
   `grep -nE '^\| *[DR][0-9]+ *\||^- \*\*[DR][0-9]+' .planning/*/PLAN.md .planning/archive/*/PLAN.md | cut -c1-120`.

## Objective
`decisions.mjs` writes and checks `.planning/DECISIONS.md` from every `PLAN.md` (and `QUESTIONS.md`), with the hand-kept links
file. This is the reference's register, generalised.

## Do
1. **`plugins/planning/scripts/decisions.mjs`,** Node built-ins only:
   - **Listing:** it lists `.planning/` with `git ls-files --cached --others --exclude-standard -- .planning`, skipping
     `autopilot/`, or reads the paths it is given. Without git, it says so.
   - **Parsing:** the three shapes and their quirks (D12), with bold bullets restricted to §3.
   - **Legacy rows** (D9):
     - legacy rows are indexed by roadmap (`<slug>/D4`);
     - the sequence start is read from `decision-links.json` (`sequence: { D, R }`);
     - with no links file, a project whose numbers never repeat is all sequence.
   - **The register it writes:**
     - a generated-file header with its format version, and how to use it;
     - the Q ranges, when there are any;
     - then `## Decisions (n)` and `## Reconciliations (n)`, each a table `| # | First words | Status | Source |`;
     - the status, from the links: in force · replaced by · replaced in part by · amended by · amends · adds to;
     - every `|` in a cell escaped.
   - **`--check`** fails on:
     - a stale or missing register, naming the first line that differs;
     - a number in the sequence missing, or appearing twice;
     - a legacy number twice in one roadmap;
     - a link with an unknown kind, no `to`, or naming no row.

     Every failure but the first also refuses a write.
   - **`--next`:** the next free D and R numbers, with or without a register.
   - **Also:** `--json`, `--out <path>`, and `--help`, which defines the register's and the links file's formats (D11).
2. **`test/decisions.test.mjs`:**
   - on both fixture sizes, the rows per shape and per roadmap equal `truth.json`, and every quirk parses;
   - `--next`, with and without a register;
   - one planted failure for each `--check` kind, each restored afterwards;
   - a read-only run over this repo's `.planning/`, with `--out` to a temp file. It indexes the three legacy plans and this one by
     roadmap, and `--next` prints the number after the highest found (D28 and R36 when this plan was written; compute the
     expected value from the files, don't hard-code it).

## Boundaries
- No skill text yet; the hooks that call it come in S6.
- It never edits a `PLAN.md`, and writes only `.planning/DECISIONS.md` or the `--out` path.
- This repo gets no register in this roadmap (D9).

## Verification gate
- The standing gate (PLAN §4).
- Every planted failure is caught, and the restored file passes.
- On this repo, `node plugins/planning/scripts/decisions.mjs --out <tmp>` and then `… --check --out <tmp>` pass.

## Finish
1. **Gate:** run every check above for real. If any fails:
   - set row 2 to ⛔ with a one-line blocker;
   - write the session summary;
   - commit;
   - **stop**.
2. **Record:**
   - Write the session summary to `.planning/sessions/<date>-<slug>.md`, in the `wrapup` skill's format, with
     `**Roadmap:** \`.planning/tidy-up-skill\`` and the `Runtime:` it ran at.
   - In `TRACKER.md`: set row 2 to ✅; fill in Key artifacts, Verification, and Notes (what S3 needs from `--json`); append a
     session-log entry with its `Runtime:` line.
   - Make one commit: `SKILLZ-01: Add the decision register script (tidy-up-skill S2)`.
3. **Hand off:** print the kickoff prompt from `.planning/tidy-up-skill/prompts/session-3.md` as a copy-pasteable blockquote,
   without its frontmatter, and note its profile (`/model opus`, `/effort medium`).
