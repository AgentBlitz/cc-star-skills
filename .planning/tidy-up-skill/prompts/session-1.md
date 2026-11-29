---
model: opus
effort: high
rationale: "the first session of the subsystem: every later test stands on the fixture it designs"
---
Paste everything below into a fresh Claude Code session in the `cc-star-skills` repo (`/Users/kstar/_PRJ/cc-star-skills`). It has a runtime profile in the frontmatter above — set it first with `/model opus` and `/effort high` (autopilot applies it automatically).

---

# tidy-up-skill roadmap — Session 1 of 9: The harness and the fixture

> Prefer **`/planning:session .planning/tidy-up-skill`**. It reads this file and handles the context, gate, tracker, commit and hand-off steps. Everything below is what it (or you) must do.

**Decisions this session applies:** D5, D21, D22, R1, R2.
**Standing rules:** PLAN §4 › Standing rules. Read them first; this prompt does not repeat them.

## Read first
1. `.planning/tidy-up-skill/PLAN.md`:
   - §4, all of it;
   - §3: D5, D21, D22, R1 and R2;
   - §1.2: "The traps" (what the fixture must plant);
   - §5 Session 1.
2. `.planning/tidy-up-skill/TRACKER.md`: confirm that no row is ⛔ and row 1 is ⬜, then mark row 1 🟡.
3. `.planning/tidy-up-skill/sources/reference-tidy-up.md` §3 (the traps) and §5 (the parser's quirks). Read them to learn *which*
   quirks and traps the fixture plants. Never take its content from them.
4. `.planning/tidy-up-skill/sources/test-patterns.md` §1, §2 and §7.
5. The code to model on:
   - `plugins/user-guides/test/stage.mjs`;
   - `plugins/audit/test/genericity.mjs` and `genericity.test.mjs`;
   - `plugins/audit/package.json`.
6. `.planning/tidy-up-skill/sources/deny.txt`: its header comment and the tier markers only. Its terms are what the check must
   never print.

## Objective
Give `planning` a test harness, a genericity check that fails when its list is missing, and a fixture builder that makes a bloated
project. Every later session then has something to prove itself on.

## Do
1. **Ignore first:** add `plugins/planning/test/.out/` to `.gitignore`, under the `# planning plugin` comment.
2. **`plugins/planning/package.json`,** dev-only:
   - `name: planning-dev`, `private`, `type: module`, `engines` Node ≥ 20;
   - scripts `test` (`node --test --test-concurrency=1 "test/*.test.mjs"`) and `genericity` (`node test/genericity.mjs`);
   - no dependencies, so no lockfile.
3. **`test/genericity.mjs`** and **`test/genericity.test.mjs`,** adapted from audit's (D22):
   - the list at `.planning/tidy-up-skill/sources/deny.txt`, or at `.planning/archive/tidy-up-skill/sources/deny.txt` once
     archived;
   - its two tiers: `[everywhere]` over `plugins/planning` and over lines added under `.planning/`; `[plugins]` over the plugin
     only;
   - `re:` lines, read as regular expressions;
   - `--require-deny`, which exits 2 when the list is missing;
   - `--added`, over all of `.planning/` (the sessions' logs included);
   - the host rule, as in audit's, with `api.anthropic.com` allowed for `scripts/autopilot.sh`;
   - tests for each, with a temp deny list, never the real list's terms.
4. **`test/fixture.mjs`** (D21), modelled on `stage.mjs`:
   - a fixed git identity and dates, `GIT_CONFIG_NOSYSTEM`, and a refusal of a folder that isn't empty;
   - `build({ size: 'small' | 'large', dir })`, both importable and a CLI (`--size`, `--dir`);
   - a git repo with several commits, in which the root grows.

   What it holds, all of it invented content:
   - **The root `CLAUDE.md`,** about 350 lines (small) or 900 (large):
     - rules for four or five areas;
     - story lines ("from session N …");
     - a stale-looking clause that is the only statement of a rule still in force;
     - rules whose sentences belong to different areas;
     - rules a check or test already enforces;
     - a bold label ending in a colon;
     - an `@` import;
     - a prose rule forbidding the canary folder.
   - **`.planning/`:**
     - three finished roadmaps and one live one;
     - decision rows in all three shapes: table rows numbered across, table rows restarting at D1, and bold bullets restarting;
     - every D12 quirk: a `|` inside backticks, a three-column table, `<br>`, bold titles, a "(…)" prefix, a padded number, a
       legacy number repeated across roadmaps, a bold bullet naming a decision outside §3, and `S-D1`, `SP1` and `C` rows;
     - a `QUESTIONS.md` (large only);
     - session logs with `**Roadmap:**` fields, one of which names a finished roadmap while it mentions the live one;
     - prompts whose "Read first" lists repeat the standing rules.
   - **Live paths and the rest:**
     - live paths into a finished roadmap: from a doc, from a code comment, from a code constant built from segments
       (`path.join('.planning', '<slug>', …)`), and from `.gitignore`;
     - a lockfile and a standing-check script;
     - an ignored canary folder, made unreadable;
     - large only: a component only the tests still use, and a rules file whose frontmatter doesn't parse.
   - **`truth.json`:**
     - each rule's first words and its right place (root, area, pointer or drop, and any split);
     - the stories;
     - the rows by shape;
     - the backticked names;
     - the logs by roadmap;
     - the live paths, and which to fix and which to leave;
     - the expected verdict.
5. **`test/fixture.test.mjs`:**
   - both sizes build, and their files match `truth.json`;
   - the root sizes are as above;
   - the canary is ignored, and never committed;
   - the genericity check is clean over the built text.

## Boundaries
- No scripts under `scripts/` or `skills/`, and no skill text.
- Nothing from the reference or from `sources/`: the fixture's content is invented, and the deny list gates it (D21, D22).
- The fixture is built in a temp folder and never committed; only its builder is.

## Verification gate
- The standing gate (PLAN §4): `npm test` in `plugins/planning`, both genericity runs with `--require-deny`, and
  `claude plugin validate plugins/planning`.
- `git ls-files .planning/tidy-up-skill/sources` prints nothing, and `git check-ignore -q` passes for `sources/` and for
  `plugins/planning/test/.out/`.
- `node plugins/planning/test/genericity.mjs --require-deny` exits 2 with the list moved aside, and passes with it back.

## Finish
1. **Gate:** run every check above for real. If any fails:
   - set row 1 in `TRACKER.md` to ⛔ with a one-line blocker;
   - write the session summary;
   - commit;
   - **stop**.
2. **Record:**
   - Write the session summary to `.planning/sessions/<date>-<slug>.md`, in the `wrapup` skill's format, with
     `**Roadmap:** \`.planning/tidy-up-skill\`` and the `Runtime:` it ran at.
   - In `TRACKER.md`: set row 1 to ✅; fill in Key artifacts, Verification, and Notes (what S2 must know about the fixture's
     rows and `truth.json`); append a session-log entry with its `Runtime:` line.
   - Make one commit: `SKILLZ-01: Add the planning test harness, genericity check and fixture (tidy-up-skill S1)`.
3. **Hand off:** print the kickoff prompt from `.planning/tidy-up-skill/prompts/session-2.md` as a copy-pasteable blockquote,
   without its frontmatter, and note its profile (`/model opus`, `/effort medium`).
