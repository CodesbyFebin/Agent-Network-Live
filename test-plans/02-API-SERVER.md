# 02 · TEST PLAN — API SERVER (`apps/api`)

```{note}
**Part of the AgentNetwork.live — Live v2 Unified test plan set** (10 files).
Companion: `AgentNetwork-Live-v2-MASTER-BLUEPRINT-BUILD-PROMPT.md` (blueprint §10 = suites and CI gates), `prompts/` (the build prompts).
Test IDs are stable: `KER-…` kernel · `API-…` server · `WEB-…` web · `LNX-…` Linux · `MAC-…` macOS · `WIN-…` Windows · `AND-…` Android · `CLI-…` CLI/MCP · `SEC-…` security/qualification.
```

## Conventions (same in every file)

- **Levels:** U unit · C contract · I integration · E e2e · M manual (release checklist only).
- **Fixtures:** `seed()` = the reference workspace (6 agents, 4 tools, 4 contracts + caps, 1 context, 1 skill, 1 board + 4 cards, 2 cells, repo + file, mission, task, pack, genesis receipt).
- **Exit criteria for a release:** every automated test green on the CI matrix; every manual item ticked in the release checklist; suites 8/8 · 14/14 · 4/4 · reference `success:true`.
- **No false green:** a test that cannot run (device missing, service down) is `SKIPPED` and reported as such — never counted as passed.

**Scope:** Fastify gateway, the 17 services, PostgreSQL schema, auth, sync, realtime, webhooks, MCP.
**Runner:** Vitest + `app.inject` (contract), a real Postgres 16 + Redis 7 in CI (integration).

## C — Contract (every endpoint of blueprint §6.2)

| ID | Case | Steps | Expected |
|---|---|---|---|
| API-01 | envelope ok | `GET /api/v1/agents` | `{ok:true,data:{items,nextCursor}}` |
| API-02 | envelope error | unknown route | `{ok:false,error:{code:'NOT_FOUND',…}}` 404 |
| API-03 | 401 no token | `GET /api/v1/agents` without auth | 401 `UNAUTHORIZED` |
| API-04 | 403 wrong scope | key with `read` calling `POST /tasks/:id/seal` | 403 `FORBIDDEN` |
| API-05 | 422 validation | `POST /agents` with `trust:'high'` | 422 `VALIDATION_FAILED` |
| API-06 | 409 conflict | `PATCH` with stale `If-Match` revision | 409 `CONFLICT` + current record |
| API-07 | idempotency | same `Idempotency-Key` twice on `POST /agents` | one record, identical response |
| API-08 | pagination | `GET /receipts?limit=2` then cursor | 2 items, `nextCursor`, no overlap |
| API-09 | receipt on write | `POST /notes` | response has `receipt:{seq,hash}`; `GET /receipts/verify` ok |
| API-10 | records CRUD | create → patch → get → delete on 5 collections | each step returns the record; delete writes a receipt |
| API-11 | receipts verify | `POST /receipts/verify` | `{ok:true,count,head}` |
| API-12 | checkpoint | `POST /receipts/checkpoint` | `{workspace,count,head}` matches |
| API-13 | checkpoint sign/verify | sign → verify with the returned public key | `{valid:true,signatureValid:true}` |
| API-14 | kernel evaluate | POST a hash-cap query | `{ok:true,checks:[],operation:'hash'}` |
| API-15 | kernel execute | same query | `{status:'ALLOW',output:sha256('abc'),receipt}` |
| API-16 | kernel deny | drifted tool | `{status:'DENY',checks:[…drift…]}` 200 with DENY body |
| API-17 | task check | `POST /tasks/:id/check` | `{checks[],score,verdict,verificationDigest}` |
| API-18 | task seal | after a passing check | `{receipt}`; without a fresh check → 422 |
| API-19 | qualification run | `POST /qualification/run` | `{passed:8,total:8,digest}`; run stored |
| API-20 | validation run | `POST /validation/run` | 4 checks |
| API-21 | gate cases | `POST /gates/cases/run` | 14 cases |
| API-22 | replay counterfactual | `POST /replay/counterfactual` | result + idempotency key; replay of the same body returns the same study |
| API-23 | hunt run | `POST /hunt/run {hunter:'spectre'}` | bounty created (status OPEN) + receipt |
| API-24 | bounty stage | `POST /bounties/:id/stage` | status advances; evidence gate enforced |
| API-25 | jobs | create → run → cancel → retry | statuses queued→done / cancelled; retry requeues |
| API-26 | export/import | export workspace → import into a new workspace | digest identical after round-trip |
| API-27 | webhook delivery | register a test sink → trigger an event | `X-ANL-Signature` verifies; retries on 500 |
| API-28 | realtime | WS connect → POST a note | `receipts` channel receives the new receipt |
| API-29 | MCP tools/list | `initialize` then `tools/list` | 13 tools with `inputSchema` |
| API-30 | MCP tools/call deny | call `kernel.execute` with a drifted tool | `isError:true` + reasons |

## I — Integration

| ID | Case | Expected |
|---|---|---|
| API-40 | receipt append is transactional | force a failure after insert → no orphan receipt, no record |
| API-41 | receipts append-only | `UPDATE receipts …` rejected by trigger; `DELETE` rejected |
| API-42 | workspace isolation | workspace A token cannot read workspace B records |
| API-43 | key hashing | create a key → DB stores only `sha256(key)`; plaintext absent |
| API-44 | sync push/pull | two devices, concurrent edits → converge; loser recorded in `audit_events` |
| API-45 | rate limit | 429 after the configured burst on one key |
| API-46 | migration | `001_init.sql` applies on a fresh DB; re-run is a no-op |

## Load (nightly)

| ID | Case | Expected |
|---|---|---|
| API-50 | `GET /records/:collection` 200 rps for 60 s | p95 < 150 ms, 0 errors |
| API-51 | `POST /kernel/execute` 50 rps | p95 < 250 ms |

## Commands

```
pnpm --filter api migrate && pnpm --filter api test
pnpm --filter api openapi > openapi.json
```
**Exit criteria:** every contract case green; no 5xx in the load run; OpenAPI committed.
