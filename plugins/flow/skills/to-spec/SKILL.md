---
name: to-spec
description: "Turn the current conversation into a spec and write it to docs/spec.md, the project's one living spec: no interview, just synthesis of what you've already discussed."
disable-model-invocation: true
license: MIT
metadata:
  original-author: Matt Pocock
  original-repository: https://github.com/mattpocock/skills
  original-path: skills/engineering/to-spec
  original-license: MIT
  original-commit: 9169c92c5e536f285f006f878095963b4afc675e
  adapted-by: Kam Star
  adaptation: "Writes the spec to docs/spec.md, one living spec that each new feature adds to, not to an issue tracker. No setup step and no triage label. Upstream's template, unchanged."
---

This skill takes the current conversation context and codebase understanding and produces a spec. Do NOT interview the user; just synthesize what you already know.

The spec lives in `docs/spec.md`. A project has **one living spec**: a new feature adds to it, it does not start a new file.

## Process

1. Explore the repo to understand the current state of the codebase, if you haven't already. Use the project's domain glossary vocabulary throughout the spec, and respect any ADRs in the area you're touching. Read `docs/spec.md` if it exists. If a prototype recorded its choice in `NOTES.md`, read that too.

2. Sketch out the seams at which you're going to test the feature. Existing seams should be preferred to new ones. Use the highest seam possible. If new seams are needed, propose them at the highest point you can. The fewer seams across the codebase, the better - the ideal number is one.

Check with the user that these seams match their expectations.

3. Write the spec using the template below, into `docs/spec.md`.
   - If the file does not exist, create it.
   - If it exists, add the new feature to it. New user stories carry on the numbering. A decision the feature changes is changed where it stands, not written twice. Keep what is still true.
   - Do not publish it to an issue tracker.

<spec-template>

## Problem Statement

The problem that the user is facing, from the user's perspective.

## Solution

The solution to the problem, from the user's perspective.

## User Stories

A LONG, numbered list of user stories. Each user story should be in the format of:

1. As an <actor>, I want a <feature>, so that <benefit>

<user-story-example>
1. As a mobile bank customer, I want to see balance on my accounts, so that I can make better informed decisions about my spending
</user-story-example>

This list of user stories should be extremely extensive and cover all aspects of the feature.

## Implementation Decisions

A list of implementation decisions that were made. This can include:

- The modules that will be built/modified
- The interfaces of those modules that will be modified
- Technical clarifications from the developer
- Architectural decisions
- Schema changes
- API contracts
- Specific interactions

Do NOT include specific file paths or code snippets. They may end up being outdated very quickly.

Exception: if a prototype produced a snippet that encodes a decision more precisely than prose can (state machine, reducer, schema, type shape), inline it within the relevant decision and note briefly that it came from a prototype. Trim to the decision-rich parts, not a working demo, just the important bits.

## Testing Decisions

A list of testing decisions that were made. Include:

- A description of what makes a good test (only test external behavior, not implementation details)
- Which modules will be tested
- Prior art for the tests (i.e. similar types of tests in the codebase)

## Out of Scope

A description of the things that are out of scope for this spec.

## Further Notes

Any further notes about the feature.

</spec-template>
