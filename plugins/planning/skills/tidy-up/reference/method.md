# The method

How a tidy runs, step by step. `SKILL.md` gives the order; this file gives the reasons and the detail. The scripts are
`$P/…` and `$T/…`, as `SKILL.md` › The scripts names them.

## Ground rules

- **A tidy never changes what the project does.** It moves instructions, indexes decisions and archives finished plans. A
  code change, even one that looks like a fix, belongs to another session. The gate proves this before and after.
- **Nothing is lost.** Every rule of the old root ends up in exactly one of four ways: kept (in the root), moved (to a rules
  file), cut to a pointer (one line saying what enforces it), or dropped (on the drop list, with a reason). The drop list
  keeps the text exactly as it was, so a wrong drop can be undone.
- **Text that moves is cut, never retyped.** A retyped rule drifts by a word, and nobody can tell. `move.mjs` cuts each rule
  by its first words from `git show HEAD:<file>`. The only hand-written text is new structure: the headings, the scope lines,
  "Before you start", and the few targeted edits the map names.
- **Decisions are history.** A row is never renumbered, reworded or reopened; the register only indexes it. A row replaced
  in part still binds.
- **Archived roadmaps are frozen.** Only `/archive-roadmap`'s own move touches `.planning/archive/`.
- **Reading is bounded.** At most 150 lines a call; search first. A session log is searched, never read whole. Long outputs
  go through a script.
- **Forbidden paths stay closed.** Whatever the project's root, rules or deny rules close is closed to the tidy and its
  agents; say so in every agent's prompt.
- **Measuring and mapping run nothing of the project's:** no script, test, build or container, whatever it prints. Read the
  file that says it instead. Say so in every agent's prompt; the gate runs the project's standing checks, later.
- **Consent first** for deny rules, copied checks and budgets: they change how the project's sessions behave.

## Guards

Each guard protects the before-and-after comparison, or a session that is running:
- **A clean tree.** The gate diffs against the commit the tidy started from. Uncommitted work would be mixed into the tidy's
  diff, or swept into its commit.
- **No merge or rebase.** A pathspec commit is refused mid-merge, after the files have moved.
- **No autopilot** in this project. A live loop edits trackers and commits on its own; a tidy under it races it. An autopilot
  always runs from its project's folder, so a process whose working folder is outside this project belongs to another one,
  and doesn't count. One whose folder can't be read counts. Run the check from the project; each line it prints is a match:

  ```bash
  lower() { tr '[:upper:]' '[:lower:]'; }
  root=$(git rev-parse --show-toplevel | lower)
  for pid in $(pgrep -f '[a]utopilot.sh'); do
    dir=$(lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p' | head -1)
    [ -n "$dir" ] || dir=$(readlink "/proc/$pid/cwd" 2>/dev/null)
    case $(printf '%s' "$dir" | lower) in
      ''|*'\'*|*'(deleted)'|"$root"|"$root"/*) echo "autopilot: process $pid in ${dir:-an unreadable folder}" ;;
    esac
  done
  ```

  `/archive-roadmap` keeps its own, wider test: it warns on any match, and asks.
- **No 🟡 row.** A session part-way through owns files the tidy would move. Let it finish, or mark it as it stands.

## Measure

`measure.mjs` reports what loads at start (the root, `.claude/CLAUDE.md`, rules files without `paths:` or whose frontmatter
fails to parse, and their `@` imports), what loads on demand, the words each live prompt sends a session to read, the
finished roadmaps waiting, the register's state, the story lines, and the live paths into archived roadmaps. Its verdict is
*needed*, *due* or *lean*, against the budgets (`measure.mjs --help` gives the defaults and the override file).

Take the **before** figures at HEAD when the tidy starts, not from an earlier note: earlier sessions keep editing the root.
Write them down before mapping anything.

## Map

The map is the tidy's real work: `reference/rule-map.md` says how to place each rule. Two more maps come with it:
- **The planning tree:** the finished roadmaps and every live path into them (`check-paths.mjs --old .planning/<slug>`), the
  decision rows and their shapes (`decisions.mjs --json`), and the standing rules each prompt repeats.
- **Components to retire:** a component that only the tests still use, or only the tests and the tools that make
  committed files (a generator, an oracle, a recorder): a prototype, an old implementation kept to compare with, a vendored
  reference. Don't look for it by unused exports: look for what the rules keep naming. Count the root's lines that name
  each such thing, then check what imports, loads or reads it outside the tests and those tools. Nothing does: propose
  retiring it, with those counts, and let the user decide. Retiring one is never part of an in-session tidy: it needs a
  roadmap session that records what the component answers, proves both paths agree, and only then deletes it.

**Count first, then reconcile.** Fix how each thing is counted before counting (the scripts share one tokenizer for words
and backticked names), count the rules, names and rows, and only then compare the new files against them. A count taken
after the edits can't catch what the edits lost.

## Ask

One round, the recommended option first, and only the forks the project's own files don't settle. The answers are recorded
word for word in the session log, and, on the roadmap path, as numbered rows in the roadmap's §3.

## The tidy

In this order, because each step changes what the next one reads:
1. **The register** (`reference/register.md`). It gives every decision row one line, so a prompt can cite a number instead
   of a whole section.
2. **The archive.** Run `/archive-roadmap` once, with every finished roadmap (its step 1 › Batch mode). Its guards and its
   manifest-first rule hold, and it makes its own commit. The moves change the rows' source paths, so its "After the move"
   step fixes the live paths, writes the register again and checks the old places with `check-paths.mjs --old`; confirm it did.
3. **The split.** Copy `templates/root.md` to a scratch skeleton folder as `root.md`, and `templates/rules-file.md` as
   `<area>.md` for each area; write their structural text (the title, the scope lines, "Before you start" with one line per rules file, and the
   register's line only when the project has a register). Then:
   - `move.mjs --check` with the map until it reports no finding;
   - `move.mjs` to write the root (`--root CLAUDE.md`), the rules files (`--rules-dir .claude/rules`) and the drop list
     (`--drop` into the scratch folder: it goes into the log, not the project), then delete any root heading whose slot
     came out empty;
   - the targeted edits the map names, and nothing else: rewording a mention of a retired component, and restoring a
     decision number a cut story held when the rule kept none.
4. **Enforcement**, with consent (`reference/enforcement.md`).
5. **The copied checks**, with consent. Copy `$T/check-rules.mjs` and `$P/decisions.mjs` to where the project keeps its
   checks, keep each file's header (it names the plugin version it came from), and add both to the root's standing checks.
6. **Re-pointing.** Every live prompt's "Read first" cites decision numbers, the rules files it needs, and sections or line
   ranges; a whole file only when the session works on it. Its standing rules become one line pointing at the root. Then
   `check-paths.mjs` over every prompt.

## The gate

Every item runs for real, and every check gets a planted failure that it catches, restored afterwards.
- **Nothing lost:** `nothing-lost.mjs --old CLAUDE.md --map <map> --drop <drop list> <new files>`. Every backticked name is
  in the new files, on the drop list, or on its "Also written as" list with a reason; every map row is found once.
- **The rules files:** `check-rules.mjs`: budgets, frontmatter, globs that match tracked files, the opening lines, the root
  naming every rules file, and the "From the other areas" labels.
- **Paths:** `check-paths.mjs` over the root, the rules files and the live prompts, with an `--except` file for paths a
  later session makes; and `check-paths.mjs --old .planning/<slug>` for each archived roadmap.
- **The register:** `decisions.mjs --check`.
- **Behaviour unchanged.** Record at the start: `git rev-parse HEAD` as the base, and the sorted ignored set,
  `git ls-files --others --ignored --exclude-standard --directory` (it never opens an ignored folder). At the end:
  - every file `git diff --name-only <base>` lists, plus every new file, is an instruction file (`CLAUDE.md`,
    `.claude/rules/`), under `.planning/`, a doc whose diff only changes paths, a code file whose diff only changes
    comments or a path the archive's confirmed manifest fixed, a consented settings change, or a copied check and its
    wiring;
  - `git diff --quiet <base> -- <each lockfile>` passes;
  - the ignored set is the same as at the start;
  - with consent, the project's standing checks pass with the same counts as before.
- **The quiz** (`reference/quiz.md`).

## The roadmap path

A tidy that doesn't fit one session becomes a roadmap in `/roadmap`'s format: read `/roadmap`'s steps 3, 5 and 6 and
follow them for `PLAN.md`, `TRACKER.md` and the prompts. From the templates:
- `templates/roadmap/plan.md` gives §5 (the sessions) and §8 (the rule map, an appendix after `/roadmap`'s §7).
- One "retire it" session for each component the user agreed to retire (`templates/roadmap/session-retire.md`), first,
  because recording comes before deleting; then the register and the archive (`templates/roadmap/session-register.md`); then
  the split, enforcement and re-pointing (`templates/roadmap/session-split.md`) last, once nothing else will edit the root.
- Fill every `<…>` placeholder from the map and the answers; leave none.

Then rate the sessions with `/calibrate-roadmap`'s steps 2–4, and write with its step 5 (5a–5c). Nothing is committed on
this path; `/planning:session` runs Session 1.

## The report

The session log uses `/wrapup`'s format, with three more sections:
- **Figures:** a table of the before and after figures: the root's lines, bytes and words; what loads at start; each rules
  file's lines; the words each live prompt sends a session to read; the rows and the register; the roadmaps archived. Only
  what loads at start shrinks: the root plus the rules files can be larger than the old root.
- **Drop list:** the drop list `move.mjs` wrote, appended to the log by a script (not retyped). A dropped item that still
  needs action goes in the log's Remaining Work.
- **Quiz:** the questions, the answers and the verdicts, round by round.

Then tell the user the figures, print the budget line, and suggest `/context` in a fresh session to see the new start-up
load.
