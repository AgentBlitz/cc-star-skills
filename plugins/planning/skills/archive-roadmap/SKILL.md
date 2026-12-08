---
name: archive-roadmap
description: Retire one finished roadmap, or several in one run — move .planning/<slug>/ and its session logs into .planning/archive/<slug>/, write a one-page DIGEST.md of what was built, fix the live paths into the old place, and commit the move. Triggers on "archive the roadmap", "retire this plan", "the roadmap is done — clean it up", "archive completed roadmaps", "/archive-roadmap". Produces .planning/archive/<slug>/ holding the original plan dir, its session logs, and DIGEST.md. Not for a CLAUDE.md or rules files that have grown (that is /tidy-up), or for running a roadmap's next session (that is /session).
allowed-tools: [Read, Write, Edit, Bash, Glob, Grep, AskUserQuestion, Agent]
argument-hint: "[plan-dir ...] [force] [answer=certain]"
---

# Archive Roadmap — Retire a Finished Plan

When the user invokes `/archive-roadmap`, move a completed roadmap and its session logs out
of the active planning tree into `.planning/archive/<slug>/`, leaving a one-page digest
behind and no live path into the old place. One run can take several roadmaps (batch mode,
step 1).

> **See also:** `/roadmap` scaffolds the plan, `/session` advances it, `/autopilot` loops it
> to the end — this is the last step. Archiving works because roadmap discovery is a
> **depth-1 glob** (`.planning/*/TRACKER.md`): once a roadmap sits at
> `.planning/archive/<slug>/`, `/session` and `/autopilot` stop seeing it, with no exclusion
> logic anywhere. Session summaries keep the shared format defined in the `wrapup` skill.
> `/tidy-up` measures what a project's sessions still load, and its archive step runs this
> skill in batch mode.

## 1. Locate the roadmap and check its state

- `$ARGUMENTS` may give a plan-dir path, or several — honour them (the same one twice counts
  once). It may also contain the bare word `force` (see the pending-rows check below).
- Otherwise Glob `.planning/*/TRACKER.md` and offer **all** of them via `AskUserQuestion`.
  Unlike `/session`, a tracker with **zero** pending rows is the *primary* target here — do
  not filter to pending ones. Use `multiSelect`, so one run can take several; with more than
  four, print the list and take the names as free text.
- Two or more roadmaps run in **batch mode** (below).
- The archive destination is `<parent-of-plan-dir>/archive/<name>/` — normally
  `.planning/archive/<slug>/`. `/roadmap` lets the user site a plan dir elsewhere, so derive
  the parent rather than hardcoding `.planning/`.

Run these guards **before** anything moves, and stop with a clear message on any that trip:

- **Refuse a plan dir named `archive` or `sessions`.** Both would corrupt the tree.
- **Not a git repo, or `.planning` is gitignored** — check `git rev-parse --is-inside-work-tree`
  and `git check-ignore -q .planning`. Neither is fatal: degrade to plain `mv`, **skip the
  commit entirely**, and say so in the report.
- **Merge or rebase in progress** (`.git/MERGE_HEAD`, `.git/rebase-merge/`, `.git/rebase-apply/`)
  — refuse. A pathspec-scoped commit is rejected mid-merge and you would fail *after* moving
  files.
- **Autopilot may be live** — if `<plan-dir>/autopilot/autopilot.log` was modified in the last
  10 minutes, or `pgrep -f autopilot.sh` matches, warn and require confirmation (see Rules).
- **`<plan-dir>/sessions/` already exists** — stop rather than silently merging the flat logs
  into a directory the roadmap already owns.
- **Ignored files inside the plan dir** — `git status --porcelain --ignored -- <plan-dir>`.
  These become untracked at the archive path and cannot be recovered by git if lost; see the
  hazard note in step 5. Not a refusal, but it must appear in the manifest and the report.
- **Destination already exists** — a re-created slug. Mirror the `wrapup` skill's convention:
  `test -e`, then append `-2`, `-3`, … and re-check until the name is free.

Then count the tracker rows — `grep -Ec '^\|.*(⬜|🟡)'`, `'^\|.*✅'`, `'^\|.*⛔'`. If any
⬜/🟡/⛔ rows remain and `force` is **not** in `$ARGUMENTS`, ask with `AskUserQuestion`:
*Archive anyway* · *Cancel* · *Show the pending rows first*. Treat ⛔ no more harshly than ⬜
— an abandoned roadmap is exactly the thing someone most wants to archive. Archiving an
incomplete roadmap is allowed; it just gains an `## Unfinished at archive time` section in
the digest.

### Batch mode: several roadmaps in one run

- **The repo-wide guards run once:** not a git repo or `.planning` gitignored; a merge or
  rebase in progress; and the `pgrep` half of the autopilot guard.
- **The per-roadmap guards run for each roadmap:** the plan dir's name; its
  `autopilot/autopilot.log`; its `sessions/`; its ignored files; its destination (two
  roadmaps never resolve to the same one); and its tracker rows. `force` covers them all;
  without it, ask about the incomplete ones in one question.
- **Any guard that trips stops the whole batch before anything moves.** Never drop the
  roadmap that tripped and archive the rest: report it, and let the user run again without
  it.
- **Run all the guards for all the roadmaps first,** then do each step below for the whole
  batch: one attribution, one manifest and one question (steps 2–3), every roadmap's digest
  material (step 4), every move (step 5), one set of steps after the move (step 6), and one
  commit (step 7), with a `DIGEST.md` for each roadmap.

## 2. Attribute the session logs

Session summaries live flat in `.planning/sessions/YYYY-MM-DD-<slug>.md` and, for older
logs, carry no roadmap field. Classify every one of them into four tiers:

| Tier | Signal | Default |
|---|---|---|
| **Excluded** | a `**Roadmap:**` header field naming a **different** plan dir, **or**, in a log without that field, a `## Changes` section that names another roadmap's plan dir and not this one | never move — check this **first** |
| **Certain** | a `**Roadmap:**` header field naming this plan dir, **or** `.planning/<slug>/` inside the log's `## Changes` section | move |
| **Likely** | `.planning/<slug>/` anywhere else in the file, **or** the filename's `YYYY-MM-DD` prefix falls inside the roadmap's git date window | offer |
| **Shared** | no `**Roadmap:**` header field, and names this slug **and** another `.planning/<other>/` that is still live (in batch mode: that is live and not in this batch) | **leave in place**, and say why |

When testing for "another roadmap's plan dir", only count paths that are actual plan dirs —
**ignore `.planning/sessions/` and `.planning/archive/`**. Every log lists its own summary
file under `.planning/sessions/`, so counting that as a rival roadmap would exclude almost
everything.

**Check Excluded first.** The `**Roadmap:**` field is authoritative in *both* directions: a
log that declares a different roadmap is not yours, however well its date fits. Without this
rule the git date window — which by design matches on filename alone — drags in every
concurrent log from every other roadmap active in the same fortnight. Tested against a real
repo, that was its single largest false-positive source.

The field outranks **Shared** too: a log that declares this roadmap is **Certain**, whatever
other live roadmap it also names. Only a log with no field can be Shared, and then Shared
outranks the two weaker signals, the paths in `## Changes` and the date window. So the order
is: the field; Excluded; Shared; Certain by `## Changes`; Likely.

In batch mode each log goes to one roadmap. A log with no field that fits several of them
goes to the one whose plan dir its `## Changes` section names first, else the one it names
first anywhere; the manifest lists it once, and says which others it fits.

Scope the Certain check to the `## Changes` section — `awk '/^## Changes/{f=1;next} f&&/^## /{exit} f'` —
not the whole file. A slug named in a *Resumption Context* or *Suggested opening prompt*
block is a mention, not a change, and whole-file grep turns those into false positives. Use
that section-safe form, **not** `awk '/^## Changes/,/^## [A-Z]/'` — `## Changes` matches the
end pattern too, so the range collapses to the heading line and silently matches nothing.

**Do not anchor the `**Roadmap:**` match to the start of a line.** Logs in the wild run it
inline after `**Date:**` with a `·` separator. Search the file's first ~6 lines for
`\*\*Roadmap:\*\*` anywhere on the line and capture the path that follows, tolerating a
trailing slash.

Get the date window from git, which is the only signal that finds `/wrapup`- and
`/handoff`-produced logs (they have no reason to name a tracker path, so grep never sees
them):

```bash
git log --format=%ad --date=short --reverse -- <plan-dir> | head -1   # first touch
git log --format=%ad --date=short         -- <plan-dir> | head -1     # last touch
```

Keep the **trailing slash** in `.planning/<slug>/` — it is the only thing stopping slug
`auth` from matching `.planning/auth-v2/`. Do not drop it.

A `/roadmap`-creation log — the summary of the commit that first wrote `PLAN.md` — belongs
to the roadmap's history. Archive it; it is not a false positive.

## 3. Confirm the manifest

`AskUserQuestion` cannot express "move 14 of these 17", so do not try. **Print** the manifest
first, as three labelled numbered buckets (Certain, Likely, and left in place: Shared), each
line `N. 2026-08-13-foo.md — <first line of its ## Summary, truncated>`, followed by the
plan-dir move and its resolved destination. In batch mode, print a section like that for each
roadmap, numbered straight through. After the last roadmap come **the live paths** (below),
numbered on from there.

Then ask **one** question — *Certain only* (default) · *Certain + Likely* · *Plan dir only,
no logs* · *Let me adjust the list*. The last option hands control back as free text ("drop
3 and 7, add 12, leave 31"), which you apply and re-print. Each of the other answers accepts
the live paths' proposed actions as printed.

**Headless** (no AskUserQuestion, as in `claude -p` or under autopilot): nobody can confirm, so
nothing moves. Print the manifest, with any guard that wants a confirmation above it, then say
that nothing was moved and give the command to run interactively, and stop. Never take a default
answer. A roadmap session that gets here marks its row ⛔ `Needs decision: confirm the archive
manifest — <the four answers>`. The one exception is `answer=certain`, typed in `$ARGUMENTS`: it
answers *Certain only*, the live paths' actions included, and the run goes on. It answers nothing
else: a guard that wants a confirmation, or incomplete rows without `force`, still stops it as above.

### The live paths into the old places

The move breaks every path that points into a plan dir. Find them now, so that they are in
the manifest. For each roadmap, exclude **every** moving plan dir and the archive:

```bash
git grep -n -I --untracked -F '.planning/<slug>' -- . ':(exclude).planning/archive' ':(exclude).planning/<slug>'
git grep -n -I --untracked -E "['\"\`]\.planning['\"\`] *, *['\"\`]<slug>['\"\`]" -- . ':(exclude).planning/archive' ':(exclude).planning/<slug>'
```

The second finds a path that a script builds from segments. With Node, also run
`node "${CLAUDE_PLUGIN_ROOT}/scripts/check-paths.mjs" --old <plan-dir>` (one `--old` for each
roadmap), which finds segments split over lines; the manifest takes what either finds. Use
the real plan dir and archive where they are not under `.planning/`.

Then drop from the list:
- a hit where the name goes on (slug `auth` matching `.planning/auth-v2/`);
- any path **inside** an archived roadmap: the archive is never edited;
- a log that moves with its roadmap, and `.planning/DECISIONS.md`, which step 6 writes again.

Print the rest in four groups — docs, code, config, and the logs that stay — each line
`N. <file>:<line> — <fix | leave: reason>`:
- **fix:** it names a file or a folder that moves. This is the default in every group. A
  `.gitignore` rule anchored at the old place is listed under config and re-anchored, which is
  the offer step 5 makes: confirming the manifest accepts it.
- **leave, with the reason:** it names the old place as a scope or as history, not a file that
  moved ("this check never scanned `.planning/<slug>/`").

Run `git status --porcelain -- <file>` on each file to be fixed, and mark the ones that are
already modified or untracked: they are fixed, but left out of the commit.

Not a git repo: skip this search, and say so.

Because the manifest prints before anything moves, a wrong answer costs a re-run, not data.

## 4. Gather the digest material — before moving anything

Do this while the original paths are still valid, so a cancellation leaves the tree
untouched. **Never `Read` a session log.** Extract sections with `awk`/`grep` via Bash so
only the extract enters context:

| DIGEST section | Source | Extraction |
|---|---|---|
| Status blockquote | tracker counts | the `grep -Ec` counts from step 1 |
| `## What was built` | `PLAN.md` §1 Context + its status blockquote | `awk '/^## 1\./,/^## 2\./'` |
| `## Key decisions` | `PLAN.md` §3 + each log's `## Decisions & Rationale` | `awk '/^## 3\./,/^## 4\./'` · `awk '/^## Decisions/,/^## Remaining/'` |
| `## Gate results` | `TRACKER.md` table rows | `grep -E '^\|'` — the status board is already a compact table |
| `## Deviations from PLAN.md` | `TRACKER.md` `## Session log` | `awk '/^## Session log/,0'` — that section exists *for* deviations |
| `## Final file map` | union of `## Changes` bullets across the logs | `awk '/^## Changes/{f=1;next} f&&/^## /{exit} f' \| grep '^- ' \| sort -u` — the same section-safe form as step 2 (`## Decisions & Rationale` is optional, so a `/start/,/end/` range would run to EOF when it's absent) |
| `## Unfinished at archive time` | the pending/blocked rows verbatim | only when incomplete |
| `## Where everything went` | the move manifest + commit hash | computed in steps 5–7 |

Two things worth getting right:

- **Derive the file map from the logs, not `PLAN.md` §6.** §6 is the *plan*, and it drifts;
  the union of `## Changes` is what actually happened. Cross-check the two and **record the
  drift** — "PLAN.md §6 listed `x.ts`; no session log touched it" is one of the most useful
  lines a digest can carry.
- **Autopilot artefacts are metadata, never content.** Never read `autopilot.log` or
  the `run-*.json` result files (named `run-<launch>-<n>.json` since v1.6.0). Emit one line — `Autopilot: N runs — log at autopilot/autopilot.log` — from
  `ls <plan-dir>/autopilot/run-*.json 2>/dev/null | wc -l`.

**Bound the work:** `wc -c` the concatenated extracts. Under ~60 KB, synthesise directly. Over
it (or more than 20 session logs), fan out to `Agent` in batches of ~10 logs, each returning
at most 15 lines, and stitch the returns — the same pattern `/roadmap` uses for its Explore
agents. Keep the common path deterministic and agent-free.

## 5. Move everything

```bash
mkdir -p <archive>                          # the PARENT only — see the warning below
git mv <plan-dir> <archive>/<slug>
mkdir -p <archive>/<slug>/sessions          # only AFTER the plan dir has landed
git mv <log1> <log2> … <archive>/<slug>/sessions/
```

> **Create the parent, never the destination.** `mkdir -p <archive>/<slug>/sessions` before
> the `git mv` makes `<archive>/<slug>` already exist, so `mv` moves the source *inside* it
> and you get `.planning/archive/<slug>/<slug>/`. Make `<archive>` only, move, then make
> `sessions/`.

### Ignored files inside the plan dir are a one-way hazard

Check this **before** moving, with `git status --porcelain --ignored -- <plan-dir>`, and
report what you find.

`.gitignore` rules are usually **path-anchored** — a real roadmap carries rules like
`/.planning/<slug>/art/*/*.webp` or `/.planning/<slug>/concepts/*`. Once the directory moves
to `.planning/archive/<slug>/`, those patterns **no longer match**: the files stop being
ignored and surface as untracked (`??`) at the new path.

Two consequences, both sharp:

- **Do not stage them.** They were excluded deliberately — generated candidates, scratch,
  large binaries. Report them; let the user decide.
- **The move is not revertible for them.** `git reset --hard` restores tracked files only, so
  a "just undo it" that deletes the archive directory destroys every ignored file inside it
  **permanently** — git never had a copy. If the user wants the archive undone, reverse it
  with `git mv` back to the original path; **never `rm -rf` an archive directory**, and
  never suggest that as a cleanup.

If the plan dir contains ignored files, say so in the report and offer to append the
equivalent rules for the new path to `.gitignore` so they stay excluded after the move (the
manifest already did, when the rule is anchored at the old place; step 6 writes it).

- **Move the plan dir wholesale** — one `git mv` on the directory, never file by file. Real
  roadmap dirs grow `art/`, `concepts/`, `DESIGN-BRIEF.md`; enumerating contents silently
  drops them.
- On any non-zero exit (the dir is untracked, `.planning` is ignored, not a repo), fall back
  to plain `mv` for that path and note it.
- Then run `git status --porcelain -- .planning` and **verify the result against the
  manifest** before committing.
- Report untracked files that rode along with the directory rename, but **do not stage
  them** — `art/` may hold large binaries, and auto-staging them is a surprise commit.

## 6. After the move

In batch mode, run this once, for all the roadmaps. The scripts need Node and git; when one
is missing, skip what needs it, **say what was skipped**, and carry on — nothing here undoes
the move or blocks the commit.

1. **Fix the listed paths** with Edit, exactly as the manifest says: the new place in the same
   form (`.planning/archive/<slug>/…`; from segments, `'.planning', 'archive', '<slug>'`; the
   resolved name when the destination took a suffix). Fix the path, and change nothing else on
   the line; in a session log, open only that line. Never edit a file under `<archive>/`.
2. **Write the register again** when `.planning/DECISIONS.md` exists: the moves changed its
   source paths. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/decisions.mjs"`; if it refuses
   (exit 1), report its findings and leave the register as it is. With no register, say the
   step was skipped. **Skip it when `.planning` is gitignored:** the script reads what git
   lists, so it would write an empty register.
3. **Check the old places:**
   `node "${CLAUDE_PLUGIN_ROOT}/scripts/check-paths.mjs" --old .planning/<slug>` (one `--old` for
   each roadmap), with the manifest's *leave* lines in a temporary `--except` file, as its
   `--help` gives the form. A hit the manifest said to fix is an unfinished fix: finish it. A
   hit the manifest never listed is reported, not fixed: nobody confirmed it.
4. **The budget line:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/measure.mjs" --brief`, kept for the
   report. Its exit code 1 means due or needed, not a failure.
5. **The `/tidy-up` candidates** (report only; edit nothing): the story lines that name an
   archived roadmap, by slug or by title. They are the `file:line` entries of `stories.lines` in
   `measure.mjs --json`, read through a script; keep the lines that name one.
6. **The release heading**, only when `.claude/rules/record.md` exists: run
   `node "${CLAUDE_PLUGIN_ROOT}/scripts/record.mjs" --release "<title>" --date <date +%F>`, the title being
   the moved `PLAN.md`'s first heading without its `# ` (in batch mode, the titles joined by ` · `). It
   turns `## Unreleased` into `## <YYYY-MM-DD> — <title>`, under a new empty `## Unreleased`.

## 7. Write DIGEST.md and commit

Write `<archive>/<slug>/DIGEST.md`, opening with a one-line status blockquote that mirrors
`PLAN.md`'s:

```markdown
> **Archived:** YYYY-MM-DD · **Sessions:** N/M ✅ · **Outcome:** <one line>
```

Get `YYYY-MM-DD` from `date +%F` via Bash — **do not guess it**. That blockquote is
deliberately the first line of every digest, so `head -3 .planning/archive/*/DIGEST.md` acts
as an index of the whole archive that can never go stale. Then the sections from step 4,
ending with `## Where everything went` — the move manifest, and the note that `git log
--follow <path>` recovers a moved file's history and that reversing the archive is a `git mv`
back.

Commit with an **explicit pathspec**:

```bash
git add -- <archive>/<slug>/DIGEST.md          # new: a pathspec commit skips a file git doesn't know
git commit -m "<message in the repo's convention>" -- <old-plan-dir> <archive>/<slug> <each moved log path> \
  <each fixed file> .planning/DECISIONS.md .planning/decision-links.json CHANGELOG.md .gitignore
```

- **The second line is what step 6 changed.** List each fixed file by name, and the register,
  the links file, `CHANGELOG.md` and `.gitignore` only when this run changed them and git tracks them: a path
  git doesn't know fails the whole commit. A file the manifest marked as already modified stays
  out, because the commit would sweep up work that isn't this run's; the report names it.
- **In batch mode, one commit** carries the old dir, the archive dir, the logs and the digest of
  every roadmap.

- The pathspec **must include the old paths**, or the staged deletions go unrecorded and you
  commit an archive copy while the original stays put — the worst possible outcome.
- Enumerate the exact moved log filenames. Do **not** pass `.planning/sessions` as a
  directory pathspec; it would sweep in an unrelated summary someone just wrote.
- A pathspec-scoped commit leaves any unrelated staged work staged and uncommitted.
- Derive the message style from `git log --oneline -5`, the way the sibling skills do — never
  hardcode a prefix.
- Skip the commit entirely if `.planning` is gitignored or this is not a git repo, and say so.

## 8. Report

Print to the user, for each roadmap where it differs:

- The destination path.
- Sessions archived, session logs moved, and any logs **left behind** with the reason.
- The commit short hash (or why no commit was made).
- Any untracked files that rode along unstaged.
- If the roadmap was incomplete, the unfinished-sessions warning and where it is recorded.
- The live paths fixed and left (with each reason), any fixed file left out of the commit, and
  any hit the check found that the manifest never listed.
- The register written again, or that the step was skipped and why.
- The release heading `record.mjs` wrote, or why not (no record rule, or nothing to release).
- The `/tidy-up` candidates, as `file:line`, when there are any.
- The budget line, as `measure.mjs --brief` printed it (or that it was skipped). It is a
  statement; never turn it into a question.

## Rules

- **Never create `.planning/archive/TRACKER.md`.** The whole design rests on
  `.planning/archive/` not matching `.planning/*/TRACKER.md`; a tracker at that path would
  make the archive dir look like a live roadmap to `/session`, `/autopilot` and
  `autopilot.sh` simultaneously.
- **Move the plan directory wholesale, never enumerate its contents** — roadmap dirs carry
  non-canonical files that a file-by-file move drops.
- **Print the manifest before moving anything.** The user confirms once, against a complete
  list; a wrong answer must cost a re-run, not data.
- **Grep is a candidate generator, not an oracle.** `/wrapup` logs never name the tracker —
  the git date window is the only signal that finds them.
- **Leave shared logs in place.** A log with no `**Roadmap:**` field that also references
  another live roadmap (one not in this batch) stays in `.planning/sessions/`; say so rather
  than moving it. A log that declares its roadmap is that roadmap's, and is never shared.
- **A batch is all or nothing.** Any guard that trips, for any roadmap, stops it before
  anything moves.
- **Fix only what the manifest listed,** and never a file under the archive.
- **Scope the commit with pathspecs** covering both the old and new paths. Never `git add -A`,
  and never sweep up unrelated work.
- **Never archive while autopilot is running.** `autopilot.sh` runs without `set -e`, so a
  vanished `TRACKER.md` leaves its counters empty instead of stopping it: the session in
  flight finishes against a plan dir that has moved out from under it, and the loop only
  halts afterwards — on its environment-failure brake (exit 3), behind a screen of shell
  errors. (Since v1.6.0 it can no longer spawn *new* sessions against the gone dir, because
  the run file has nowhere to land — but the in-flight session's work is still stranded.)
- **Never `rm -rf` an archive path.** Path-anchored `.gitignore` rules stop matching after
  the move, so deliberately-ignored files (generated art, scratch, binaries) sit untracked
  inside the archive dir and `git reset --hard` cannot bring them back. Reverse a move with
  `git mv`, never with a recursive delete.
- **Archiving is one-way by design.** There is no restore flag — `DIGEST.md`'s "Where
  everything went" section is the reversal instruction.
