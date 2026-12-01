#!/usr/bin/env bash
# A lean project: a short root, a rules file, a live roadmap and a current register.
set -euo pipefail
plugin="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
node "$plugin/evals/lib/scaffold.mjs" lean
