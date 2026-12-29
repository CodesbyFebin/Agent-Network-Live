# R9 · Surfaces, SDK, MCP

**Ships:** `@agentnetwork/sdk` (TS), `anl-sdk` (Rust), OpenAPI 3.1, the MCP server, and the surface cutover.
**Flag:** per surface.
**Depends on:** R1–R8.
**Ultimate 7.0 MAX** · phase prompt in the 10-file set (`00-OVERVIEW.md` + `R0`…`R9`).
Companion: `blueprint/AgentNetwork-Live-Ultimate-7.0-MAX-BLUEPRINT-BUILD-PROMPT.md` (§7 phases, §11 prompts).

## Guardrails (every phase)

- **Preserve the surface** — interface (AEV6), boot sequence, catalog, navigation (21 sections / 61 tabs), 63 views, 174 action ids, 50 collections, receipt chain, the suites (8/8 · 14/14 · 4/4) and the fixtures. The UI must not change.
- **Fail closed** — deny on any missing/expired/revoked/drifted condition; every write appends a receipt.
- **Honest status** — a slice not yet live keeps its `NOT CONNECTED` / `SIMULATED` label.
- **Flag + parity** — the production path is switched on only after the parity gate is green; flipping the flag back restores the previous path with no data loss.
- **Definition of Done** — the phase's tests green, parity zero divergence, receipts verify, rollback works, labels updated.


## Goal

Hand every shell the same typed client and switch the surfaces to the production path — without changing a pixel of the preserved UI.

## Scope

| Surface | Change |
|---|---|
| Web PWA | SDK client; gateway when online, offline kernel + IndexedDB fallback; same 63 views |
| Android | Room stays the device store; WorkManager sync to the gateway; Kotlin kernel as the offline mirror; UniFFI to the Rust kernel optional |
| Tauri desktop | sidecar runs `anl-kernel` locally; SQLite file shared; optional remote gateway |
| Rust CLI | `anl` links `anl-sdk`; in-process kernel when a local store is configured |
| API / MCP | gateway live; `/mcp` STDIO + Streamable HTTP with the 22 tools of blueprint §5.3 |

## SDK contract

- Same error codes, pagination (`limit`, `cursor`) and idempotency semantics as the gateway.
- Generated/validated against OpenAPI 3.1 (`/openapi.json`).
- MCP tools carry JSON Schema, `readOnlyHint` where true, and return `isError:true` with the check strings on a denied call.

## Tasks

1. Generate the OpenAPI 3.1 document from the gateway routes.
2. Ship `@agentnetwork/sdk` and `anl-sdk` with the full surface (records, kernel, receipts, tasks, jobs, hunt, replay, git, sync, realtime).
3. MCP server: 22 tools, STDIO + HTTP.
4. Wire the four shells; keep the offline fallback; boot sequence unchanged; `bootdiag` shows kernel role, key id and store.
5. Tests: 63-view sweep on both kernels; MCP tools/list + tools/call including a denied call; offline → online sync.

## Acceptance

```
pnpm --filter sdk test && cargo test -p anl-sdk
anl mcp serve --stdio < fixtures/initialize.json
pnpm e2e --grep "63 views"
```

**Done when:** every surface talks to the gateway, the offline path still works, and the preserved UI is pixel-identical.
