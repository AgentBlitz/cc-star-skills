# cc-star-skills

A Claude Code plugin marketplace. Each plugin installs independently — adding the
marketplace only registers the catalogue; you enable the plugins you want.

| Plugin | What it gives you |
|--------|-------------------|
| `planning` | Multi-session build-planning skills (`/roadmap`, `/calibrate-roadmap`, `/session`, `/wrapup`, `/handoff`, `/autopilot`, `/archive-roadmap`), and `/tidy-up`, which keeps what those sessions load lean. |
| `copilot` | A wizard (`/build-copilot`) that embeds a tool-calling AI copilot into a web app. |
| `showcase` | A wizard (`/showcase`) that makes a narrated, captioned, verified product film of any web app from one tour file, plus a self-playing live demo and an in-app guided tour. |
| `user-guides` | Writes a web app's user guides from a walk of the running app as each role (`/user-guides:write-guides`), then screenshots them and publishes them to Confluence Data Center or HTML (`/user-guides:wiki-guides`). |
| `audit` | Audits a web platform from the user's side (`/audit:platform-audit <url>`): walks the signed-in app read-only and slowly in your own Chrome, reads its public JavaScript for what the screens can't show, and writes a report of every screen, field and feature, with an appendix of UI labels. |
| `flow` | Four skills for building from an idea to tested code, adapted from Matt Pocock's skills: `/flow:grill-me`, `/flow:prototype`, `/flow:to-spec` (one living spec in `docs/spec.md`) and `/flow:tdd`. |

## The `planning` plugin

| Skill       | What it does |
|-------------|--------------|
| `/roadmap`  | Turn a large goal (or spec docs, or an approved plan) into a phased, multi-session build plan where each session fits one fresh context window. Produces `.planning/<slug>/` with `PLAN.md`, `TRACKER.md`, and one kickoff prompt per session. A second pass rates every session and records its model/effort runtime profile. |
| `/calibrate-roadmap` | Rate each pending session — which model (`sonnet`/`opus`/`fable`) and how much effort — and write that profile into `PLAN.md` and the kickoff prompts. Runs inside `/roadmap`; run it on its own to retrofit an older roadmap, or to re-rate one after sessions blocked or had to be escalated. |
| `/session`  | Execute the next pending session of a roadmap end to end — re-establish context, do the work, run the verification gate, write the session summary, update the tracker, commit, and surface the next kickoff prompt. A ⛔ row halts it rather than being skipped; a ⛔ `Needs decision:` row is answered interactively — it asks you, records the decision in `PLAN.md` as the next numbered row, then runs that session. When a roadmap finishes, it prints the budget line. |
| `/wrapup`   | Commit all changes and write a session summary to `.planning/sessions/` for context continuity across conversations. |
| `/handoff` | Like `/wrapup`, plus generate a ready-to-paste continuation prompt for a fresh Claude context (formerly `/next`). |
| `/autopilot` | Hand you the terminal command that runs every remaining roadmap session unattended — a fresh `claude` process per session, each at its own model/effort profile — until the tracker is complete, a gate fails, a session needs a human, or an iteration cap is hit. The loop itself is `scripts/autopilot.sh`, run outside Claude. |
| `/archive-roadmap` | Retire one finished roadmap, or several in one run — move `.planning/<slug>/` and its session logs into `.planning/archive/<slug>/`, write a one-page `DIGEST.md` of what was built, fix the live paths into the old place, and commit the move. Archived roadmaps stop costing context in every later session. |
| `/tidy-up` | Measure what a project's sessions load before they start, say whether a tidy is due, and do it without changing what the project does — split a grown `CLAUDE.md` into a short root and path-scoped `.claude/rules/` files, write a decision register, archive finished roadmaps, and re-point the live prompts. A small tidy runs in the session; a big one becomes a roadmap. |

The session-running skills share one session-summary format, defined in the `wrapup` skill.

**Which one?** `/wrapup` = save + commit · `/handoff` = same, plus a paste-ready
prompt to resume in a fresh chat · `/session` = advance a `/roadmap` plan by
exactly one phase (it includes its own wrapup) · `/autopilot` = loop `/session`
to the end of the roadmap without you · `/calibrate-roadmap` = (re-)rate each
session's model and effort · `/archive-roadmap` = retire the roadmap
once it's done · `/tidy-up` = slim what every session loads, when the budget
line says it's due.

**What `/roadmap` writes for its sessions to read.** Each kickoff prompt's "Read
first" is a list of citations: decision numbers, rules files, and sections or
line ranges, with a whole file only when the session works on it. A "Decisions
this session applies" line gives the numbers, one line points at the root
`CLAUDE.md` for the standing rules, and Boundaries cite numbers instead of
repeating their text. A lasting rule goes in `.claude/rules/<area>.md`, or in
the root only if it holds in every session, and never with its story.

### Autopilot

```bash
# from the target project root, in a normal terminal (not inside Claude):
bash <plugin-path>/scripts/autopilot.sh --plan .planning/<slug> [--max 5] [--escalate effort]
# each session runs at its own model/effort profile; --model / --effort override them all
```

Run `/autopilot` inside Claude to get this command with the paths filled in —
the skill is interactive and walks you through the options below (model,
effort, escalation, iteration cap, branch, usage-check, dry-run first), runs a safe
`--dry-run` in-session (the plugin ships `autopilot` as a `bin/` executable on
the Bash tool's PATH) to show you the verdict, then prints the final command. Each iteration launches `claude -p "/planning:session
<plan-dir>"` with a fresh context, then re-reads `TRACKER.md`: it stops cleanly
when no ⬜/🟡 rows remain, hard-stops on a ⛔ row (a failed verification gate, or a `Needs decision:` row),
stops when a session needs you (exit 4),
classifies any run that makes no tracker progress before retrying it — see
[Runtime profiles, failure classes & escalation](#runtime-profiles-failure-classes--escalation)
— and honours `--max N`.

#### All options

| Flag | Argument | Default | What it does |
|------|----------|---------|--------------|
| `--plan` | `.planning/<slug>` | auto-detect | Roadmap dir to run. If omitted, the script finds the single roadmap with pending rows; it errors if zero or several match, so pass this when you have more than one active roadmap. |
| `--max` | `N` | `0` (unlimited) | Stop after at most `N` iterations, even if sessions remain. Retries of a session, escalated ones included, count against `N`; usage-limit waits don't. |
| `--model` | `<model>` | per-session profile, else your default | Model for **every** `claude` run, overriding the sessions' own profiles (e.g. `sonnet` to force a cheap run). Omit it and each session uses the `model:` in its kickoff prompt's frontmatter, or your Claude Code default where it has none. |
| `--effort` | `low`\|`medium`\|`high`\|`xhigh`\|`max` | per-session profile, else the model's default | Reasoning effort for **every** run, overriding the sessions' own profiles. Omit it and each session uses the `effort:` in its frontmatter. Validated up front; an unknown level refuses to start. |
| `--escalate` | `off`\|`effort`\|`model` | `model` | What to do when a session **genuinely stalls** (a long run that moves nothing): `model` retries at the same model on `max` effort, then once on the next model up; `effort` stops after the effort rung; `off` retries identically once, as before. Other kinds of no-progress run are never escalated — see [below](#runtime-profiles-failure-classes--escalation). |
| `--branch` | `<name>` | current branch | Check out `<name>` (creating it from the current HEAD if it doesn't exist) **once** before the loop, so an unattended run's commits land there instead of piling onto whatever you're on. Omit to stay on the current branch. See [Branch behaviour](#branch-behaviour). |
| `--usage-check` | *(flag)* | off | Opt-in **proactive** check of the 5-hour subscription window *before* each run; sleeps until reset when low. Reads your own Claude Code OAuth token (macOS Keychain, then `~/.claude/.credentials.json`) and calls an undocumented endpoint. Degrades to a warning if unavailable. |
| `--threshold` | `PCT` | `20` | With `--usage-check`, the minimum % of the window that must remain before a run starts. Below it, autopilot waits for the reset (or backs off). No effect without `--usage-check`. |
| `--backoff` | `DURATION` | `30m` | Sleep length when a usage limit is hit but no reset time can be parsed from the error. Accepts `45s` / `30m` / `2h`, or a bare number meaning minutes. |
| `--permission-mode` | `MODE` | `bypassPermissions` | Permission mode for each `claude` run. Defaults to `bypassPermissions` because unattended runs can't answer prompts — so only autopilot roadmaps you trust. Pass e.g. `acceptEdits` for a more restrictive mode. Deny rules and hooks still apply in every mode, this one included. |
| `--dry-run` | *(flag)* | off | Print the tracker verdict, the next pending row, the runtime resolved for it (and whether it came from a flag, the prompt's frontmatter or the default), the escalation ladder, and the `claude` command that *would* run — without running anything. Recommended for a first look at a new roadmap. |
| `-h`, `--help` | *(flag)* | — | Print usage and exit. |

#### Branch behaviour

By default autopilot performs **no branch management** — it never checks out,
creates, or pushes a branch. Each session ends with one local commit (session
summary + updated tracker + the work), landing on **whatever branch is checked
out when you launch autopilot**. Start it on `main` and the commits go to `main`;
start it on a feature branch and they go there. Nothing is pushed — commits stay
local until you push.

For an unattended multi-session run you usually don't want commits piling
straight onto `main`. Pass `--branch <name>` (e.g. `--branch autopilot/<slug>`)
and autopilot checks that branch out — creating it from the current HEAD if
needed — once, before the loop; every session then commits onto it. If the
branch already exists it's switched to; a switch that would conflict with
uncommitted changes stops the run with a clear error, so commit or stash first.
The `/autopilot` skill offers this as a choice and defaults to a new branch when
it sees you're on `main`.

#### Runtime profiles, failure classes & escalation

**Per-session runtime.** `/roadmap` rates every session in a second pass
(`/calibrate-roadmap` — also runnable on its own, to retrofit or re-rate a
roadmap) and records the result twice: a `**Runtime:** opus / high — why` line
in `PLAN.md` §5, and YAML frontmatter at the top of the session's kickoff prompt:

```markdown
---
model: opus
effort: high
rationale: cross-cutting refactor across three modules with a manual gate
---
Paste everything below into a fresh Claude Code session …
```

Autopilot resolves each run's runtime in this order: an explicit `--model` /
`--effort` flag → that frontmatter → your Claude Code default. So a plain
`autopilot.sh --plan …` runs the mechanical sessions on `sonnet` and the hard
ones on `opus`/`fable`, while `--model sonnet` still forces a whole run.
Roadmaps without frontmatter run exactly as before, and `TRACKER.md`'s table is
deliberately untouched — its status emoji are the machine contract.

**A run that makes no tracker progress is classified before anything is
retried**, because most such runs are not the model's fault and a costlier model
would hit the same wall. (In 42 logged runs of one real roadmap, 8 made no
progress — every one reported `exit=0 is_error=false`.) The class comes from the
run's own result JSON:

| Class | Evidence | What autopilot does |
|-------|----------|---------------------|
| **needs-human** | The final message asks you for something — a decision, an approval, or it reports a tool call refused by a hook or permission rule — or a hook stopped the run outright (`terminal_reason=hook_stopped`). | Stop, **exit 4**. Prints what was asked and a `claude -p --resume <session-id> "<answer>"` command that continues the session with its context intact. |
| **env** | Error subtype, non-zero exit, ≤2 turns, or an environment error in the final message (`command not found`, Docker down, auth…). | Identical retry; twice in a row → **exit 3** ("fix the environment, not the model"). |
| **yielded** | The run ended at a tool call with no final message, or ended early / saying it will continue "once X finishes" — it handed off to background work, which a headless process never wakes from. | Identical retry with a reminder; a second yield in a row counts as a stall. |
| **stalled** | A long, successful-looking run that moved nothing. | **Escalate one rung.** |

The ladder (`--escalate model`, the default): the session's own runtime → the
same model at `max` effort → the next model up (`haiku→sonnet→opus→fable`) at
`max` → exit 3 with a diagnosis — each attempt's runtime and class, a "started
but never finished: split it" hint when the row went ⬜→🟡, the uncommitted-file
count, and a `--resume` command. `--escalate effort` stops after the effort
rung; `--escalate off` never changes the flags. Escalation retries count toward
`--max`; usage-limit waits don't.

Two behaviours worth knowing, verified against claude 2.1.269. `AskUserQuestion`
is not offered to a headless run at all, so a question arrives as text in the
final message. And **deny rules and `PreToolUse` hooks still apply under
`bypassPermissions`**: a hook that answers `deny`/`ask` lets the run carry on
(the refusal is listed in the result's `permission_denials`), while
`continue:false` stops it cold. Every autopilot run therefore carries a short
headless note in its system prompt — never end your turn to wait for background
work; don't ask, mark the row ⛔ `Needs decision: <question — options>` and
stop; record the `Runtime:` you ran at — and `/session` answers a
`Needs decision:` row interactively: it asks you, records the decision in
`PLAN.md` as the next numbered row, and carries on. Those `Runtime:` lines in the tracker are what
`/calibrate-roadmap` reads when it re-rates a roadmap.

**Subscription limits (always on, no flags).** If a run dies because the 5-hour
window is exhausted, the script sleeps until the reset time embedded in the
error (or `--backoff` if it can't be parsed) and retries the *same* session
without consuming an iteration. `--usage-check` layers a proactive check on top.

**Transient errors (always on, no flags).** Each `claude` run is launched with
`CLAUDE_CODE_RETRY_WATCHDOG=1`, Claude Code's unattended-session mode: transient
API failures (network blips, 5xx, overloaded) are retried with backoff inside
the run — up to 300 attempts — instead of dying at the default ~15-retry cap, so
an overnight run survives a bad patch of API weather. Only failed requests are
resent; completed work is never re-run, and usage-limit errors stay with the
sleep-until-reset handling above.

**Exit codes.** `0` = roadmap complete or `--max` reached · `2` = a ⛔ row
(autopilot refuses to start, or stops, on a failed verification gate or a
`Needs decision:` row) · `3` = the brake — the same environment failure twice,
or the escalation ladder exhausted (it never burns your subscription on blind
retries) · `4` = a session needs a human (it asked for a decision or approval,
or a hook stopped it). Ctrl-C exits cleanly with a summary.

**Output.** Progress streams to stdout and `.planning/<slug>/autopilot/autopilot.log`;
per-run result JSON lands in `.planning/<slug>/autopilot/run-<launch>-<n>.json`
(one set per launch, so an earlier launch's evidence is never overwritten). Each
log line records the run's model, effort, attempt, ladder rung, stop reason,
turn count, the model actually used and its session id.

### Calibrating a roadmap

A roadmap is a mix of mechanical sessions and a few genuinely hard ones, so one
model and effort for the whole run is either wasteful or under-powered.
`/calibrate-roadmap` rates each pending session and records a **runtime
profile** for it:

```text
/calibrate-roadmap                      # pick from the roadmaps it finds
/calibrate-roadmap .planning/<slug>     # or name one
/calibrate-roadmap .planning/<slug> session 5 needed opus at max, bump the ones like it
```

`/roadmap` runs it for you as a second pass, once every session is written —
difficulty is only visible relative to the whole set, and it is a different axis
from sizing (reasoning density, not context volume). Run it yourself to
**retrofit** a roadmap that predates profiles, or to **re-rate** one after a
session went ⛔ or autopilot had to escalate: it reads that history from the
tracker's `Runtime:` lines and from `autopilot.log`.

It answers two separate questions per session. **Model — what kind of thinking
is the bottleneck?** `sonnet` for pattern-following work (scaffold, wire up,
mirror X for Y, docs), `opus` for judgement (design, decide, debug, cross-module
refactors), `fable` when being subtly wrong is expensive and hard to see
(correctness-critical algorithms, concurrency, security/auth/money, or anything
that already blocked). **Effort — how much is at stake, and will the gate catch
a mistake?** `low` for mechanical work behind a strong automated gate, up to
`max` for weak or manual gates and a wide blast radius. Effort names don't buy
the same thinking on every model, so `opus` reads that scale one step lower —
Opus 5.5 at `medium` matches or beats Opus 5 at `high` on multistep repo work,
in about half the tokens. A strong gate lets a session drop a step; a manual
gate, the first session of a new subsystem, or a history of blocking moves it
up; when unsure it picks `opus / medium`.

It shows the ratings as a table and asks once — accept, heavier across the
board, or lighter — then writes a `**Runtime:**` line into each session of
`PLAN.md` and the YAML frontmatter onto each kickoff prompt (the format is shown
under [Runtime profiles](#runtime-profiles-failure-classes--escalation)). It
never re-rates a ✅ session and never touches `TRACKER.md`'s table. A profile is
a floor, not a ceiling: autopilot may escalate above it on a genuine stall, but
never runs below it.

### Numbered decisions and the register

`/roadmap` writes `PLAN.md` §3 as numbered rows — `| D<n> | **Title.** … |` for
decisions, `| R<n> | … |` for reconciliations — and carries the numbers on
across the project's roadmaps, so a prompt can cite `D42` instead of sending a
session through a whole plan. `/session` records a `Needs decision:` answer as
the next row, and looks a cited number up.

The **register** gives every row one line: its number, its first words, its
status and its source `path:line`. It is two files:

- `.planning/DECISIONS.md` is generated; never edit it by hand.
- `.planning/decision-links.json` is kept by hand: which row replaces, replaces
  in part, amends or adds to which, and where the project-wide numbering starts.

```bash
node <plugin-path>/scripts/decisions.mjs            # write the register
node <plugin-path>/scripts/decisions.mjs --check    # stale, a gap, a duplicate, a bad link: exit 1
node <plugin-path>/scripts/decisions.mjs --next     # the next free numbers, e.g. "D28 R36"
node <plugin-path>/scripts/decisions.mjs --help     # the formats
```

`/tidy-up` makes the register; from then on `/roadmap`, `/session` and
`/archive-roadmap` write it again whenever they add or move a row. Nothing is
renumbered: where older roadmaps each restarted at D1, their rows are indexed by
roadmap (`old-slug/D4`), and the project-wide sequence starts after the highest
number found. A project with no register works as before: the next number comes
from the `PLAN.md` files, and the skills say what they skipped.

### Keep the record

`/roadmap` asks one more question in its first round: *Keep the record: a
living spec, a decision register and a change log?* Answer it up front to skip
the question, which is how a headless run never asks:

```text
/roadmap docs/idea.md record=yes spec=docs/spec.md
/roadmap docs/idea.md record=no
```

The default is yes when a spec is given. A yes adds a decision row and writes
three files: `.claude/rules/record.md`, the lasting rule; `CHANGELOG.md`, with
`## Unreleased`; and the register, `.planning/DECISIONS.md`. A project that
has the rule already is never asked again.

From then on, every `/session` and every `/wrapup`:

- changes the spec in the same commit when behaviour changes, or writes
  `Spec unchanged: <why>` in its summary;
- adds a line under `## Unreleased` for every change a user can see, or writes
  `Changelog unchanged: <why>`;
- writes the register again when a plan's numbered rows changed;
- runs the check before the commit. In `/session` it is part of the gate.

```bash
node <plugin-path>/scripts/record.mjs                  # PASS or FAIL, with the reason
node <plugin-path>/scripts/record.mjs --base <commit>  # when the session committed already
node <plugin-path>/scripts/record.mjs --help           # what each check reads
```

The check fails when a file outside `docs/`, `.planning/` and `.claude/`
changed but `CHANGELOG.md` gained no line under `## Unreleased`, when the spec
did not change and no summary says why, or when the register is stale.
`/archive-roadmap` then turns `## Unreleased` into `## <date> — <the roadmap's
title>`, under a new empty `## Unreleased`. A project that answered no sees no
change.

### Archiving finished roadmaps

`.planning/` only grows. A finished roadmap's `PLAN.md`, `TRACKER.md` and 50-odd
kickoff prompts stay in the active tree forever, `.planning/sessions/` fills up
with flat session logs, and every `/session` and `/autopilot` run keeps
re-discovering dead roadmaps. `/archive-roadmap` retires one:

```text
/archive-roadmap                    # pick from the roadmaps it finds
/archive-roadmap .planning/<slug>   # or name one
/archive-roadmap .planning/<slug> force   # archive even with pending/blocked rows
/archive-roadmap .planning/<a> .planning/<b>   # several, in one run
/archive-roadmap .planning/<slug> answer=certain   # headless: take the Certain logs
```

It moves the plan dir to `.planning/archive/<slug>/`, sweeps that roadmap's
session logs into `.planning/archive/<slug>/sessions/`, writes a one-page
`DIGEST.md` (what was built, key decisions, gate results, the final file map,
and anything left unfinished), and commits the move with `git mv` so history
follows the files. It always prints the full manifest for you to confirm
*before* anything moves; run headless, it prints the manifest and stops, unless
you typed `answer=certain`, which answers *Certain only* and nothing else.

**Several in one run.** The repo-wide guards run once and the others for each
roadmap, and any guard that trips stops the whole batch before anything moves.
There is one manifest, one question and one commit, with a digest per roadmap.

**The paths that would break.** The manifest also lists every live path into the
old places — in docs, code, config and the session logs that stay — each with
its proposed action: fix it, or leave it with a reason. After the move it fixes
the ones you confirmed, writes the decision register again when there is one,
checks that nothing live still points into the old place, prints the budget
line, and lists the story lines that name an archived roadmap as `/tidy-up`
candidates (it only reports those). Files that already had uncommitted changes
are fixed but left out of its commit.

**Why `.planning/archive/` and not a flag.** Roadmap discovery is a **depth-1
glob** — `.planning/*/TRACKER.md`, in `/session`, `/autopilot` and
`autopilot.sh` alike. A roadmap at `.planning/archive/<slug>/TRACKER.md` sits
one level too deep to match, so it disappears from all three at once with no
exclusion logic anywhere. Don't "fix" that glob to recurse — it's load-bearing.

Session logs are attributed by their `**Roadmap:**` header field (written by
`/session`), by the plan-dir paths in their `## Changes` section, and by the
roadmap's git date window — the last of which is what catches `/wrapup` logs
that never name a tracker. The `**Roadmap:**` field wins over every other
signal. A log without one that also names a still-live roadmap is left where it
is.

Archiving is one-way: there's no restore flag, because reversing it is a
`git mv` back, and the digest's "Where everything went" section spells it out.

**One sharp edge worth knowing.** `.gitignore` rules are usually path-anchored
(`/.planning/<slug>/art/*/*.webp`), so anything deliberately ignored inside a
plan dir stops being ignored once the dir moves under `.planning/archive/`. The
skill reports those files and never stages them — but it also means an archive
directory can hold files git has no copy of. Reverse an archive with `git mv`,
never by deleting the archive directory: `git reset --hard` will not bring
ignored files back.

### Tidying a project's context

A project that runs roadmap after roadmap grows what every session loads: the
root `CLAUDE.md` gains a rule and its story each session, decisions pile up with
no index, and finished roadmaps stay in the live tree. `/tidy-up` measures that
and cures it; the other skills keep it from growing back.

```text
/tidy-up            # measure, map every rule, ask, tidy
/tidy-up measure    # the report and the budget line; writes nothing
/tidy-up roadmap    # plan the tidy as a roadmap, whatever its size
```

It maps every rule of the root to one of four places — the root, a path-scoped
`.claude/rules/<area>.md`, a one-line pointer to whatever already enforces it, or
a drop list with a reason — and moves the text with a script that cuts it, never
retypes it. Its gate proves that nothing was lost, that every rules file parses
and is named by the root, and that every path resolves; then a fresh agent with
only the new root answers questions about the next session's work. A root under
about 400 lines is tidied in the session; a bigger one, or a project with a dead
component to retire, gets a tidy-up roadmap. Deny rules, copied checks and
changed budgets need your consent.

**The budget line** is one statement, printed by `/session` when a roadmap
finishes and by `/archive-roadmap` after a move:

```text
context: due — root 212/250 lines · rules 6 files, largest 281/320 · 1 finished roadmap waiting (x) · register current
```

*Needed* means a maximum is passed (the root at 250 lines or 20,480 bytes, a
rules file at 320 lines). *Due* means 80% of one, a finished roadmap waiting to
be archived, a stale register, or a live path into an archived roadmap. *Lean* is
everything else. `.claude/budgets.json` overrides the numbers
(`measure.mjs --help` gives its form). `/tidy-up` and its scripts need git and
Node 20 or later.

### Planning's evals and tests

`npm test` in `plugins/planning` runs the plugin's own tests: free, Node built-ins only.
`bash plugins/planning/evals/run.sh` runs the `claude plugin eval` cases (a measure, a
lean project, and a two-roadmap archive), all headless and writing nothing; the trigger
set is `evals/triggers/tidy-up.json`. Those runs are **billed**, and none was run for 1.9.0.

## The `copilot` plugin

| Skill | What it does |
|-------|--------------|
| `/build-copilot` | Interactive wizard that embeds a context-aware, tool-calling AI copilot into an existing web app — a chat drawer backed by an OpenAI-compatible LLM proxy, READ/HELP/PROPOSE tools, help-corpus search, and SSE streaming. It reads the target codebase, confirms the per-app decisions (which entities become tools, which draft-write actions to allow, help corpus, terminology), then scaffolds the implementation step by step. |

Run `/build-copilot` **inside the app repo you want the copilot to live in** (not
this marketplace). The skill bundles a portable [design guide](plugins/copilot/skills/build-copilot/reference/design-guide.md)
as its source of truth and adapts it to your stack — backend framework, frontend
router, ORM, auth, and settings UI are all discovered, not assumed. The LLM
endpoint (LM Studio / vLLM / cloud) is a runtime setting configured in the admin
panel the wizard builds, so no provider is hardcoded.

## The `showcase` plugin

| Skill | What it does |
|-------|--------------|
| `/showcase` | Interview-led wizard that takes you from "what should this video do?" to a finished film of **your** web app: a narrated 1080p MP4 with burned-in captions, an SRT, a timecoded script, a still per beat and a verification report. Every screen is the real app, driven by a visible pointer in Playwright; the narration sets the timing. The same tour file plays as a self-playing live demo and can ship inside the product as an in-app guided tour. |

Run `/showcase` **inside the web app's repo** (not this marketplace). It asks in short
rounds — what else you want besides the film, what the viewer should do afterwards, the
kind of video (pitch, walkthrough, feature spotlight, how-to) and its length — explores the
app with three agents, then asks about the story, the narrator and what must never be on
screen. It drafts the tour, rehearses it until it's clean, shows you a storyboard with real
stills, voices it, films it and reads every still back against its sentence. You approve
three things, and only you: the storyboard, the narrator and the final cut. It resumes from
whatever `showcase/` already holds, and arguments skip questions
(`/showcase pitch 2min film+demo decide`).

| Subcommand | What it does |
|------------|--------------|
| `/showcase keys` | Check or set up the voice key (the user-level file) |
| `/showcase watch <tour>` | Play the live demo in a headed browser |
| `/showcase film <tour>` | Refresh stale voice, render, read back, then the final-cut round |
| `/showcase review <tour>` | The notes loop: notes → checklist → fixes → re-render |
| `/showcase brief` | Write `showcase/BRIEF.md` for `/planning:roadmap` |
| `/showcase in-app` | Vendor the runtime and wire the in-app tour (changes app code) |
| `/showcase doctor` | Check the prerequisites |

**Which one?** `/showcase` = the whole wizard, from the interview to the final cut ·
`/showcase film` = re-render after a change · `/showcase review` = you have notes on a cut ·
`/showcase brief` = the job is too big for one session, so hand it to `/roadmap` ·
`/showcase in-app` = put the tour inside the product.

`/showcase` is user-invoked only (`disable-model-invocation: true`), so it costs nothing in
the skill listing of every session; the price is that Claude won't suggest it unprompted.

### Requirements

- **Node 24 or later**: the CLI runs its TypeScript natively, with no build step.
- **ffmpeg from Homebrew** (`brew install ffmpeg`; 8.0 or later, with libass, loudnorm and
  libx264). `FFMPEG_PATH` and `FFPROBE_PATH` point elsewhere.
- **Chromium**: `showcase doctor --install --yes` installs `playwright-core` (pinned) and its
  Chromium into `~/.cache/showcase/`; installed plugins carry no `node_modules`.
- **macOS `say`** for the free draft voice (elsewhere a test tone stands in).
- The `planning` plugin, for the roadmap hand-off (a declared dependency).

`/showcase doctor` (or `showcase doctor`) checks all of it.

### The voice key

One key, `OPENROUTER_API_KEY`, reaches every narrator voice on OpenRouter (ElevenLabs, Gemini,
MAI and more); `REQUESTY_API_KEY` reaches OpenAI's voices (Fable among them) through Requesty, and
its transcription check. They live in **one user-level file**, read in every repo, never in a
repo and never in chat:

```
${XDG_CONFIG_HOME:-~/.config}/showcase/.env      # file 600, directory 700
```

- `showcase keys set` — type it with hidden input, **in your own terminal** (it refuses
  without one).
- `showcase keys import <repo>/.env.local` — copy just that line from a file you already have.
- `showcase keys status` shows whether it's set and where from (process environment →
  an ignored `.env.local` → the user file), never the value; `showcase keys test` checks it
  for free.

Without a key everything works on the draft voice; drafts are watermarked until a narrator
is approved. The plugin's `PreToolUse` hook denies any tool call that names the key file or
a recorded sign-in.

### The CLI and `shim`

The skill drives a CLI, `showcase`, which is on the Bash tool's `PATH` whenever the plugin
is enabled: `doctor`, `keys`, `init`, `check`, `storyboard`, `rehearse`, `watch`, `film`,
`voice`, `voices`, `inspect`, `auth`, `brief`, `runtime vendor` and `docs`. Every command takes
`--help` and `--json`. To use it in your own terminal (for `keys set`, say), run
`showcase shim` once: it writes `~/.local/bin/showcase`, which always runs the newest
installed version. `showcase docs <topic>` prints the method (tour format, narrative rules,
determinism, voice, film, in-app, interview, roadmap brief).

### What it adds to your repo

| Path | In git? | Holds |
|------|---------|-------|
| `showcase/config.json` | yes | How to run the app, browser, voice, film and privacy settings |
| `showcase/tours/<id>.json` | yes | The tour: the only source |
| `showcase/storyboard/<id>.md` | yes | Generated from the tour; `check` fails if it's stale |
| `showcase/voice/` | yes | The voice manifest and MP3 clips (about 1 MB per two minutes), so a re-render needs no key |
| `showcase/.schema/` | yes | The JSON Schemas, for editor validation |
| `showcase/BRIEF.md` | yes | The roadmap hand-off, when there is one |
| `showcase/out/` | no | Films, SRTs, scripts, stills, contact sheets, reports |
| `showcase/.cache/` | no | Raw TTS audio, captured frames, data snapshots |
| `showcase/.auth/` | no | Recorded sign-ins (mode 600) |

`showcase init` writes the ignore lines. The in-app path also adds the vendored runtime, an
adapter (Next, React or plain HTML), the entry point (a link to `/?showcase=<id>`; in Next a
`<Link>` works), any `data-showcase` anchors with their test, and `public/showcase/` (the
published tours and the voice clips).

### Big jobs go to a roadmap, with checkpoints

The wizard finishes in one session only when it's a film and/or live demo, one tour of
three minutes or less, and the app can be made repeatable with config alone. Anything
bigger (an in-app tour, several tours, determinism that needs app code) ends with
`showcase/BRIEF.md` — every answer verbatim, the budgets, the app facts and a suggested
session cut — and you run `/planning:roadmap showcase/BRIEF.md` in a fresh session.
Roadmap sessions use the `showcase` CLI and `showcase docs`, and each review point
(storyboard, narrator, final cut) is a ⛔ `Needs decision:` row, so `/autopilot` stops
cleanly there and the next interactive `/session` asks you.

### Cost

Everything is free except the narrator. The draft voice, rehearsals, storyboards, films,
`keys test` and the voice catalogue cost nothing. The narrator is billed by OpenRouter or
Requesty per character at the model's rate — a two-minute film is about 1,500 characters,
typically a few cents — and the narrator audition stays under 1,500 characters. From 1.1 the
narration is read in one take (`voice.takes`) and, with a Requesty key, checked by a Whisper
transcription (about a cent a minute or less); a take that misreads a sentence is read again
whole, at most twice, inside `--max-chars`. Paid calls need `--yes`, honour `--max-chars`, and the skill shows you the
count first. Raw audio is cached, so re-renders never pay twice.

## The `user-guides` plugin

| Skill | What it does |
|-------|--------------|
| `/user-guides:write-guides` | Writes a web app's end-user guides as markdown in its repo — role guides, features and value, getting started, admin and operations — from a walk of the **running local app** as each role, so every screen, label and step is the real one. It interviews you first (who reads them, which kinds, how deep, where they'll be read), proposes an outline for your approval, and leaves picture placeholders plus a `guides.json` that records the answers. After a release, `refresh` walks the app again and rewrites only what changed; `adopt` takes over guides written by hand; `check` checks the set against the app. |
| `/user-guides:wiki-guides` | Illustrates and publishes the guides. It takes the screenshots with a small script the project keeps (the local app, as each role) and swaps them in for the placeholders, then publishes to **Confluence Data Center** through your own signed-in Chrome, or as self-contained HTML files. After a release it retakes only the screenshots whose screens changed and republishes only the pages that differ. |

Run both **inside the web app's repo** (not this marketplace). Each works without the other:
wiki-guides also adopts guides written by hand, and write-guides' markdown is complete without
pictures.

**Which one?** write-guides = the words (new guides, a refresh after a release, a check) ·
wiki-guides = the pictures and the publishing (screenshots, Confluence, HTML).

Both are model-invocable: ask for "user guides for this app" or "publish the guides to the
wiki" and Claude picks the right one. Their descriptions turn away READMEs, API references,
release notes, a product film and a single shared doc.

On Confluence it shows you the plan first (which pages it will create, update or leave
alone), then publishes a test page with every construct, checks it, and removes it. It asks
for your go-ahead three times: for the test page, for the real pages, and before removing the
test page. It never asks for, reads or
stores a token, password or cookie: Chrome's own session does the work. Confluence Cloud is
refused (the publisher speaks the Data Center REST API).

### Requirements

- **Node 20 or later.** The skills' scripts use Node built-ins only; installed plugins carry
  no `node_modules`.
- **Playwright** (`playwright-core`), for walks that need a browser and for screenshots. It is
  found in this order: the project's own dependency (from the package folder named in
  `guides.json`'s `app.playwrightFrom`, e.g. `apps/web` in a workspace), then the path in
  `USER_GUIDES_PLAYWRIGHT_CORE`, then a user-level cache in
  `~/.cache/user-guides/pw-<version>/`. The skill installs into that cache only after asking,
  and never adds Playwright to your project. Server-rendered apps can be walked without it.
- **The app running locally**, with test data you're happy to see in the guides and a way
  to sign in as each role (a command that prints a session cookie, a saved storage-state
  file, the app's sign-in form, or a small module of your own). The skill asks before it starts, seeds or resets anything.
- **For Confluence:** Confluence **Data Center**, and the Claude in Chrome extension in a
  Chrome that is signed in to the wiki. HTML export
  needs neither.

### What it adds to your repo

| Path | In git? | Holds |
|------|---------|-------|
| `<guides>/*.md` | yes | The guides (the folder is your choice; `docs/user-guides/` by default) |
| `<guides>/README.md` | yes | The index of the guides |
| `<guides>/guides.json` | yes | Your answers, the app's facts, each picture's state, and the publish record |
| `<guides>/images/` | yes | The screenshots, once taken |
| `scripts/user-guides/shots.mjs`, `guides-kit.mjs` | yes | The screenshot script and its helpers, once pictures are taken |
| `.user-guides/` | no | The work folder: walk outlines, states, sign-ins (mode 600) |

No dependency and no app code. An adopted set keeps its files where they already are.

## The `audit` plugin

| Skill | What it does |
|-------|--------------|
| `/audit:platform-audit <url>` | Maps a web platform as **your** account sees it — a back office, admin panel, partner portal or SaaS product — for due diligence, a feature inventory before a rebuild or a migration, or a check that it has the fields you need. It interviews you first (a requirements list or none, whether to look for what your account can't open, how much to interact, whether to read the code, how fast to go), then walks every screen in your own signed-in Chrome and writes a report: every screen, filter, column, form and action, a capability matrix, limits and reference lists, an optional requirements check, and an appendix of every UI label. `resume` carries on an interrupted audit; `check [<report>]` re-checks a finished report. |

Run it **inside the repo where the report should live** (not this marketplace). Ask for "audit
this platform" or "map every screen of this back office" and Claude picks it; its description
turns away SEO, performance, accessibility and security audits, code review, scraping and user
guides.

**Read-only and paced.** It works in your session, so every click is made as you: it never
saves, submits, deletes or uploads anything in the app, presses an export only if you allow
downloads in the interview, never types into a form's fields, and leaves a table's columns,
sort and page size alone. A search or filter box gets a
neutral word only when a screen can't be understood without it. After every action that loads
server data it waits out the `pace` you chose (20, 10 or 5 seconds), and at the first sign of
rate limiting (a 429, a "slow down" message, a challenge page) it stops, waits and goes on
slower. It never types or reads a credential, token or cookie.

**What it reads from the code.** The app's public JavaScript, downloaded into the work folder
(or read in the page, if you choose) and read **as text** — never run. From it the skill lists
the routes, labels and translations, API operations, column sets, validation rules, enums and
limits the code defines, so the report can say what exists beyond what your account can open
(marked as found in code, not seen).

### Requirements

- **Chrome with the Claude in Chrome extension**, signed in to the platform as the account
  whose view you want audited. The skill never signs in for you.
- **Node 20 or later.** The skill's scripts use Node built-ins only; installed plugins carry
  no `node_modules`.

### What it adds to your repo

| Path | In git? | Holds |
|------|---------|-------|
| `docs/<slug>-audit/<SLUG>-PLATFORM-AUDIT.md` | yes | The report |
| `docs/<slug>-audit/appendix-ui-labels.md` | yes | The appendix of every UI label, grouped by screen |
| `.platform-audit/<slug>/` | no | The work folder: progress and resume point, the downloaded bundle, the inventory, notes. It ignores itself |

### Evals

`bash plugins/audit/evals/run.sh` runs the `claude plugin eval` cases (a headless first round,
no Chrome, and a check), all headless; the trigger set is `evals/triggers/platform-audit.json`.
The runs are **billed**, and none was run while the plugin was built; the plugin's own tests (`npm test` in `plugins/audit`, against a local fixture
portal) are free.

## The `flow` plugin

Four skills for one way to build, from an idea to tested code. Each step leaves something
behind that the next one reads, so the build is never one long chat.

| Skill | What it does |
|-------|--------------|
| `/flow:grill-me` | Questions a plan or a design until it is clear. It asks in rounds, numbers each question and gives its own recommended answer, looks up facts itself, and leaves every decision to you. |
| `/flow:prototype` | Answers a design question with throwaway code, before the real build: a few switchable variants of a page, or a one-file demo of the logic. It runs with the project's own start command, and inside its devcontainer when it has one. The chosen variant and why go in the spec, or in `NOTES.md` until there is one. |
| `/flow:to-spec` | Turns the conversation into a spec, with no new interview, and writes it to `docs/spec.md`. A project has one living spec: a new feature adds to it. |
| `/flow:tdd` | Builds it test-first, one slice at a time, at seams you agree first. The tests run inside the devcontainer when the project has one. A feature is done when there is one passing end-to-end test for each thing a user can do. |

`grill-me` and `to-spec` run only when you type them. `prototype` and `tdd` can also be picked
by Claude when you ask for a prototype or for test-first work. With `planning` in between
(`/roadmap` turns the spec into sessions, `/session` and `/autopilot` build them), a new feature
goes round again from the spec.

**Inside a devcontainer.** `prototype` and `tdd` check for `/.dockerenv`. If it is there,
Claude is already inside the container; if not, and the project has a `.devcontainer/`, they ask
you to reopen the project in its container or use `devcontainer exec`.

**Install it** from GitHub:

```text
/plugin marketplace add AgentBlitz/cc-star-skills
/plugin install flow@cc-star-skills
```

or from a GitLab mirror of this repository (it needs a git sign-in, by `ssh-agent` or a stored
https credential):

```text
/plugin marketplace add https://<your-gitlab-host>/<group>/cc-star-skills.git
/plugin install flow@cc-star-skills
```

**Credit.** The four skills are adapted from [Matt Pocock's skills](https://github.com/mattpocock/skills)
(MIT), at a pinned commit. Each `SKILL.md` names its source, licence and commit in its
frontmatter, with what was changed; [THIRD-PARTY-NOTICES.md](plugins/flow/THIRD-PARTY-NOTICES.md)
carries the licence and the list of files. The changes are few: the devcontainer, `docs/spec.md`
in place of an issue tracker, and when a feature is done. `grill-me` carries the text of
upstream's `grilling` skill, which upstream's `grill-me` calls.

The plugin's own tests are `npm test` in `plugins/flow`. They need Node 20 or later, and no install.

## Install

```text
/plugin marketplace add AgentBlitz/cc-star-skills
/plugin install planning@cc-star-skills
/plugin install copilot@cc-star-skills
/plugin install showcase@cc-star-skills
/plugin install user-guides@cc-star-skills
/plugin install audit@cc-star-skills
/plugin install flow@cc-star-skills
```

Each plugin installs independently — take any of them, or none (`showcase` brings
`planning` along as its dependency). Adding the
marketplace by itself installs nothing.

(For a private repo, use the full SSH/HTTPS URL or a local clone path instead of
the `owner/repo` shorthand, with git credentials configured via `gh auth login`
or `ssh-agent`.)

After installing `planning`, `/roadmap`, `/calibrate-roadmap`, `/session`,
`/wrapup`, `/handoff`, `/autopilot`, `/archive-roadmap`, and `/tidy-up` are available in every project; installing
`copilot` adds `/build-copilot`, installing `showcase` adds `/showcase` (run
`showcase doctor --install --yes` once for Chromium), installing `user-guides` adds
`/user-guides:write-guides` and `/user-guides:wiki-guides`, and installing `audit` adds
`/audit:platform-audit`, and installing `flow` adds `/flow:grill-me`, `/flow:prototype`,
`/flow:to-spec` and `/flow:tdd`.

`showcase` installs **switched off**, so it stays out of the projects that don't use it. Turn
it on where you want it, from that project's root:

```text
claude plugin enable showcase@cc-star-skills --scope local
```

`--scope local` is for you alone in that repo; `--scope project` shares it with the repo's
collaborators, and `--scope user` turns it on everywhere. `claude plugin disable` with the same
scope turns it off again. When a plugin is set at more than one scope, local wins over project,
and project wins over user.

`claude plugin list` (or `/plugin` → **Installed**) shows what is on and at which scope.

For a single session, with no settings changed, load it from a clone of this repo:

```text
claude --plugin-dir <clone>/plugins/showcase
```

## Updating

For the plugin you changed, bump `version` in **both** places that carry it —
its entry in `.claude-plugin/marketplace.json` and its own
`plugins/<plugin>/.claude-plugin/plugin.json` — keep them in sync. Then, from the repo root, run
`claude plugin validate plugins/<plugin>` and `claude plugin tag plugins/<plugin>`
— the latter checks the two versions agree and cuts the release tag
`<plugin>--v<version>` — and push the branch **and the tag**
(`git push origin main refs/tags/<plugin>--v<version>`). Users then run:

```text
/plugin update planning@cc-star-skills
/plugin update copilot@cc-star-skills
/plugin update showcase@cc-star-skills
/plugin update user-guides@cc-star-skills
/plugin update audit@cc-star-skills
/plugin update flow@cc-star-skills
```

## Layout

```
cc-star-skills/
├── .claude-plugin/marketplace.json
└── plugins/
    ├── planning/
    │   ├── .claude-plugin/plugin.json
    │   ├── bin/autopilot          # bare-command wrapper for the Bash tool
    │   ├── scripts/               # autopilot.sh; decisions.mjs (the register), record.mjs, measure.mjs, check-paths.mjs
    │   ├── skills/{roadmap,calibrate-roadmap,session,wrapup,handoff,autopilot,archive-roadmap}/SKILL.md
    │   ├── skills/tidy-up/        # SKILL.md, reference/, templates/, scripts/ (move, check-rules, nothing-lost)
    │   ├── test/                  # node --test: the scripts, the skills' lint and contracts, a fixture, genericity
    │   ├── evals/                 # claude plugin eval cases, triggers, run.sh
    │   └── package.json           # dev only: no dependencies
    ├── copilot/
    │   ├── .claude-plugin/plugin.json
    │   └── skills/build-copilot/
    │       ├── SKILL.md
    │       └── reference/design-guide.md
    ├── showcase/
    │   ├── .claude-plugin/plugin.json
    │   ├── bin/showcase           # the CLI, on the Bash tool's PATH
    │   ├── hooks/                 # PreToolUse guard: no tool call may name the key file
    │   ├── skills/showcase/
    │   │   ├── SKILL.md
    │   │   ├── reference/         # tour-format, narrative, determinism, voice, film, in-app, interview, roadmap-brief
    │   │   └── templates/         # config, tour.<kind>.json, BRIEF.md, env.template
    │   ├── toolkit/               # cli.ts, commands, lib, voice, host, film, runtime (src → dist), schema, fonts, fixtures, test
    │   ├── evals/                 # claude plugin eval cases + run.sh
    │   └── package.json
    ├── user-guides/
    │   ├── .claude-plugin/plugin.json
    │   ├── skills/write-guides/   # SKILL.md, reference/, templates/, scripts/ (walk, check, contract)
    │   ├── skills/wiki-guides/    # SKILL.md, reference/, templates/, scripts/ (shots, converters, publisher)
    │   ├── fixtures/              # leave-app (v1/v2), its frozen guide set, mock Confluence DC
    │   ├── test/                  # node --test for every script
    │   ├── evals/                 # claude plugin eval cases, scripted cases, run.sh
    │   └── package.json           # dev only: playwright-core for the tests
    ├── audit/
    │   ├── .claude-plugin/plugin.json
    │   ├── skills/platform-audit/ # SKILL.md, reference/, templates/, scripts/ (probe, inventory, bundle, appendix, check-audit)
    │   ├── fixtures/partner-portal/ # a local SPA with hidden routes and its truth.json
    │   ├── test/                  # node --test: bundles, samples with planted defects, scorer, genericity
    │   ├── evals/                 # claude plugin eval cases, triggers, run.sh
    │   └── package.json           # dev only: playwright-core for the tests
    └── flow/
        ├── .claude-plugin/plugin.json
        ├── skills/{grill-me,to-spec}/SKILL.md
        ├── skills/prototype/      # SKILL.md, UI.md, LOGIC.md
        ├── skills/tdd/            # SKILL.md, tests.md, mocking.md
        ├── THIRD-PARTY-NOTICES.md # upstream's MIT licence, and which file came from where
        ├── test/                  # node --test: manifest, credit, notes, hosts
        └── package.json           # dev only: no dependencies
```

### Developing the `showcase` plugin

Unlike the other plugins, `showcase` is real code with committed tests. From
`plugins/showcase/`: `npm install` (dev dependencies only: TypeScript, esbuild,
`playwright-core`, `@types/node`), then `npm test` (`node --test`, real Chromium and ffmpeg,
about five minutes) and `npm run typecheck`. `npm run test:next` adds the Next.js in-app
end-to-end test (it installs Next into the cache on first use), `npm run build:runtime`
rebuilds the committed browser runtime (a test fails if it's stale), and
`bash evals/run.sh` runs the `claude plugin eval` suite (it stages a copy, because eval
runs can't resolve the `planning` dependency or see `bin/`). Render films on a quiet
machine: the film's motion-gap check notices a busy CPU.
