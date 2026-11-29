<!-- The tidy-up roadmap's PLAN.md §5 and §8. §1–§4, §6 and §7 are written as /roadmap step 3 says. Fill every <…>; keep
     one "retire it" session per component the user agreed to retire (none: delete that subsection and renumber). Remove
     this comment. -->

## 5. The <N> sessions

Recording comes before deleting, and the root moves last, once nothing else will edit it. Every session reads this plan's §4
and its own part of §5; its prompt cites the rest.

### Session 1: Retire <component>

**Objective.** Record what <component> answers, prove the code that replaces it gives the same answers, then delete it and
every path to it. The project behaves the same before and after.

**Do.**
1. Record <component>'s answers for every input the tests and the live code give it, in a committed file.
2. Switch every caller and test to the replacement, and prove both paths agree on the recorded answers.
3. Delete <component>, its tests and its wiring; reword the root's mentions of it only where the rule map's §8 says so.

**Boundaries.**
- No other behaviour changes; the root changes only for the mentions §8 names.
- Decisions <D… numbers> bind this session.

**Verification gate.**
- The project's standing checks pass with the same counts, less <component>'s own tests.
- `git grep -n '<component>'` finds only the mentions §8 keeps.

### Session 2: The register and the archive

**Objective.** A generated decision register, every finished roadmap archived in one commit, and no live path into an
archived place.

**Do.**
1. The register: `decisions.mjs`, the links file with every pair checked by hand, `--check` clean.
2. The archive: <the finished roadmaps>, through `/archive-roadmap`, in one run; then the register written again.
3. The root: point "Before you start" at the register, and add `decisions.mjs --check` to the standing checks. Touch nothing
   else in the root.

**Boundaries.**
- No `PLAN.md` is edited, and nothing under `.planning/archive/` changes except by the archive's own move.
- The links are checked pair by pair; none is inferred.

**Verification gate.**
- `decisions.mjs --check` passes, and a planted stale register fails it.
- `check-paths.mjs --old .planning/<slug>` is clean for every archived roadmap, against the exceptions in §8.
- The project's standing checks pass with the same counts.

### Session 3: The split, enforcement and re-pointing

**Objective.** A root of 200 lines or fewer and one rules file per area, cut from the old root by the rule map in §8, with
nothing lost; the consented deny rules and copied checks; and every live prompt re-pointed.

**Do.**
1. Take the figures at HEAD (`measure.mjs --json`) before anything changes.
2. Write the skeletons from `/tidy-up`'s templates, then cut the root with `move.mjs` and the map in §8; make only the
   targeted edits §8 names.
3. Copy in `check-rules.mjs` and `decisions.mjs`, with consent (D<n>), and add them to the standing checks.
4. The deny rules (D<n>), anchored, each proven by a probe.
5. Re-point every live prompt: "Read first" cites numbers, rules files and line ranges; its standing rules become one line
   pointing at the root.
6. Write the drop list and the figures into the session log.

**Boundaries.**
- No rule is retyped; only structural text is new.
- No code changes but comments; the lockfiles are byte-identical; the ignored set is unchanged.

**Verification gate.**
- `nothing-lost.mjs`, `check-rules.mjs`, `check-paths.mjs` and `decisions.mjs --check` pass, and a planted failure for
  each fails it.
- The quiz: ten questions from the next session's work, all right in one round (`/tidy-up`'s `reference/quiz.md`).
- The project's standing checks pass with the same counts, under the new deny rules.

**Afterwards:** archive this roadmap with `/archive-roadmap`, and write the register again.

## 8. The rule map

Line ranges are as of `<commit>`, and will have moved by the time Session <N> runs: **every rule is found by its first
words**, never by its line range. The format is `move.mjs --help` (THE RULE MAP). Every rule loses its story but keeps its
D, R and Q numbers.

The places: `root`, <the areas, each with its globs>, and `drop`. Each `Also` item is one of the forms `move.mjs --help`
gives.

### <The old root's first section>

| Lines | First words | To | Also |
|---|---|---|---|
| <n> | <the rule's first six or more words, as written> | <root, an area, or drop> | <empty, or ;-separated items> |

### Exceptions for the path check

<One entry a line, in `check-paths.mjs --help`'s --except form, each with " — <reason>".>
