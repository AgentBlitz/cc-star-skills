---
name: tidy-up
description: "Measure what a project's Claude Code sessions load before they start (the root CLAUDE.md, .claude/rules/, the decision rows, finished roadmaps still in the live tree, and the words each live session prompt sends a session to read), say whether a tidy is due, and do it without changing what the project does: split the root into a short root plus path-scoped .claude/rules/ files by cutting its text, never retyping it; write a decision register; archive finished roadmaps; add deny rules for what Claude Code can enforce; and re-point the live prompts. A small tidy runs in the session; a big one becomes a tidy-up roadmap for /planning:session. Triggers on \"tidy up\", \"tidy up the context\", \"CLAUDE.md is too big\", \"CLAUDE.md keeps growing\", \"slim the context\", \"sessions load too much\", \"is a tidy due\", \"split CLAUDE.md into rules files\", \"/tidy-up\". Not for archiving one finished roadmap (that is /archive-roadmap), writing a first CLAUDE.md (that is /init), planning a feature (that is /roadmap), or editing the project's code."
argument-hint: "[measure | roadmap] [guidance]"
allowed-tools: [Read, Write, Edit, Glob, Grep, Bash, Agent, AskUserQuestion]
---

# tidy-up — keep what a project's sessions load lean

A project that runs roadmap after roadmap grows what every session loads: the root `CLAUDE.md` gains a rule and its story
each session, decisions pile up in plans with no index, finished roadmaps stay in the live tree, and prompts send a session
through whole sections of older plans. `/tidy-up` measures that, says whether a tidy is due, and does it. The tidy runs **in
the session** when the root is under about 400 lines and no component needs retiring; otherwise it writes a **tidy-up
roadmap** for `/planning:session` and `/autopilot` to run.

> **See also:** `/archive-roadmap` retires finished roadmaps (step 4 calls it); `/roadmap` defines the plan format a tidy-up
> roadmap uses; `/calibrate-roadmap` rates its sessions; `/wrapup` defines the session-log format.

## The scripts

Resolve `${CLAUDE_PLUGIN_ROOT}` once with Bash (`echo "${CLAUDE_PLUGIN_ROOT}"`) and call the two folders `$P` and `$T` below:

- `$P` is `${CLAUDE_PLUGIN_ROOT}/scripts`: `$P/measure.mjs` (the context report, the verdict and the budget line),
  `$P/decisions.mjs` (the decision register and its links) and `$P/check-paths.mjs` (every path resolves; `--old` finds
  stale ones).
- `$T` is `${CLAUDE_PLUGIN_ROOT}/skills/tidy-up/scripts`: `$T/move.mjs` (the mover), `$T/check-rules.mjs` (the root and the
  rules files) and `$T/nothing-lost.mjs` (a split loses nothing).

They use Node built-ins only (Node 20 or later), run from the project's git root, read only what `git ls-files` lists or
the paths they are given, and print one finding a line, never a file's contents: exit 0 clean, 1 findings, 2 a usage error.
**Each one's `--help` defines its formats** (the rule map, the register, the links file, the drop list, the budget line).
Read the `--help` before you write one of those formats, and never restate it.

## Route by `$ARGUMENTS`

| Argument | Do |
|---|---|
| (none), or guidance | Steps 0–5. Guidance ("leave the e2e rules in the root") shapes the map and the questions |
| `measure` | Steps 0–1: print the report and the budget line, write nothing, and stop |
| `roadmap` | Steps 0–3, then the roadmap path of step 4, whatever the root's size |

## Never

The reasons are in `reference/method.md` › Ground rules. They hold whatever the answers are.

- Change what the project does: every changed tracked file is an instruction file, under `.planning/`, a path in a doc
  or a code comment, or a consented deny rule or copied check and its wiring.
- Lose a rule. Each one is kept, moved, cut to a pointer to what enforces it, or dropped with a reason on the drop list.
- Reopen, renumber or reword a decision row. The register indexes rows; it never edits a `PLAN.md`.
- Edit an archived roadmap: nothing under `.planning/archive/` changes, except through `/archive-roadmap`'s own move.
- Retype text it moves. `$T/move.mjs` cuts the rules out of `git show HEAD:<file>`; only new structural text (headings,
  scope lines, "Before you start") is written by hand.
- Read a session log whole. Search it, then read the header and the lines the search found.
- Open what the project forbids. A path its root, its rules or its deny rules close stays closed to every step, and every
  agent's prompt says so.
- Write deny rules, copy checks into the project or change its budgets without the user's consent.
- Push, or create a claude.ai artifact or a cloud doc.

## The steps

**0. Guards** (`reference/method.md` › Guards). Stop with a clear message when one trips; nothing has been written yet.
- The tree is not clean (`git status --porcelain` prints anything): the gate compares before and after.
- A merge or rebase is in progress (`.git/MERGE_HEAD`, `.git/rebase-merge/`, `.git/rebase-apply/`).
- Autopilot may be live in this project: a `.planning/*/autopilot/autopilot.log` modified in the last 10 minutes, or the
  process check in `reference/method.md` › Guards prints a line (another project's autopilot doesn't count).
- A live roadmap has a 🟡 row (`grep -El '^\|.*🟡' .planning/*/TRACKER.md`, table rows only, as autopilot counts them): a
  session is part-way through; finish it first.

**Headless** (no AskUserQuestion, as in `claude -p`): run steps 0 and 1, print the report, write nothing, and stop.
End with the budget line, which is a statement, never a question.

**1. Measure** (`reference/loading.md`). Run `node $P/measure.mjs` for the report, and `--json` through a script for the
figures. Record the **before** figures at HEAD: the root's lines, bytes and words, its story lines, the rules files, the
words each live prompt sends a session to read, the decision rows, the register's state, the finished roadmaps waiting, and
the live paths into archived roadmaps. Tell the user the verdict in a few lines. **Lean:** stop there, unless they asked to
go on.

**2. Map** (`reference/rule-map.md`). Take every rule of the root to one of four places: root, area, pointer or drop.
- Read the root at most 150 lines a call. Over about 300 lines, run up to three read-only Agents in parallel, each over a
  line range, each given the four places, the never-open paths, "run nothing of the project's" and `move.mjs --help`, and
  each returning map rows only.
- Check every stale-looking clause for a rule that only it states, and mark the splits, the cuts, the "root takes" and
  the pointers (a rule a check already enforces in full).
- Map the planning tree too: the finished roadmaps (`node $P/check-paths.mjs --old .planning/<slug>` for each), the rows
  (`node $P/decisions.mjs --json`), the standing rules every prompt repeats, and any component only
  the tests (and the tools that make committed files) still use (`reference/method.md` › Map).
- Count first (rules, names, rows), and reconcile after. Run `node $T/move.mjs --check` until the map places every rule.

**3. Ask** the project's own forks, recommended option first, in one round (two AskUserQuestion calls when there are more
than four):
- the areas and their globs, proposed from the map;
- the register (`reference/register.md`);
- the deny rules (`reference/enforcement.md`);
- copying `check-rules.mjs` and `decisions.mjs` into the project, and adding them to its standing checks;
- the budgets: the defaults, or a `.claude/budgets.json` (`measure.mjs --help` gives its form);
- each component to retire, only when step 2 found one.

Then say which path step 4 takes, and why: in the session when the root is under about 400 lines and no component
needs retiring, otherwise a roadmap.

**4. Tidy.** **In the session** (`reference/method.md` › The tidy), in this order:
1. **The register** (`reference/register.md`): `node $P/decisions.mjs`, the links checked pair by pair, then `--check`.
2. **The archive:** every finished roadmap through one `/archive-roadmap` run (its step 1 › Batch mode), which writes the
   register again after the moves.
3. **The split** (`reference/rule-map.md`): skeletons from `templates/root.md` and `templates/rules-file.md`, then
   `node $T/move.mjs` with the map, then the targeted edits the map names.
4. **Enforcement**, with consent (`reference/enforcement.md`): anchored deny rules, each proven by a probe.
5. **The copied checks**, with consent: each keeps its header naming the plugin version it came from.
6. **Re-pointing** every live prompt: "Read first" cites numbers, rules files and line ranges, and the standing rules become
   one line pointing at the root.

The gate (`reference/method.md` › The gate) runs for real, every item: `nothing-lost.mjs`, `check-rules.mjs`,
`check-paths.mjs` (and `--old` for each archived slug), `decisions.mjs --check`, the before-and-after comparison, and the
quiz (`reference/quiz.md`), with a planted failure for each check, restored. A failure is fixed and the gate run again; one
that can't be fixed stops the tidy, uncommitted, with the blocker reported.

**Or write a tidy-up roadmap** (`reference/method.md` › The roadmap path) in `.planning/tidy-up/` (`-2`, `-3` when taken),
in `/roadmap`'s format: its steps 3, 5 and 6 for `PLAN.md`, `TRACKER.md` and the prompts, with §5 and §8 from
`templates/roadmap/plan.md` and the prompts from `templates/roadmap/session-retire.md`,
`templates/roadmap/session-register.md` and `templates/roadmap/session-split.md`. The step 3 answers become its numbered §3
rows, and the map becomes §8. Rate the sessions with `/calibrate-roadmap`'s steps 2–4, then its step 5 (5a–5c).

**5. Report** (`reference/method.md` › The report). On the in-session path: write the log in `/wrapup`'s format (read that
skill's template), with the figures before and after, the drop list and the quiz; make one commit, staged by pathspec, after `/archive-roadmap`'s own; then
print the figures, the budget line (`node $P/measure.mjs --brief`), and suggest `/context` in a fresh session. On the roadmap
path: the folder, the sessions and their runtime table, and "run `/planning:session`" to start.

## Old projects

Each step checks for what it needs and, when something is missing, says what it skipped and why; nothing fails.

| Missing | What happens |
|---|---|
| Node | Step 1 prints the root's `wc -l -c` and stops: every later step needs the scripts |
| git | Step 0 stops: the mover reads `git show HEAD:`, and the gate compares against HEAD |
| a root `CLAUDE.md` | No split; the register, the archive and re-pointing still apply. A first root is `/init`'s job |
| `.planning/` | No register, archive or re-pointing; only the split |
| numbered decision rows | No register; say so, and that `/roadmap` writes numbered rows from now on |
| `.claude/rules/` | The split makes it |
| a register | Step 3 asks whether to write one |

## Rules

- **One tidy per run.** The gate is a full stop, not a warning.
- **Point at a format's home; never restate it:** the scripts' `--help`, `/roadmap`'s plan format and THE RULE,
  `/wrapup`'s log, `/calibrate-roadmap`'s rubric and frontmatter.
- **Read at most 150 lines a call**, search first, and read long outputs through a script.
