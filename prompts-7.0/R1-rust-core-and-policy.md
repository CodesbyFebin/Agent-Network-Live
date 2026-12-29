# R1 · Rust core and policy

**Ships:** `crates/anl-core`, `crates/anl-policy`, the parity test.
**Flag:** `kernel.rust` (off by default until parity is green).
**Depends on:** R0.
**Ultimate 7.0 MAX** · phase prompt in the 10-file set (`00-OVERVIEW.md` + `R0`…`R9`).
Companion: `blueprint/AgentNetwork-Live-Ultimate-7.0-MAX-BLUEPRINT-BUILD-PROMPT.md` (§7 phases, §11 prompts).

## Guardrails (every phase)

- **Preserve the surface** — interface (AEV6), boot sequence, catalog, navigation (21 sections / 61 tabs), 63 views, 174 action ids, 50 collections, receipt chain, the suites (8/8 · 14/14 · 4/4) and the fixtures. The UI must not change.
- **Fail closed** — deny on any missing/expired/revoked/drifted condition; every write appends a receipt.
- **Honest status** — a slice not yet live keeps its `NOT CONNECTED` / `SIMULATED` label.
- **Flag + parity** — the production path is switched on only after the parity gate is green; flipping the flag back restores the previous path with no data loss.
- **Definition of Done** — the phase's tests green, parity zero divergence, receipts verify, rollback works, labels updated.


## Goal

Port the TypeScript kernel's two foundations — canonical hashing and the fail-closed policy — to Rust, with byte-identical behaviour on the golden vectors.

## Scope

```
crates/anl-core/      canonical, sha256, digest, receipt body, verify_ledger, ids, time
crates/anl-policy/    policy(s, q) → Decision, execute(s, q) → ExecutionResult, the 14 checks
crates/anl-cli/       `anl-kernel evaluate|execute|verify` (reads state + query JSON from files)
tests/parity.rs       loads vectors/*.json, asserts byte-equal decisions
```

## Contract (must match `kernel-skeleton/src/*.ts` exactly)

- `canonical(v)`: `null` → `null`; string/bool → JSON; finite number → JSON (integers without a decimal point, as JS prints them); array → `[…]`; plain object → keys sorted, `"k":v`; anything else → error.
- `hash(s)` = SHA-256 hex of UTF-8; `digest(v) = hash(canonical(v))`.
- Receipt body hashed: `{seq, prev, workspace, ts, type, data}` — `hash`, `id`, `created` (and later `sig`, `key_id`) are outside the body.
- `verify_ledger`: empty rejected; seq contiguous; workspace match; prev link; `created === ts`; type/id valid; digest recomputed; optional checkpoint pin `{workspace, count, head}`.
- `policy` returns the **14 check strings in the same order** (blueprint §3.3) and never panics on a bad query.
- `execute`: DENY → `gateway.denied` receipt + replay capture; ALLOW → operation (`hash`/`read`/`calculate`/`note`), quota −1, `gateway.allow` receipt, replay capture with the 9-collection snapshot and the bearer redacted.

## Tasks

1. `anl-core`: types (`Receipt`, `Query`, `Decision`), canonical, hash, digest, `receipt()`, `verify_ledger()`, `checkpoint_of()`.
2. `anl-policy`: the 14 checks, `execute`, `sanitized(query)`.
3. `anl-cli`: `evaluate`, `execute`, `verify` subcommands printing JSON.
4. `tests/parity.rs`: for every vector, compare `ok`, `operation`, `checks[]`, `status`, `output` and the receipt digest — any difference fails with a diff.
5. `cargo clippy -- -D warnings`, `cargo fmt --check`, no `unsafe` without a justification comment.

## Acceptance

```
cargo test --workspace
cargo test --test parity              # 0 divergence on qualification, gate-cases, policy-matrix, receipts
anl-kernel evaluate --state seed.json --query q.json
anl-kernel verify --ledger receipts.json --workspace ws
```

**Done when:** parity is 0 divergence; `kernel.rust` can be flipped on and the UI behaves identically; flipping it off restores the TS path.
