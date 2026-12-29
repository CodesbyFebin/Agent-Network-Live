# Ultimate 7.0 MAX — phase prompts (R0–R9)

Ten build prompts, one per phase of the progressive replacement described in the **Ultimate 7.0 MAX blueprint** (§7 and §11). Each prompt is self-contained: goal, scope, contract, tasks, acceptance commands, definition of done, rollback.

| Phase | File | Ships | Flag | Depends on |
|---|---|---|---|---|
| R0 | `R0-freeze-and-vectors.md` | golden vectors + flags + regression suite | — | — |
| R1 | `R1-rust-core-and-policy.md` | `anl-core`, `anl-policy` | `kernel.rust` | R0 |
| R2 | `R2-evidence.md` | `anl-evidence` — Ed25519, checkpoints, proof bundles | `evidence.signed` | R1 |
| R3 | `R3-store-and-migration.md` | `anl-store` — PostgreSQL 16 + SQLite, import | `store.postgres` | R1 |
| R4 | `R4-gateway-and-identity.md` | `anl-gateway`, `anl-identity` | `gateway.on` | R3 |
| R5 | `R5-admission.md` | `anl-admission` | `admission.rust` | R4 |
| R6 | `R6-workers-and-aion.md` | `anl-workers`, `anl-aion` | `workers.isolated` | R4 |
| R7 | `R7-autoverify-and-replayx.md` | `anl-autoverify`, `anl-replayx` | `autoverify.rust` | R6 |
| R8 | `R8-agentgit-and-bugython.md` | `anl-agentgit`, `anl-bugython` | `agentgit.rust`, `bugython.rust` | R6 |
| R9 | `R9-surfaces-sdk-mcp.md` | SDKs, MCP, surface cutover | per-surface | R1–R8 |

**Order is fixed.** R1 green before R2; R3 before R4; R6 before R7 and R8; R8 last. No phase starts while the previous parity gate is red.

**How to feed a prompt to an agent**

```
You are building phase <R?> of AgentNetwork.live Ultimate 7.0 MAX.
Read the attached prompt in full and the blueprint §7/§11.
Do not change the preserved surface (tokens, boot, nav, catalog, 63 views).
Import crates/kernel semantics from kernel-skeleton (TS) as the parity reference.
When done: run the acceptance commands, then list which DoD boxes are ticked and which are not, with reasons.
```

**The one invariant:** while a slice is in transition, the reference (TypeScript) and the production (Rust) path run on the same inputs; the production path is used only at zero divergence on the golden vectors.
**Ultimate 7.0 MAX** · phase prompt in the 10-file set (`00-OVERVIEW.md` + `R0`…`R9`).
Companion: `blueprint/AgentNetwork-Live-Ultimate-7.0-MAX-BLUEPRINT-BUILD-PROMPT.md` (§7 phases, §11 prompts).

## Guardrails (every phase)

- **Preserve the surface** — interface (AEV6), boot sequence, catalog, navigation (21 sections / 61 tabs), 63 views, 174 action ids, 50 collections, receipt chain, the suites (8/8 · 14/14 · 4/4) and the fixtures. The UI must not change.
- **Fail closed** — deny on any missing/expired/revoked/drifted condition; every write appends a receipt.
- **Honest status** — a slice not yet live keeps its `NOT CONNECTED` / `SIMULATED` label.
- **Flag + parity** — the production path is switched on only after the parity gate is green; flipping the flag back restores the previous path with no data loss.
- **Definition of Done** — the phase's tests green, parity zero divergence, receipts verify, rollback works, labels updated.
