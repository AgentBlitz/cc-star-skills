# Session: tidy-up-skill S4 — the split tools

**Date:** 2026-11-29
**Branch:** main
**Roadmap:** `.planning/tidy-up-skill`
**Runtime:** `opus/high (autopilot attempt 1)`

## Summary

Session 4 of the tidy-up-skill roadmap added the four tools a split needs.
- `move.mjs` cuts an old root (read with `git show <rev>:<file>`) into a new root, rules files and a drop list, by a rule map
  whose format its `--help` defines (D8). It checks the map both ways before it writes anything.
- `check-rules.mjs` is the self-contained rules check that gets copied into projects (D10, R4).
- `nothing-lost.mjs` checks that every name and every rule survived the split, and prints the counts a log needs (D20).
- `check-paths.mjs` checks that every path and `path:line` resolves; with `--old`, it lists live paths into an old place,
  including paths built from segments.

`test/split-tools.test.mjs` turns the large fixture's truth into a rule map of 291 rows and runs `move.mjs` on it. The results:
- the new root is 22 lines, and the five rules files are 116 to 256 lines;
- `check-rules`, `nothing-lost` and `check-paths` all pass on the output;
- 463 names: 452 are in the new files, 11 are on the drop list, and none is missing. 361 first words are each in one place;
- every rule reassembles byte for byte from its kept text and its cut, split and taken parts;
- every planted failure the prompt lists is caught, and each passes again once restored.

The gate passed: 139/139 tests (34 new), both genericity runs clean with `--require-deny`, and validate passed.

## Changes

- `plugins/planning/skills/tidy-up/scripts/move.mjs`: new. It parses the old file's rules (top-level items with their
  continuation lines, or paragraphs) and the rule map (`| Lines | First words | To | Also |`). The Also items are
  `cut "…"`, `split at "…" → <area>`, `root takes "…"`, `pointer → …` and `drop (…)`. It lays every row onto the old file
  and fills the skeletons' slots. It writes nothing if it finds a problem.
- `plugins/planning/skills/tidy-up/scripts/check-rules.mjs`: new, self-contained, with a header naming planning 1.9.0. It
  checks the budgets (`.claude/budgets.json` when git lists it) and uses its own strict frontmatter parser. Its glob matcher
  expands braces and uses `path.matchesGlob`, or its own matcher on Node 20. It also checks each file's opening lines, and
  the labels under "From the other areas".
- `plugins/planning/skills/tidy-up/scripts/nothing-lost.mjs`: new. It sorts names into three buckets, using the tokenizer
  `measure.mjs` exports. It checks each row's first words and the first words of each part, and prints the before and after
  figures.
- `plugins/planning/scripts/check-paths.mjs`: new. It has a default mode (paths and `path:line`) and `--old <prefix>`
  (written out, or as consecutive quoted segments). `--except` takes a target, a `file`, or a `file:line`, each with an
  optional ` — reason`.
- `plugins/planning/test/split-tools.test.mjs`: new, 34 tests.
- `.planning/tidy-up-skill/TRACKER.md`: row 4 ✅, a session-log entry, and an open item for S5/S7.

## Decisions & Rationale

- **A pointer row.** The rule's text goes to the drop list, with the reason "enforced by <what>". Its place gets one
  generated line: `- **<name>.** <what> enforces this rule; its full text is on the drop list.` This shrinks what loads, and
  types no rule text.
- **Moved parts.** A part from `split at` or `root takes` sits under a generated `## From the other areas` heading, as
  `- **<rule name>** (from <place>): <old text>`. Here `<place>` is where the rest of the rule lives, and `check-rules`
  checks that it holds a rule of that name.
- **Where each edit ends.** A cut or a "root takes" runs to the sentence's end: `. `, `! ` or `? ` outside backticks, or the
  end of the line. When the sentence fills a whole sub-item line, the line goes with it. A split runs to the end of its line.
  An edit that would take a rule's whole first line is refused: give that rule the other To instead.
- **Skeleton slots.** `<!-- move: rules [slot] -->`, `<!-- move: other -->` and `<!-- move: dropped -->`. `To` may be
  `<place>#<slot>`, so a root template can keep a fixed order. A slot left empty is removed.
- **What counts as a rule.** The old file's intro paragraph and its `@` import are rules too, so the map must place them.
  The fixture's truth lists only the bullets, so the test adds two rows.
- **First words that overlap a part.** When a part's first words start inside the row's own first words, `nothing-lost`
  checks the row by the words before the part.
- **No path guessing.** `check-paths` skips a bare `name.ext` (too loose), except as a link target or `name.ext:N`. It
  resolves a path from the repo root or from the file's own folder, never from the folders above it.
- **Segments.** `--old` matches the parts of the prefix only as consecutive quoted arguments, so a path that was fixed to
  `path.join('.planning', 'archive', '<slug>', …)` is not flagged.
- **`check-rules.mjs` keeps its own copy of `readBudgets`.** S3's note asked it to import the one in `measure.mjs`. But D10
  copies it into projects, so it must stand alone. A test proves that the two readers agree on nine inputs.
- **`--except` instead of a `--later` flag.** §2.3 names `--except`. One file serves both modes: an entry excepts a finding
  by its target (a file a later session will make) or by its place.

## Remaining Work

- **S5:** `SKILL.md` and `reference/rule-map.md` should point at `move.mjs --help` for the map format, and not restate it
  (D11). `templates/root.md` and `rules-file.md` use the slots above.
- **S5 or S9:** `check-rules.mjs`'s header says 1.9.0 while `plugin.json` is still 1.8.0, and S9 must keep them equal.
  `decisions.mjs` has no version header yet (D10); S5 adds it when the skill copies the file in.
- **S5 or S7:** on this repo's own plan and prompts, `check-paths` reports 154 of 302 paths. Most are files a later session
  makes, paths in the reference project, or paths relative to the plan folder rather than `prompts/`. Re-pointing needs an
  except list, or prompts that write repo-root paths.

## Resumption Context

Key files to review when picking this up:
- `plugins/planning/skills/tidy-up/scripts/move.mjs` (its `--help` is the rule-map contract)
- `plugins/planning/skills/tidy-up/scripts/check-rules.mjs`
- `plugins/planning/test/split-tools.test.mjs`
- `.planning/tidy-up-skill/prompts/session-5.md`

Suggested opening prompt for next session:
> "/planning:session .planning/tidy-up-skill"
