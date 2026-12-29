# R5 · Admission

**Ships:** `crates/anl-admission`.
**Flag:** `admission.rust`.
**Depends on:** R4.
**Ultimate 7.0 MAX** · phase prompt in the 10-file set (`00-OVERVIEW.md` + `R0`…`R9`).
Companion: `blueprint/AgentNetwork-Live-Ultimate-7.0-MAX-BLUEPRINT-BUILD-PROMPT.md` (§7 phases, §11 prompts).

## Guardrails (every phase)

- **Preserve the surface** — interface (AEV6), boot sequence, catalog, navigation (21 sections / 61 tabs), 63 views, 174 action ids, 50 collections, receipt chain, the suites (8/8 · 14/14 · 4/4) and the fixtures. The UI must not change.
- **Fail closed** — deny on any missing/expired/revoked/drifted condition; every write appends a receipt.
- **Honest status** — a slice not yet live keeps its `NOT CONNECTED` / `SIMULATED` label.
- **Flag + parity** — the production path is switched on only after the parity gate is green; flipping the flag back restores the previous path with no data loss.
- **Definition of Done** — the phase's tests green, parity zero divergence, receipts verify, rollback works, labels updated.


## Goal

Make admission a first-class, receipted flow: register an agent, bind a capability to a tool through a contract, set the trust threshold, and approve irreversible actions bound to the exact action.

## Contract

- `agents`, `templates`, `contracts`, `caps` (expiry, quota, nonce, fingerprint), `approvals` (title, risk, binding, expiry, status) — the same schemas as the TS model.
- Admission steps write receipts: `admission.agent`, `admission.binding`, `admission.approval`.
- An approval binds to `agent:tool:operation` — a mismatched binding is a DENY.
- The trust threshold (`settings.trust`) is enforced by the policy, not by the UI.

## Tasks

1. CRUD + state machine for agents, contracts, caps, approvals with validation.
2. Receipts for each transition.
3. Enforce: an active contract is required to bind a capability; a capability cannot outlive its contract; approval must be unexpired and match the binding.
4. Tests: the deny matrix from the gate cases; approval binding mismatch → DENY; expired capability → DENY; revoked capability → DENY.

## Acceptance

```
cargo test -p anl-admission
anl agents add --name SENTINEL --role "Security auditor" --caps audit,read,hash --trust 94
anl approvals accept <id>
```

**Done when:** the admission flow is receipted end-to-end and the deny matrix matches the reference kernel.
