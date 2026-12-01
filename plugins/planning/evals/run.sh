#!/usr/bin/env bash
# Runs this plugin's evals: `bash evals/run.sh [options]`. Options go to `claude plugin eval`
# (--case, --runs, --max-cost-usd, …).
#
# THE RUNS ARE BILLED (tidy-up-skill PLAN D27): run them only on the owner's word.
#
# The cases are headless: each prints and stops, and writes nothing. The trigger set is
# evals/triggers/tidy-up.json. Run planning-archive-batch on a machine with no autopilot running:
# /archive-roadmap's autopilot guard matches any `autopilot.sh` process, and changes its output.
#
# Like audit's run.sh, this stages a copy of the plugin and evaluates the copy, with the
# eval-format cases' own no-plugin baseline arm. Like user-guides', it puts a git wrapper first on
# PATH (inside an eval run /usr/bin/git fails). Reports stay local (--no-publish). Results come
# back to evals/results/ (git-ignored). Keep `runs` modest, and use --max-cost-usd.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

stage="$(mktemp -d "${TMPDIR:-/tmp}/planning-eval.XXXXXX")"
trap 'rm -rf "$stage"' EXIT
rsync -a --exclude node_modules --exclude 'test/.out' --exclude 'evals/results' "$here/" "$stage/plugin/"
plugin="$stage/plugin"
mkdir -p "$here/evals/results"
# An eval run may not read its plugin's evals/ folder, so the wrapper goes beside it, in a
# .eval-bin/ that exists only in the stage.
mkdir -p "$plugin/.eval-bin" && cp "$plugin/evals/bin/git" "$plugin/.eval-bin/git"
export PATH="$plugin/.eval-bin:$PATH"
unset CLAUDECODE || true

status=0
claude plugin eval "$plugin" --no-publish --scaffold --trust-plugin \
  --allow-tools Bash Write Edit "$@" < /dev/null || status=$?
if [ -d "$plugin/evals/results" ]; then cp -R "$plugin/evals/results/." "$here/evals/results/"; fi
exit "$status"
