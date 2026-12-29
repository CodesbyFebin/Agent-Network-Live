# R4 · Gateway and identity

**Ships:** `crates/anl-gateway` (axum), `crates/anl-identity`.
**Flag:** `gateway.on`.
**Depends on:** R3.
**Ultimate 7.0 MAX** · phase prompt in the 10-file set (`00-OVERVIEW.md` + `R0`…`R9`).
Companion: `blueprint/AgentNetwork-Live-Ultimate-7.0-MAX-BLUEPRINT-BUILD-PROMPT.md` (§7 phases, §11 prompts).

## Guardrails (every phase)

- **Preserve the surface** — interface (AEV6), boot sequence, catalog, navigation (21 sections / 61 tabs), 63 views, 174 action ids, 50 collections, receipt chain, the suites (8/8 · 14/14 · 4/4) and the fixtures. The UI must not change.
- **Fail closed** — deny on any missing/expired/revoked/drifted condition; every write appends a receipt.
- **Honest status** — a slice not yet live keeps its `NOT CONNECTED` / `SIMULATED` label.
- **Flag + parity** — the production path is switched on only after the parity gate is green; flipping the flag back restores the previous path with no data loss.
- **Definition of Done** — the phase's tests green, parity zero divergence, receipts verify, rollback works, labels updated.


## Goal

Put the workspace behind an authenticated, rate-limited gateway with real principals — users, agents, services — and API keys that are hashed at rest.

## Contract (blueprint §5.1)

- Envelope `{ok:true,data}` / `{ok:false,error:{code,message,details}}`; codes 401/403/404/409/422/429/500.
- Order: **authenticate → scope → role → workspace match → handler**; every denial → `audit_events`.
- API keys: `anl_live_` + 43 chars; stored `sha256(key)`; shown once; `last4` for display; scopes `read | route | verify | admin`; expiry; usage counter.
- Sessions: HttpOnly, SameSite=Lax, Secure cookie (web) or bearer (mobile/CLI).
- Roles per workspace: `owner`, `operator`, `member`, `reader`.
- `Idempotency-Key` on every POST (24 h); cursor pagination; rate limit per key and per IP (Redis token bucket).

## Tasks

1. `anl-identity`: principals, keys, sessions, scopes, roles.
2. `anl-gateway`: router, auth extractor, scope/role checks, rate limit, idempotency, error envelope, request tracing.
3. Wire the endpoints of blueprint §2.2 (`/v1/kernel/*`, `/v1/receipts/*`, `/v1/records/*`, `/v1/keys`).
4. CSRF for cookie writes; CORS for the web origin only.
5. Tests: 401/403/404/422/409/429; scope matrix; role matrix; cross-workspace → 404; key revoked → 401; idempotent replay returns the stored response.

## Acceptance

```
cargo test -p anl-gateway -p anl-identity
curl -s localhost:8080/v1/records/agents -H "Authorization: Bearer $KEY" | jq
curl -s localhost:8080/v1/records/agents                        # 401
```

**Done when:** every route authenticates before touching data, keys are hashed at rest, and the scope/role matrix tests pass.
