# The decision register

## What it is for

Decision rows pile up in each roadmap's `PLAN.md` §3. With no index, a prompt that needs one decision sends a session through
whole sections of older plans, and nobody can say which rows still bind. The register gives every row one line: its number,
its first words, its status and its source `path:line`. A prompt then cites `D42`, and a session looks up one line.

It is two files:
- `.planning/DECISIONS.md`: **generated**, never edited by hand;
- `.planning/decision-links.json`: **kept by hand**: the links between rows (which replaces, replaces in part, amends or adds
  to which), and where the project-wide numbering starts.

**`decisions.mjs --help` defines both formats**, the row shapes it reads, and how numbers that restart across roadmaps are
indexed. Read it; never restate it.

## Creating it

1. `node $P/decisions.mjs --json` through a script: the rows by shape, the problems, and the next numbers. Fix nothing in a
   `PLAN.md`: a duplicate or a gap in an older plan is history, and the script indexes it.
2. Write `.planning/decision-links.json` with `about`, `kinds` and an empty `links` list. Give it the `sequence` start that
   `--json` reports, so the project-wide numbering starts after the highest number found.
3. **The links, pair by pair** (below).
4. `node $P/decisions.mjs` writes the register; `--check` then passes.
5. Point the root's "Before you start" at the register, and add `decisions.mjs --check` to the standing checks.
6. **After every archive, write it again:** the moves change the rows' source paths, and `--check` reports it stale.

## The links

**Links cannot be inferred.** Few rows say in words which row they replace, and some never name the other by number. So:
- Find the candidates: a row that names another number, a later row on the same topic (search the first words of each
  row's title), and every row a `Needs decision:` answer added.
- For each candidate pair, read **both** rows in full, and choose one kind, or none. A row "replaces" another only when the
  older one no longer binds at all; when part of it still binds, it is "replaces in part", and the older row stays in force.
- Write one link per pair, with a `note` saying why in a few words.
- Record in the log how many pairs were checked and how many links were made.

A wrong link is worse than a missing one: it marks a binding row as replaced.

## Old projects

- **No numbered rows:** there is nothing to index. Say so, and skip the register; `/roadmap` writes numbered rows from now
  on.
- **No git:** `decisions.mjs` reads only the paths it is given; list the `PLAN.md` files by hand.
- **No Node:** skip the register, and say so.
