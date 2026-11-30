> **Archived:** 2026-11-30 · **Sessions:** 10/10 ✅ · **Outcome:** `audit` 1.0.0 released and tagged; `/audit:platform-audit` proven on a localhost fixture, in a rehearsal and in a trial in Kam's Chrome.

# Platform-audit roadmap — digest

## What was built

- A new plugin, **`audit`**, whose first skill is **`platform-audit`** (`/audit:platform-audit <url>`). It turns a method Kam used by hand on 13 Nov 2026 into a reusable skill: give it a URL, and it maps a web platform's screens, fields and features.
- It drives the user's signed-in Chrome through Claude in Chrome, read-only by default and slowly enough for the platform's rate limits. It also reads the platform's public JavaScript as text, for what the screens can't show.
- It writes `docs/<slug>-audit/<SLUG>-PLATFORM-AUDIT.md` and `appendix-ui-labels.md`.
- Planned 26 Nov 2026; all 10 sessions were done on 27 Nov 2026 (8, 9 and 10 by hand). The first audit of a real platform was left for after the roadmap.

## Key decisions

- **D1 to D8, the method:** Claude in Chrome only, in the user's own signed-in Chrome (D2); read-only by default, with the interview deciding how far it may go (D3); pacing and privacy rules (D4, D5); same-origin JavaScript downloads, capped, paced and never run; a refused download is never worked around (D6); a self-ignoring work folder a run resumes from (D7); Node built-ins only (D8).
- **D9:** the repo is public, so nothing in it may name the source platform. A genericity check enforces it, with its deny list kept git-ignored.
- **D17:** no paid runs. The evals were written and never run; Kam runs them later.
- **D18:** the in-page probe's cap is 12 KB, not 8 KB, and it stays one file. Splitting out `peek.js` was rejected.
- **D20:** S8's score gate passed on Kam's ruling, because the misses came from measurement, not coverage.
- **D21:** a sixth route status, 🚪 "public page, not opened (already signed in)". The walk never loads a signed-out page, because on some platforms that ends the session.
- **D22:** proving the in-page code fallback in Chrome moved to after 1.0.
- **From the sessions:** the bundle reader redacts in its core, so the in-page fallback redacts too; the downloader sends no cookies, and a 3xx counts as a stop; headless runs default only `folder` and `role`, never the five answers that decide what is done on the platform; Bash is allowed by pattern, so a `curl` around a refused download still asks; exports are pressed only when the interview allows downloads.

## Gate results

| # | Session | Result |
|---|---|---|
| 1 | Sources and skeleton | `npm test` 7/7; genericity clean; plugin validates |
| 2 | The bundle extractor | `npm test` 24/24; every `expected.json` matched |
| 3 | The fixture and the downloader | `npm test` 37/37; the inventory over the download gave exactly the 13 routes in `truth.json` |
| 4 | The in-page probe | `npm test` 53/53 at the 12 KB cap (blocked first on 8 KB) |
| 5 | Report tooling | `npm test` 75/75; all 9 planted defects caught |
| 6 | The skill text | `npm test` 87/87; plugin 0.9.0 |
| 7 | Evals, triggers and a rehearsal | `npm test` 102/102; rehearsal report clean in `check-audit`; evals not run (D17) |
| 8 | Trial run in Kam's Chrome | `check-audit` clean; scored routes 92.3% and items 84.1%, below threshold, passed on Kam's ruling (D20) |
| 9 | Review and fixes | Kam approved as-is; `npm test` 105/105 |
| 10 | Release 1.0.0 | `npm test` 105/105; tag `audit--v1.0.0` on `d759661`; pushed by Kam's choice |

## Deviations from PLAN.md

- **S1:** `--paths` and positional paths are both supported; the XML-namespace host allowance was dropped to match D9.
- **S2:** the inventory shape in §2.6 was refined while the parser was written.
- **S3:** `truth.json` grew past the §2.7 shape. GET links written as `href:"/api/export/…"` are not listed as endpoints, and that gap was left unfixed.
- **S4:** blocked on the 8 KB cap (probe 10,759 bytes); Kam chose 12 KB (D18). A Help link was added to the fixture, which had no external link.
- **S5:** `appendix.mjs` gained `--report`, and `check-audit --appendix` checks the appendix too.
- **S6:** `inventory.mjs join` was added, because the in-page fallback could not turn paged slices back into `inventory.json`.
- **S7:** the rehearsal ran in a stand-in page (the probe injected with `addScriptTag`, several opens in one call), so real pasting and pacing were left to S8. It exposed six problems, all fixed.
- **S8:** stopped under autopilot by design (D12), then run by hand (D19).
- **S9:** the scorer gained a loose heading match (trial items 84.1% → 100%). The trial report was left unchanged, so it still scores 92.3% on routes and fails `keys`; a scratchpad copy with 🚪 scores 100%/100%.
- **S10:** run by hand on opus, where the profile was sonnet/high.

## Final file map

From the session logs' `## Changes` sections (first lines of wrapped bullets).

- **Root:** `.gitignore` (4 lines), `README.md`, `.claude-plugin/marketplace.json` (the `audit` entry)
- **`plugins/audit/`:** `.claude-plugin/plugin.json`, `package.json`, `package-lock.json` (`playwright-core` dev dependency)
- **`plugins/audit/skills/platform-audit/`:** `SKILL.md`; `reference/` (`checking`, `code-inventory`, `ground-rules`, `interview`, `walking`, `writing`); `templates/` (`audit`, `progress`, `screen`); `scripts/` (`inventory-core.js`, `inventory.mjs`, `bundle.mjs`, `probe.js`, `appendix.mjs`, `check-audit.mjs`)
- **`plugins/audit/fixtures/partner-portal/`:** `server.mjs`, `truth.json`, `README.md`, `public/`
- **`plugins/audit/test/`:** 8 `*.test.mjs` files, `genericity.mjs`, `portal.mjs`, `score-report.mjs`, `bundles/` (8 styles), `samples/` (clean report and 9 defect copies)
- **`plugins/audit/evals/`:** 3 cases, `lib/scaffold.mjs`, `triggers/platform-audit.json`, `run.sh`
- **Outside the repo:** a throwaway trial folder (S8, S9)
- **Drift from PLAN.md §6:** none found. Every in-repo path the logs name falls under a §6 row, every row marked new or modified was touched, and no log touched the four plugins marked unchanged. Not checkable from the logs' first lines: the trial folder and §6's Sessions column.

## Where everything went

- `.planning/platform-audit/` → `.planning/archive/platform-audit/` (moved as one directory with `git mv`)
- 12 session logs, `.planning/sessions/` → `.planning/archive/platform-audit/sessions/`:
  - `2026-11-27-audit-bundle-extractor.md`
  - `2026-11-27-audit-sources-skeleton.md`
  - `2026-11-27-evals-and-rehearsal.md`
  - `2026-11-27-fixture-and-downloader.md`
  - `2026-11-27-in-page-probe.md`
  - `2026-11-27-probe-size-cap.md`
  - `2026-11-27-release-audit-1-0-0.md`
  - `2026-11-27-report-tooling.md`
  - `2026-11-27-skill-text.md`
  - `2026-11-27-trial-review-fixes.md`
  - `2026-11-27-trial-run-chrome.md`
  - `2026-11-27-trial-run-stop.md`
- Left in `.planning/sessions/`: no log of this roadmap.
- Live paths fixed: `.gitignore:21`, `plugins/audit/test/genericity.mjs:6` and `:30`. The `--added` scope (`:14`, `:31`, `:152`, `:194`, and the test name in `genericity.test.mjs`) still names the old folder on purpose (tidy-up D16); that test now makes the folder for itself and removes it.
- Ignored by git, so git has no copy: `sources/` (161 files, including the deny list) and `autopilot/` (7 runs, log at `autopilot/autopilot.log`). Their rules are `.gitignore:21` and `.planning/archive/*/autopilot/`.
- Archive commit: see `git log -- .planning/archive/platform-audit`.

`git log --follow <path>` recovers a moved file's history. To reverse the archive, `git mv` each path back (`sources/` and `autopilot/` move with a plain `mv`, and `.gitignore` goes back). Never `rm -rf` this directory: the ignored folders would be lost for good.
