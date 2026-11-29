---
model: opus
effort: high
rationale: "the judgment text (mapping, stale clauses, the quiz) is where the skill's quality lives, and the lint checks only its form"
---
Paste everything below into a fresh Claude Code session in the `cc-star-skills` repo (`/Users/kstar/_PRJ/cc-star-skills`). It has a runtime profile in the frontmatter above — set it first with `/model opus` and `/effort high` (autopilot applies it automatically).

---

# tidy-up-skill roadmap — Session 5 of 9: `/tidy-up` itself

> Prefer **`/planning:session .planning/tidy-up-skill`**. It reads this file and handles the context, gate, tracker, commit and hand-off steps. Everything below is what it (or you) must do.

**Decisions this session applies:** D1, D6, D7, D10, D13, D17, D18, D19, D23, D24.
**Standing rules:** PLAN §4 › Standing rules. Read them first; this prompt does not repeat them.

## Read first
1. `.planning/tidy-up-skill/PLAN.md`:
   - §4;
   - §3: D1, D6, D7, D10, D13, D17, D18, D19, D23 and D24;
   - §1.2, all of it (the skill carries it);
   - §2.1 and §2.4;
   - §5 Session 5.
2. `.planning/tidy-up-skill/TRACKER.md`: confirm row 4 is ✅, read its Notes, and mark row 5 🟡.
3. `.planning/tidy-up-skill/sources/reference-tidy-up.md`:
   - §1 (the method);
   - §3 (the traps);
   - §7 (the split tools, the quiz);
   - §8 (enforcement);
   - §9 (the tidy-up roadmap's shape and its prompts' "Read first" lists).

   Take the method from it, never its content.
4. `.planning/tidy-up-skill/sources/claude-code-facts.md`, for `reference/loading.md`.
5. The code to model on:
   - `plugins/audit/skills/platform-audit/SKILL.md` (its structure, and how it names its scripts);
   - `plugins/audit/test/skill-lint.test.mjs`.
6. The `--help` of every script: `decisions.mjs`, `measure.mjs`, `check-paths.mjs`, `check-rules.mjs`, `nothing-lost.mjs`,
   `move.mjs`.
7. `plugins/planning/skills/calibrate-roadmap/SKILL.md` steps 2–5 (the roadmap path rates sessions with them), and
   `plugins/planning/skills/archive-roadmap/SKILL.md` lines 31–55 (its guards; `/tidy-up` reuses the autopilot test).

## Objective
Write the skill: its `SKILL.md`, its reference files and templates, plus a skill-lint and a contract test that cover all eight
skills.

## Do
1. **`plugins/planning/skills/tidy-up/SKILL.md`:**
   - **Frontmatter:**
     - `name: tidy-up`;
     - a description that lists its triggers ("tidy up", "CLAUDE.md is too big", "slim the context", "/tidy-up") and what it is
       not for: archiving one roadmap is `/archive-roadmap`, and writing a first `CLAUDE.md` is `/init`;
     - `allowed-tools`: Read, Write, Edit, Glob, Grep, Bash, Agent and AskUserQuestion;
     - an `argument-hint`.
   - **The scripts,** named once, through `${CLAUDE_PLUGIN_ROOT}` (`scripts/` and `skills/tidy-up/scripts/`, D10).
   - **The flow** of PLAN §2.4, steps 0–5, each naming its reference file:
     - the in-session path's gates: nothing-lost, check-rules, check-paths, `decisions.mjs --check`, D18's comparison, and D19's
       quiz;
     - the roadmap path, from `templates/roadmap/`, rated with `/calibrate-roadmap`'s steps 2–4 and 5.
   - **What it never does:**
     - change what the project does (D18);
     - lose a rule: each is kept, moved, cut to a pointer to what enforces it, or dropped with a reason;
     - reopen or reword a decision;
     - edit an archived roadmap;
     - retype text it moves;
     - read a session log whole;
     - open what the project forbids.
   - **Old projects** (D24): each step says what it skipped.
   - **Headless** (D7): steps 0–1, nothing written, then stop.
2. **`skills/tidy-up/reference/`:**
   - `method.md`: the method (PLAN §1.2), step by step, in generic terms.
   - `rule-map.md`:
     - the four places, and how to choose between them;
     - stale-looking clauses: keep one that is the only statement of a rule;
     - splitting at the sentence, "From the other areas", and "Root takes";
     - the drop list's form (`- Line N (<key>): "<old>" → "<new>" (dropped). *<reason>.*`) and its groups.

     It points at `move.mjs --help` for the map's format.
   - `quiz.md`: D19, with how to pick the questions and how to score them.
   - `loading.md`: the Claude Code facts, with their doc links and the date they were checked, and how to re-check them (the
     `claude-code-guide` agent, the `InstructionsLoaded` hook).
   - `enforcement.md`:
     - D17's anchored deny rules and their probes;
     - the push-rule trap;
     - narrowing an ignore rule while keeping the ignored set unchanged (`git status --porcelain --ignored` before and after, and
       `git ls-files -ci --exclude-standard` printing nothing).
   - `register.md`:
     - what the register is for;
     - how to create it and its links, checked pair by pair, because links cannot be inferred;
     - that `decisions.mjs --help` defines the formats.
3. **`skills/tidy-up/templates/`:**
   - `root.md`: the root's skeleton, in the reference's order:
     1. what the project is;
     2. "Before you start": the register, each rules file with "before you edit anything under …", the prompt, and the reading
        rules;
     3. frozen;
     4. the root rules;
     5. release and operations;
     6. the local environment;
     7. the standing checks;
     8. git;
     9. when something is ambiguous;
     10. finishing a session.
   - `rules-file.md`: `paths:` frontmatter, a title, two lines of scope, its rules, then "From the other areas".
   - `roadmap/`: a tidy-up roadmap's `PLAN.md` §5 and §8, and the three prompts.
     - §5 has the register-and-archive session, the split session and a retire-it session.
     - §8 is the rule map, with the note that line ranges drift, so rules are found by their first words.
     - The prompts follow D14.
4. **`plugins/planning/test/skill-lint.test.mjs`** (D23):
   - one table, the eight skills, each with its line cap (its current length plus headroom, at most 500);
   - the `wrapup` exemption;
   - every file a `SKILL.md` names exists, and every file under `tidy-up/{reference,templates,scripts}` is named;
   - every script it names runs `--help`;
   - `/planning:<x>` names a real skill;
   - `plugin.json` and `marketplace.json` list the skills.
5. **`plugins/planning/test/contract.test.mjs`** (D23):
   - the four emoji, `Needs decision:`, and the frontmatter keys and values the skills state match what
     `plugins/planning/scripts/autopilot.sh` greps and parses;
   - THE RULE is identical in `/roadmap` and in every `.planning/*/TRACKER.md` and `.planning/archive/*/TRACKER.md`.
6. **The manifests:** add `tidy-up` to the descriptions in `plugins/planning/.claude-plugin/plugin.json` and in the `planning`
   entry of `.claude-plugin/marketplace.json`. No version bump (S9).

## Boundaries
- The other seven skills are untouched; S6 edits three of them.
- The archive step names `/archive-roadmap`, with no section pointer yet: batch mode lands in S6.
- A script changes only to fix a defect the text exposes, and that change is recorded in the log.

## Verification gate
- The standing gate (PLAN §4), with the skill-lint and contract tests included.
- The `SKILL.md` is within its cap, and its description within 1,536 characters.

## Finish
1. **Gate:** run every check above for real. If any fails:
   - set row 5 to ⛔ with a one-line blocker;
   - write the session summary;
   - commit;
   - **stop**.
2. **Record:**
   - Write the session summary to `.planning/sessions/<date>-<slug>.md`, in the `wrapup` skill's format, with
     `**Roadmap:** \`.planning/tidy-up-skill\`` and the `Runtime:` it ran at.
   - In `TRACKER.md`: set row 5 to ✅; fill in Key artifacts, Verification, and Notes (what S6 must point at); append a session-log
     entry with its `Runtime:` line.
   - Make one commit: `SKILLZ-01: Add the /tidy-up skill (tidy-up-skill S5)`.
3. **Hand off:** print the kickoff prompt from `.planning/tidy-up-skill/prompts/session-6.md` as a copy-pasteable blockquote,
   without its frontmatter, and note its profile (`/model opus`, `/effort high`).
