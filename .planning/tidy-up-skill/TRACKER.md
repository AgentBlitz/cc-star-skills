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
| 4 | The split tools | ✅ | `plugins/planning/skills/tidy-up/scripts/move.mjs`, `check-rules.mjs`, `nothing-lost.mjs`; `plugins/planning/scripts/check-paths.mjs`; `test/split-tools.test.mjs` | 139/139 tests (34 new); both genericity runs clean with `--require-deny`; validate passed; on the large fixture `move.mjs` places all 291 rules (root 22 lines, rules files 116–256), `check-rules` and `nothing-lost` pass (463 names: 452 new + 11 drop, 0 missing; 361 first words once each), every rule reassembles byte for byte, and every planted failure is caught and its restore passes | For S5: the rule-map format is `move.mjs --help` (D11: point at it, never restate it). Table `\| Lines \| First words \| To \| Also \|`; To is `root`, an area, `drop`, or `<place>#<slot>`; Also items, `;`-separated: `cut "…" [(reason)]`, `split at "…" → <area>`, `root takes "…"`, `pointer → <what>`, `drop (<reason>)`. Skeleton slots: `<!-- move: rules [slot] -->`, `<!-- move: other -->` (makes `## From the other areas`), `<!-- move: dropped -->`. Labels: `- **<name>** (from <place>): …`, which `check-rules` checks. Every paragraph of the old root is a rule the map must place (the intro and `@` imports too). `check-paths --except` takes targets, `file` or `file:line`, each with an optional ` — reason` |
| 5 | `/tidy-up` itself | ✅ | `plugins/planning/skills/tidy-up/SKILL.md`; `reference/` (method, rule-map, quiz, loading, enforcement, register); `templates/` (root, rules-file, `roadmap/` plan, session-retire, session-register, session-split); `test/skill-lint.test.mjs`, `test/contract.test.mjs`; both manifests' descriptions | 174/174 tests (35 new: 26 skill-lint, 8 contract, 1 genericity); both genericity runs clean with `--require-deny`; validate passed; `SKILL.md` 143 lines (cap 200), description 1,034 characters; planted failures caught and restored (an unnamed reference file, a bad `/planning:` name, a reworded RULE in a tracker, a bad effort in a template) | For S6: the skill-lint table (`SKILLS` in `test/skill-lint.test.mjs`) caps archive-roadmap at 380, roadmap at 220 and session at 180 lines; S6 adds its README check there. Its `notFor` flag is set only where a description has a "Not for" today (handoff, tidy-up). `contract.test.mjs` reads `/roadmap`'s legend line and its `^> The last action` RULE line, `/archive-roadmap`'s three `grep -Ec` patterns, and `/calibrate-roadmap` 5c's "This block is what `autopilot.sh` parses" sentence: S6's edits keep those lines' form. `/tidy-up` step 4 names `/archive-roadmap` with no section pointer: S6 adds the pointer to batch mode there |
| 6 | The hooks | ✅ | `plugins/planning/skills/archive-roadmap/SKILL.md`, `roadmap/SKILL.md`, `session/SKILL.md`; `/tidy-up`'s archive step and `reference/method.md`; `test/hooks.test.mjs`; `test/frozen/archive-guards.txt`, `contracts.txt`; the README check in `test/skill-lint.test.mjs`; README drafts | 187/187 tests (13 new: 12 hooks, 1 skill-lint); both genericity runs clean with `--require-deny`; validate passed; the guard lines and THE RULE word for word against `6fa2f65`; the D23 skills and `autopilot.sh` unchanged since `6fa2f65`; 10 planted failures caught and restored | For S7, the trial must exercise what the gate reads only as text: the batch (three roadmaps, one manifest, one question, one commit), a log that declares its roadmap and names another live one (it must move), the fix and leave lines with the `--except` file, and a fixed file that was already modified (fixed, left out of the commit). On this repo the documented searches list every line S7 expects for platform-audit, 83 in all with the 12 logs that move, and match `check-paths --old`; they also list `plugins/planning/test/measure.test.mjs:381` (it skips once platform-audit is archived) and lines in this roadmap's own plan, prompts, brief and tracker, to leave with a reason. `archive-roadmap` is 378 lines (cap now 400) |
| 7 | Trial: the fixture and this repo (by hand) | ✅ | platform-audit archived in `51e99fd`; `scripts/measure.mjs` (scope mentions, R36); `nothing-lost.mjs` (verdict line); tidy-up `SKILL.md`, `reference/{method,enforcement,rule-map}.md`, `templates/roadmap/session-split.md`; `test/measure.test.mjs`, `test/skill-lint.test.mjs`; D28–D30, R36–R37 | Small fixture tidied in the session, measures lean, every gate clean, quiz 10/10; large fixture's roadmap valid (dry-run, frontmatter, `move.mjs --check`), retire session for `legacy-import`, 245/289 rules agree and Kam ruled on the rest (D29); audit 105/105 with its deny-list rule active; standing gate 188/188, both genericity runs clean, validate passed | For S8: compare the replay's live-path list with R36 (a bare folder is a scope); watch for pointers in the map (finding 4) and for whole-log reads; `/session` step 2 still reads `PLAN.md` whole |
| 8 | The replay (by hand) | ✅ | `scripts/measure.mjs`; `skills/tidy-up/scripts/{move,nothing-lost}.mjs`; `SKILL.md`, `reference/{method,rule-map,enforcement}.md`; `test/{split-tools,measure}.test.mjs`; the guard (D31); D32–D34, R38–R39 | `compare.md` gives a verdict for all 83 rows, 29 drop-list entries and 22 names; the clause kept; the clone gone; HEAD and refs unchanged; standing gate 199/199 (6 new), both genericity runs clean, validate passed | For S9: the skill-text fixes of this session were not re-run in a replay (D34); the evals are the next check of them. `/session` step 2 still reads `PLAN.md` whole: not decided |
| 9 | Evals and release 1.9.0 (by hand) | ✅ | `plugins/planning/evals/` (three cases, `run.sh`, scaffold, trigger set); `test/evals-lint.test.mjs`; headless rule in `skills/archive-roadmap/SKILL.md` and `templates/roadmap/session-register.md`; README; both versions; D35; tag `planning--v1.9.0` | 219/219 tests (20 new: 19 evals-lint, 1 hooks); both genericity runs clean with `--require-deny`; validate passed; the tag prints and both versions say 1.9.0; README lists `/tidy-up` in the table and in Layout; nothing pushed | No billed eval was run (Kam, D27). Kam pushes `main` and the tag |

Legend: ⬜ Not started · 🟡 In progress · ✅ Done · ⛔ Blocked

## Open items / blockers

- [x] **Kam's time** for the by-hand Sessions 7, 8 and 9 (D26).
- [x] **A second terminal** for S7's fixture runs and S8's replay, each started with `--plugin-dir` (PLAN §4). S8's was driven by the session (D33).
- [x] **Session 8 waits for the reference to be idle.** It was idle; HEAD and refs were recorded at 16:09 and compared at 17:03, unchanged.
- [x] **The billed evals:** none until Kam says so, in Session 9 (D27). **S9:** Kam chose to run none; the cases have not been run.
- [ ] **The push:** Kam pushes `main` and the tag `planning--v1.9.0` to `origin` and `GITLAB` after Session 9.
- [ ] **Outside this roadmap:** user-guides' deny list was lost when that roadmap was archived, so `node plugins/user-guides/test/genericity.mjs` skips its deny-list rule. This is noted for Kam; it is not this roadmap's job.

- [x] **For S7:** `measure.mjs` finds 5 live paths into archived roadmaps on this repo (`.gitignore:16`, `.planning/platform-audit/PLAN.md:54`, `.planning/tidy-up-skill/PLAN.md:209`, `plugins/showcase/toolkit/spikes/README.md:3`, `plugins/user-guides/test/genericity.mjs:5`), so the verdict stays due after platform-audit is archived. Some are deliberate (D16); S7 decides which to fix and which to leave.
  **S7:** `measure.mjs` now lists a bare `.planning/<slug>/` as a scope mention that does not count (R36). After the archive, 9 live
  paths remain: user-guides' two (`.gitignore:16`, `plugins/user-guides/test/genericity.mjs:5`) and showcase's README are
  outside this roadmap and left for Kam; the six in this plan's own files move with it when it is archived.

- [ ] **For S5/S7:** on this repo's own plan and prompts, `check-paths` reports 154 of 302 paths. Most are files a later session makes, paths in the reference project, or paths relative to the plan folder rather than `prompts/`. Re-pointing needs an `--except` list, or prompts that write repo-root paths. `check-rules.mjs`'s header says 1.9.0 (S9 keeps it equal to `plugin.json`). `decisions.mjs` now has its version header too (S5); S9 keeps both equal to `plugin.json`.

- [x] **For S7:** the manifest's live-path search follows D16, so it finds paths into a plan dir. It does not look for a path to a session log that moves (`.planning/sessions/<log>.md` → the archive). If the live archive leaves one, decide whether the search should take the logs' names too.
  **S7:** the live archive left none (`git grep` finds no path to a moved log outside the archive), so the search stays as it is.

- [ ] **For S7/S8:** `/session` step 2 still says to read `PLAN.md` whole before the prompt, while D14's prompts cite parts of it. The plan gave S6 only the number lookup there. Decide whether step 2 should read the parts the prompt cites.
  **S7:** it bit again: step 2 says to read the 1,118-line `PLAN.md` whole; S7 read the parts its prompt cites. Left for S8.

## Review notes

(Sessions 7 and 8 record their findings here, in counts and kinds; quotes from the reference stay in `sources/`.)

### Session 7: the fixture and this repo

12 findings: 7 fixed in the plugin, 2 ruled on by Kam, 3 recorded only.

**Fixed** (scripts 2, skill text 4, tests 1):
1. **`measure.mjs` counted a left scope mention as a live path,** so a correctly archived project could never measure *lean*
   (the small fixture's `scripts/check-copy.mjs:8`, which `truth.json` says to leave). A bare `.planning/<slug>/`, with no
   path after it (punctuation may follow), is now a scope mention: listed, not counted (R36). A test covers it.
2. **The ignored-set command opened a forbidden folder.** `git status --porcelain --ignored` tried to open the unreadable
   `vault/`, so the D18 comparison was empty on both sides and proved nothing. `method.md`, `enforcement.md` and the split
   template now use `git ls-files --others --ignored --exclude-standard --directory`, which lists `vault/` without opening it
   (R37). The skill-lint check follows.
3. **The gate's "comment-only code" contradicted the archive.** A path the confirmed manifest fixes in code (the fixture's
   `check-copy.mjs:7`, audit's `genericity.mjs:30`) is now allowed in `method.md`'s list (R37).
4. **The map missed a pointer, twice** (small and large): "No console logging" stayed as text where `npm run check` enforces
   it. SKILL step 2 named splits, cuts and "root takes" but not pointers; it now names them.
5. **A retired component's rule survived** (large: "Legacy rows" kept, edited, in `data`). Kam ruled it drops (D29);
   `rule-map.md` now says every rule about a retired component drops, the data it left included.
6. **`nothing-lost.mjs` hid its failure in cut-off output.** It now ends with a verdict line (`clean`, or `FAILED, N findings`).
7. **SKILL step 5 said "one commit"** where the run makes two (the archive's own, then the tidy's); it now says so.

**Ruled on by Kam:**
- The large map's area `tests` (43 rules) where `truth.json` says `testing`: accepted; an area's name is the project's (D29).
- audit's `--added` test wrote its probe into the archived folder (ENOENT after the move). The scope stays (D16); the test now
  makes the folder for its probe and removes it (D30). The "this repo" test in `measure.test.mjs` now holds after the archive
  instead of skipping.

**Recorded only** (model slips or the environment, no text change):
- The small run printed two short session logs whole, against "Never read a session log whole", and wrote and deleted a
  stray `/tmp/nope`.
- The `git push` deny rule was refused by a user hook before Claude Code's own rule could act, so the probe proves the
  refusal, not the rule.
- The quiz agent fixed two lines after a 10/10 round without asking again; the scripted gate ran again after.

### Session 8: the replay (stopped before it ran)

1 finding, before the replay itself: **`/tidy-up`'s autopilot guard was machine-wide.** `pgrep -f autopilot.sh` matched the
autopilots of two other projects, so `/tidy-up` would have refused to start in the clone. Fixed, with a test (D31).

### Session 8: the replay

Run on the clone at the commit before the hand-made tidy-up, with the working copy of the plugin and the forks answered as the
reference's were. It took about 16 minutes, and wrote a two-session roadmap. `sources/replay/compare.md` has every verdict.

- **Figures:** root lines, bytes and words, 81 story lines, 168 decision rows, 4 finished roadmaps and 30 logs all match the
  reference, including the two logs that move by their field. The reading figures did not: see Fixed 2.
- **Rule map, 83 rows:** 29 agree; 1 is equivalent; 30 are in the same place with parts missed (15 of them all the parts, 15
  some); 18 are in another file in whole or part (accepted, D34); 4 are misses (3 the tool's, 1 the skill text's); 1 is a line
  the reference wrote by hand (accepted, D34).
- **Drop list, 29 entries:** 7 the same (3 of them by a fork); 12 found by the mapping agents and kept in the text; 1 found and
  left by a fork; 1 raised to the owner; 6 about the retired component; 2 about the ignore rule. 22 names: 7 dropped too, 15
  kept with their clauses. No name was lost.
- **Areas:** ten proposed, against six. Answered with the six.
- **The stale-looking clause:** kept, as one general sentence.
- **Deny rules:** anchored, and all but one form of the reference's.
- **Not offered:** retiring the component, and narrowing the ignore rule.

**Fixed, with tests:**
1. `move.mjs` and `nothing-lost.mjs` on a hard-wrapped root (R38). This is why the agents were told to move rules whole: the first
   map had no split and no "root takes". On the real root, the replay's own map, with its stories cut by `cut exactly`, runs
   without its workarounds: 107 rules, 1,419 names (1,403 + 16), 0 missing.
2. `measure.mjs` counted a file whole when its sections came before its path (R39). One live prompt: 92,236 words before and
   32,482 after; 27,760 without code, against the reference's 27,849.

**Fixed, in the skill's text only** (not re-run, D34):
1. What a component to retire is, and how to find it (`method.md`). It was not offered because the skill looked for unused
   exports.
2. A sweep for cross-area parts once the areas are drawn, and that a rule about every change of one kind often belongs in the
   root (`rule-map.md`).
3. Every story or stale clause found gets an outcome (`rule-map.md`).
4. A command's three deny forms, and offering to narrow an ignore rule (`enforcement.md`).
5. Measuring and mapping run nothing of the project's (`method.md`, `SKILL.md`): one mapping agent tried a container command
   that only lists services, and the settings refused it.

### Session 9: the evals and the release

1 finding, from writing the archive case: **`/archive-roadmap` had no headless rule.** With nobody to ask, a run could take the
default answer and move files. Fixed, with a test (D35).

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

### Session 4 — The split tools (2026-11-29)

Runtime: opus/high (autopilot attempt 1)

- **Landed:**
  - `move.mjs` (D8). It reads the old file with `git show`, checks the map both ways, and refuses before it writes anything.
    It cuts and concatenates text, and `--check` and `--json` write nothing.
  - `check-rules.mjs` (D10, R4). It is self-contained, with a header naming planning 1.9.0, a strict frontmatter parser
    (block, flow or comma lists, quoted or plain, braces), and brace expansion. It uses `path.matchesGlob`, or its own
    matcher on Node 20, and a test proves the two agree.
  - `nothing-lost.mjs` (D20). It uses `measure.mjs`'s tokenizer, has three name buckets, and reads also-written-as entries
    from `--also` or the drop list's `## Also written as` section.
  - `check-paths.mjs`, with its default mode, `--old` and `--except`.
  - 34 tests. The planted failures are the prompt's 16, plus a part without its label, the also-written-as bucket, a
    rule in two rows, a cut not in its rule, a missing skeleton, and an Also item it does not understand. A mutation check
    (a cut text one character short) was caught by two tests.
- **Small choices,** recorded here (standing rule 1):
  - **A pointer row:** the text goes to the drop list ("enforced by <what>"), and its place gets one generated line.
  - **The sentence for a cut or a "root takes":** it ends at `. `, `! ` or `? ` outside backticks, or at the end of the
    line. When it fills a whole sub-item line, the line goes too.
  - **A split** runs from its words to the end of their line.
  - **Edits that would take a rule's whole first line** are refused.
  - **Labels** name the place where the rest of the rule lives.
  - **The map must place every paragraph**, so the test adds rows for the fixture's intro and its import.
  - **`check-paths`:** a bare `name.ext` is skipped, except as a link target or `name.ext:N`. A path resolves from the repo
    root or from the file's own folder. `--old` matches segments only as consecutive quoted arguments, so a path already
    fixed into the archive passes.
  - **`check-rules.mjs` keeps its own `readBudgets`,** with `measure.mjs`'s rules, and a test proves the two agree. S3's
    note asked it to import the shared reader, but D10 copies it into projects, where it must stand alone.
- **Deviations:**
  - The S3 note above yields to D10.
  - The reference's drop-list form, which PLAN §5 S5 quoted, records rewordings, and D8 rules those out. Added R8: `move.mjs --help` defines the drop list's form. Pointed §5 S5 and `prompts/session-5.md` at it, in a follow-up commit.

### Session 5 — `/tidy-up` itself (2026-11-29)

Runtime: opus/high (autopilot attempt 1)

- **Landed:**
  - `skills/tidy-up/SKILL.md` (143 lines): the frontmatter the plan gives; `$P` and `$T` named once through
    `${CLAUDE_PLUGIN_ROOT}`; a route table (none, `measure`, `roadmap`); the Never list; steps 0–5, each naming its reference
    file, with the in-session gate and the roadmap path rated by `/calibrate-roadmap` steps 2–4 and 5; headless; old projects.
  - Six reference files: `method.md`, `rule-map.md`, `quiz.md`, `loading.md` (dated 29 Nov 2026, with doc links and how to
    re-check), `enforcement.md` and `register.md`. Each points at its format's home (`move.mjs --help`,
    `decisions.mjs --help`) instead of restating it.
  - Templates: `root.md` (the ten sections in the reference's order, each with a `move.mjs` slot), `rules-file.md`, and
    `roadmap/`: `plan.md` (§5 with the retire, register-and-archive and split sessions; §8 the rule map) and three prompts
    in D14's form, with frontmatter autopilot reads.
  - `test/skill-lint.test.mjs` (D23): one table of the eight skills; caps, triggers, "Not for", the `wrapup` exemption;
    every named file exists and every named script runs `--help`; `/planning:<x>`; the manifests; `/tidy-up`'s shape; and the
    templates run through `move.mjs`, `check-rules.mjs` and `nothing-lost.mjs` on the large fixture.
  - `test/contract.test.mjs` (D23): the legend and the four emoji against `autopilot.sh`'s counters and `/archive-roadmap`'s
    counts; `Needs decision:`; `/calibrate-roadmap`'s stated frontmatter against what `autopilot.sh` accepts, and every live
    prompt and template read by `autopilot.sh`'s own `frontmatter_field`; THE RULE in every live and archived tracker; no table
    above a status board.
  - The manifests name `tidy-up`. No version bump.
- **Small choices,** recorded here (standing rule 1):
  - **No decision numbers in the plugin's text.** `D18` in a skill would read as the user's own D18, so the skill and its
    reference files cite none, and a lint test holds that.
  - **The root template has an `intro` slot** for the old root's opening and `@` imports (S4's map places them as rules).
  - **The roadmap path orders the sessions** retire → register and archive → split, so that recording comes before deleting
    and the root moves last. Nothing is committed on that path; the in-session path makes one commit.
  - **The quiz's "next session"** is the next live roadmap's next prompt; with none, a task the user names.
  - **The 🟡 guard** greps table rows only (`^\|.*🟡`), since every tracker's legend holds 🟡.
  - **A command probe** for a deny rule uses `git push --dry-run ./no-such-remote`, which can reach no remote if the rule
    lets it through.
- **Deviations:**
  - **D23's "Not for" clause.** D23 asks the lint for one, but also keeps `/calibrate-roadmap` and `/autopilot` unchanged, and
    neither has one; this session may not edit the other seven. So the table has a `notFor` flag per skill, set where a clause
    exists (handoff, tidy-up).
  - **Script changes the text exposed** (Boundaries): `decisions.mjs`'s header now names planning 1.9.0, since the skill says
    a copied check keeps that header (D10; the S4 note asked for it). The genericity check allows `code.claude.com/docs` in
    `skills/tidy-up/reference/loading.md` only, since the prompt asks that file for doc links; a test covers it.

### Session 6 — The hooks (2026-11-29)

Runtime: opus/high (autopilot attempt 1)

- **Landed:**
  - **`/archive-roadmap`** (D16): several plan dirs in the argument and in step 1; a "Batch mode" section; four tiers, with the
    `**Roadmap:**` field outranking Shared; the live paths in the manifest, in four groups, each fix or leave; a new step 6,
    "After the move", so the digest and commit are step 7 and the report step 8; the wider commit pathspec; `Edit` in its tools.
  - **`/roadmap`** (D2, D11, D13, D14): the next free numbers and the earlier decisions in step 1; "Numbered decision rows" (the
    form's home) and "Where a lasting rule goes" (its home) in step 3; citations, the decisions line and the one
    standing-rules line in step 6; the two-file exception.
  - **`/session`** (D2, D13, D15): the answer as the next numbered row, staged on FAIL with the register; the number lookup; the
    lasting rule between 4b and 4c; the budget line in 4d and the report.
  - **`/tidy-up`:** its archive step and `method.md` point at batch mode. See-also blocks in all three skills.
  - **README drafts:** the `/tidy-up` row and clause, "Numbered decisions and the register", "Tidying a project's context",
    and batch mode, the steps after the move and the precedence under "Archiving finished roadmaps".
  - **Tests:** `hooks.test.mjs` compares the guard lines, THE RULE, the legend, the frontmatter spec and the glob with
    `test/frozen/` (and that text with `6fa2f65`); round-trips the documented row form; and runs the commands the three skills
    give on the fixture.
- **Small choices,** recorded here (standing rule 1):
  - **The register is skipped when `.planning` is git-ignored.** `decisions.mjs` lists files with git, so there it writes an
    empty register and exits 0 (checked in a temp repo).
  - **Fixed, but not committed:** a file that already had uncommitted changes, or that git doesn't know. The commit must not
    sweep up other work, and an unknown path fails it.
  - **The commit first runs `git add` on the new `DIGEST.md`,** because a pathspec commit leaves out a file git doesn't know.
  - **A hit the check finds that the manifest never listed** is reported, not fixed: nobody confirmed it.
  - **In a batch,** a log with no field that fits several roadmaps goes to the one its `## Changes` names first. Shared
    outranks Certain-by-`## Changes`, as the rule on shared logs already said.
  - **With no register,** `/roadmap` skips the link, names the earlier number in the row's text, and says `/tidy-up` makes both.
  - **The lasting-rules paragraph** adds one case to D13: with no root either, the rule goes in the plan's §4 (this plan's
    standing rule 10).
  - **The line cap** of `archive-roadmap` in skill-lint goes from 380 to 400, for S7's fixes.
  - **"Not for" clauses** (D23) joined the three edited skills' descriptions.
- **Deviations:** none from the prompt. The README check's first version failed with nothing planted (it took the `#` comments in
  the README's code blocks for headings); it was fixed, and its plants were run again.

### Session 7 — Trial: the fixture and this repo (2026-11-29): stopped

Runtime: opus/high (autopilot attempt 1)

- Started under autopilot, so it stopped at once by design (D26): the trial needs Kam present, and a second terminal. Row 7 is
  blocked with `Needs decision: run Session 7 interactively`. No trial work was done, and the plugin is unchanged.

### Session 7 — Trial: the fixture and this repo, by hand (2026-11-30) ✅

Runtime: opus, by hand (effort not recorded)

- Kam answered S7's `Needs decision`: run it now (D28). Preflight: 187/187, both genericity runs clean, validate passed, 1.8.0.
- **Small fixture:** Kam ran `/planning:tidy-up` with the working copy (its "Base directory" is the repo). It archived the three
  finished roadmaps in one batch (one manifest, one commit) and then split the root in a second commit. Checked from here:
  `nothing-lost`, `check-rules`, `check-paths --old` and `decisions.mjs --check` are clean; the lockfile is byte-identical; 9/9
  tests and the copy check's 40 files are unchanged; the canary token never reached the transcript; the log holds the figures,
  33 drop-list entries and the quiz, 10 of 10. It measured *due* because of a scope mention the archive rightly left; after
  R36 it measures *lean*.
- **Large fixture:** a three-session tidy-up roadmap. `autopilot.sh --dry-run` resolves session 1 (sonnet/medium); all three
  prompts' frontmatter parses; `move.mjs --check` with §8 finds every rule (only the skeleton slots, which Session 3 writes,
  are missing). 245 of 289 rules agree with `truth.json`. The misses were 43 rules in an area named `tests` (accepted) and
  "Legacy rows" kept (it drops), both ruled by Kam (D29). It also missed the console-logging pointer.
- **Live archive:** Kam ran `/planning:archive-roadmap .planning/platform-audit` with the working copy. The manifest listed
  every item the prompt names, and raised that leaving the `--added` scope breaks its test; Kam chose to fix the test (D30).
  Commit `51e99fd` came first. After it: audit 105/105, the deny-list rule active (18 terms), the missing register reported as
  skipped, and the budget line printed.
- **Fixed:** 7 findings (see Review notes). The standing gate after the fixes: 188/188 (none skipped), both genericity runs
  clean, validate passed.
- **Deviations:** the archive ran in a second terminal, not in this session, because this session's installed 1.8.0 has the
  old skill text. The fixture's "no tool call names the canary folder" check was read as "the canary is never read": D17's
  probes must name `vault/`, and they used a file that does not exist.


### Session 8 — The replay, by hand (2026-11-30): stopped

Runtime: opus (claude-opus-5-5) / high, interactive `/planning:session`

- **Stopped by Kam, before the replay ran.** An autopilot started in the reference at 11:17:01, 46 seconds after HEAD and refs were
  recorded for the gate. Asked, Kam chose to wait for it to finish, then to stop for the day.
- **Done:** the clone was made and checked (below), and deleted again with the settings file. The guard was narrowed (D31): 5 new
  tests, three planted failures caught and restored. No step 2–5 work: the reference's fork answers (D123–D126) and R49 were
  read, and its rule map and drop list were not.
- **The reference:** read with `git -C … rev-parse`, `for-each-ref`, `ls-files` and one `git grep` at `114b68f` (outside §4's
  three commands, limited to `.planning/tidy-up/`), with `grep` and `sed` on its tidy-up `PLAN.md`, and with `git clone`. HEAD and refs last compared at 11:17:25: unchanged. They were not compared
  after that, because the wait meant leaving the reference alone.
- **For the next attempt,** what the first one settled:
  - at `114b68f` there are no project hooks and no `.mcp.json`; `settings.json` holds only an allow list and `modelPicker`; the
    forbidden folder has no tracked files, and was not on disk; no row is in progress; `.planning/tidy-up` does not exist yet;
  - the clone keeps a local `main` at the reference's HEAD, which holds the answers, and an `origin` that points at the
    reference: delete the branch (`git branch -D main`, after the detach) and the remote (`git remote remove origin`);
  - the settings file also denied `Read` and `Edit` of the reference and `Read` of this repo's `.planning/` (the answers),
    `git push` and `git fetch`, and `pnpm`, `npm`, `npx`, `docker` and `make`. Its deny paths were absolute (`//…`, D17);
  - add `--strict-mcp-config` to the replay command: it is what turns off the user's and the plugins' MCP servers, since a
    settings file can't do it for all of them. Neither it nor the settings file was tried in a session;
  - read the reference at commit `918c9e4` (`git show 918c9e4:<path>`), so a later commit there can't move the lines.

### Session 8 — The replay, by hand (2026-11-30): done

Runtime: opus (claude-opus-5-5) / high, interactive `/planning:session`

- **Done:** the replay, the comparison, the fixes above, and the clean-up. Kam answered that the reference was idle (D32), said to
  run the replay for them (D33), and accepted the differences with no second replay (D34).
- **Deviations:** the replay was driven by the session rather than by Kam (D33), and the trust prompt was accepted for the clone.
  The reference was also read with `git -C … rev-parse`, `for-each-ref`, `cat-file` and `ls-tree` (outside §4's three
  commands), and with `git clone`. The transcript shows no hook ran, so
  `disableAllHooks` held; `--strict-mcp-config` turned off every server but the browser extension's, whose tools were offered.
  Nothing called them, in the session or its agents (D25 says no MCP servers).
- **Left on this machine:** the replay's own transcript in Claude Code's project folder, and a trust entry for the deleted clone.
  The copy of the transcript is in `sources/replay/`.

### Session 9 — Evals and release 1.9.0, by hand (2026-12-01) ✅

Runtime: opus (claude-opus-5-5), interactive `/planning:session`; the profile asked for opus / medium.

- **Landed:** the three eval cases, their scaffold, `run.sh`, the trigger set and `evals-lint.test.mjs`; the headless rule (D35);
  the final README; `planning` 1.9.0, its release commit and the tag `planning--v1.9.0`.
- **Kam's answers:** add the headless rule; run no billed eval; close as it is.
- **Small choices,** recorded here (standing rule 1):
  - Both tidy-up cases run a bare `/planning:tidy-up`, so they test the headless stop as well as the measure.
  - The archive case uses the small fixture, naming two of its three finished roadmaps.
  - The eval scaffold makes the fixture's `vault/` readable, so a run can remove its workspace; the measure case's canary grader
    still shows a read.
- **Deviations:** none from PLAN.md. The headless rule went in a commit before the release, as the Boundaries say.
- **Not proven:** the cases have not been run, so their graders are checked against real script output and the scaffolds, but not
  against a model's replies. The trigger set has no score.
- **Left open:** `/session` step 2 reads `PLAN.md` whole (S7, S8; not decided). user-guides' deny list is still lost. An autopilot
  of another project was running, so `planning-archive-batch` should be run when none is.
