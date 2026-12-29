# R2 · Evidence — signed receipts, checkpoints, proof bundles

**Ships:** `crates/anl-evidence`.
**Flag:** `evidence.signed`.
**Depends on:** R1.
**Ultimate 7.0 MAX** · phase prompt in the 10-file set (`00-OVERVIEW.md` + `R0`…`R9`).
Companion: `blueprint/AgentNetwork-Live-Ultimate-7.0-MAX-BLUEPRINT-BUILD-PROMPT.md` (§7 phases, §11 prompts).

## Guardrails (every phase)

- **Preserve the surface** — interface (AEV6), boot sequence, catalog, navigation (21 sections / 61 tabs), 63 views, 174 action ids, 50 collections, receipt chain, the suites (8/8 · 14/14 · 4/4) and the fixtures. The UI must not change.
- **Fail closed** — deny on any missing/expired/revoked/drifted condition; every write appends a receipt.
- **Honest status** — a slice not yet live keeps its `NOT CONNECTED` / `SIMULATED` label.
- **Flag + parity** — the production path is switched on only after the parity gate is green; flipping the flag back restores the previous path with no data loss.
- **Definition of Done** — the phase's tests green, parity zero divergence, receipts verify, rollback works, labels updated.


## Goal

Make the receipt ledger provable: every receipt can carry an Ed25519 signature over its hash, checkpoints are signed, and a proof bundle verifies offline with no database.

## Contract

- v2 receipt adds `sig` (Ed25519 over the 32-byte hash digest) and `key_id`; **both are excluded from the hashed body** so v1 receipts still verify.
- `verify_receipt(r, public_key)` → ok / reason; `verify_ledger` runs the v1 rules, then, if `sig` is present, verifies it.
- One Ed25519 key per workspace; generated on first use; stored in the OS keychain (or KMS); rotation adds a new `key_id` — old signatures stay valid.
- `checkpoint(workspace, count, head)` signable; `verify --pin checkpoint.json` unchanged.
- Proof bundle: `{version, workspace, receipts[], checkpoint, publicKey, keyDigest}` — one JSON file, verifiable offline (`anl receipts verify --bundle`).

## Tasks

1. Implement sign/verify with `ed25519-dalek` (or an equivalent audited crate); key id = first 16 hex of `digest(publicKey)`.
2. Extend the receipt writer: `sign_receipt(&mut r, &key)`; extend the verifier.
3. Checkpoint signing + `--pin` verification; proof-bundle export and verify.
4. Key storage: OS keychain on desktop/CLI; server: KMS or a file with 0600 in a secrets dir; never in logs or exports.
5. Tests: sign → verify; tamper a byte → reject; wrong key → reject; v1 receipt still verifies; bundle verifies offline; rotation keeps old signatures valid.

## Acceptance

```
cargo test -p anl-evidence
anl receipts sign --workspace ws
anl receipts verify --pin checkpoint.json
anl receipts verify --bundle proof-bundle.json     # no database, no server
```

**Done when:** signed receipts verify, tamper is rejected, a proof bundle verifies offline, and `evidence.signed` can be flipped without breaking v1 ledgers.
