# Enforcement

Some prose rules Claude Code can enforce itself: "never read the client folder", "never push". A deny rule makes them hold
even when a session forgets the prose. Only **with the user's consent**: a deny rule changes what every later session may do.

## Which rules

A prose rule is a candidate when it forbids a tool call on a fixed path or a fixed command:
- reading or editing a folder or a file (`Read(…)`, `Edit(…)`);
- a command (`Bash(…)`), such as a push.

A rule that warns that an ignore pattern matches too widely ("never name a folder `x`: the ignore rule hides it") is a
candidate for **Narrowing an ignore rule**, below; offer that beside the deny rules, since it lets the warning go.

Propose each candidate in step 3, with the rule it enforces. A rule about judgment ("ask before …") is not a candidate.

## Writing them

In the project's `.claude/settings.json`, under `permissions.deny`, beside what is there. Leave every other key byte for byte
as it was (the allow list, the model settings): the behaviour comparison checks it.
- **Anchor every path** (`reference/loading.md` › Deny rules): `/x` for a path at the project root, `//x` for an absolute
  path, and `**/x` written out for any depth. Never a bare `x`: the docs make it relative to the current folder, and
  experience has made it match at any depth. An anchored rule means the same in both readings.
- A folder needs two rules: `Read(/x)` and `Read(/x/**)`.
- A command needs three: bare (`Bash(git push)`), with arguments (`Bash(git push *)`), and with options before the
  subcommand (`Bash(git * push *)`, which also catches `git -C <folder> push origin`; its cost is below).
- Bash rules are best effort (`/usr/bin/git`, `sh -c` and scripts get past them), so **the prose rule stays** beside the
  deny rule. Say in the prose that a deny rule enforces it.
- Deny rules bind at once, in the same session, as soon as the file is written. Plan the rest of the tidy around them.

## The probes

Prove every rule both ways, and record each result in the log:
- **It refuses:** the denied path (Read it), or the denied command, is refused with a permission denial. Probe a command in
  a form that would fail harmlessly if the rule let it through: `git push --dry-run ./no-such-remote` names a path that
  doesn't exist, so it can reach no remote.
- **It doesn't overreach:** a path with the same name elsewhere (`docs/x/`, a nested `x/`) still opens, and a command that
  only resembles the denied one still runs.

A probe that fails both ways means the pattern is wrong: fix it and probe again.

## The push-rule trap

A Bash deny rule matches the **whole command text**. A rule like `Bash(git * push *)` refuses any command that starts with
`git` and holds "push" anywhere after, including a heredoc body or a quoted argument. It also refuses `git stash push`.
- So a command that writes a push rule must not start with `git`. Make the settings change with Edit, or with a script file
  run by `node <file>`, never with `git … && <write>` in one Bash command.
- Say in the log that `git stash push` is refused, so a later session knows why.

## Narrowing an ignore rule

A tidy sometimes finds an ignore rule that matches too widely (a bare `x/` that also hides a nested folder of the same name),
and narrows it (`/x/`). The ignored set must not change:
1. Before: `git ls-files --others --ignored --exclude-standard --directory | sort > <scratch>/ignored-before.txt`. It lists an ignored folder
   without opening it, so a folder the project forbids stays closed (`git status --ignored` tries to open it).
2. Edit the ignore file, with a comment saying why the rule is anchored.
3. After: the same command into `ignored-after.txt`; the two files are identical.
4. `git ls-files -ci --exclude-standard` prints nothing (no tracked file is now ignored).
5. `git check-ignore -q <the folder>` passes, and fails for a same-named path that must stay tracked.

When the folder must also exist and stay ignored, add a standing check, such as `test -d x && git check-ignore -q x/`.
