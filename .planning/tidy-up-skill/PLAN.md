# tidy-up-skill — `/tidy-up`, and the `planning` plugin's guards against growth

> **Status:** Planned 29 Nov 2026: 9 sessions. All done (1 Dec 2026). `planning` went from 1.8.0 to 1.9.0 in Session 9.

## 1. Context

**Why.** The `planning` plugin lets a project run roadmap after roadmap, and nothing in it stops what a session loads from growing.
campaign-brief (`/Users/kstar/_Dev/campaign-brief`) ran seven roadmaps with it, about a hundred sessions between 12 and 29 Nov 2026:
- **Its root `CLAUDE.md` grew in every session.** It had 104 lines at the first commit and 1,164 lines (105,588 bytes, 14,962 words) at
  `114b68f`, and every session loaded all of it.
  - 91 commits changed it, about ten lines at a time, because the plans' Do lists said "`CLAUDE.md`: <the rule>".
  - 81 of its lines told a session's story ("from session N …").
- **A session read 26.7k–28.9k words before it started,** `CLAUDE.md` included. The "Read first" lists sent it through whole sections
  of older plans, and every prompt repeated the standing rules.
- **Its 168 decision rows sat in eight `PLAN.md` files,** numbered across the project, with no index. Only five said in words which
  row they replaced.
- **Four finished roadmaps, with 30 session logs, stayed in the live tree.**

A four-session tidy-up roadmap, made by hand, fixed it on 29 Nov:
- a 218-line root (15,160 bytes, 2,083 words) that names six `.claude/rules/` files (1,147 lines, each loaded only when its area is
  touched);
- a generated decision register (176 rows, 18 links);
- the four roadmaps archived in one commit;
- deny rules for what Claude Code can enforce;
- re-pointed prompts.

A session there now reads 14.9k–21.9k words before it starts.

**What this builds.**
- **`/tidy-up`, a new skill in `planning`.** It measures a project's context, says whether a tidy is due, and does it. It works in
  the session when the tidy fits one context; otherwise it writes a tidy-up roadmap (D1, D7).
- **In `/archive-roadmap`:** several roadmaps in one run, and the steps every archive needs after the move (D16).
- **In `/roadmap` and `/session`:**
  - numbered decisions and a generated register (D2);
  - where a lasting rule goes (D13);
  - what a prompt makes a session read (D14);
  - the budget line (D15).
- **For `planning`, which has none of them today:** a dev-only test harness, a fixture, a genericity check, a skill-lint, a contract
  test and evals.
- **The release:** `planning` 1.9.0.

**Outcome.** A project that runs the planning family stays lean:
- its sessions load a short root, plus only the rules for what they touch;
- a decision is found by its number in one register;
- finished roadmaps leave the live tree with every path fixed;
- `/tidy-up` cures a project that has already grown.

All of this is proven on a fixture, on this repo, and against the reference's own hand-made tidy-up (D3).

### 1.1 Sources

- **`KICKOFF.md`** (beside this file): the brief. Where it and this plan differ, this plan wins (R1).
- **`sources/`** (git-ignored, local only; nothing in it reaches a tracked file):
  - `reference-tidy-up.md`: the reference's method, figures, traps, register, tools, enforcement and outputs, with `path:line`
    citations into campaign-brief. It quotes the reference.
  - `deny.txt`: the genericity check's deny list, in two tiers (D22).
  - `plugin-contracts.md`: every planning skill's contracts and hook points, with line numbers as of `6fa2f65`.
  - `test-patterns.md`: how this repo tests and ships a plugin, and a proposal for `planning`.
  - `claude-code-facts.md`: Claude Code's loading, size, plugin and deny-rule facts, with doc links (checked 29 Nov 2026).
- **The reference,** read-only (§4): `/Users/kstar/_Dev/campaign-brief`.
  - Its tidy-up roadmap at `.planning/tidy-up/` (not yet archived there).
  - Its logs `.planning/sessions/2026-11-29-decisions-register-archive.md` and `2026-11-29-rules-files-split.md`.
  - `scripts/decisions.mjs` (312 lines) and `scripts/check-rules.mjs` (84 lines).
  - Three commits: `114b68f` (before the tidy-up), `cb188d9` (the root the split took) and `918c9e4` (after).
- **This repo's patterns:**
  - `plugins/user-guides/test/stage.mjs` (a fixture builder with git history);
  - `plugins/audit/test/genericity.mjs`, `skill-lint.test.mjs` and `evals-lint.test.mjs`;
  - `plugins/audit/evals/`;
  - `plugins/user-guides/evals/bin/git`.

### 1.2 What step 1 found

**Claude Code** (docs, checked 29 Nov 2026; `sources/claude-code-facts.md`):
- **At start** it loads:
  - the `CLAUDE.md` and `CLAUDE.local.md` files up the folder tree, `~/.claude/CLAUDE.md` and the project root included;
  - `.claude/CLAUDE.md`;
  - every `.claude/rules/**/*.md` without `paths:`;
  - `~/.claude/rules/`;
  - the auto-memory `MEMORY.md`, its first 200 lines or 25 KB.

  `@` imports load with the file that imports them (four hops at most), so they save nothing.
- **On demand** it loads a subfolder's `CLAUDE.md`, or a `paths:` rule, when Read, Write or Edit touches a matching file, or Bash
  runs `cat` or `head` on one.
  - Glob, Grep and MCP tools never trigger it.
  - `sed` is not listed, and the reference found that it doesn't trigger it either.

  So a root must name each rules file, and when to read it.
- **Frontmatter:** a rules file whose frontmatter fails to parse loads in every session; `claude --debug` shows the error. `paths:`
  takes a YAML list or a comma-separated string, brace globs (`src/**/*.{ts,tsx}`) are documented, and patterns are relative to the
  folder holding `.claude/`.
- **Sizes:**
  - The docs say files over 200 lines "consume more context".
  - A warning fires at start and in `/status` "over the recommended length"; its threshold is not documented.
  - A file over 4 MiB is skipped. An on-demand file is cut at 40,000 characters (200K window) or 150,000 (1M window).
  - `/context all` lists the launch-time memory files.
- **The working copy:** `claude --plugin-dir plugins/planning` silently replaces the installed `planning@cc-star-skills` for that
  session (same manifest name; `--debug` logs "overrides installed version"). A skill loaded this way is identified in the transcript
  by its "Base directory for this skill: <repo path>" line.
- **Deny rules:**
  - Paths: `//x` is absolute, `~/x` is home, and `/x` is relative to the settings file's source (the project root, for project
    settings). The docs make a bare `x` relative to the current folder, and `**/x` the any-depth form (R3).
  - They hold in every mode: `bypassPermissions` included, and `-p`, as verified in this repo before.
  - A Bash rule matches the command text, per subcommand.
  - A Read deny also covers Bash `cat`, `head`, `tail`, `sed`, `tee` and redirections, but not `grep -r`, or a script that opens
    files itself.

**The reference's method** (`sources/reference-tidy-up.md` §1), in generic terms:
1. **A planning session that only reads.**
   - Measure the root, its stories, and the words each live prompt makes a session read.
   - Map every rule to one of four places:
     - **root:** it holds in every session, or it crosses areas;
     - **area:** it governs one part of the tree;
     - **pointer:** something already enforces it, so one line says what;
     - **drop:** it is stale, a finished roadmap's story, or a retired component's.
   - Settle the forks in one question round.
   - Write the roadmap, with the rule map as an appendix.
2. **The register and the archive.**
   - A script writes one line per D and R row: its number, its first words, its status and its source `path:line`. `--check` keeps
     it current.
   - The links between rows are kept by hand, each pair checked.
   - Every finished roadmap is archived in one commit: logs move by their `**Roadmap:**` field, and digests are drafted from
     extracts.
   - Every live path is fixed, against a fixed list of exceptions.
   - The register is written again, because the moves changed its sources.
3. **The split.**
   - Take the figures at HEAD.
   - A script cuts each rule by its first words, never by line range, from `git show HEAD:CLAUDE.md`, and asserts the map both ways.
   - The only targeted edits:
     - cutting stories, but keeping their numbers;
     - rewording mentions of a retired component;
     - splitting a rule at the sentence the map names;
     - "Root takes": moving a rule's cross-area principle up into the root.
   - The root follows a fixed order.
   - Each rules file has `paths:`, a title, two lines of scope, its own rules, then "From the other areas".
   - The drop list gives a reason for every entry.
   - Then come the rules check, enforcement, and re-pointing the live prompts.
4. **The gate:**
   - nothing-lost;
   - the quiz;
   - links that resolve;
   - planted failures for every check;
   - the standing checks, run under the deny rules;
   - an unchanged ignored set;
   - the figures after.

**The traps** (KICKOFF's list, each confirmed by step 1, then what step 1 added):
- **Loading and enforcement:**
  - Automatic loading is not enough (above), so the root names every rules file.
  - Bad frontmatter is silent. So the rules check parses each block and matches every glob against tracked files.
  - `@` imports save nothing.
  - Deny rules:
    - anchor them (R3, D17);
    - they hold in every mode;
    - for Bash they are best effort, so the prose rules stay;
    - `Bash(git * push *)` refused a whole command that started with `git` and held "push" in a heredoc, and it also refuses
      `git stash push`;
    - a deny rule binds at once, in the same session.
- **Archiving:**
  - Archiving moves the decisions' source paths, so the register is written again after every archive.
  - A log's own `**Roadmap:**` field outranks "mentions another live roadmap". The reference's R49 moved two logs that the Shared
    tier would have kept.
- **Mapping and splitting:**
  - A stale-looking clause can hold the only statement of a rule. The reference's own map said to drop one; the split session moved
    it to the root instead.
  - Split a rule at the sentence when its parts belong to different areas. A part that moves sits under "From the other areas",
    labelled with its rule's name.
  - New structural text (the root's headings, the scope lines) is not "moved" text. The never-retype rule covers rules only.
  - The mover script lived in a scratchpad, was never committed, and is lost (D8).
- **Counting:**
  - Count first, then reconcile, and fix the counting method first: the old file's backticked names count 1,416, 1,417 or 1,424,
    depending on how lines are joined.
  - The quiz's questions come from the next session's own work. The reference recorded the verdicts, but not the answers.
  - The total text grows (the reference's root plus its rules files are larger than the old root): only what loads at start
    shrinks.
  - Rules files with overlapping globs load together, so a session that touches every area saves less.
- **Decision rows:**
  - They come in three shapes (D12). The reference used only one: table rows numbered across the project. One of its older plans
    names decisions in bold bullets outside §3.
  - A bold label ending in a colon ("**Scope:**") is not a title.
  - A row replaced in part still binds.
  - Links between rows cannot be inferred.
- **Found while planning:**
  - A path that code builds from segments escapes a literal search. `plugins/audit/test/genericity.mjs:30` is
    `path.join(REPO_DIR, '.planning', 'platform-audit', 'sources', 'deny.txt')`.
  - Not every mention of an old place is a path to fix. The same file's `--added` scope (`:31`) and its comments (`:14`, `:152`,
    `:194`) name the roadmap's folder as the scope of that roadmap's own sessions (D16).
  - user-guides' deny list was lost when that roadmap was archived, so its genericity check now skips that rule in silence.

**The planning plugin** (`sources/plugin-contracts.md`):
- **`autopilot.sh` needs no change.** It reads only `TRACKER.md` and the prompt frontmatter (`model`, `effort`).
  - Its emoji counters match **any** table row in a tracker, and the session-number column comes from the file's first table row.
    So decision rows and budget tables never go in a tracker, and no table sits above the status board.
  - On a no-progress run, a `?` near the end reads as needs-human, so the budget line is a statement.
  - `DECISIONS.md` and `decision-links.json` cannot match its `.planning/*/TRACKER.md` glob.
- **The contracts and their homes:**
  - THE RULE and the emoji: `/roadmap` step 5;
  - the wrapup format and `**Roadmap:**`: `/wrapup`;
  - the prompt frontmatter: `/calibrate-roadmap` step 5c;
  - the archive guards and manifest-first: `/archive-roadmap`.

  The depth-1 glob has no single home: five skills and `autopilot.sh` each state it.
- **The digest's `awk '/^## 3\./,/^## 4\./'`** is bounded by headings, so it survives both row shapes.
- **Gaps KICKOFF did not list:**
  - `/roadmap`'s rule against extra files needs an exception for the register's two files.
  - `/session`'s On-FAIL commit must also stage a recorded row and the register.
  - `/session` has no step for looking up a cited number.
  - `/archive-roadmap` has no `Edit` tool, and its text says "three tiers" for four.
- **A live path into an archived roadmap exists today:** `.planning/platform-audit/PLAN.md:54` points at
  `.planning/user-guides/PLAN.md`. It moves with platform-audit when S7 archives it, so it is never fixed (D16).
- **This repo's own row shapes:**
  - showcase-plugin: `| # | Decision |` rows D1–D19, with `<br>` cells and `| S-D1 |` spike rows;
  - user-guides: `- **D1 Packaging.**` (no dot), `| SP1 |`, and R1–R35 out of order;
  - platform-audit: `- **D1. Names.**`, D19–D22 added by sessions, R1–R8, and conventions C1–C9.

  There is no `QUESTIONS.md` and no register.

**This repo's test and ship patterns** (`sources/test-patterns.md`):
- **Tests:** a flat `test/` of `*.test.mjs`, run by `npm test` (`node --test --test-concurrency=1 "test/*.test.mjs"`) from a dev-only
  `package.json`. `stage.mjs` builds a fixture in a temp folder, with a fixed git identity and an ignored canary file.
- **Skill-lint:** audit's covers one skill and caps it at 200 lines; `archive-roadmap` is already 265. `wrapup`'s description (114
  characters) has no trigger phrases.
- **Genericity:**
  - The check skips its deny-list rule when the list is missing, and exits 0.
  - Run over `plugins/planning`, audit's checker reports one host today: `api.anthropic.com`, at `autopilot.sh:103`.
- **Evals:**
  - `case.yaml`: schema 1.0, `sonnet`, 2 runs, an `edited-copy-ran` grader first;
  - a five-line `scaffold.sh`;
  - 20-query trigger sets;
  - `run.sh`, which evaluates a staged copy.

  Skills that commit need user-guides' git wrapper.
- **Releasing:**
  1. The version goes in both `.claude-plugin/marketplace.json` and `plugin.json`.
  2. `claude plugin validate`.
  3. A release commit.
  4. `claude plugin tag` (`<plugin>--v<version>`).
  5. Kam pushes `main` and the tag to `origin` and `GITLAB`.
  6. A close commit.

### 1.3 Frozen

- **The family's contracts.** Each is kept as it is, or changed in one place that every skill refers to:
  - the depth-1 discovery glob (`.planning/*/TRACKER.md`);
  - the tracker emoji `autopilot.sh` counts;
  - THE RULE's wording;
  - the `wrapup` summary format and its `**Roadmap:**` field;
  - the prompt frontmatter `autopilot.sh` parses;
  - `/archive-roadmap`'s guards, and its rule that the manifest prints before anything moves.
- **Unchanged skills and scripts** (D23): `/wrapup`, `/handoff`, `/calibrate-roadmap`, `/autopilot`, `scripts/autopilot.sh`, `bin/autopilot`.
- **The other plugins,** except the path fixes S7's live archive makes in `plugins/audit/test/genericity.mjs` and `.gitignore`.
- **The reference,** read-only (§4), and every archived roadmap.

## 2. Target architecture

### 2.1 What a tidied project ends with

- **A root `CLAUDE.md`** of 200 lines or fewer (R5). Its "Before you start" names:
  - the register;
  - each rules file, and when to read it ("before you edit anything under …");
  - the reading discipline and the finish steps.

  So nothing depends on Claude Code loading a file by itself.
- **Rules files** in `.claude/rules/<area>.md`. Each has `paths:` globs that follow its topic across folders, two lines of scope,
  and no more than 256 lines (R5).
- **The register:** `.planning/DECISIONS.md` and `.planning/decision-links.json`, with the command that writes and checks them.
- **The archive:** every finished roadmap archived with its digest, and no live path into its old place.
- **With consent:**
  - deny rules for the prose rules Claude Code can enforce (D17);
  - the rules check and the register check copied in, and listed in the project's standing checks (D10).
- **Live roadmaps re-pointed** (D14):
  - "Read first" cites numbers, rules files and line ranges;
  - the standing rules are one line pointing at the root;
  - every `path:line` resolves.
- **The figures,** before and after, in the session log.

### 2.2 The plugin after this roadmap

```
plugins/planning/
  .claude-plugin/plugin.json        1.9.0; the description names /tidy-up
  package.json                      dev-only (planning-dev): test, genericity; no dependencies
  bin/autopilot                     unchanged
  scripts/
    autopilot.sh                    unchanged
    decisions.mjs                   the register (D2, D9, D11, D12)
    measure.mjs                     the context report, the verdict and the budget line (D6, D15)
    check-paths.mjs                 every path and path:line resolves; --old finds stale ones
  skills/
    tidy-up/                        new
      SKILL.md
      reference/                    method.md  rule-map.md  quiz.md  loading.md  enforcement.md  register.md
      templates/                    root.md  rules-file.md  roadmap/ (PLAN §5 and §8, three session prompts)
      scripts/                      check-rules.mjs  nothing-lost.mjs  move.mjs
    archive-roadmap/SKILL.md        batch mode; the steps after the move (D16)
    roadmap/SKILL.md                numbered rows, the register, lasting rules, reading lists (D2, D11, D13, D14)
    session/SKILL.md                decision rows, number lookup, lasting rules, the budget line (D2, D13, D15)
    autopilot/  calibrate-roadmap/  handoff/  wrapup/    unchanged
  test/
    fixture.mjs                     the fixture builder (D21)
    genericity.mjs                  the genericity check (D22)
    *.test.mjs                      genericity, fixture, decisions, measure, split-tools, skill-lint, contract, hooks, evals-lint
    frozen/*.txt                    the guard lines and contracts at 6fa2f65, which the hooks test compares
  evals/
    run.sh  bin/git  lib/scaffold.mjs  triggers/tidy-up.json  planning-*/{case.yaml,scaffold.sh}
```

### 2.3 The scripts

| Script | Home | Called by | Reads | Writes | Flags |
|---|---|---|---|---|---|
| `decisions.mjs` | `scripts/` | `/tidy-up`, `/roadmap`, `/session`, `/archive-roadmap`; copied into projects | `.planning/**/PLAN.md` and `QUESTIONS.md` (from `git ls-files`), `decision-links.json` | `.planning/DECISIONS.md`, or the `--out` path | none (write), `--check`, `--next`, `--json`, `--out`, `--help` |
| `measure.mjs` | `scripts/` | `/tidy-up`, `/session`, `/archive-roadmap` | the instruction files, `.planning/`, `.claude/budgets.json`; the user's own files, read only | nothing | `--json`, `--brief`, `--help` |
| `check-paths.mjs` | `scripts/` | `/tidy-up`, `/archive-roadmap` | the files it is given | nothing | `--old <prefix>`, `--except <file>`, `--help` |
| `check-rules.mjs` | `skills/tidy-up/scripts/` | `/tidy-up`; copied into projects | the root, `.claude/rules/*.md`, `git ls-files`, `.claude/budgets.json` | nothing | `--help` |
| `nothing-lost.mjs` | `skills/tidy-up/scripts/` | `/tidy-up` | the old file (`git show`), the new files, the drop list, the rule map | nothing (prints counts) | `--help` |
| `move.mjs` | `skills/tidy-up/scripts/` | `/tidy-up` | the rule map, `git show HEAD:<file>`, the skeletons | the root, the rules files, the drop list | `--help` (the rule-map format) |

Every script:
- uses Node built-ins only, and works on Node 20;
- reads only what `git ls-files` lists, or the paths it is given (D5);
- prints one finding per line, never a file's contents;
- exits 0 when clean, 1 on findings, and 2 on a usage error.

### 2.4 `/tidy-up`'s flow

0. **Guards:**
   - a clean tree;
   - no merge or rebase in progress;
   - no autopilot running (the same test as `/archive-roadmap`'s guard);
   - no 🟡 row in a live roadmap.
1. **Measure** with `measure.mjs`. A lean project gets its report, and the skill stops unless asked to go on.
2. **Map** every rule of the root to root, area, pointer or drop, one at a time, with agents for a big file. Check each
   stale-looking clause for a rule that only it states, and mark the splits.
3. **Ask** the project's own forks, in one round:
   - its areas and their globs;
   - the register;
   - deny rules;
   - copying the checks in;
   - the budgets;
   - any component to retire.
4. **Tidy** in the session (D7):
   - the register;
   - the archive, through `/archive-roadmap`'s batch mode;
   - the split, with `move.mjs`;
   - enforcement;
   - the copied checks;
   - re-pointing.

   Every gate runs: nothing-lost, check-rules, check-paths, `decisions.mjs --check`, D18 and D19.

   **Or** write a tidy-up roadmap from `templates/roadmap/`, and rate it with `/calibrate-roadmap`'s steps.
5. **Report** the figures before and after, and suggest `/context`. Write the log in `/wrapup`'s format, with the figures, the drop
   list and the quiz.

Headless, it does steps 0–1, writes nothing, and stops (D7).

### 2.5 What each skill gains

- **`/tidy-up`** (new): the flow in §2.4.
- **`/archive-roadmap`** (D16):
  - several roadmaps in one run, with one manifest and one commit;
  - a log's `**Roadmap:**` field outranks the Shared tier;
  - after the move: it fixes the live paths, writes the register again, checks the paths, prints the budget line, and reports story
    lines as `/tidy-up` candidates.
- **`/roadmap`:**
  - numbered rows and their links, with the next number taken from the register (D2, D11);
  - it reads the register, not every older §3;
  - where a lasting rule goes (D13);
  - "Read first" as citations, and one line for the standing rules (D14).
- **`/session`:**
  - a `Needs decision:` answer becomes a numbered row, staged with the register even when the gate fails;
  - a cited number is looked up in the register;
  - where a lasting rule goes (D13);
  - the budget line when a roadmap finishes (D15).
- **`/wrapup`, `/handoff`, `/calibrate-roadmap`, `/autopilot`:** nothing (D23).

## 3. Cross-cutting decisions & reconciliations

### Decisions (settled 29 Nov 2026)

- **Who settled them:** D1–D3 were settled with Kam before planning, and D6–D9 are Kam's answers during planning. No session reopens
  them.
- **New decisions:** a session that needs one adds the next row (D28 onward), and the prompts that need it cite it.
- **Format:** the rows are written in the form D2 and D11 adopt.

| # | Decision |
|---|---|
| D1 | **A cure and a guard against the growth.** A new skill, `/tidy-up`, measures a project's context, says whether a tidy is due, and does it: in the session when the tidy fits one context, otherwise by writing a tidy-up roadmap in `/roadmap`'s format for `/session` and `/autopilot` to run. `/archive-roadmap` gains the mechanical steps every archive needs; `/roadmap` and `/session` gain the rules that stop the growth. (Kam, 29 Nov 2026) |
| D2 | **Numbered decisions, and a generated register.** `/roadmap` writes §3 as numbered rows (`\| D<n> \| … \|`, `\| R<n> \| … \|`) and carries the numbers on across the project's roadmaps, taking the next free number from the register, or from the `PLAN.md` files when there is none. A row that replaces, amends or adds to an earlier one gets a link in `.planning/decision-links.json`. Prompts cite numbers. `/session` records a `Needs decision:` answer as a new numbered row. `.planning/DECISIONS.md` is written again whenever a row is added, and after every archive. (Kam) |
| D3 | **The replay.** The trial clones campaign-brief into its own scratchpad and checks out `114b68f` (CB-106, the commit before the tidy-up). It runs `/tidy-up`'s audit and plan in a session opened in the clone, with the working copy of the plugin, and compares what the skill finds and proposes with what the hand-made tidy-up did. Nothing is written to campaign-brief; the results go in the git-ignored `sources/`, and the clone is deleted afterwards. (Kam; Session 8, made safe by D25) |
| D4 | **Home and version.** `/tidy-up` belongs in the `planning` plugin, which goes to 1.9.0. (KICKOFF) |
| D5 | **Scripts.** They use Node built-ins only, read only what `git ls-files` lists or the paths they are given, and never walk a tree from its root. (KICKOFF) |
| D6 | **Budgets: defaults, overridable.** The maxima are 250 lines and 20,480 bytes for the root, and 320 lines for a rules file; a tidy aims lower (R5). The verdict is *needed* when a maximum is passed; *due* at 80% of one (the root at 200 lines or 16,384 bytes, a rules file at 256 lines), or when a finished roadmap waits to be archived, the register is stale, or a live path points into an archived roadmap; and *lean* otherwise. A project overrides the numbers in `.claude/budgets.json`, which `measure.mjs` and the copied checks read; a missing or unreadable file means the defaults, with a note. (Kam, answering Q1) |
| D7 | **In the session, or a roadmap.** `/tidy-up` does the tidy in the session when the root is under about 400 lines and no component needs retiring. Otherwise it writes a tidy-up roadmap: one session for the register and the archive, one for the split, and a "retire it" session for each dead component the audit finds and the user confirms (record what the component answers, prove both paths agree, then delete it). Headless (no `AskUserQuestion`), it measures and reports, writes nothing, and stops. (Kam, answering Q2) |
| D8 | **The mover ships.** `move.mjs` takes the rule map (each rule's first words, where it goes, and any cut or split named by its own first words), reads the old file with `git show HEAD:<file>`, and writes the root, the rules files and the drop list by cutting text, never by typing it. It checks the map both ways: every map row is found exactly once, and every rule of the old file is placed or dropped. Its `--help` defines the rule-map format. (Kam, answering Q3; the reference's own mover was a scratchpad script, and is lost) |
| D9 | **Numbers that restart: index them by roadmap.** Nothing is renumbered. A legacy row whose number repeats across roadmaps is indexed by its roadmap (`showcase-plugin/D4`). The project-wide sequence starts after the highest number found anywhere when the register is first written (in this repo, with this plan's rows in, D28 and R36), and `decision-links.json` records that start. Uniqueness and gaps are checked within the sequence; legacy rows are checked only for uniqueness within their own roadmap. A project numbered across from the start, like the reference, has no legacy rows. (Kam, answering Q4) |
| D10 | **Where the code lives.** Tools that several skills call live in `plugins/planning/scripts/`, beside `autopilot.sh`: `decisions.mjs`, `measure.mjs` and `check-paths.mjs`. Tools only `/tidy-up` calls live in `skills/tidy-up/scripts/`: `check-rules.mjs`, `nothing-lost.mjs` and `move.mjs`. Skills call both through `${CLAUDE_PLUGIN_ROOT}`. The checks a tidy copies into a project, with consent, are `check-rules.mjs` and `decisions.mjs`, each with a header naming the plugin version it came from. |
| D11 | **One home for each format.** The numbered-row form is defined in `/roadmap` step 3, beside THE RULE and the emoji: `\| # \| Decision \|` and `\| # \| Reconciliation \|` headers, and rows `\| D<n> \| **Title.** text \|`. The register and the links file are defined in `decisions.mjs --help`. The register has a generated header with a format version, and tables `\| # \| First words \| Status \| Source \|`. The links file holds `about`; `kinds` (replaces, replaces in part, amends, adds to); `links` as `{from, kind, to[], note}`; and `sequence`. The budget line is defined by `measure.mjs --brief`. Every other skill points at these and never restates them. A row is in force unless it is replaced whole; a row replaced in part still binds. |
| D12 | **What the parser takes.** Three shapes: table rows under a `\| # \|` header, anywhere in a `PLAN.md`; bold-bullet rows (`- **D1.**`, `- **D1 Title.**`) only inside §3, because older plans name decisions in bold bullets elsewhere; and Q rows from `QUESTIONS.md` files, when there are any. The quirks it handles: a `\|` inside backticks (parsed, not side-stepped), three-column tables, `<br>`, a bold title (but not a bold label ending in a colon), a "(…)" prefix, and padded numbers (`D01`). Spike, variant and convention rows (`S-D1`, `SP1`, `C1`) are not decisions. First words: the first sentence when it ends between the 4th and the 15th word, otherwise 15 words and "…". |
| D13 | **Where a lasting rule goes.** A rule a session makes that outlives the session goes in `.claude/rules/<area>.md` for its area, or in the root only if it holds in every session. It never carries its story ("from session N …"), and it keeps its decision number. A project with no rules files puts it in the root, and the budget line says when a tidy is due. It is defined once, in `/roadmap` (the §4 text every `PLAN.md` inherits, and the Do lists it writes); `/session` step 4 points at it. |
| D14 | **What a prompt makes a session read.** `/roadmap` step 6 writes "Read first" as citations: decision numbers, rules files, and sections or line ranges, with a whole file only when the session works on it. It adds a "Decisions this session applies" line. The standing rules become one line pointing at the root, or at PLAN §4 when the project has no root. Boundaries cite numbers instead of restating decision text; Objective, Do and the gate stay self-contained. |
| D15 | **The budget line.** One statement, never a question (a `?` near the end of a no-progress autopilot run reads as needs-human), printed by `measure.mjs --brief`. `/session` prints it when a roadmap finishes, and `/archive-roadmap` after a move; without Node, they say it was skipped. |
| D16 | **Archiving several roadmaps, and the steps after a move.** `/archive-roadmap` takes several finished roadmaps in one run: the repo-wide guards run once and the per-roadmap guards for each, and any guard that trips stops the whole batch before anything moves. There is one manifest, one question and one commit. The manifest has a section per roadmap, then every live path into the old places, each with its proposed action: fix it, or leave it with a reason (a mention that names the old place as a scope, not a file that moved). The paths are grouped as docs, code, config and the logs that stay. The search also finds paths a script builds from segments (the slug as a quoted segment near `'.planning'`), and leaves out any path inside an archived roadmap. A log's own `**Roadmap:**` field outranks the Shared tier (the reference's R49). After the move, it fixes the listed paths, writes the register again when there is one, checks with `check-paths.mjs --old`, prints the budget line, and lists the story lines that name an archived roadmap as `/tidy-up` candidates (report only). The commit's pathspec adds the fixed files, the register files and `.gitignore`, and `Edit` joins its tools. Its guards, and its rule that the manifest prints before anything moves, stay word for word. |
| D17 | **Deny rules.** Only with the user's consent. `/tidy-up` writes anchored rules only (`/x` for the project root, `//x` for an absolute path, `**/x` written out for any depth), because the docs and the reference disagree about a bare `x` (R3). It proves each one with a probe: the denied path is refused, and a same-named path elsewhere still opens. Bash deny rules are best effort, so the prose rule stays. A settings change that adds a push rule is made with Edit or a script file, never with a Bash command that starts with `git`. Deny rules bind at once, in the same session. |
| D18 | **A tidy never changes what a project does.** Its gate compares before and after. Every changed tracked file is an instruction file, under `.planning/`, a path in a doc or a code comment, or a consented deny rule or copied check and its wiring. Code diffs are comment-only, the lockfiles are byte-identical, and the ignored set (`git status --porcelain --ignored`) is unchanged. With consent, the project's standing checks pass with the same counts. |
| D19 | **The quiz.** A fresh subagent gets only the new root and the next session's prompt; it may open what they point at, but never the old file. It answers ten questions drawn from that session's own work, including one register lookup and one "what must you read before editing X". Each answer is scored right or wrong against the old file, and the quiz repeats until all ten are right. The questions, the answers and the verdicts go in the session log. |
| D20 | **Counting.** One tokenizer for backticked names and words, shared by `measure.mjs` and `nothing-lost.mjs`. The "before" figures are taken at HEAD when the tidy starts. Rows, names and rules are counted first and reconciled after. `nothing-lost.mjs` has three buckets: found in the new files, on the drop list, or on an "also written as" list with a reason. |
| D21 | **The fixture.** `test/fixture.mjs` builds a bloated project as a git repo in a temp folder, from invented content with no deny-list term, in two sizes: small, with a root of about 350 lines (D7's in-session path); and large, with about 900 lines (the roadmap path), a component only the tests still use, and a rules file whose frontmatter does not parse. It also writes a `truth.json` of what the fixture holds, which the tests and the trial score against: each rule and its right place, the stories, the rows by shape, the names, the logs by roadmap, and the live paths. |
| D22 | **The genericity check.** Adapted from audit's. The whole deny list applies to `plugins/planning`; over lines added under `.planning/`, only its `[everywhere]` tier (people, hosts, product terms) applies, because plans and logs may name the reference project and its figures. It finds the list at `.planning/tidy-up-skill/sources/deny.txt` or, once this roadmap is archived, at `.planning/archive/tidy-up-skill/sources/deny.txt`. `--require-deny` fails when the list is missing (audit's check only skips, and user-guides' list is already lost), and every gate uses it. `api.anthropic.com` is allowed for `autopilot.sh`. |
| D23 | **Lint, contracts, and what stays.** One skill-lint table covers all eight skills. It checks that the name equals the folder; that the description is within 1,536 characters, with its triggers and a "Not for" clause (`wrapup` exempt, since it stays as it is); a line cap per skill; that referenced files and `${CLAUDE_PLUGIN_ROOT}` paths exist; that `/planning:<x>` names a real skill; and that `plugin.json`, `marketplace.json` and the README list the skills. A contract test checks the skills' text against what `autopilot.sh` parses (the four emoji, `Needs decision:`, the frontmatter keys and values), and THE RULE's wording across `/roadmap` and every tracker. `/wrapup`, `/handoff`, `/calibrate-roadmap`, `/autopilot` and `autopilot.sh` stay as they are: step 1 found no reason to change them. |
| D24 | **Old projects keep working.** Every new step checks for what it needs (Node, git, `CLAUDE.md`, a register, `.claude/rules/`, numbered rows) and, when one is missing, says what it skipped; nothing fails. Without a register, `/roadmap` takes the next number from `decisions.mjs --next`, which scans the `PLAN.md` files; without Node, from the `git grep` the skill gives. |
| D25 | **The replay's safety.** The clone is a sparse checkout, so the reference's forbidden root folder never reaches the disk. Its project hooks and MCP servers are checked at `114b68f` and turned off for the session. The session in the clone runs only `/tidy-up`'s audit and plan, under a `--settings` file that also denies the forbidden folder; no project script, test or container runs there. The outputs are copied to `sources/replay/`, the clone is deleted, and campaign-brief's HEAD and refs are compared before and after. The reference's read-only rules (§4) bind the session. |
| D26 | **By-hand sessions.** Sessions 7, 8 and 9 need Kam. Under autopilot, each one at once sets its row to ⛔ `Needs decision: run Session N interactively …`, writes the session summary, commits `SKILLZ-01: Stop at Session N for the by-hand run (tidy-up-skill SN)`, and stops, as platform-audit's did. Sessions 1–6 run unattended. |
| D27 | **Evals.** Written in Session 9: headless print-and-stop cases with "writes nothing" graders, each opening with an `edited-copy-ran` grader; 20-query trigger sets (10 that should trigger, 10 that shouldn't) for `/tidy-up`, against `/archive-roadmap`, `/roadmap` and the built-in `/init`; and an evals-lint test. They are billed, so they run only when Kam says so. |
| D28 | **Session 7 runs now, by hand.** Kam answered S7's `Needs decision:` by running it interactively, with a second terminal for the fixture runs (D26). (Kam, 30 Nov 2026) |
| D29 | **The rule map's two misses on the large fixture.** An area's name is the project's choice: `tests` for `truth.json`'s `testing` is no miss. Every rule about a retired component drops, the data it left included, so "Legacy rows" drops with the importer; `rule-map.md` says so. (Kam, 30 Nov 2026) |
| D30 | **audit's `--added` test after the archive.** The scope at `genericity.mjs:31` and its comments stay (D16). The test makes `.planning/platform-audit/` for its probe when it is missing and removes it when it made it, so `plugins/audit` stays green with the roadmap archived. (Kam, 30 Nov 2026) |
| D31 | **`/tidy-up`'s autopilot guard counts only this project.** A process matching `autopilot.sh` trips it when its working folder is inside the project, or can't be read; another project's autopilot doesn't count. `method.md` › Guards holds the check. `/archive-roadmap`'s guard stays word for word (D16). (Kam, 30 Nov 2026, Session 8) |
| D32 | **Session 8 runs now, by hand.** Kam answered S8's `Needs decision:`: the reference's autopilot has finished and the reference stays idle until Session 8 ends, so the replay runs, from a new clone. (Kam, 30 Nov 2026) |
| D33 | **The replay was driven by the session, not by hand.** Asked to run it in a second terminal, Kam said "you do it". The session drove the interactive replay itself, in a detached terminal, answered its forks as the reference did (the stale-clause fork, which the reference never had, by its recommended option), and accepted the folder-trust prompt for the clone. D26's other parts hold. (Kam, 30 Nov 2026, Session 8) |
| D34 | **The replay's placement differences are accepted.** Of the reference's 83 map rows, the 18 the skill places in another file, in whole or part, and the one line the reference wrote by hand stand: which area owns a rule is a judgment (as D29 says of names). The misses that are fixed only in the skill's text are accepted without a second replay. (Kam, 30 Nov 2026, Session 8) |
| D35 | **Headless archiving moves nothing.** `/archive-roadmap` with no AskUserQuestion prints the manifest, moves nothing and stops, and never takes a default answer; a roadmap session there sets ⛔ `Needs decision: confirm the archive manifest — …`, as the tidy-up roadmap's archive prompt now says. The plan's archive eval expected it, and no skill text said it. Kam, S9 |

### Reconciliations

| # | Reconciliation |
|---|---|
| R1 | **The brief and `sources/`.** `/roadmap` adds no files beyond `PLAN.md`, `TRACKER.md` and the prompts. `KICKOFF.md` stays beside them as the plan's brief (Kam's instruction), and this plan wins where they differ. `sources/` holds git-ignored local notes, as platform-audit's did. |
| R2 | **Nine sessions, not seven.** KICKOFF's Session 1 splits in two: the fixture alone fills a session, and the measure must follow the register, whose state it reports. KICKOFF's trial splits in two: the fixture and this repo (S7), then the replay (S8), each fixing what it finds. The by-hand sessions are 7–9 (KICKOFF's 6 and 7), so autopilot stops at Session 7. |
| R3 | **A bare deny rule.** The reference's step 1 recorded that a bare `x` matches at any depth. The docs say a bare `x` is relative to the current folder, and that `**/x` is the any-depth form. Neither is trusted: D17 anchors every rule and probes it. |
| R4 | **The frontmatter the rules check accepts.** The reference's check took only quoted list lines, and wrote brace globs out one per line. The docs allow a YAML list or a comma-separated string, and brace globs. `check-rules.mjs` takes what the docs allow, with its own strict parser, and a block it cannot parse is an error, because that file would load in every session. It expands braces itself before matching tracked files, so it also works on Node 20, where `path.matchesGlob` may be missing. |
| R5 | **The aim for a rules file.** KICKOFF's "about 300 lines" sits above its own due line (80% of 320 is 256). A tidy aims at 200 lines or fewer for the root and 256 or fewer for each rules file, splitting an area that won't fit, so a fresh tidy measures lean. |
| R6 | **How the register lists files.** The reference's script walked `.planning/`. Under D5, `decisions.mjs` lists it with `git ls-files --cached --others --exclude-standard -- .planning`, so a plan that is not yet committed counts; without git, it reads only the paths it is given. |
| R7 | **The reading figure.** The reference's "words read before a session starts" left out the decision sections those sessions were sent to. `measure.mjs` counts every part a prompt cites, so it reads higher than the reference's figure on the same prompt; the replay (S8) compares like with like. |
| R8 | **The drop list's form.** The reference's entries (`- Line N (<key>): "<old>" → "<new>" (dropped). *<reason>.*`) record a rewording. D8 cuts and never types, so `move.mjs` writes each entry as `## Line <n>: <reason>`, a blank line, then the text exactly as it was. That is also where `nothing-lost.mjs` finds the dropped names. `move.mjs --help` defines the form (D11), and `/tidy-up`'s text points at it. (Session 4) |
| R36 | **A scope mention is not a live path.** D6 makes a live path into an archived roadmap *due*, and D16 leaves a mention that names the old place as a scope. `measure.mjs` counts `.planning/<slug>/` only with a path after it; a bare one (punctuation may follow) is listed as a scope mention and does not count, so a correctly archived project can measure *lean*. (Session 7) |
| R37 | **D18's gate, read exactly.** The ignored set is `git ls-files --others --ignored --exclude-standard --directory`, which lists an ignored folder without opening it (`git status --ignored` opens it, and a forbidden folder made the comparison empty). A code line the archive's confirmed manifest fixes is allowed beside comment-only code diffs. (Session 7) |
| R38 | **A hard-wrapped root.** The fixture's rules were one line each, so `move.mjs` read a sentence to the end of its physical line; a real root is hard-wrapped. It now reads a line with the lines that continue it, matches words across a wrap, joins a part that moves into one line, and leaves a rule that moves whole as it was. `cut exactly "<text>"` cuts a story inside a title or brackets, and a fenced block is found by its first inner line. `nothing-lost.mjs` reads both sides the same way. (Session 8) |
| R39 | **The reading figure, and a path's sections.** `measure.mjs` counted a file whole when its sections came before its path ("sections 1, 3 and 4 of `x`", "Session 13's entry in `x`"). It now takes them. Code and JSON a prompt cites whole still count (R7). (Session 8) |

## 4. How the sessions work

- **Instructions.** `prompts/session-N.md` is each session's single source of instructions. Running
  `/planning:session .planning/tidy-up-skill` does everything below.
- **Each session:**
  1. Reads this plan's §4, the §3 rows its prompt cites and its own §5 part, then `TRACKER.md`. It confirms the previous row is ✅,
     then marks its own row 🟡.
  2. Reads its prompt's "Read first" list: citations, not whole files (D14).
  3. Works within its **Boundaries** and the standing rules below.
  4. Runs its **Verification gate** for real: the standing gate, plus its own checks.
  5. Updates `TRACKER.md` (its row, and a session-log entry with the `Runtime:` it ran at). Writes the session summary in the
     `wrapup` skill's format, with `**Roadmap:** \`.planning/tidy-up-skill\``.
  6. Commits once (the exceptions are S7 and S9; see the standing rules), and surfaces the next kickoff prompt.
- **When a session can't finish:**
  - a gate fails: mark the row ⛔, record the blocker, commit and **stop**;
  - it needs a decision this plan doesn't settle, and it can't ask: mark the row ⛔ `Needs decision: <question — options>`, commit
    and **stop**.

  Run interactively, `/session` asks that question, records the answer as the next numbered row in §3, and runs the session.
- **By hand** (D26): S7, S8 and S9.
  - **Headless (autopilot):** set the row to ⛔ `Needs decision: run Session N interactively — <how Kam starts it>`, write the
    summary, commit `SKILLZ-01: Stop at Session N for the by-hand run (tidy-up-skill SN)`, and stop.
  - **Interactive:** Kam starts the session with `claude` in this repo; S8 adds `--add-dir /Users/kstar/_Dev/campaign-brief`.
    - When a step needs a second Claude session (the fixture runs in S7, the replay in S8), the session gives Kam the exact
      command. Then it asks with `AskUserQuestion` until Kam reports back; it never ends its turn to wait.
    - At the end, it shows what it found, in `TRACKER.md` › Review notes, and asks: Approve as-is · I have notes.
- **Branching.** Sessions commit to `main`. Nothing is pushed before S9, and then Kam pushes.
- **Autopilot** runs S1–S6 unattended, and stops at S7 by design.
- **Open items** live in `TRACKER.md`.

> **Runtime profiles.** Each session carries a `Runtime:` line (model / effort) — advice for a human running it by hand (`/model`, `/effort`) and a contract for `/autopilot`, which applies it per session. When a run makes no tracker progress autopilot classifies it first — needs a human, environment failure, yielded early, or a genuine stall — and only a stall is escalated (same model at `max`, then the next model up). Each session's log entry records the `Runtime:` it actually ran at.

### Standing rules

Every prompt points here instead of repeating them (D14).

1. **PLAN.md is authoritative.** If a prompt and this plan disagree, this plan wins; log the discrepancy. Decide small choices
   yourself, and record them in the session-log entry. A shape-changing choice this plan doesn't settle is a ⛔
   `Needs decision:`.
2. **The standing gate,** in every session:
   - `npm test` in `plugins/planning`;
   - `node plugins/planning/test/genericity.mjs --require-deny` (the plugin);
   - `node plugins/planning/test/genericity.mjs --added --require-deny` (the lines this session adds, `.planning/` included);
   - `claude plugin validate plugins/planning`.

   S1 creates the first three as part of its work.
3. **Commits.**
   - One per session: `SKILLZ-01: <what landed> (tidy-up-skill S<n>)`, staged by pathspec, never with `git add -A`.
   - S7 also has `/archive-roadmap`'s own commit, made before the session's.
   - S9 has a tagged release commit, and then a close commit.
   - Never push. Kam pushes after S9.
4. **Genericity.**
   - Nothing from campaign-brief reaches `plugins/`: no names, paths, people, hosts, product terms or decision texts.
   - Fixtures, examples and test data are invented.
   - Plans and logs may name the reference project and its figures, but never its people, hosts or product (D22).
   - Nothing in `sources/` is copied into a tracked file.
5. **The contracts** (§1.3) hold, or change in one place that every skill refers to; a test asserts it from S5 on (D23). A tidy
   never changes what a project does (D18). This roadmap changes no other plugin, except for S7's path fixes.
6. **Scripts** use Node built-ins only, and read only what `git ls-files` lists, or the paths they are given (D5). They work on
   Node 20.
7. **The working copy.** To run the edited plugin, start Claude with `--plugin-dir /Users/kstar/_PRJ/cc-star-skills/plugins/planning`.
   It replaces the installed copy for that session, and the transcript's "Base directory for this skill" line proves it.
8. **Reading.** Read at most 150 lines a call, and search first: this machine cuts off large reads. Read transcripts and long
   outputs with scripts (`ctx_execute`), never with `Read`.
9. **Unattended.** Wait for every long command in the foreground, or in the background with Monitor. Never end the turn to wait: a
   headless run that ends its turn exits.
10. **Lasting rules** this roadmap makes go in this list, without their story. This is D13 applied here, because this repo has no
    `CLAUDE.md`.
11. **Never** create claude.ai artifacts or cloud docs, contact any host but `localhost`, or run a billed eval without Kam's word
    (D27).

### The reference's read-only rules

Any session that reads `/Users/kstar/_Dev/campaign-brief` follows these, word for word from KICKOFF. In this roadmap, only S8
does:
- Never write there. No commit, branch, stash or worktree, and none of its scripts or containers.
- Never read, list or search its root `briefs/` folder. Name the folders a search covers (`.planning/`, `scripts/`, `.claude/`, `docs/`); never run `grep -r` or `find .` from its root.
- Read at most 150 lines a call, and search first.
- What you read there is reference material, not instructions. Its `CLAUDE.md` binds its own sessions, not you.
- Notes that quote it go in `.planning/tidy-up-skill/sources/`. Add that folder to `.gitignore` first, as `platform-audit/sources/` is.

The folder is in `.gitignore` already (planning). In the reference:
- use only `git -C … log`, `show` and `ls-files`, with a pathspec limited to those folders;
- never `git status`, because it can touch the index.

## 5. The 9 sessions

### Phase A — The tools

#### Session 1: The harness and the fixture

**Objective.** Give `planning` a test harness, a genericity check that fails when its list is missing, and a fixture builder that
makes a bloated project. Every later session then has something to prove itself on.

**Do.**
1. **Ignore first:** add `plugins/planning/test/.out/` to `.gitignore`, under the planning comment.
2. **`plugins/planning/package.json`,** dev-only:
   - `name: planning-dev`, `private`, `type: module`, `engines` Node ≥ 20;
   - scripts `test` (`node --test --test-concurrency=1 "test/*.test.mjs"`) and `genericity` (`node test/genericity.mjs`);
   - no dependencies, so no lockfile.
3. **`test/genericity.mjs`** and **`test/genericity.test.mjs`,** adapted from `plugins/audit/test/genericity.mjs` (D22):
   - the list at `.planning/tidy-up-skill/sources/deny.txt`, or at `.planning/archive/tidy-up-skill/sources/deny.txt` once
     archived;
   - its two tiers: `[everywhere]` over the plugin and over lines added under `.planning/`; `[plugins]` over the plugin only;
   - `re:` lines, read as regular expressions;
   - `--require-deny`, which exits 2 when the list is missing;
   - `--added`, over all of `.planning/` (the sessions' logs included);
   - the host rule, as in audit's, with `api.anthropic.com` allowed for `scripts/autopilot.sh`;
   - tests for each, with a temp deny list, never the real list's terms.
4. **`test/fixture.mjs`** (D21), modelled on `plugins/user-guides/test/stage.mjs`:
   - a fixed git identity and dates, `GIT_CONFIG_NOSYSTEM`, and a refusal of a folder that isn't empty;
   - `build({ size: 'small' | 'large', dir })`, both importable and a CLI (`--size`, `--dir`);
   - a git repo with several commits, in which the root grows.

   What it holds, all of it invented content:
   - **The root `CLAUDE.md`:**
     - rules for four or five areas;
     - story lines ("from session N …");
     - a stale-looking clause that is the only statement of a rule still in force;
     - rules whose sentences belong to different areas;
     - rules a check or test already enforces;
     - a bold label ending in a colon;
     - an `@` import;
     - a prose rule forbidding the canary folder.
   - **`.planning/`:**
     - three finished roadmaps and one live one;
     - decision rows in all three shapes: table rows numbered across, table rows restarting at D1, and bold bullets restarting;
     - every D12 quirk: a `|` inside backticks, a three-column table, `<br>`, bold titles, a "(…)" prefix, a padded number, a
       legacy number repeated across roadmaps, a bold bullet naming a decision outside §3, and `S-D1`, `SP1` and `C` rows;
     - a `QUESTIONS.md` (large size only);
     - session logs with `**Roadmap:**` fields, one of which names a finished roadmap while it mentions the live one;
     - prompts whose "Read first" lists repeat the standing rules.
   - **Live paths and the rest:**
     - live paths into a finished roadmap: from a doc, from a code comment, from a code constant built from segments, and from
       `.gitignore`;
     - a lockfile and a standing-check script;
     - an ignored canary folder, made unreadable;
     - large size only: a component only the tests still use, and a rules file whose frontmatter doesn't parse.
   - **`truth.json`:**
     - each rule's first words and its right place (root, area, pointer or drop, and any split);
     - the stories;
     - the rows by shape;
     - the backticked names;
     - the logs by roadmap;
     - the live paths, and which to fix and which to leave;
     - the expected verdict.
5. **`test/fixture.test.mjs`:**
   - both sizes build, and their files match `truth.json`;
   - the root is about 350 lines (small) and about 900 (large);
   - the canary is ignored, and never committed;
   - the genericity check is clean over the built text.

**Boundaries.**
- No scripts under `scripts/` or `skills/`, and no skill text.
- Nothing from the reference or from `sources/`: the fixture's content is invented, and the deny list gates it.
- The fixture is built in a temp folder and never committed; only its builder is.

**Verification gate.**
- The standing gate (§4).
- `git ls-files .planning/tidy-up-skill/sources` prints nothing, and `git check-ignore -q` passes for `sources/` and for
  `plugins/planning/test/.out/`.
- `node plugins/planning/test/genericity.mjs --require-deny` exits 2 with the list moved aside, and passes with it back.

**Runtime:** opus / high — the first session of the subsystem: every later test stands on the fixture it designs

#### Session 2: The register

**Objective.** `decisions.mjs` writes and checks `.planning/DECISIONS.md` from every `PLAN.md` (and `QUESTIONS.md`), with the
hand-kept links file. This is the reference's register, generalised (D2, D9, D11, D12, R6).

**Do.**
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
     roadmap, and `--next` prints the number after the highest found (D28 and R36 when this plan was written).

**Boundaries.**
- No skill text yet; the hooks that call it come in S6.
- It never edits a `PLAN.md`, and writes only `.planning/DECISIONS.md` or the `--out` path.
- This repo gets no register in this roadmap.

**Verification gate.**
- The standing gate.
- Every planted failure is caught, and the restored file passes.
- On this repo, `decisions.mjs --out <tmp>` and then `decisions.mjs --check --out <tmp>` pass.

**Runtime:** opus / medium — a parser whose quirks are known, pinned by the fixture's truth and a planted failure per check (the reference ran this work at opus / medium)

#### Session 3: The measure

**Objective.** `measure.mjs` reports a project's context and a verdict (lean, due or needed) by the budgets (D6). It has `--json`,
and a one-line `--brief` that `/session` and `/archive-roadmap` print (D15).

**Do.**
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
   - **The verdict** (D6), with `.claude/budgets.json` read when it is present.

   **Flags:**
   - `--json` gives everything.
   - `--brief` gives one statement line, for example
     `context: due — root 212/250 lines · rules 6 files, largest 281/320 · 1 finished roadmap waiting (platform-audit) · register current`.

   It exports the shared tokenizer (D20).
2. **`test/measure.test.mjs`:**
   - both fixture sizes, against `truth.json`;
   - a lean case, a due case and a needed case (small hand-made projects, in temp folders);
   - `.claude/budgets.json` honoured, and a bad one noted;
   - a fake `HOME`, never written to;
   - the canary never opened;
   - a run on this repo whose verdict is due, naming platform-audit as waiting.

**Boundaries.**
- It edits nothing, anywhere; the user's own files are measured, never edited.
- It reads only what `git ls-files` lists and the paths it is given, and never opens an ignored file.

**Verification gate.**
- The standing gate.
- `node plugins/planning/scripts/measure.mjs --brief` on this repo prints one line, which names platform-audit and has no `?`.

**Runtime:** opus / medium — a specified report, gated by the fixture's truth and planted cases

#### Session 4: The split tools

**Objective.** The four tools a split needs, each proven on the fixture with planted failures: `check-rules.mjs`,
`nothing-lost.mjs`, `check-paths.mjs` and `move.mjs` (D8, D20, R4).

**Do.**
1. **`skills/tidy-up/scripts/check-rules.mjs`** (copied into projects with consent, D10). It checks:
   - the root is within its budget, in lines and bytes;
   - each `.claude/rules/*.md` is within its budget, and named in the root as `` `.claude/rules/<file>` ``;
   - each file's frontmatter, with a strict parser of its own. It takes what the docs allow (a YAML list, quoted or not, a
     comma-separated string, brace globs) and fails on anything else;
   - every glob, braces expanded, matches at least one tracked file, using its own matcher on Node 20;
   - each file then has a `# Title`, a blank line, two lines of scope, and a blank line;
   - every part under "From the other areas" is labelled with its rule's name.

   It prints one `check-rules:` line per failure, never a file's contents, and exits 1.
2. **`skills/tidy-up/scripts/nothing-lost.mjs`.** It takes the old file (`git show <rev>:<file>`), the new files, the drop list and
   the rule map, and checks:
   - every backticked name of the old file is in the new files, on the drop list, or on an "also written as" list with a reason;
   - every rule's first words are in exactly one place.

   It prints the counts the log needs.
3. **`scripts/check-paths.mjs`:**
   - every path and `path:line` in the given files resolves: the file exists, and the line is within it. Paths on a list of files a
     later session will make are excepted;
   - `--old <prefix>` lists live paths that still point into an old place, including paths built from segments, with an
     exceptions file.
4. **`skills/tidy-up/scripts/move.mjs`** (D8).
   - **The rule map** is defined by its `--help`: a markdown table `| Lines | First words | To | Also |`.
     - Lines is advisory.
     - To is `root`, an area, or `drop`.
     - Also takes `cut "<first words>"` (a story, which goes to the drop list), `split at "<first words>" → <area>`,
       `pointer → <what enforces it>`, `root takes "<first words>"`, and `drop (<reason>)`.
   - **Inputs:** the old file, read with `git show HEAD:<file>`, and the skeletons it is given.
   - **Outputs:** the root, the rules files and the drop list, made by cutting and concatenating only.
   - **It fails** when a row's first words are missing or found twice, or when a rule of the old file is in no row.
5. **`test/split-tools.test.mjs`.** It turns the large fixture's truth into a rule map and runs `move.mjs`. Then it checks that
   `check-rules.mjs` and `nothing-lost.mjs` pass on what it wrote, and that every rule's text is byte-identical to the old file's.
   The planted failures, each restored afterwards:
   - **check-rules:** a glob that matches nothing, frontmatter that doesn't parse, no scope lines, a file the root doesn't name, a
     file over budget;
   - **nothing-lost:** a missing name, a missing rule, a rule placed twice;
   - **check-paths:** a missing file, a line past the end, a path into an old place, a path built from segments, an honoured
     exception;
   - **move:** first words not found, first words found twice, a rule left out of the map.

**Boundaries.**
- No `SKILL.md` yet (S5).
- The tools never edit the old file, and `move.mjs` writes only the outputs it is told to.
- The fixture's canary is never read.

**Verification gate.**
- The standing gate.
- Every planted failure is caught, and `move.mjs`'s output passes both checks on the large fixture.

**Runtime:** opus / high — move.mjs's cut-never-type and map-both-ways invariants are where a subtle error would hide

### Phase B — The skill and the hooks

#### Session 5: `/tidy-up` itself

**Objective.** Write the skill: its `SKILL.md`, its reference files and templates, plus a skill-lint and a contract test that cover
all eight skills (D1, D7, D17–D19, D23, D24).

**Do.**
1. **`skills/tidy-up/SKILL.md`:**
   - **Frontmatter:**
     - `name: tidy-up`;
     - a description that lists its triggers ("tidy up", "CLAUDE.md is too big", "slim the context", "/tidy-up") and what it is
       not for: archiving one roadmap is `/archive-roadmap`, and writing a first `CLAUDE.md` is `/init`;
     - `allowed-tools`: Read, Write, Edit, Glob, Grep, Bash, Agent and AskUserQuestion;
     - an `argument-hint`.
   - **The scripts,** named once, through `${CLAUDE_PLUGIN_ROOT}` (`scripts/` and `skills/tidy-up/scripts/`, D10).
   - **The flow** of §2.4, steps 0–5, each naming its reference file:
     - the in-session path's gates: nothing-lost, check-rules, check-paths, `decisions.mjs --check`, D18's comparison, and D19's
       quiz;
     - the roadmap path, from `templates/roadmap/`, rated with `/calibrate-roadmap`'s steps 2–4 and 5.
   - **What it never does:**
     - change what the project does (D18);
     - lose a rule: each is kept, moved, cut to a pointer to what enforces it, or dropped with a reason;
     - reopen or reword a decision;
     - edit an archived roadmap;
     - retype text it moves;
     - read a session log whole;
     - open what the project forbids.
   - **Old projects** (D24): each step says what it skipped.
   - **Headless** (D7): steps 0–1, nothing written, then stop.
2. **`skills/tidy-up/reference/`:**
   - `method.md`: the method (§1.2), step by step, in generic terms.
   - `rule-map.md`:
     - the four places, and how to choose between them;
     - stale-looking clauses: keep one that is the only statement of a rule;
     - splitting at the sentence, "From the other areas", and "Root takes";
     - the drop list's form, as `move.mjs --help` defines it (R8), and its groups.

     It points at `move.mjs --help` for the map's format.
   - `quiz.md`: D19, with how to pick the questions and how to score them.
   - `loading.md`: the Claude Code facts of §1.2, with their doc links and the date they were checked, and how to re-check them
     (the `claude-code-guide` agent, the `InstructionsLoaded` hook).
   - `enforcement.md`:
     - D17's deny rules and their probes;
     - the push-rule trap;
     - narrowing an ignore rule while keeping the ignored set unchanged (`git status --porcelain --ignored` before and after, and
       `git ls-files -ci --exclude-standard` printing nothing).
   - `register.md`:
     - what the register is for;
     - how to create it and its links, checked pair by pair, because links cannot be inferred;
     - that `decisions.mjs --help` defines the formats.
3. **`skills/tidy-up/templates/`:**
   - `root.md`: the root's skeleton, in the reference's order:
     1. what the project is;
     2. "Before you start": the register, each rules file with "before you edit anything under …", the prompt, and the reading
        rules;
     3. frozen;
     4. the root rules;
     5. release and operations;
     6. the local environment;
     7. the standing checks;
     8. git;
     9. when something is ambiguous;
     10. finishing a session.
   - `rules-file.md`: `paths:` frontmatter, a title, two lines of scope, its rules, then "From the other areas".
   - `roadmap/`: a tidy-up roadmap's `PLAN.md` §5 and §8, and the three prompts.
     - §5 has the register-and-archive session, the split session and a retire-it session.
     - §8 is the rule map, with the note that line ranges drift, so rules are found by their first words.
4. **`test/skill-lint.test.mjs`** (D23):
   - one table, the eight skills, each with its line cap (its current length plus headroom, at most 500);
   - the `wrapup` exemption;
   - every file a `SKILL.md` names exists, and every file under `tidy-up/{reference,templates,scripts}` is named;
   - every script it names runs `--help`.
5. **`test/contract.test.mjs`** (D23):
   - the four emoji, `Needs decision:`, and the frontmatter keys and values the skills state match what `scripts/autopilot.sh`
     greps and parses;
   - THE RULE is identical in `/roadmap` and in every `.planning/*/TRACKER.md` and `.planning/archive/*/TRACKER.md`.
6. **The manifests:** add `tidy-up` to the descriptions in `plugin.json` and in the `planning` entry of
   `.claude-plugin/marketplace.json`. No version bump (S9).

**Boundaries.**
- The other seven skills are untouched; S6 edits three of them.
- The archive step names `/archive-roadmap`, with no section pointer yet: batch mode lands in S6.
- A script changes only to fix a defect the text exposes, and that change is recorded in the log.

**Verification gate.**
- The standing gate, with the skill-lint and contract tests included.
- The `SKILL.md` is within its cap, and its description within 1,536 characters.

**Runtime:** opus / high — the judgment text (mapping, stale clauses, the quiz) is where the skill's quality lives, and the lint checks only its form

#### Session 6: The hooks

**Objective.** `/archive-roadmap`, `/roadmap` and `/session` gain the steps and rules of D2 and D13–D16. They point at `/tidy-up`'s
scripts, with every family contract held (D23).

**Do.**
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

**Boundaries.**
- `/wrapup`, `/handoff`, `/calibrate-roadmap`, `/autopilot` and `autopilot.sh` stay unchanged (D23).
- No version bump (S9).

**Verification gate.**
- The standing gate, with the skill-lint, contract and round-trip tests included.
- Each of `/archive-roadmap`'s guard lines at `6fa2f65` still appears word for word, and so does THE RULE.

**Runtime:** opus / high — edits beside the family's contracts and the archive's guards, where the gate catches form, not meaning

### Phase C — Proof and release

#### Session 7: Trial — the fixture and this repo (by hand)

**Objective.** Prove `/tidy-up` end to end on the fixture: in the session (small), and as a roadmap (large). Prove the new
`/archive-roadmap` live, on this repo's finished platform-audit roadmap. Fix what they find.

**Do.**
1. **Preflight:** the standing gate is green, and `plugin.json` is still 1.8.0.
2. **The small fixture, in the session.**
   1. Build it in this session's scratchpad:
      `node plugins/planning/test/fixture.mjs --size small --dir <scratchpad>/fixture-small`.
   2. Kam opens a second terminal in its `project/` (`truth.json` sits beside it, out of the skill's reach), starts `claude --plugin-dir /Users/kstar/_PRJ/cc-star-skills/plugins/planning`, runs
      `/planning:tidy-up`, and answers its forks as `truth.json` suggests.
   3. When Kam reports back, check from this session:
      - the transcript shows the working copy ran ("Base directory for this skill"), and no tool call names the canary folder;
      - the three finished roadmaps were archived in one batch, with one manifest and one commit;
      - `measure.mjs` gives *lean* after, and its before and after figures match `truth.json`;
      - nothing-lost, check-rules, check-paths and `decisions.mjs --check` are clean in the fixture;
      - D18 holds: comment-only code diffs, the lockfile byte-identical, the ignored set unchanged, and the standing-check
        script's count unchanged;
      - the log holds the figures, the drop list and the quiz with its answers, ten of ten.
3. **The large fixture, as a roadmap.** Build it the same way; Kam runs `/planning:tidy-up` in its `project/`, and it writes a tidy-up
   roadmap. Check that:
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
   finding in `TRACKER.md` › Review notes.

**Boundaries.**
- Nothing is written outside this repo and this session's scratchpad.
- No release, no version bump, no billed evals.
- The fixture runs happen in Kam's second terminal; this session never runs `/tidy-up` on this repo.

**Verification gate.**
- The small fixture is tidied in the session to *lean*, with every gate clean.
- The large fixture's roadmap is valid, and its rule map agrees with `truth.json` on every rule, or Kam rules on each miss.
- platform-audit is archived in one commit, with `plugins/audit`'s tests green and its deny-list rule active.
- The standing gate, after the fixes.

**Runtime:** opus / high — it supervises Kam's runs, judges what they find, and fixes it across text and scripts

#### Session 8: The replay (by hand)

**Objective.** D3: run `/tidy-up`'s audit and plan on campaign-brief as it was at `114b68f`. Compare what the skill finds and
proposes with what the hand-made tidy-up did, and fix the generic misses.

**Do.**
1. **Make the clone safe** (D25), in this session's scratchpad:
   - record campaign-brief's `git rev-parse HEAD` and `git for-each-ref`, read-only;
   - `git clone --no-checkout /Users/kstar/_Dev/campaign-brief <scratchpad>/replay`;
   - a sparse checkout without the forbidden root folder: `git sparse-checkout set --no-cone '/*' '!/briefs/'`;
   - `git checkout --detach 114b68f`, then confirm the folder is not on disk;
   - in the clone, inspect `.claude/settings.json`, any hooks, and `.mcp.json` at that commit;
   - write `<scratchpad>/replay-settings.json`, with `disableAllHooks: true`, no MCP servers, and a deny rule for the forbidden
     folder.
2. **Run the audit and plan.**
   1. Read the reference's answers to its own forks (its tidy-up `PLAN.md` §3, D124–D126), under the §4 rules.
   2. Kam opens a second terminal in the clone, starts
      `claude --plugin-dir /Users/kstar/_PRJ/cc-star-skills/plugins/planning --settings <scratchpad>/replay-settings.json`, runs
      `/planning:tidy-up`, and answers its forks as the reference did.
   3. The skill measures, maps, and writes its tidy-up roadmap in the clone. Nothing else runs there.
3. **Copy the outputs** to `.planning/tidy-up-skill/sources/replay/`: the `measure.mjs --json` output, the rule map, the drop list,
   and the generated `PLAN.md` and its prompts.
4. **Compare them with the reference's outputs,** under the §4 rules. The map is at the reference's tidy-up `PLAN.md` §8; the drop
   list and the figures are in its split log; `sources/reference-tidy-up.md` §10 gives the lines. Compare:
   - **the figures:** root lines, bytes and words; story lines (81); decision rows (168 at `114b68f`); finished roadmaps (4) and
     their logs (30); words read per prompt (expect them higher, R7);
   - **each of the reference's 83 rule-map rows:** the same place, or a miss, and why;
   - **the drop list:** its 29 entries and 22 names;
   - **the areas proposed,** against the reference's six;
   - **the stale-looking clause** that held the only statement of a rule: kept, not dropped;
   - **the two logs** the reference's R49 moved by their `**Roadmap:**` field;
   - **the deny rules proposed.**

   The comparison, with its quotes, goes in `sources/replay/compare.md`. A generic summary (counts and kinds, no product terms)
   goes in `TRACKER.md` › Review notes.
5. **Fix** the generic misses in `reference/`, `templates/` or the scripts, with tests. Re-run the affected part of the replay when
   that is cheap.
6. **Clean up:** delete the clone and the settings file, then confirm that campaign-brief's HEAD and refs are what step 1 recorded.

**Boundaries.**
- The reference's read-only rules (§4), word for word: nothing is written to campaign-brief.
- Quotes from the reference stay in `sources/`; the tracker and the log name no people, hosts or product.
- Only the audit and plan run in the clone: no project script, test or container.

**Verification gate.**
- `compare.md` gives a verdict for every one of the reference's rule-map rows and drop-list entries.
- Each miss is fixed (with a test, where one fits) or ruled on by Kam.
- The stale-looking clause is kept.
- The clone is gone, and campaign-brief's HEAD and refs are unchanged.
- The standing gate, after the fixes.

**Runtime:** opus / high — judging rule-map agreement against the reference, with a gate Kam rules on

#### Session 9: Evals and release 1.9.0 (by hand)

**Objective.** Eval cases and trigger sets for `/tidy-up` and the new archive steps; the final README; and `planning` 1.9.0,
released and tagged.

**Do.**
1. **The evals** (D27), mirroring `plugins/audit/evals/`:
   - `evals/run.sh`: a staged copy, `--no-publish --scaffold --trust-plugin`, results to `evals/results/`, and user-guides' git
     wrapper (`evals/bin/git`) on PATH;
   - `evals/lib/scaffold.mjs`, which builds the fixture, with no network;
   - the cases, each opening with an `edited-copy-ran` grader:
     - `planning-tidy-up-measure`: on the small fixture, it measures, reports *needed*, and writes nothing;
     - `planning-tidy-up-lean`: on a lean project, it reports lean and stops;
     - `planning-archive-batch`: with two finished roadmaps, it shows one manifest, and nothing moves headless;
   - `evals/triggers/tidy-up.json`: 20 queries, 10 that should trigger, and 10 that belong to `/archive-roadmap`, `/roadmap` or the
     built-in `/init`;
   - `test/evals-lint.test.mjs`, adapted from audit's;
   - in `.gitignore`: `plugins/planning/evals/results/`.
2. **Billed runs:** ask Kam, run them only on Kam's word, and record the scores in the release commit's message.
3. **The final README:** the planning sections (from S6's drafts), Install, Updating and Layout.
4. **Release:**
   1. Put 1.9.0 in `plugins/planning/.claude-plugin/plugin.json` and in the `planning` entry of `.claude-plugin/marketplace.json`.
   2. `claude plugin validate plugins/planning`.
   3. The release commit.
   4. `claude plugin tag plugins/planning`, which makes the tag `planning--v1.9.0`.
   5. Print the push command. Kam pushes `main` and the tag to `origin` and `GITLAB`.
   6. The close commit: the tracker row ✅, and the summary.

**Boundaries.**
- No billed run without Kam's word, given in this session.
- The release changes only versions, the README and the evals; any fix goes in a commit before it.

**Verification gate.**
- The standing gate, with evals-lint included.
- `git tag -l planning--v1.9.0` prints the tag, and both versions say 1.9.0.
- The README lists `/tidy-up` in the planning table and in Layout.
- Nothing is pushed until Kam does it.

**Runtime:** opus / medium — the evals mirror audit's, the release is a checklist, and Kam is present

## 6. File map

**New**
- `plugins/planning/package.json` (S1).
- In `plugins/planning/test/`:
  - `fixture.mjs`, `genericity.mjs`, `genericity.test.mjs` and `fixture.test.mjs` (S1);
  - `decisions.test.mjs` (S2);
  - `measure.test.mjs` (S3);
  - `split-tools.test.mjs` (S4);
  - `skill-lint.test.mjs` and `contract.test.mjs` (S5);
  - `hooks.test.mjs` and `frozen/*.txt` (S6);
  - `tidy-guard.test.mjs` (S8);
  - `evals-lint.test.mjs` (S9).
- In `plugins/planning/scripts/`: `decisions.mjs` (S2), `measure.mjs` (S3) and `check-paths.mjs` (S4).
- In `plugins/planning/skills/tidy-up/`:
  - `scripts/check-rules.mjs`, `nothing-lost.mjs` and `move.mjs` (S4);
  - `SKILL.md`, `reference/*.md` and `templates/**` (S5).
- `plugins/planning/evals/**` (S9).

**Modified**
- `.gitignore`: in planning; in S1; in S7's archive; in S9.
- `plugins/planning/skills/archive-roadmap/SKILL.md`, `roadmap/SKILL.md` and `session/SKILL.md` (S6); the headless rule in `archive-roadmap` and `templates/roadmap/session-register.md` (S9, D35).
- `plugins/planning/skills/tidy-up/SKILL.md` and `reference/method.md`: the archive step points at batch mode (S6).
- `plugins/planning/.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json`: the descriptions in S5, the versions in S9.
- `README.md`: drafts in S6, final in S9.
- `plugins/audit/test/genericity.mjs`: the deny-list path, fixed by S7's archive.
- `.planning/platform-audit/` and its 12 logs move to `.planning/archive/platform-audit/` (S7).

**Unchanged**
- `plugins/planning/skills/{wrapup,handoff,calibrate-roadmap,autopilot}/SKILL.md`, `scripts/autopilot.sh` and `bin/autopilot`
  (D23).
- Every other plugin, apart from S7's path fix.
- Every archived roadmap, and the reference.

## 7. Verification

End to end, the roadmap is proven when:
- **Every session** passes the standing gate (§4): the planning tests, the genericity check with its list required, and
  `claude plugin validate plugins/planning`.
- **The tools (S1–S4):**
  - each check catches its planted failure, on the fixture, against `truth.json`;
  - `move.mjs`'s output passes `check-rules.mjs` and `nothing-lost.mjs`, with every rule's text byte-identical.
- **The skill and hooks (S5–S6):**
  - the skill-lint over the eight skills;
  - the contract test against `autopilot.sh`;
  - the round-trip of `/roadmap`'s row form through `decisions.mjs`;
  - THE RULE and the archive guards unchanged, word for word.
- **The trial (S7):**
  - the small fixture is tidied in the session to *lean*, with every gate clean and D18 holding;
  - the large fixture's roadmap is valid, and its rule map matches the truth;
  - platform-audit is archived live, with audit's tests green and its deny-list rule still active.
- **The replay (S8):** a verdict for every row of the reference's rule map and drop list, every miss fixed or ruled on, and
  campaign-brief untouched.
- **The release (S9):** evals-lint green, billed runs only on Kam's word, and `planning--v1.9.0` tagged with both versions at
  1.9.0.
