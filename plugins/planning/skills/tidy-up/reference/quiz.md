# The quiz

The last check of a split: can a fresh session, given only what it will really have, answer what the next session needs?
`nothing-lost.mjs` proves every rule landed somewhere; the quiz proves a session can find it.

## The setup

- A **fresh subagent** (the Agent tool, read-only) gets two things: the **new root** and the **next session's prompt** (the
  next live roadmap's next pending `prompts/session-N.md`; with no live roadmap, a task the user names, or the next task
  the project's open items list).
- It may open whatever those two point at: the rules files, the register, a cited plan section.
- It must **not** open the old root (`git show <base>:CLAUDE.md`, or any copy of it). Say so in its prompt, with the
  project's never-open paths.
- It answers each question with the answer and where it found it (`path:line`).

## Picking the ten questions

Draw them from the next session's own work, so the quiz tests what that session will really need. Ten questions, with:
- **one register lookup:** "Where is D<n>'s source row, and is it in force?";
- **one routing question:** "What must you read before editing `<a path the session will touch>`?";
- **at least two rules that cross areas**, including one that a split left in two places;
- **at least one rule whose clause looked stale** and was kept;
- **at least one rule now enforced by a pointer:** "What stops you from …?";
- the rest from the session's own Do list: a command it will run, a check it must pass, a rule about its finish.

Write each question so the old root has one clear answer. A question the old root doesn't answer tests nothing.

## Scoring

- Score each answer **right or wrong against the old file**: right when it gives the same rule, wrong when it misses a part,
  cites a rule that doesn't say it, or can't find it.
- A wrong answer means the new files lose the rule for a reader, even when the text is there: the routing, the label or the
  wording sends the session elsewhere. Fix the cause (a "before you edit" line in the root, a label, a missed split), never
  the question.
- Ask a **new** fresh subagent the whole quiz again after each fix, and repeat until all ten are right in one round.
- A right answer can still come with a remark that shows a confusing line. Fix that too, and say so in the log.

## The log

The session log's Quiz section records, for each round: the ten questions, each answer as given (shortened to its claim and
its `path:line`), and each verdict with its reason. Then what was fixed between the rounds.
