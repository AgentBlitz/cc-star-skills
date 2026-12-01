---
model: opus
effort: medium
rationale: "<one clause, from /calibrate-roadmap step 3>"
---
Paste everything below into a fresh Claude Code session in the `<repo>` repo. It has a runtime profile in the frontmatter above — set it first with `/model <model>` and `/effort <effort>` (autopilot applies it automatically).

---

# <slug> roadmap — Session <N> of <M>: The register and the archive

> Prefer **`/planning:session .planning/<slug>`**. It reads this file and handles the context, gate, tracker, commit and
> hand-off steps. Everything below is what it (or you) must do.

**Decisions this session applies:** <D… and R… numbers>.
**Standing rules:** the root `CLAUDE.md` (<or: PLAN §4, when the project has no root>). This prompt does not repeat them.

## Read first
1. `.planning/<slug>/PLAN.md`: §4; §3: <the numbers above>; §5 Session <N>; §8 › Exceptions for the path check.
2. `.planning/<slug>/TRACKER.md`: confirm the previous row is ✅ (or that this is Session 1), and mark row <N> 🟡.
3. The `--help` of `decisions.mjs` and `check-paths.mjs` (in the planning plugin's `scripts/`), and `/tidy-up`'s
   `reference/register.md`.
4. `/archive-roadmap`'s `SKILL.md`: its guards and its manifest.
5. The root `CLAUDE.md`: its "Before you start" and its standing checks, `<lines>`.

## Objective
A generated decision register, every finished roadmap archived in one commit, and no live path into an archived place.

## Do
1. **The register:** `decisions.mjs --json` first; the links file, every candidate pair read in full and linked or not;
   `decisions.mjs`, then `--check`.
2. **The archive:** <the finished roadmaps> through `/archive-roadmap`, in one run, its manifest shown before anything moves.
   Headless, it prints the manifest and moves nothing: set row <N> to ⛔ with the `Needs decision:` its step 3 gives, write the
   session summary, commit, and **stop**.
   Then write the register again: the moves changed its source paths.
3. **The root:** point "Before you start" at the register, and add `decisions.mjs --check` to the standing checks. Touch
   nothing else in it.

## Boundaries
- No `PLAN.md` is edited, and nothing under `.planning/archive/` changes but by the archive's own move (<D…>).
- No link is inferred; each is checked pair by pair.

## Verification gate
- `decisions.mjs --check` passes, and a planted stale register fails it (restored).
- `check-paths.mjs --old .planning/<slug>` is clean for each archived roadmap, against §8's exceptions.
- The project's standing checks pass with the same counts as before.

## Finish
1. **Gate:** run every check above for real. If any fails: set row <N> to ⛔ with a one-line blocker, write the session
   summary, commit, and **stop**.
2. **Record:** the session summary in `/wrapup`'s format, with `**Roadmap:** \`.planning/<slug>\``, how many link pairs were
   checked and made, and the roadmaps archived; row <N> ✅ and a session-log entry in `TRACKER.md`; one commit, after the
   archive's own.
3. **Hand off:** print the kickoff prompt from `prompts/session-<N+1>.md` as a copy-pasteable blockquote, without its
   frontmatter, and note its profile.
