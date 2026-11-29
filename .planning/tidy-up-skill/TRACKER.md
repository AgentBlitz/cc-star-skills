# tidy-up-skill — Tracker

> The last action of every session is to (1) confirm its verification gate passed, (2) update the row below, and (3) surface the next session's kickoff prompt. If a gate fails, mark the row ⛔, record the blocker here, and **stop** — do not start the next session. If you need a decision the plan doesn't settle and cannot ask for it, mark the row ⛔ with `Needs decision: <question — options>` and **stop**.

`PLAN.md` is authoritative.

> **By hand:** Sessions 7, 8 and 9. Under autopilot, each sets ⛔ `Needs decision: run Session N interactively …` at once (PLAN §4, D26).
>
> In the table below, the status emoji appear only in the Status column: autopilot counts any row containing one.

## Status board

| # | Session | Status | Key artifacts | Verification | Notes |
|---|---|---|---|---|---|
| 1 | The harness and the fixture | ⬜ | | | |
| 2 | The register | ⬜ | | | |
| 3 | The measure | ⬜ | | | |
| 4 | The split tools | ⬜ | | | |
| 5 | `/tidy-up` itself | ⬜ | | | |
| 6 | The hooks | ⬜ | | | |
| 7 | Trial: the fixture and this repo (by hand) | ⬜ | | | |
| 8 | The replay (by hand) | ⬜ | | | |
| 9 | Evals and release 1.9.0 (by hand) | ⬜ | | | |

Legend: ⬜ Not started · 🟡 In progress · ✅ Done · ⛔ Blocked

## Open items / blockers

- [ ] **Kam's time** for the by-hand Sessions 7, 8 and 9 (D26).
- [ ] **A second terminal** for S7's fixture runs and S8's replay, each started with `--plugin-dir` (PLAN §4).
- [ ] **The billed evals:** none until Kam says so, in Session 9 (D27).
- [ ] **The push:** Kam pushes `main` and the tag `planning--v1.9.0` to `origin` and `GITLAB` after Session 9.
- [ ] **Outside this roadmap:** user-guides' deny list was lost when that roadmap was archived, so `node plugins/user-guides/test/genericity.mjs` skips its deny-list rule. This is noted for Kam; it is not this roadmap's job.

## Review notes

(Sessions 7 and 8 record their findings here, in counts and kinds; quotes from the reference stay in `sources/`.)

## Session log

(none yet — Session 1 is next)
