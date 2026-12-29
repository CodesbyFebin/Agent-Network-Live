# rust-kernel-skeleton — anl-core · anl-policy · anl-evidence

A Rust workspace skeleton for **phases R1–R2** of the
[Ultimate 7.0 MAX blueprint](../blueprint/AgentNetwork-Live-Ultimate-7.0-MAX-BLUEPRINT-BUILD-PROMPT.md):
the security kernel's core (canonical JSON, SHA-256, receipts, ledger verify),
the fail-closed policy (the 14 checks) and signed evidence (Ed25519).

The parity reference is the TypeScript kernel in `../kernel-skeleton`.

## Crates

| Crate | What it holds |
|---|---|
| `anl-core` | `canonical`, `hash`, `digest`, `Receipt` (+`body()`), `append_receipt`, `verify_ledger`, `checkpoint_of`, `now_iso`, `id` |
| `anl-policy` | `Workspace`, `Query`, `Decision`, `policy()` — the 14 check strings in the same order as the TS kernel — and `execute()` (receipts `gateway.allow` / `gateway.denied`, quota decrement) |
| `anl-evidence` | `sign_receipt`, `verify_receipt`, `verify_ledger_signed`, `ProofBundle` (`build_bundle`, `verify_bundle`) |

## Run

```bash
cd rust-kernel-skeleton
cargo test --workspace
```

CI: `.github/workflows/rust-kernel.yml` compiles and tests the workspace on every change here.

## Status (honest)

- **Skeleton, not the authority.** The Node control plane in `ultimate7/server` remains the working local authority until the parity gate (blueprint R1) is green and `kernel.rust` is switched on.
- **Compiled by CI only.** No Rust toolchain was available in the authoring environment, so the code is verified by the `rust-kernel` workflow, not by a local run.
- **Parity vectors are not wired yet.** `tests/parity.rs` (loading `vectors/*.json` from the TypeScript kernel, phase R0) is the next step; the unit tests here cover the core behaviour only.
- `calculate` and the replay capture in `execute()` are completed in `anl-autoverify` / `anl-replayx` (phase R7); `id()` uses time-derived entropy in the skeleton and must move to OS randomness in the production crate.
