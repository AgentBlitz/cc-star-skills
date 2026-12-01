#!/usr/bin/env bash
# The small fixture, whose garden-booking and notices roadmaps are finished.
set -euo pipefail
plugin="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
node "$plugin/evals/lib/scaffold.mjs" batch
