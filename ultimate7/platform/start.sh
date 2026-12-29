#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
DB="${ANL_DB:-data/workspace.sqlite}"
PORT="${ANL_PORT:-8787}"
BIN="${ANL_RUST_BIN:-rust/target/debug/anl-gateway}"
if [ ! -x "$BIN" ]; then cargo build --manifest-path rust/Cargo.toml --bin anl-gateway; fi
exec "$BIN" serve "$DB" "$PORT"
