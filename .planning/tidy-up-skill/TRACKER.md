# tidy-up-skill — Tracker

> The last action of every session is to (1) confirm its verification gate passed, (2) update the row below, and (3) surface the next session's kickoff prompt. If a gate fails, mark the row ⛔, record the blocker here, and **stop** — do not start the next session. If you need a decision the plan doesn't settle and cannot ask for it, mark the row ⛔ with `Needs decision: <question — options>` and **stop**.

`PLAN.md` is authoritative.

> **By hand:** Sessions 7, 8 and 9. Under autopilot, each sets ⛔ `Needs decision: run Session N interactively …` at once (PLAN §4, D26).
>
> In the table below, the status emoji appear only in the Status column: autopilot counts any row containing one.

## Status board

| # | Session | Status | Key artifacts | Verification | Notes |
|---|---|---|---|---|---|
| 1 | The harness and the fixture | ✅ | `plugins/planning/package.json`; `test/genericity.mjs`, `genericity.test.mjs`, `fixture.mjs`, `fixture.test.mjs`; `.gitignore` | 44/44 tests; both genericity runs clean with `--require-deny`; validate passed; `sources/` untracked and ignored, `test/.out/` ignored; `--require-deny` exits 2 with the list aside, 0 with it back | For S2: a build is `<dir>/project` with `truth.json` beside it. `truth.rows.decisions[]` gives id, raw, roadmap, file, line, shape (table, bullet or question), columns, prefix, title, text and quirks, but no first words (S2 makes them, D12). Rows: 32 table and 6 bullet (plus 3 question rows in large). D1–D7 and R1–R2 repeat across roadmaps; the highest are D18 and R5, so the sequence starts at D19 and R6. The fixture has no register or links file. See `fixture.mjs --help` |
| 2 | The register | ✅ | `plugins/planning/scripts/decisions.mjs`; `test/decisions.test.mjs` | 70/70 tests (26 new); both genericity runs clean with `--require-deny`; validate passed; every planted `--check` failure caught and its restore passes; on this repo `--out <tmp>` then `--check --out <tmp>` pass, 133 legacy rows from 4 plans, `--next` gives D28 R36 | For S3: `decisions.mjs --json` (always exit 0) gives `register {path, exists, current, firstDifference}`, `problems[]`, `counts {D, R, Q, legacy}`, `sequenceStart`, `inferred`, `highest`, `next`, `qRanges[]`, `rows[]` (id, letter, number, raw, roadmap, file, line, shape, columns, prefix, title, text, firstWords, quirks, legacy, status) and `questions[]`. `--check` exits 1 with one finding a line. It also exports `firstWords`, `parseFile`, `analyse` and `render` |
| 3 | The measure | ✅ | `plugins/planning/scripts/measure.mjs`; `test/measure.test.mjs` | 105/105 tests (35 new); both genericity runs clean with `--require-deny`; validate passed; `measure.mjs --brief` on this repo prints one line naming platform-audit, with no `?` | For S4: `measure.mjs` exports the shared tokenizer (D20): `words(text)` (runs of non-space characters, as `wc -w` counts), `names(text)` (backticked names per line, `/`([^`\n]+)`/g`, unique, first-seen order) and `tokenize(text)` → `{ words, names }`. It also exports `stats`, `frontmatter`, `readBudgets`, `DEFAULT_BUDGETS`, `BUDGETS_FILE`, `STORY_PATTERNS`, `readTracker`, `measure`, `brief`. `.claude/budgets.json` is `{ root: { lines, bytes }, rules: { lines }, dueAt }`, any part optional |
| 4 | The split tools | ⬜ | | | |
| 5 | `/tidy-up` itself | ⬜ | | | |
| 6 | The hooks | ⬜ | | | |
| 7 | Trial: the fixture and this repo (by hand) | ⬜ | | | |
| 8 | The replay (by hand) | ⬜ | | | |
| 9 | Evals and release 1.9.0 (by hand) | ⬜ | | | |

Legend: ⬜ Not started · 🟡 In progress · ✅ Done · ⛔ Blocked

## Open items / blockers

- [ ] **Kam's time** for the by-hand Sessions 7, 8 and 9 (D26).
- [ ] **A second terminal** for S7's fixture runs and S8's replay, each started with `--plugin-dir` (PLAN §4).
- [ ] **The billed evals:** none until Kam says so, in Session 9 (D27).
- [ ] **The push:** Kam pushes `main` and the tag `planning--v1.9.0` to `origin` and `GITLAB` after Session 9.
- [ ] **Outside this roadmap:** user-guides' deny list was lost when that roadmap was archived, so `node plugins/user-guides/test/genericity.mjs` skips its deny-list rule. This is noted for Kam; it is not this roadmap's job.

- [ ] **For S7:** `measure.mjs` finds 5 live paths into archived roadmaps on this repo (`.gitignore:16`, `.planning/platform-audit/PLAN.md:54`, `.planning/tidy-up-skill/PLAN.md:209`, `plugins/showcase/toolkit/spikes/README.md:3`, `plugins/user-guides/test/genericity.mjs:5`), so the verdict stays due after platform-audit is archived. Some are deliberate (D16); S7 decides which to fix and which to leave.

## Review notes

(Sessions 7 and 8 record their findings here, in counts and kinds; quotes from the reference stay in `sources/`.)

## Session log

### Session 1 — The harness and the fixture (2026-11-29)

Runtime: opus (claude-opus-5-5), interactive `/planning:session`; the profile asked for opus / high.

- **Landed:**
  - the dev-only `package.json`;
  - the genericity check: two tiers, `re:` lines, `--require-deny`, `--added` over all of `.planning/`, and the autopilot host
    allowed in `autopilot.sh` only;
  - the fixture builder and its tests.

  The fixture is "Plotbook", an invented community-garden plot-booking app. Its root grows over five commits: 85 to 353 lines
  (small) and 164 to 902 (large). It plants every D21 and D12 item, and its truth is worked out from the files as written.
- **Small choices,** recorded here (standing rule 1):
  - The build's layout is `<dir>/project`, `<dir>/truth.json` and `<dir>/canary.txt`, so a skill run in the project can't read
    the truth.
  - A file under `.planning/` given by path gets the `[everywhere]` tier only. Terms before the first tier marker count as
    `[everywhere]`.
  - A folder argument is listed through its own repo's `git ls-files`.
  - Decision rows in the truth carry the cleaned `text`, but no first words.
  - No backticked name spans two lines.
- **Plan updates:** S7's fixture steps (PLAN §5 and `prompts/session-7.md`) now open the second terminal in the build's
  `project/`.
- **For later sessions:**
  - `git status --porcelain --ignored` in the fixture warns about the unreadable `vault/` and doesn't list it; use
    `git check-ignore`.
  - `cleanup()` restores the vault's permissions before it removes a build. By hand, run `chmod -R u+rwx` first.

### Session 2 — The register (2026-11-29)

Runtime: opus/medium (autopilot attempt 1)

- **Landed:** `decisions.mjs` and its 26 tests. It parses the three shapes and every D12 quirk, matching both fixtures' truth
  row by row. It indexes legacy rows by roadmap (D9), and lists files with `git ls-files --cached --others --exclude-standard`,
  skipping `autopilot/` (R6). It has `--check` (stale or missing; a sequence gap or duplicate; a legacy duplicate within a
  roadmap; a bad link kind, a link with no `to`, or one naming no row), `--next`, `--json`, `--out`, and a `--help` that defines
  the register and the links file (D11).
- **Small choices,** recorded here (standing rule 1):
  - When the links file has no `sequence`, the start is worked out: repeats across roadmaps mean every row is legacy, starting
    at highest + 1; otherwise every row is sequence, from 1.
  - Links name rows as the register does (`D28`, `<slug>/D4`), and padded numbers normalise.
  - Bold bullets count under `## 3.`, or under a `##` heading naming decisions.
  - `replaces` marks only its target; `amends` marks both sides; `adds to` marks only its source.
  - R numbers are not padded.
  - `--json` always exits 0.
- **Deviations:** none from PLAN.md.
- **For later sessions:** the script writes no links file. The first `/tidy-up` (S5) records `sequence` there, since this repo's
  rows are all legacy now (D9: D28 and R36).

### Session 3 — The measure (2026-11-29)

Runtime: opus/medium (autopilot attempt 1)

- **Landed:** `measure.mjs` and its 35 tests. It reports what loads at start (root, `.claude/CLAUDE.md`, `CLAUDE.local.md`,
  folders above, rules files without `paths:` or with bad frontmatter, `@` imports up to 4 hops), the user's own files read only
  (`~/.claude/CLAUDE.md`, `~/.claude/rules/`, `MEMORY.md` cut at 200 lines or 25 KB), what loads on demand, the words each live
  prompt makes a session read (R7, method in `--help`), finished roadmaps not archived (counted as `autopilot.sh` counts), the
  decision rows and register state (through `decisions.mjs --check --json`), story lines (`STORY_PATTERNS`, one place), live paths
  into archived roadmaps, and the verdict (D6). `--json`, `--brief` (D15) and `--help`. On this repo: `context: due — no root
  CLAUDE.md · no rules files · 1 finished roadmap waiting (platform-audit) · 5 live paths into archived roadmaps · no register`.
- **Small choices,** recorded here (standing rule 1):
  - `.claude/budgets.json` is `{ "root": { "lines", "bytes" }, "rules": { "lines" }, "dueAt" }`, any part optional; an unknown key,
    a non-positive number, `dueAt` outside (0, 1), bad JSON, or a file git doesn't list means the defaults with a note. S5's
    `check-rules.mjs` should import `readBudgets` rather than re-parse it.
  - Exit codes: 0 lean, 1 due or needed (default and `--brief`), 2 usage; `--json` always exits 0.
  - A missing register is "none", not stale, so it is not a due reason; only an existing register that differs is stale.
  - An ignored `CLAUDE.local.md` (the usual case) is named, not read (D5 wins over "what loads at start").
  - A cited file already loaded at start is counted once, in the start-up load; the user's own files are reported apart and not
    added to the reading figure. Cited parts are line sets per file, so overlaps count once. A `§N "Title"` that names no heading
    (as `§1.2: "Claude Code"`, a bold paragraph) counts the whole of §N.
  - A live path is `.planning/<slug>/` in a listed file outside `.planning/archive/`, where `<slug>` is archived and has no live
    folder. This repo has 5 (into user-guides and showcase-plugin), so it would stay due even after platform-audit is archived.
  - The rules budget applies to every project rules file, on-demand ones included. An unquoted plain value starting `*`, `&`,
    `!`, `%`, `@` or a backtick (e.g. `paths: **/*.ts`) counts as frontmatter that does not parse.
  - The this-repo test skips once platform-audit is archived (S7), rather than failing.
- **Deviations:** none from PLAN.md.
