# Session: The planning test harness, genericity check and fixture

**Date:** 2026-11-29
**Branch:** main
**Roadmap:** `.planning/tidy-up-skill`

## Summary

Session 1 of the tidy-up-skill roadmap. `planning` now has a dev-only test harness (`npm test`), a genericity check with two tiers
that fails when its deny list is missing (`--require-deny`), and a fixture builder. The builder makes an invented, bloated project
("Plotbook", a community-garden plot-booking app) as a git repo of five commits in which the root `CLAUDE.md` grows: 85 to 353
lines (small) and 164 to 902 lines (large). Beside the project it writes a `truth.json` that later sessions score against. The
gate passed: 44 of 44 tests, both genericity runs clean with `--require-deny`, `claude plugin validate` passed, `sources/` is
untracked and ignored, `test/.out/` is ignored, and `--require-deny` exits 2 with the list moved aside and 0 with it back.
Runtime: opus (claude-opus-5-5), run interactively with `/planning:session`; the profile asked for opus / high.

## Changes

- `.gitignore`: `plugins/planning/test/.out/` under the planning comment, which now says "test output" too.
- `plugins/planning/package.json` (new): `planning-dev`, private, `type: module`, Node ≥ 20, scripts `test` and `genericity`,
  no dependencies and no lockfile.
- `plugins/planning/test/genericity.mjs` (new): adapted from audit's checker (D22).
  - It finds the list at `.planning/tidy-up-skill/sources/deny.txt`, then at the archived place.
  - The `[everywhere]` tier applies over the plugin and over `.planning/`; `[plugins]` over the plugin only. `re:` lines are
    regular expressions.
  - `--require-deny`; `--added` over all of `.planning/`; and `api.anthropic.com` allowed in `scripts/autopilot.sh` only.
  - It never prints a term or a pattern.
- `plugins/planning/test/genericity.test.mjs` (new): 13 tests, on a temp deny list of made-up terms.
- `plugins/planning/test/fixture.mjs` (new): `build({ size, dir })` and a CLI (`--size`, `--dir`, `--help`), modelled on
  user-guides' `stage.mjs`. It sets a fixed git identity and dates, `GIT_CONFIG_NOSYSTEM` and `GIT_CONFIG_GLOBAL=/dev/null`, and
  refuses a folder that isn't empty.
- `plugins/planning/test/fixture.test.mjs` (new): 31 tests over both sizes against their `truth.json`. They also check that the
  build is deterministic, that `--help` covers every truth key, and that the CLI refuses what it should.
- `.planning/tidy-up-skill/PLAN.md` and `prompts/session-7.md`: S7 now opens Kam's second terminal in the fixture's `project/`,
  not in its build folder.
- `.planning/tidy-up-skill/TRACKER.md`: row 1 ✅, with notes for S2 and a session-log entry.

## Decisions & Rationale

- **The build's layout: `<dir>/project`, `<dir>/truth.json` and `<dir>/canary.txt`.** The truth sits beside the project, never
  in it, so a `/tidy-up` run in the project (S7) cannot read the answers. D21 didn't say where the truth goes.
- **The truth is worked out from the files as written,** not typed alongside them. That covers each rule's lines, its first words
  (the shortest prefix of six or more words found once), the story lines, the backticked names, the row lines and the live paths.
  The builder throws when a first-words string isn't unique, or when the story lines and the stories disagree.
- **Decision rows carry `text`, `title`, `prefix` and `quirks`, but no first words.** First words are `decisions.mjs`'s job in S2
  (D12), and fixing them here would make the fixture argue with that rule. `text` is the cell with `<br>` made a space, the "(…)"
  prefix removed and the bold marks dropped. A three-column row uses its second column.
- **Genericity: a file under `.planning/` given by path gets the `[everywhere]` tier only,** so a path run and `--added` agree on
  plans. Terms before the first tier marker count as `[everywhere]`. A folder argument is listed through its own repo's
  `git ls-files`, so the fixture, which is its own repo, can be scanned.
- **The allow-list takes `at` (a host, optionally with a path) and `files`.** The autopilot host is built from segments in the
  checker, so the checker doesn't name it itself.
- **No name spans two lines in the fixture's root,** so the counting trap (1,416 / 1,417 / 1,424) doesn't make the truth
  ambiguous. The tokenizer is S3's to fix (D20).
- **The fixture's app wires every module into `src/app.js` except the legacy importer.** So "a component only the tests still
  use" is true of that one component only, and not of every stub.

## Remaining Work

- Session 2: `decisions.mjs` and its tests, against the fixture's `rows`.
- For later sessions: in the fixture, `git status --porcelain --ignored` prints a warning for the unreadable `vault/` and doesn't
  list it. Use `git check-ignore`, or treat that warning as the expected ignored set. Remove a build with `chmod -R u+rwx` first
  (`cleanup()` does that).

## Resumption Context

Key files to review when picking this up:
- `plugins/planning/test/fixture.mjs` (run `node plugins/planning/test/fixture.mjs --help` for the truth's keys)
- `plugins/planning/test/genericity.mjs`
- `.planning/tidy-up-skill/TRACKER.md` (row 1's notes for S2)

Suggested opening prompt for next session:
> "Run `/planning:session .planning/tidy-up-skill` — Session 2, the register."
