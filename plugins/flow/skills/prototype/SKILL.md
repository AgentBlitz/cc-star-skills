---
name: prototype
description: Build a throwaway prototype to answer a design question. Use when the user wants to sanity-check whether a state model or logic feels right, or explore what a UI should look like.
license: MIT
metadata:
  original-author: Matt Pocock
  original-repository: https://github.com/mattpocock/skills
  original-path: skills/engineering/prototype
  original-license: MIT
  original-commit: 9169c92c5e536f285f006f878095963b4afc675e
  adapted-by: Kam Star
  adaptation: "Runs with the project's own start command, inside its devcontainer when it has one. A prototype comes before the real build. The chosen variant and why go in the spec, or in NOTES.md until there is one, not in an issue. UI.md and LOGIC.md are upstream's, unchanged."
---

# Prototype

A prototype is **throwaway code that answers a question**. The question decides the shape.

A prototype comes **before the real build**. Settle the question here, write the answer into the spec, then build it properly.

## Pick a branch

Identify which question is being answered, using the user's prompt, the surrounding code, or by asking if the user is around:

- **"Does this logic / state model feel right?"** → read [LOGIC.md](LOGIC.md).
- **"What should this look like?"** → read [UI.md](UI.md).

The two branches produce very different artifacts, so getting this wrong wastes the whole prototype. If the question is genuinely ambiguous and the user isn't reachable, default to whichever branch better matches the surrounding code (a backend module → logic; a page or component → UI) and state the assumption at the top of the prototype.

## Rules that apply to both

1. **Throwaway from day one, and clearly marked as such.** Locate the prototype code close to where it will actually be used (next to the module or page it's prototyping for) so context is obvious, but name it so a casual reader can see it's a prototype, not production. For throwaway UI routes, obey whatever routing convention the project already uses; don't invent a new top-level structure.
2. **Trivial to run.** A UI prototype runs with the project's own start command (`npm start`, `pnpm dev`, whatever the project's README or task runner says), so the variants sit inside the real app. A logic demo is a single HTML file the user double-clicks. Either way, no thinking required to start it.
3. **No persistence by default.** State lives in memory. Persistence is the thing the prototype is _checking_, not something it should depend on. If the question explicitly involves a database, hit a scratch DB or a local file with a clear "PROTOTYPE, wipe me" name.
4. **Skip the polish.** No tests, no error handling beyond what makes the prototype _runnable_, no abstractions. The point is to learn something fast.
5. **Surface the state.** After every action (logic) or on every variant switch (UI), print or render the full relevant state so the user can see what changed.
6. **Capture it when done.** Record the chosen variant and why in the spec (`docs/spec.md`), or in `NOTES.md` until there is a spec. Fold any validated decision into the real code, then capture the prototype itself as a **primary source**: commit it to a throwaway branch, out of main, and name that branch next to the recorded choice. The main branch keeps only the validated decision.

## Where it runs

When the project has a devcontainer (a `.devcontainer/` folder), run the prototype inside it, as the real app runs. If `/.dockerenv` exists, you are already inside. If you are not, ask the user to reopen the project in its container, or run the start command through `devcontainer exec --workspace-folder . <command>`.
