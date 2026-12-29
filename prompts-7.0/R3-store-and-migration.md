# R3 · Store and migration

**Ships:** `crates/anl-store` — PostgreSQL 16 (server), SQLite (device), migrations, the 5.4 importer.
**Flag:** `store.postgres`.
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

Move the 50 collections and the receipt ledger from browser storage to a durable store: PostgreSQL on the server, SQLite on the device, with append-only receipts enforced by the database.

## Schema (blueprint §4.1)

```
workspaces · records(workspace_id, collection, id, created, revision, data jsonb)
receipts(workspace_id, seq, prev, hash, ts, type, data, id, created, sig, key_id)   append-only
audit_events · idempotency_keys · api_keys · jobs · workers · checkpoints · webhooks
```

- `UNIQUE(workspace_id, seq)` on receipts; a `BEFORE UPDATE OR DELETE` trigger raises `receipts are append-only`; the same trigger exists in SQLite (`RAISE(ABORT)`).
- SQLite: the same 50 tables + `receipts` + `sync_journal(lamport, op, collection, id, data)` + `meta`.

## Tasks

1. Migrations (`sqlx::migrate!` for PostgreSQL, a numbered migration runner for SQLite).
2. Repositories: generic `records` CRUD with validation; `receipts` append + verify; `audit_events`.
3. `anl import workspace.json` — the 5.4 export (`{format:'agentnetwork-workspace-v1', workspace, digest}`): verify digest → `validateState` (50 schemas) → write in one transaction → verify the chain → write `migration.imported` receipt. Refuse on any mismatch.
4. Sync: `sync_journal` + `push`/`pull` (idempotent by `(workspace, device, lamport)`), receipts merge by `seq`, records last-writer-wins with the loser in `audit_events`.
5. Tests: export → import → digest identical; trigger blocks UPDATE/DELETE; concurrent write conflict → 409; sync converges.

## Acceptance

```
cargo test -p anl-store
anl import workspace.json && anl verify --workspace ws
psql -c "update receipts set data='{}' where seq=0"   # must fail
```

**Done when:** both stores hold the 50 collections + ledger, the importer round-trips the 5.4 export byte-identically, and receipts cannot be rewritten.
