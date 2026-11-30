# The rule map

The map says where every rule of the old root goes. **Its format is `move.mjs --help`** (THE RULE MAP and THE SKELETONS):
read that before writing a row, and never restate it elsewhere. This file is how to decide what each row says.

## A rule

A rule is what `move.mjs --help` › THE OLD FILE'S RULES calls one: a top-level list item with its sub-items, or a paragraph.
The root's opening lines and its `@` imports are rules too: the opening (what the project is) goes to `root#intro`,
the top of the new root. When the old root has no such opening, write two or three lines there by hand. A rule is found by its
**first words**, never by its line range: earlier sessions keep editing the file, so line ranges drift. The Lines column is
advice only.

## The four places

Ask these in order, and stop at the first yes:

1. **Pointer:** does something already enforce it? A test, a lint rule, a type, a script, a hook or a deny rule. Then its
   text goes to the drop list, and one line in its place says what enforces it (`pointer → <what>`). A rule enforced only in
   part is not a pointer: keep it, and name the check in its text if it doesn't already.
2. **Drop:** is it stale? A finished roadmap's story, a retired component's rule (every rule about it, the data it left included), or a rule a later decision replaced whole.
   It goes to the drop list with its reason. First run the stale-clause test below.
3. **Area:** does it govern one part of the tree, so a session that never touches that part never needs it? It goes to that
   area's rules file.
4. **Root:** it holds in every session, or it crosses areas (two areas need it, and neither owns it).

**Choosing the areas.** An area is a topic, not a folder: its `paths:` globs follow the topic wherever its files live (the
API's handlers and its tests, say). Aim for 256 lines or fewer per rules file; split an area that won't fit. Keep globs from
overlapping where you can: rules files whose globs match the same file load together, so a session that touches every area
saves little. Name areas with `a-z`, `0-9` and `-`.

**When it's close:** a rule two areas need, and that neither owns, goes to the root. A rule with one sentence for each area
is split (below). Prefer the root when in doubt; a rule that loads too often costs words, but a rule that fails to load
costs a mistake.

## Stale-looking clauses

A clause can look stale ("until it is released …", "for the old importer …") and still be the **only** statement of a rule
that binds today. Before dropping one:
- Grep the rest of the project (the other rules, the docs, the live plans) for the rule it states.
- If nothing else states it, keep it, in the place its rule belongs; reword the stale part only if the map names that edit.
- If several versions of the rule exist (one per release, say), keep the one that binds now and drop the others, each with
  its reason.

## Splitting, "From the other areas", and "Root takes"

- **Split at the sentence** (`split at "<first words>" → <area>`) when a rule's parts belong to different areas. The rest
  stays where the row's To puts it; the part from those words moves to the other area's "From the other areas" section,
  labelled with the rule's name and where the rest of it lives. `check-rules.mjs` checks every label.
- **Keep a sentence whole** when it defines one thing across areas: split it and each half loses its meaning. Such a rule
  goes to the root.
- **"Root takes"** (`root takes "<first words>"`) moves a rule's cross-area principle up to the root, and leaves the area's
  detail where it is.
- **Sweep once the areas are drawn.** For each rule that goes to an area, ask of each sentence: would a session in another
  area get something wrong without it? Yes, and it is a principle: root takes it. Yes, and it is that area's detail: split
  it there. Parts for the other areas are easy to miss: look beyond the test ones. A rule about every change of one kind
  (a migration, a route, an audit row, a log line) often holds in every session, whatever folder its file is in.
- **A hard-wrapped root is no reason to move rules whole:** `move.mjs` reads a sentence across its wrapped lines
  (`--help` › THE RULE MAP). Never unwrap or rewrap the root by another script.
- **Stories** (`cut "<first words>"`): "from session N …", "since the X roadmap …". Cut the sentence; the rule keeps its
  meaning without it. A story inside a title or a pair of brackets is `cut exactly "<text>"`, which leaves a decision number
  beside it where it was. Every story or stale clause found gets an Also item, or a line in the plan saying why it stays;
  a finding that is only listed is a finding lost. When the story held the rule's only decision number (D, R or Q), restore
  the number to the rule as a targeted edit, and record it.
- An area may hold nothing but labelled parts of other areas' rules. That's fine.

## The drop list

`move.mjs` writes it, in the form its `--help` gives (THE OUTPUTS): each entry is the old line and the reason, then the text
exactly as it was. `nothing-lost.mjs` finds the dropped names there. Give every reason in one of these groups, so the list
reads as a few kinds, not many cases:
- **a story:** a finished session's or roadmap's history;
- **a finished roadmap:** its work is done and archived;
- **a retired component:** the component is gone, or going;
- **replaced:** a later rule or decision replaced it whole (name it);
- **enforced:** a pointer's full text (`move.mjs` writes these itself);
- **duplicate:** another rule states the same thing (name it).

Names a split writes in another form go in the drop list's `## Also written as` section, each with its reason, as
`nothing-lost.mjs --help` gives. A dropped item that still needs action is not done by dropping it: it goes in the session
log's Remaining Work.

## Writing the map

- One table per section of the old root, in the old order, so a reviewer can follow it.
- Six or more first words, as written, enough to be found exactly once.
- Every row's To is `root`, an area, `drop`, or `<place>#<slot>` for a named slot of a skeleton (the root's template has
  one slot per section).
- `move.mjs --check` until it reports nothing; then the counts it prints are the "rules" figure for the log.
