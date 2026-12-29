# 02 · API SERVER — Fastify + PostgreSQL + Redis + S3

**Platform:** server (Node 20, Fastify 4, PostgreSQL 16, Redis 7, S3-compatible object store)
**Builds:** `apps/api` — the 17 services of blueprint §3.2 behind one gateway.
**Acceptance:** contract tests green for every endpoint; sync round-trip; MCP tools live; OpenAPI published.

```{note}
**Part of a 10-file prompt set** for **AgentNetwork.live — Live v2 Unified**.
Companion files: `00-MASTER.md` (index and order), `AgentNetwork-Live-v2-MASTER-BLUEPRINT-BUILD-PROMPT.md` (the full blueprint, §1–§14 — cite section numbers in your work).
**Source of truth for behaviour:** the 63-view standalone `agentnetwork-live-v2.html` (AEV Master 5.4 line).
```

## 0. Shared contract (identical in every prompt — do not renegotiate it)

**The product.** An offline-first, proof-carrying workspace: agents are registered, work is routed, verified and sealed into a hash-chained receipt ledger, and a fail-closed security kernel constrains every tool call.
**The shape.** 21 nav sections · 63 views · 50 collections · 174 actions · 1 receipt chain · AEV6 design.
**The planes.** HOME · NETWORK · AGENTS · DISCOVER · ROUTER · WORK · VERIFY · RECEIPTS · QUALIFICATION · SECURITY · BUGYTHON · MEMORY · RELEASES · INCIDENTS · DEPLOY · PULL REQUESTS · JOBS QUEUE · API / MCP · AUDIT LOG · SETTINGS · SECURITY NET.

### Hard rules (non-negotiable)

1. **No mocks, no fabricated results.** A view with no data shows an honest empty state, never invented numbers.
2. **Fail closed.** Unknown agent/tool, expired capability, drifted artifact, quarantined context, revoked capability, missing approval → `DENY` with a reason, and the denial is recorded.
3. **Every state change writes a receipt.** The chain must verify after every write.
4. **Honest status.** Label anything not implemented: `NOT CONNECTED`, `SIMULATED`, `METADATA ONLY`, `REFERENCE FIXTURE`.
5. **Local-first.** Works with no server; syncs when a server exists.
6. **No secret leakage.** Keys shown once, stored as SHA-256, never logged, never exported in plaintext.
7. **Determinism.** Canonical JSON (sorted keys) + SHA-256 everywhere.
8. **Accessibility.** WCAG 2.2 AA; 44 px touch targets on Android; focus rings; reduced-motion path for the boot sequence.

### AEV6 design tokens (exact)

```css
:root{
  color-scheme: dark;
  --bg:#050807; --sidebar:#060b09;
  --surface:rgba(255,255,255,.04); --surface2:rgba(255,255,255,.06);
  --line:rgba(255,255,255,.08); --line2:rgba(255,255,255,.16);
  --ink:#fafafa; --muted:#a1a1aa; --dim:#71717a;
  --green:#B6FF2E; --lime:#B6FF2E; --cyan:#22D3EE;
  --amber:#fbbf24; --red:#f87171; --violet:#b78bff;
  --radius:16px;
  --mono:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,monospace;
  --font:'Space Grotesk',system-ui,-apple-system,'Segoe UI',sans-serif;
}
```

### Receipt chain (the spine — implement identically)

```
record = { seq, prev, workspace, ts, type, data, hash, id, created }
hash   = sha256(canonical({seq, prev, workspace, ts, type, data}))
prev   = previous record's hash, "0"*64 for seq 0
canonical(v): null→"null"; string|bool|finite number→JSON.stringify; array→"[…]"; plain object→ keys sorted
digest(v) = sha256(canonical(v));  hash(s) = sha256HexPure(s)
verifyLedger(list, workspace, pin?) → {ok, count, head, reason?}
```

### The executable suites (must pass in your part's tests)

| Suite | Checks |
|---|---|
| Qualification | 8 — SHA-256 empty vector, SHA-256 `"abc"`, empty ledger rejected, incomplete receipt rejected, malformed threshold rejected, capability mismatch denied, tampered receipt detected, valid receipt accepted |
| Gate cases (G6) | 14 — baseline ALLOW + 13 DENY mutations (unknown principal, contract, expired, scope, quota, context, drift, skill, revoke, trust, approval, key, receipt) |
| Validation | 4 — receipt chain, orphan references, duplicate ids, workspace schema |

### Definition of Done (every feature you ship)

- [ ] Renders from real records, or an honest empty state.
- [ ] Every action calls a real function/endpoint; errors surface as toasts.
- [ ] Writes append a receipt; `verifyLedger` stays `ok`.
- [ ] Works offline; syncs when online.
- [ ] Covered by a test; documented in the module matrix (§4 of the blueprint).
- [ ] Present on this platform, or explicitly marked not-applicable with a reason.

---

## 1. Your scope

```
apps/api/
  src/gateway.ts        Fastify instance, auth hook, rate limit, idempotency, error envelope
  src/services/identity.ts   sessions · API keys · scopes · roles
  src/services/records.ts    generic CRUD over the 50 collections (+ per-collection validators)
  src/services/receipts.ts   append · verify · checkpoint · sign/verify (Ed25519)
  src/services/kernel.ts     wraps packages/kernel: evaluate, execute, gate cases, qualification
  src/services/jobs.ts       BullMQ queue · run/cancel/retry · schedules
  src/services/sync.ts       push/pull journal
  src/services/search.ts     full-text (tsvector) + optional Qdrant
  src/services/export.ts     workspace export/import, inventory CSV, audit md
  src/services/webhooks.ts   signed outbound delivery + retries
  src/services/realtime.ts   WebSocket channels
  src/services/mcp.ts        MCP server (STDIO + Streamable HTTP)
  migrations/            001_init.sql … (tables in blueprint §5)
```

## 2. Data layer

- Tables: `workspaces`, `records(workspace_id, collection, id, created, revision, data jsonb, PK(workspace_id, collection, id))`, `receipts(workspace_id, seq, prev, hash, ts, type, data jsonb, id, created, UNIQUE(workspace_id, seq))`, `audit_events`, `idempotency_keys`, `api_keys(hash, last4, scopes, expiry, limit, usage, status)`.
- Every write is one transaction: **validate → mutate → append receipt → emit event → write audit**.
- `receipts` is append-only: no UPDATE/DELETE grants; a DB trigger rejects any change.
- Optimistic concurrency: `PATCH` takes `If-Match: <revision>`; mismatch → `409 CONFLICT` with the current record.
- Workspace isolation is enforced in the query layer (`workspace_id` from the session, never from the body).

## 3. HTTP contract

- Base `/api/v1`. Envelope `{ok:true,data}` / `{ok:false,error:{code,message,details}}`.
- Codes: `UNAUTHORIZED 401`, `FORBIDDEN 403`, `NOT_FOUND 404`, `VALIDATION_FAILED 422`, `CONFLICT 409`, `POLICY_DENIED 403`, `RATE_LIMITED 429`, `INTERNAL 500`.
- `Idempotency-Key` on every POST (stored 24 h, replay returns the stored response).
- Cursor pagination `?limit=50&cursor=…` → `{items, nextCursor}`.
- Every mutating response includes `receipt: {seq, hash}`.
- Endpoints: blueprint §6.2 (records, receipts, kernel, tasks, qualification, replay, hunt, jobs, export, realtime). Add `/health`, `/openapi.json`, `/metrics`.
- MCP tools (blueprint §6.3) exposed with JSON Schema, `readOnlyHint` where true, same policy evaluation as REST.
- Webhooks: `X-ANL-Signature: sha256=<hmac(body, secret)>`, 3 retries with backoff, dead-letter after 24 h.
- Realtime: `ws /realtime?workspace=…&token=…` channels `receipts`, `events`, `jobs`, `presence`.

## 4. Auth

- API keys `anl_live_` + 43 chars; store `sha256(key)` only; show the key once on creation; `last4` for display; scopes `read | route | verify | admin`; expiry; usage counter incremented per call.
- Sessions: HttpOnly, SameSite=Lax cookie for the web app; bearer for mobile/CLI.
- Roles per workspace: `owner`, `operator`, `member`, `reader`. Every denial → `audit_events` with `kernel.deny` or `auth.deny`.

## 5. Sync

`POST /api/v1/sync/push` — batch `{deviceId, lamport, ops:[{collection,id,op,data}]}`, idempotent by `(workspace, deviceId, lamport)`; receipts merge by `seq` (append-only); records are last-writer-wins by `revision`, losers kept in `audit_events`.
`GET /api/v1/sync/pull?since=<lamport>` — returns changed records + receipts.

## 6. Tests

- **Contract** (Vitest + `app.inject`): every endpoint — 200, 401, 403, 404, 422, idempotent replay, pagination.
- **Receipts**: append 100 → verify ok; tamper in DB → verify fails; trigger blocks UPDATE.
- **Kernel routes**: evaluate/execute match the in-process kernel byte for byte.
- **Sync**: push/pull round-trip on two devices converges; conflicting record keeps a conflict event.
- **Auth**: key scopes enforced; revoked key → 401; expired → 401.
- **Load**: 200 rps on `GET /records/:collection` p95 < 150 ms.

## 7. Acceptance commands

```
pnpm --filter api migrate && pnpm --filter api test
pnpm --filter api openapi > openapi.json     # spec committed
curl -s localhost:3000/health | jq           # {ok:true,version}
```
