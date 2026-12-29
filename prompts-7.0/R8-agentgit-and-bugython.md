# R8 · AgentGit and Bugython

**Ships:** `crates/anl-agentgit`, `crates/anl-bugython`.
**Flag:** `agentgit.rust`, `bugython.rust`.
**Depends on:** R6.
**Ultimate 7.0 MAX** · phase prompt in the 10-file set (`00-OVERVIEW.md` + `R0`…`R9`).
Companion: `blueprint/AgentNetwork-Live-Ultimate-7.0-MAX-BLUEPRINT-BUILD-PROMPT.md` (§7 phases, §11 prompts).

## Guardrails (every phase)

- **Preserve the surface** — interface (AEV6), boot sequence, catalog, navigation (21 sections / 61 tabs), 63 views, 174 action ids, 50 collections, receipt chain, the suites (8/8 · 14/14 · 4/4) and the fixtures. The UI must not change.
- **Fail closed** — deny on any missing/expired/revoked/drifted condition; every write appends a receipt.
- **Honest status** — a slice not yet live keeps its `NOT CONNECTED` / `SIMULATED` label.
- **Flag + parity** — the production path is switched on only after the parity gate is green; flipping the flag back restores the previous path with no data loss.
- **Definition of Done** — the phase's tests green, parity zero divergence, receipts verify, rollback works, labels updated.


## Goal

Real source provenance and an authorized-testing workflow that is scope-locked by the kernel.

## AgentGit

- Git object model: blob/tree/commit hashing must equal `git hash-object` / `git commit-tree`.
- Content-addressed store (local CAS directory or S3-compatible bucket) keyed by SHA-256 (objects) / Git SHA-1 for Git objects — document which is which.
- Repos, branches, files, commits, PRs (local), provenance proofs (`agentgit.commit`, `agentgit.pr`, `agentgit.proof`).

## Bugython

- Programs with an authorized scope (`scope: reference-workspace | local-artifact | local-policy`).
- Hunts run against lab fixtures only; **no network egress except the allowlisted lab endpoints**; a hunt without an authorized scope is a `DENY`.
- Triage, evidence hash, bounty flow OPEN → TRIAGE → PATCHING → VERIFIED → CLOSED with evidence gates; rewards are metadata only.

## Tasks

1. `anl-agentgit`: object store, hashing, CAS, commits, PRs, provenance proof.
2. `anl-bugython`: programs, scope lock, hunts, triage, bounty state machine.
3. Tests: git hash parity against `git hash-object`; hunt without scope → DENY; no egress outside the lab allowlist; bounty gate without evidence → refused.

## Acceptance

```
cargo test -p anl-agentgit -p anl-bugython
anl git commit --repo reference-workspace --message "…"
anl hunt run --hunter spectre          # requires an authorized scope
```

**Done when:** object hashes equal Git's, the scope lock denies, and the bounty flow enforces evidence.
