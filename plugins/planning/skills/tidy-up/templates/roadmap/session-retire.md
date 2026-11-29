---
model: opus
effort: medium
rationale: "<one clause, from /calibrate-roadmap step 3>"
---
Paste everything below into a fresh Claude Code session in the `<repo>` repo. It has a runtime profile in the frontmatter above — set it first with `/model <model>` and `/effort <effort>` (autopilot applies it automatically).

---

# <slug> roadmap — Session <N> of <M>: Retire <component>

> Prefer **`/planning:session .planning/<slug>`**. It reads this file and handles the context, gate, tracker, commit and
> hand-off steps. Everything below is what it (or you) must do.

**Decisions this session applies:** <D… and R… numbers>.
**Standing rules:** the root `CLAUDE.md` (<or: PLAN §4, when the project has no root>). This prompt does not repeat them.

## Read first
1. `.planning/<slug>/PLAN.md`: §4; §3: <the numbers above>; §5 Session <N>; §8, the rows that mention <component>.
2. `.planning/<slug>/TRACKER.md`: confirm the previous row is ✅, and mark row <N> 🟡.
3. <component>'s entry point and its tests: `<path>`, `<path>` (this session works on them, so whole files).
4. Its callers: `<path>:<lines>`, found with `git grep -n '<component>'`.
5. `.claude/rules/<area>.md`, before you edit anything under `<globs>`.

## Objective
Record what <component> answers, prove the code that replaces it gives the same answers, then delete it and every path to
it. The project behaves the same before and after.

## Do
1. Record <component>'s answers for every input its tests and its live callers give it, in `<path>`, committed.
2. Switch every caller and test to <the replacement>, and prove both paths agree on every recorded answer.
3. Delete <component>, its tests and its wiring. Reword the root's mentions of it only where §8 says so.

## Boundaries
- No other behaviour changes (<D…>).
- The root changes only for the mentions §8 names.

## Verification gate
- The project's standing checks pass with the same counts as before, less <component>'s own tests.
- `git grep -n '<component>'` finds only the mentions §8 keeps.

## Finish
1. **Gate:** run every check above for real. If any fails: set row <N> to ⛔ with a one-line blocker, write the session
   summary, commit, and **stop**.
2. **Record:** the session summary in `/wrapup`'s format, with `**Roadmap:** \`.planning/<slug>\``; row <N> ✅ and a
   session-log entry in `TRACKER.md`; one commit.
3. **Hand off:** print the kickoff prompt from `prompts/session-<N+1>.md` as a copy-pasteable blockquote, without its
   frontmatter, and note its profile.
