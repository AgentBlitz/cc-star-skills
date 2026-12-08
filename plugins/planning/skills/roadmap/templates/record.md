# Keep the record

This project keeps the record: a living spec, a change log and a decision register (<D-number>). Every session, and every wrapup outside a roadmap, keeps all three current.

- **The spec:** `<spec>` is the single source of truth for what the app does. When behaviour changes, change the spec in the same commit. When it does not, write `Spec unchanged: <why>` on a line of its own in the session summary.
- **The change log:** `CHANGELOG.md`. Add a line under `## Unreleased` for every change a user can see. When nothing a user can see changed, write `Changelog unchanged: <why>` in the summary.
- **The register:** `.planning/DECISIONS.md` is generated. When a plan's numbered rows change, write it again with the planning plugin's `decisions.mjs`.
- **The check:** run the planning plugin's `record.mjs` before the commit. It must print PASS.

Archiving a roadmap turns `## Unreleased` into a dated release named after the roadmap.
