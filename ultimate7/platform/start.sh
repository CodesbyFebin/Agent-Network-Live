#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")/.."
node server/cli.mjs serve "${1:-data/workspace.sqlite}" "${2:-8787}"
