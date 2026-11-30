---
model: opus
effort: high
rationale: "<one clause, from /calibrate-roadmap step 3>"
---
Paste everything below into a fresh Claude Code session in the `<repo>` repo. It has a runtime profile in the frontmatter above — set it first with `/model <model>` and `/effort <effort>` (autopilot applies it automatically).

---

# <slug> roadmap — Session <N> of <M>: The split, enforcement and re-pointing

> Prefer **`/planning:session .planning/<slug>`**. It reads this file and handles the context, gate, tracker, commit and
> hand-off steps. Everything below is what it (or you) must do.

**Decisions this session applies:** <D… and R… numbers>.
**Standing rules:** the root `CLAUDE.md`. This prompt does not repeat them.

## Read first
1. `.planning/<slug>/PLAN.md`: §4; §3: <the numbers above>; §5 Session <N>; §8, all of it (this session runs the map).
2. `.planning/<slug>/TRACKER.md`: confirm the previous row is ✅, and mark row <N> 🟡.
3. The `--help` of `move.mjs`, `nothing-lost.mjs` and `check-rules.mjs` (in `/tidy-up`'s `scripts/`), and of `measure.mjs`
   and `check-paths.mjs` (in the planning plugin's `scripts/`).
4. `/tidy-up`'s `reference/rule-map.md`, `reference/enforcement.md` and `reference/quiz.md`, and its `templates/root.md` and
   `templates/rules-file.md`.
5. The live prompts to re-point: `<.planning/<live slug>/prompts/session-<k>.md>`, … (this session edits them).

Read the old root only through `git show HEAD:CLAUDE.md`, at most 150 lines a call; `move.mjs` reads it itself.

## Objective
A root of 200 lines or fewer and one rules file per area, cut from the old root by the map in §8, with nothing lost; the
consented deny rules and copied checks; and every live prompt re-pointed. The project behaves the same before and after.

## Do
1. **The figures before,** at HEAD: `measure.mjs --json`, and the sorted ignored set, `git ls-files --others --ignored --exclude-standard --directory`.
2. **The skeletons** from the templates: the root's structural text, and each area's title, `paths:` and two scope lines.
3. **The cut:** `move.mjs --check` with §8 until it reports nothing, then `move.mjs`. Then only the targeted edits §8 names.
4. **The copied checks** (<D…>): `check-rules.mjs` and `decisions.mjs` into `<where the project keeps its checks>`, headers
   kept, both in the root's standing checks.
5. **Enforcement** (<D…>): the anchored deny rules, each proven by a probe both ways; <the ignore rule to narrow, if any>.
6. **Re-pointing:** every live prompt's "Read first" cites numbers, rules files and line ranges, and its standing rules are
   one line pointing at the root.
7. **The log:** the figures before and after, the drop list (appended by a script), and the quiz.

## Boundaries
- No rule is retyped: only structural text is new (<D…>).
- Code changes only in comments; the lockfiles are byte-identical; the ignored set is unchanged.
- Nothing under `.planning/archive/` changes.

## Verification gate
- `nothing-lost.mjs`, `check-rules.mjs`, `check-paths.mjs` (over the root, the rules files and the live prompts) and
  `decisions.mjs --check` pass, and a planted failure for each fails it (restored).
- The quiz: ten questions from the next session's own work, scored against the old root, all right in one round.
- The before-and-after comparison: every changed file is an instruction file, under `.planning/`, a path in a doc, a code
  comment, a consented settings change or a copied check; the ignored set is unchanged.
- The project's standing checks pass with the same counts as before, under the new deny rules.

## Finish
1. **Gate:** run every check above for real. If any fails: set row <N> to ⛔ with a one-line blocker, write the session
   summary, commit, and **stop**.
2. **Record:** the session summary in `/wrapup`'s format, with `**Roadmap:** \`.planning/<slug>\``, the figures, the drop
   list and the quiz; row <N> ✅ and a session-log entry in `TRACKER.md`; one commit.
3. **Hand off:** this is the last session. Declare the roadmap complete, print the budget line (`measure.mjs --brief`), and
   say that `/archive-roadmap` retires this roadmap, after which the register is written again.
