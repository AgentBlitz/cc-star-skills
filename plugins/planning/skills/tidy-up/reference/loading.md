# What Claude Code loads, and when

The facts a tidy is built on. **Checked against the docs on 29 Nov 2026.** Claude Code changes; re-check them (below) when
this date is more than a few months old, or when what you see differs.

## At start

From [memory](https://code.claude.com/docs/en/memory.md):
- the `CLAUDE.md` and `CLAUDE.local.md` files in the folders above the working folder, the project root included, and
  `~/.claude/CLAUDE.md`;
- `.claude/CLAUDE.md`;
- every `.claude/rules/**/*.md` with no `paths:` (discovery is recursive), and `~/.claude/rules/`, which loads first;
- the auto-memory `MEMORY.md`: its first 200 lines or 25 KB, whichever is less. Its topic files load only when read.

**`@` imports load with the file that imports them** (four hops at most; relative to the importing file; ignored inside code
spans and fences). So an import saves nothing: it only moves text to another file that loads anyway.

## On demand

From [memory](https://code.claude.com/docs/en/memory.md):
- A subfolder's `CLAUDE.md` or `CLAUDE.local.md` loads when Claude reads, writes or edits a file in that folder.
- A `paths:` rules file loads when Read, Write or Edit touches a file its globs match, or when Bash views one with `cat` or
  `head`.
- Glob, Grep and MCP tools are not listed as triggers. Bash `sed` is not listed either, and has been seen not to trigger.
- After `/compact`, the root is read again; nested files and `paths:` rules load again on demand.

**So a root must name every rules file, and when to read it** ("before you edit anything under …"). A session that searches
with Grep, or reads with `sed`, never loads the rules for what it found. Nothing should depend on loading happening by
itself.

## Frontmatter

From [memory](https://code.claude.com/docs/en/memory.md):
- `paths:` takes a YAML list or a comma-separated string. Brace globs (`src/**/*.{ts,tsx}`) are documented; each brace group
  multiplies the patterns, up to 1,000 per rule.
- Patterns are relative to the folder holding `.claude/` (for `~/.claude/rules/`, the working folder).
- **A rules file whose frontmatter fails to parse loads in every session**, as if it had no `paths:`, and nothing says so but
  `claude --debug`. That is why `check-rules.mjs` parses every block itself and fails on one it can't parse.

## Sizes

From [memory](https://code.claude.com/docs/en/memory.md):
- "Files over 200 lines consume more context." A warning appears at start and in `/status` when an instruction file is
  "over the recommended length"; its threshold is not documented.
- A `CLAUDE.md` over 4 MiB is skipped. An on-demand file is cut to its first 40,000 characters on a 200K window (more on a
  1M window). Measure in characters (`wc -m`).
- `/context all` lists the files loaded at launch under Memory files; a file loaded later shows a `Loaded` line when it loads.
- `claudeMdExcludes` skips instruction files by glob.

## Deny rules

From [permissions](https://code.claude.com/docs/en/permissions.md) and
[permission modes](https://code.claude.com/docs/en/permission-modes.md):
- Read and Edit paths: `//x` is absolute, `~/x` is the home folder, `/x` is relative to the settings file's source (the
  project root, for project settings), and a bare `x` or `./x` is relative to the current folder. `**/x` matches at any
  depth. The docs and earlier experience disagree about a bare `x`, so write only anchored forms (`reference/enforcement.md`).
- Deny rules block in every mode, `bypassPermissions` included. Under `claude -p` they apply too (inferred from the docs, and
  seen in practice).
- A Bash rule matches the command text, per subcommand, after wrappers are stripped. It does not match `/usr/bin/x` or
  `sh -c 'x …'`, so Bash rules are best effort.
- A Read or Edit deny also covers Bash `cat`, `head`, `tail`, `sed`, `tee` and redirections, but not `grep -r` or a script
  that opens files itself.
- Not documented: whether a denied string inside a heredoc or a quoted argument is refused. In practice it can be: see the
  push-rule trap in `reference/enforcement.md`.

## The working copy of a plugin

From [plugins](https://code.claude.com/docs/en/plugins/loading.md#name-conflicts): `claude --plugin-dir <plugin folder>`
loads a plugin for one session, and silently replaces an installed plugin with the same manifest name (only `--debug` logs
"overrides installed version"). A skill loaded that way shows its folder in the transcript's "Base directory for this
skill" line.

## Re-checking

- **The docs:** ask the `claude-code-guide` agent (the Agent tool) each question above, with the links, and compare its
  answers line by line. Update this file and its date when one changed.
- **Loading, observed:** add an `InstructionsLoaded` hook ([hooks](https://code.claude.com/docs/en/hooks#instructionsloaded))
  in a scratch project's `.claude/settings.json` that appends the file it reports to a log, then touch a matching file with
  Read, `cat`, `sed`, Grep and Glob in turn, and read the log. This settles the triggers the docs leave open.
- **What loaded:** `/context all` in a fresh session, before and after a tidy.
