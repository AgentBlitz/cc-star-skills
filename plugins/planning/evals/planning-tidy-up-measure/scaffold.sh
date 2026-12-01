#!/usr/bin/env bash
# The small fixture: a bloated root and three finished roadmaps, so a tidy is needed.
set -euo pipefail
plugin="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
node "$plugin/evals/lib/scaffold.mjs" small
