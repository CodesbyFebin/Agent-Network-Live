(blueprint-70)=
# AgentNetwork.live — Ultimate 7.0 MAX
# Proof-Carrying Agentic Security & Engineering Control Plane
## MASTER BLUEPRINT · PRODUCTION ARCHITECTURE · BUILD PROMPT (v7.0)

**Edition:** Ultimate 7.0 MAX · **Predecessor:** Live v2 Unified (AEV Master 5.4 standalone, 63 views)
**Directive:** *Preserve the current interface, boot sequence, catalog, navigation and all existing local features. Replace the underlying reference architecture progressively with real production infrastructure.*
**Surfaces:** Web PWA · Android · Tauri Desktop (Linux/macOS/Windows) · Rust CLI · API / MCP (authenticated gateway + shared SDK)
**Kernel:** Rust security kernel — authoritative policy · admission · identity · evidence
**Modules:** ToolDrift · ChainReact · ProofCore · ReplayX · AION · AutoVerify · AgentGit · Bugython
**Substrate:** SQLite (device) · PostgreSQL 16 (server) · signed receipts · isolated workers

---

## 0. THE CONTRACT

### 0.1 What must be preserved (non-negotiable)

Everything that already works in `agentnetwork-live-v2.html` stays, unchanged in behaviour and look:

```{important}
| Preserved | Detail |
|---|---|
| **Interface** | AEV6 design system — `#050807` ground, translucent white panels, lime `#B6FF2E`, cyan `#22D3EE`, amber, red, Space Grotesk + JetBrains Mono, 16 px radii, bracketed badges, lime active nav item |
| **Boot sequence** | 7 phases (KERNEL INIT → CONTEXT VAULT MOUNT → SWARM HANDSHAKE → VERIFIER POLICY LOAD → RECEIPT CHAIN SYNC → DEPLOY GATES ARMED → SYSTEM READY), countdown, module-registry reveal, SKIP BOOT, replay from the header, once per session |
| **Navigation** | 21 sections, 61 tabs: HOME · NETWORK · AGENTS · DISCOVER · ROUTER · WORK · VERIFY · RECEIPTS · QUALIFICATION · SECURITY · BUGYTHON · MEMORY · RELEASES · INCIDENTS · DEPLOY · PULL REQUESTS · JOBS QUEUE · API / MCP · AUDIT LOG · SETTINGS · SECURITY NET |
| **Catalog** | 60 entries in 12 suites with review states (not-started → in-review → blocked → ready-for-review → retired) |
| **Views** | 63 views, their titles, subtitles and the 174 action ids (`task-check`, `gate-toggle`, `hunt`, `catalog-cycle`, `g6-qual`, …) |
| **Data model** | 50 collections with the field schemas and invariants of blueprint §5 (v5.4) |
| **Receipt chain** | canonical JSON, SHA-256, `seq/prev/workspace/ts/type/data/hash/id/created`, `verifyLedger` rules |
| **Suites** | qualification 8/8 · gate cases 14/14 · validation 4/4 · reference run (ALLOW + DENY + verify) |
| **Fixtures** | 6 agents (SENTINEL, FORGE, ORACLE, SEALER, VERIFIER, ARCHITECT) · 4 tools · 6 hunters · 4 targets · 10 ASI cases · 7 gates D1–D7 |
| **Local-first** | works with no server; every feature usable offline; syncs when online |
| **Honesty** | anything not yet replaced stays labelled `NOT CONNECTED` / `SIMULATED` / `METADATA ONLY` — never a claim the code cannot back |
```

### 0.2 What changes (the 7.0 delta)

The **reference** implementations become **production** implementations, one module at a time, behind the same UI and the same contracts:

| Reference (5.4) | Production (7.0) |
|---|---|
| TypeScript kernel in the browser | **Rust security kernel** — authoritative policy, admission, identity, evidence; TS kernel kept as the offline mirror |
| `localStorage` / IndexedDB workspace | **SQLite** (device, rusqlite) + **PostgreSQL 16** (server, sqlx); receipts append-only with a DB trigger |
| Unauthenticated local keys | **Authenticated gateway** — sessions, API keys (`anl_live_`), scopes, workspace roles, rate limits |
| Unsigned receipts | **Signed receipts** — Ed25519 per workspace key; signed checkpoints; proof bundles |
| In-browser simulation of jobs | **Isolated workers** — process isolation, CPU/memory/time limits, egress allowlist, receipt per run |
| No shared client library | **Shared SDK** — TypeScript `@agentnetwork/sdk`, Rust `anl-sdk`, OpenAPI 3.1, MCP tools |
| Rust control plane = `NOT CONNECTED` | **Rust control plane connected** — the kernel is the authority; the UI reads its decisions |

### 0.3 The one rule that makes "progressive" safe

**Dual-run parity.** While a module is being replaced, the reference kernel and the production kernel run side by side on the same inputs; the UI consumes the production result only when the parity harness reports **zero divergence** on the golden vectors (8 qualification, 14 gate cases, 4 validation, plus the module's own vectors). Any divergence is a blocking defect and flips the feature flag back to `reference`.

```
FEATURE_FLAG=kernel.rust        off → TS kernel        on → Rust kernel (parity-gated)
FEATURE_FLAG=store.postgres     off → SQLite/local     on → PostgreSQL
FEATURE_FLAG=evidence.signed    off → plain receipts   on → Ed25519-signed receipts
FEATURE_FLAG=workers.isolated   off → in-process jobs  on → isolated worker pool
```

### 0.4 Definition of Done (every phase)

- [ ] The preserved surface behaves exactly as in 5.4 (regression suite green).
- [ ] The new production path is authoritative for its slice; the reference path still passes its own tests.
- [ ] Parity harness: zero divergence on the golden vectors.
- [ ] Receipts written by the new path verify with the same `verifyLedger` (and the signature verifies when signing is on).
- [ ] Rollback: flipping the flag restores the previous path with no data loss (migration is additive).
- [ ] Honest status labels updated in the UI (`NOT CONNECTED` removed only when the phase is live).
- [ ] CI green: the ten gates of blueprint §10 plus the production gates of §12 here.

---

## 1. ARCHITECTURE — THE PRODUCTION STACK

```
┌───────────────────────────────────────────────────────────────────────────────────┐
│  SURFACES                                                                         │
│  Web PWA (React/Vite)  ·  Android (Kotlin/Compose)  ·  Tauri Desktop (Linux/macOS/Windows) │
│  Rust CLI (anl)        ·  API / MCP clients                                       │
└───────────────┬───────────────────────────────────────────────────────────────────┘
                │  @agentnetwork/sdk (TS) · anl-sdk (Rust) · OpenAPI 3.1 · MCP tools
┌───────────────▼───────────────────────────────────────────────────────────────────┐
│  AUTHENTICATED GATEWAY   (axum, Rust)                                             │
│  TLS · sessions · API keys anl_live_… · scopes · workspace roles · rate limit ·   │
│  idempotency · CSRF · audit · request tracing                                     │
└───────────────┬───────────────────────────────────────────────────────────────────┘
                │  gRPC/HTTP internal, mTLS optional
┌───────────────▼───────────────────────────────────────────────────────────────────┐
│  RUST SECURITY KERNEL  (the authority — one binary, several roles)                │
│  ┌──────────────┬──────────────┬──────────────┬──────────────────────────────┐   │
│  │ POLICY       │ ADMISSION    │ IDENTITY     │ EVIDENCE                      │   │
│  │ policy(q)    │ agents, caps │ principals,  │ receipts, signing (Ed25519),  │   │
│  │ execute(q)   │ contracts,   │ keys, scopes,│ checkpoints, proof bundles,   │   │
│  │ fail-closed  │ trust,       │ sessions     │ chain verify, append-only     │   │
│  │              │ approvals    │              │                               │   │
│  └──────────────┴──────────────┴──────────────┴──────────────────────────────┘   │
│  MODULES: ToolDrift · ChainReact · ProofCore · ReplayX · AION · AutoVerify ·      │
│           AgentGit · Bugython                                                     │
└───────────────┬───────────────────────────────────────────────────────────────────┘
                │
┌───────────────▼───────────────────────────────────────────────────────────────────┐
│  WORKERS (isolated)   per-job sandbox: process isolation, cgroup/Job Objects,     │
│  seccomp/Landlock (Linux) · AppContainer (Windows) · sandbox-exec (macOS) ·       │
│  CPU/mem/wall-clock limits · egress allowlist via proxy · receipt per run         │
└───────────────┬───────────────────────────────────────────────────────────────────┘
                │
┌───────────────▼───────────────────────────────────────────────────────────────────┐
│  DURABLE STORAGE                                                                  │
│  PostgreSQL 16 (server: records, receipts, audit, keys, jobs)                     │
│  SQLite (device: same schema, offline queue, sync journal)                        │
│  Content-addressed artifact store (local CAS dir or S3-compatible)                │
│  Redis 7 (queue, rate limits, pub/sub) · optional Qdrant (search)                 │
└───────────────────────────────────────────────────────────────────────────────────┘
```

### 1.1 The Rust security kernel — the authority

One binary `anl-kernel` with four responsibilities and one rule: **deny by default**.

| Responsibility | What it owns | Contract |
|---|---|---|
| **Policy** | `policy(s, q) → {ok, operation, checks[]}` and `execute(s, q)` — the same 14 checks and the same check strings as the TS kernel | `POST /v1/kernel/evaluate`, `/v1/kernel/execute`; crate `anl-policy` |
| **Admission** | agent registration, capability binding, contracts, trust thresholds, approvals for irreversible actions | `/v1/agents`, `/v1/contracts`, `/v1/caps`, `/v1/approvals`; crate `anl-admission` |
| **Identity** | principals (human, agent, service), API keys (`anl_live_` + 43 chars, SHA-256 stored), scopes, sessions, workspace roles | `/v1/auth/*`, `/v1/keys`; crate `anl-identity` |
| **Evidence** | receipt append, chain verify, Ed25519 signing, checkpoints, proof bundles, replay capture | `/v1/receipts/*`; crate `anl-evidence` |

**Parity contract:** the Rust kernel must reproduce the TS kernel exactly — same canonical JSON (sorted keys), same SHA-256, same receipt body, same check strings in the same order, same decision on all golden vectors. The golden vectors are JSON files checked into the repo:

```
vectors/
  qualification.json   8 checks, expected pass/fail + detail
  gate-cases.json      14 cases: seed mutation, expected decision, expected check
  validation.json      4 checks
  policy-matrix.json   every rule × allow/deny
  receipts.json        chain fixtures incl. tamper cases
```

A `cargo test --test parity` run loads them and asserts byte-equal outputs against the TS kernel's recorded results.

### 1.2 The eight modules

Each module keeps its view(s) and its actions; what changes is where the work happens.

| Module | Reference today | Production 7.0 | Views | Crate / service |
|---|---|---|---|---|
| **ToolDrift** | `tools.approved` vs `digest(artifact)` checked in the browser | artifact digests computed and pinned by the kernel; drift events persisted; baseline approval is an admitted, receipted action | `drift`, `secgates` | `anl-toolDrift` |
| **ChainReact** | `chainRules` evaluated over the last two replay captures | rules stored server-side; the kernel evaluates the **effect log** (not just the last two) on every execute; violations produce a signed denial receipt | `chain`, `gateway` | `anl-chainReact` |
| **ProofCore** | receipt chain in localStorage | append-only ledger in PostgreSQL with a trigger; Ed25519-signed receipts and checkpoints; proof bundles exported as verifiable files | `proof`, `trace` | `anl-evidence` |
| **ReplayX** | counterfactual recompute in the browser | deterministic replay from the stored snapshot by the kernel; branch studies persisted with idempotency keys; no effects | `replay` | `anl-replayx` |
| **AION** | swarm records + queued jobs in memory | orchestration service: swarms, leads, members, capability requirements; job scheduling on the isolated worker pool | `swarm`, `jobs`, `pipeline` | `anl-aion` |
| **AutoVerify** | `autoverify` → task at INTAKE | verification pipeline in workers: static checks, the 4 task checks, evidence hashes; results sealed | `autoverify`, `verify`, `verifylab`, `tasks` | `anl-autoverify` |
| **AgentGit** | repos/files/branches/commits in the workspace | real Git object model (blob/tree/commit with Git hashing), content-addressed store, provenance proofs | `git`, `blackboard` | `anl-agentgit` |
| **Bugython** | bounties/hunts simulated in the browser | authorized-testing workflow: scope-locked programs, hunts on lab fixtures only, triage, evidence, payout metadata | `bounty`, `hunt`, `arena`, `sechunt`, `seccatalog`, `seclab` | `anl-bugython` |

**Rule for Bugython in production:** the scope lock is enforced by the kernel — a hunt without an authorized scope is a `DENY`, and no network egress leaves the worker except to the allowlisted lab endpoints.

### 1.3 Durable storage and independent trust

- **PostgreSQL 16** is the system of record on the server: `workspaces`, `records`, `receipts`, `audit_events`, `idempotency_keys`, `api_keys`, `jobs`, `workers`, `checkpoints`.
- **SQLite** (rusqlite) is the device store: the same 50 collections, the same receipt table, a `sync_journal` with a Lamport counter.
- **Signed receipts:** every receipt may carry `sig` (Ed25519 over the receipt hash) and `key_id`. Signatures live outside the hashed body (`sig`, `key_id` are excluded exactly like `id` and `created`), so a v1 receipt still verifies and a v2 receipt verifies **and** proves authorship.
- **Independent trust:** checkpoints are signed and can be pinned out-of-band (`anl receipts verify --pin checkpoint.json`). A verifier needs only the public key, the checkpoint and the receipts — no database, no server.
- **Content-addressed artifacts:** blobs keyed by SHA-256 in a local CAS directory or an S3-compatible bucket; the DB stores only the digest.

---

## 2. WIRE ARCHITECTURE — SERVICE ↔ ENDPOINT ↔ TABLE ↔ EVENT

### 2.1 Services (one binary `anl-kernel`, roles selected by subcommand)

| Role | Listens | Owns | Endpoints |
|---|---|---|---|
| `gateway` | HTTPS :443 | auth, routing, rate limit, idempotency | `/v1/*` |
| `kernel` | internal | policy, admission, identity, evidence | `/v1/kernel/*`, `/v1/receipts/*`, `/v1/agents/*`, `/v1/keys/*` |
| `aion` | internal | swarms, jobs, schedules | `/v1/swarms`, `/v1/jobs` |
| `autoverify` | internal | task verification, seals | `/v1/tasks/:id/check`, `/v1/tasks/:id/seal` |
| `replayx` | internal | replays, branch studies | `/v1/replay/*` |
| `agentgit` | internal | repos, objects, PRs | `/v1/git/*` |
| `bugython` | internal | programs, hunts, bounties | `/v1/hunt/*`, `/v1/bounties/*` |
| `worker` | none | isolated job execution | pulled from the queue |
| `mcp` | stdio / HTTP :8787 | MCP tools over the same kernel | `/mcp` |

### 2.2 Endpoint → table → event

| Endpoint | Table(s) | Event (receipt type) |
|---|---|---|
| `POST /v1/kernel/evaluate` | `records` (read), `chain_rules` | — (no write) |
| `POST /v1/kernel/execute` | `records`, `receipts`, `replays` | `gateway.allow` / `gateway.denied` |
| `POST /v1/receipts/verify` | `receipts` | — |
| `POST /v1/receipts/checkpoint` | `receipts`, `checkpoints` | `evidence.checkpoint` |
| `POST /v1/receipts/checkpoint/sign` | `checkpoints`, `keys` | `evidence.signed` |
| `POST /v1/agents` · `PATCH /v1/agents/:id` | `records.agents` | `admission.agent` |
| `POST /v1/contracts` · `POST /v1/caps` | `records.contracts`, `records.caps` | `admission.binding` |
| `POST /v1/approvals` · `POST /v1/approvals/:id/accept` | `records.approvals` | `admission.approval` |
| `POST /v1/keys` · `DELETE /v1/keys/:id` | `api_keys` | `identity.key.issued` / `.revoked` |
| `POST /v1/tasks/:id/check` | `records.tasks`, `records.qualificationRuns` | `task.verified` |
| `POST /v1/tasks/:id/seal` | `records.tasks`, `receipts` | `task.sealed` |
| `POST /v1/jobs` · `/run` · `/cancel` | `jobs`, `workers` | `job.queued` / `.started` / `.finished` |
| `POST /v1/hunt/run` | `records.bounties`, `records.huntResults` | `security.hunt` |
| `POST /v1/bounties/:id/stage` | `records.bounties` | `bounty.<STAGE>` |
| `POST /v1/replay/counterfactual` | `records.branchStudies` | `replay.decision` |
| `POST /v1/git/commit` | `records.commits`, `records.files`, CAS | `agentgit.commit` |
| `POST /v1/qualification/run` | `records.qualificationRuns` | `qualification.suite` |
| `POST /v1/validation/run` | `records.qualificationRuns` | `validation.run` |
| `POST /v1/sync/push` · `GET /v1/sync/pull` | all + `sync_journal` | `sync.applied` |
| `POST /v1/webhooks` | `webhooks` | `webhook.delivered` |

Every write is one transaction: **validate → mutate → append receipt → sign (if enabled) → emit event → audit**.

### 2.3 Events (receipt types, 7.0 additions marked +)

```
+ admission.agent · admission.binding · admission.approval
+ identity.key.issued · identity.key.revoked · identity.session
+ evidence.checkpoint · evidence.signed · evidence.bundle
+ job.queued · job.started · job.finished · job.failed
+ worker.spawned · worker.terminated · worker.limit_hit
+ agentgit.commit · agentgit.pr · agentgit.proof
+ autoverify.scan · autoverify.verdict
+ replay.decision · branch.study
+ sync.applied · webhook.delivered
  (existing) genesis · task.* · gateway.* · gate.toggle · security.hunt · bounty.* ·
  qualification.* · validation.run · release.sealed · deploy.* · drift.* · context.quarantined
```

---

## 3. THE RUST SECURITY KERNEL — SPEC

### 3.1 Crate layout

```
crates/
  anl-core/        types, canonical JSON, sha256, receipt body, verifyLedger, ids, time
  anl-policy/      policy(s, q), execute(s, q), 14 checks, check strings, Decision
  anl-admission/   agents, templates, contracts, caps, trust thresholds, approvals
  anl-identity/    principals, api keys (sha256), scopes, sessions, workspace roles
  anl-evidence/    ledger append, Ed25519 sign/verify, checkpoints, proof bundles
  anl-store/       sqlx (PostgreSQL) + rusqlite (SQLite) repositories, migrations
  anl-toolDrift/   artifact digest pinning, drift events
  anl-chainReact/  effect-log rule evaluation
  anl-replayx/     counterfactual replay, branch studies
  anl-aion/        swarms, job scheduling, worker dispatch
  anl-autoverify/  task checks, verification digests, seals
  anl-agentgit/    git object model (blob/tree/commit), CAS, provenance
  anl-bugython/    programs, scope lock, hunts, triage, bounty flow
  anl-workers/     isolated worker runtime (spawn, limits, egress proxy)
  anl-gateway/     axum server: auth, rate limit, idempotency, routes
  anl-mcp/         MCP server (STDIO + Streamable HTTP)
  anl-cli/         the `anl` binary
  anl-ffi/         UniFFI bindings for Android (Kotlin) and Tauri
```

### 3.2 Core types (mirror of `kernel-skeleton/src/types.ts`)

```rust
pub struct Receipt {
    pub seq: u64, pub prev: String, pub workspace: String,
    pub ts: String, pub r#type: String, pub data: serde_json::Value,
    pub hash: String, pub id: String, pub created: String,
    pub sig: Option<String>,      // v2: Ed25519 over hash (excluded from the hashed body)
    pub key_id: Option<String>,   // v2: signing key id (excluded from the hashed body)
}

pub struct Query { pub agent: String, pub tool: String, pub cap: String, pub input: String,
                   pub context: Option<String>, pub skill: Option<String>,
                   pub approval: Option<String>, pub bearer: Option<String>,
                   pub require_key: bool }

pub struct Decision { pub ok: bool, pub operation: String, pub checks: Vec<String> }
```

`canonical(v)` — same algorithm as `canonical.ts`: sorted keys, `JSON.stringify` for string/bool/finite number, arrays, plain objects, error otherwise.
`hash(s)` — SHA-256 over UTF-8 (`sha2` crate), must match the TS pure-JS implementation byte for byte.
`digest(v)` — `hash(canonical(v))`.

### 3.3 policy — the 14 checks (same strings, same order)

```
1  Unknown or inactive agent
2  Unknown or inactive tool
3  Missing or revoked capability
4  Contract binding mismatch
5  Capability binding or scope mismatch
6  Expired capability or exhausted quota
7  Observed tool artifact drift
8  Insufficient principal trust
9  Quarantined or invalid context
10 Unlocked, unvalidated or changed skill
11 Human approval required for irreversible action      (operation == "note")
12 Target revoked
13 Missing or invalid local bearer key                   (require_key)
14 ChainReact: prohibited effect sequence
```

`policy` never panics on a bad query: missing records are simply failed checks.
`execute` writes `gateway.allow` or `gateway.denied`, stores a replay capture
(`request` sanitised — bearer redacted — `decision`, `output`, `checks`, `policy`, `snapshot` of the 9 collections) and decrements the capability quota on success.

### 3.4 Evidence — signing and verification

```
sign_receipt(key: &Ed25519Key, r: &mut Receipt) -> Result<()>   // sig = ed25519(hash bytes), key_id = key id
verify_receipt(r: &Receipt, key: &Ed25519PublicKey) -> Result<()>
verify_ledger(list: &[Receipt], workspace: &str, pin: Option<&Checkpoint>) -> VerifyResult
checkpoint(workspace, count, head) -> Checkpoint                  // signable
proof_bundle(workspace, from_seq, to_seq) -> ProofBundle          // receipts + checkpoint + public key
```

- `verifyLedger` rules unchanged (seq contiguous, workspace match, prev link, ts/created, type/id/hash, digest).
- Signature check is **additional**: `sig` and `key_id` are not part of the hashed body.
- A proof bundle is a single JSON file: `{version, workspace, receipts[], checkpoint, publicKey, keyDigest}` — verifiable offline with `anl receipts verify --bundle`.
- Keys: one Ed25519 key per workspace (generated on first run, stored in the OS keychain or a KMS); rotation adds a new `key_id`; old signatures stay valid.

### 3.5 Identity and admission

- **Principals:** `user`, `agent`, `service`. An agent is a principal **and** a record in `agents`.
- **API keys:** `anl_live_` + 43 chars; stored as `sha256(key)`; shown once; scopes `read | route | verify | admin`; expiry; usage counter.
- **Sessions:** HttpOnly cookie (web) or bearer (mobile/CLI); 30-day rolling.
- **Workspace roles:** `owner`, `operator`, `member`, `reader` — enforced in the gateway before any handler.
- **Admission flow (receipted):** register agent → bind capability to a tool + contract → trust threshold → approve irreversible actions (`note`, deploy, release seal).

### 3.6 Isolated workers

```
worker pool
  spawn(job) → sandboxed process
     Linux   : cgroup v2 (cpu.max, memory.max) + Landlock + seccomp filter + network namespace (egress proxy only)
     Windows : Job Object (limits) + AppContainer / Low integrity + egress via proxy
     macOS   : sandbox-exec profile + rlimit
  limits  : wall-clock 60 s default, CPU 1 core, memory 512 MB, output ≤ 1 MB
  egress  : proxy allowlist per job; no other network
  evidence: job.started / job.finished receipts with input digest, output digest, exit code, duration
```

A worker never receives a credential: the kernel performs the privileged step and hands the worker only data. A job that exceeds a limit is killed and recorded as `worker.limit_hit`.

---

## 4. STORAGE — SQLITE, POSTGRESQL, MIGRATIONS

### 4.1 PostgreSQL (server)

```sql
workspaces(id text pk, name text, created timestamptz, settings jsonb)
records(workspace_id text, collection text, id text, created timestamptz, revision bigint,
        data jsonb, primary key (workspace_id, collection, id))
receipts(workspace_id text, seq bigint, prev text, hash text, ts timestamptz, type text,
         data jsonb, id text, created timestamptz, sig text, key_id text,
         primary key (workspace_id, seq))
audit_events(id bigserial pk, workspace_id text, actor text, action text, entity text, detail jsonb, ts timestamptz)
idempotency_keys(workspace_id text, key text, response jsonb, created timestamptz, primary key (workspace_id, key))
api_keys(id text pk, workspace_id text, name text, hash text unique, last4 text, scopes text[],
         expiry timestamptz, "limit" int, usage int, status text)
jobs(id text pk, workspace_id text, title text, agent text, kind text, input jsonb, status text,
     created timestamptz, started timestamptz, finished timestamptz, result jsonb)
workers(id text pk, host text, pid int, job_id text, started timestamptz, finished timestamptz,
        exit_code int, cpu_ms int, rss_kb int, limit_hit bool)
checkpoints(workspace_id text, count bigint, head text, sig text, key_id text, created timestamptz)
webhooks(id text pk, workspace_id text, url text, events text[], secret_hash text, active bool)
```

Append-only enforcement:

```sql
create or replace function receipts_no_change() returns trigger language plpgsql as $$
begin raise exception 'receipts are append-only'; end $$;
create trigger receipts_immutable before update or delete on receipts
  for each row execute function receipts_no_change();
```

### 4.2 SQLite (device)

Same 50 tables + `receipts` + `sync_journal(lamport bigint, op text, collection text, id text, data jsonb)` + `meta(key text, value text)`.
`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;` receipts table has `BEFORE UPDATE/DELETE` triggers that `RAISE(ABORT)`.

### 4.3 Migration from the 5.4 standalone

`anl import workspace.json` accepts the standalone export `{format:'agentnetwork-workspace-v1', workspace, digest}`:

1. verify `digest(workspace)` — refuse on mismatch;
2. run `validateState` (50 schemas, invariants);
3. write the workspace into SQLite or PostgreSQL in one transaction;
4. verify the receipt chain before commit;
5. write `migration.imported` receipt.

The standalone keeps working unchanged; the import is one-way and additive.

### 4.4 Sync

- Local writes get `lamport++` and a `sync_journal` row.
- `POST /v1/sync/push` batches `{deviceId, lamport, ops[]}` — idempotent by `(workspace, deviceId, lamport)`.
- Receipts merge by `seq` (append-only, never rewritten); records last-writer-wins by `revision`, losers kept in `audit_events`.
- `GET /v1/sync/pull?since=<lamport>` returns changed records + receipts.
- A `workspace` id mismatch refuses the merge.

---

## 5. AUTHENTICATED GATEWAY · SHARED SDK · API / MCP

### 5.1 Gateway rules

- TLS everywhere; HSTS; strict CSP on the web app (`default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'`).
- Auth: bearer `anl_live_…` or session cookie (HttpOnly, SameSite=Lax, Secure); CSRF token for cookie writes.
- Authorization order: **authenticate → scope → role → workspace match → handler**; every denial is an `audit_events` row.
- Rate limits per key and per IP (Redis token bucket); `429` with `Retry-After`.
- `Idempotency-Key` on every POST (24 h); replay returns the stored response.
- Envelope: `{ok:true,data}` / `{ok:false,error:{code,message,details}}`; codes `UNAUTHORIZED 401`, `FORBIDDEN 403`, `NOT_FOUND 404`, `VALIDATION_FAILED 422`, `CONFLICT 409`, `POLICY_DENIED 403`, `RATE_LIMITED 429`, `INTERNAL 500`.
- Every mutating response includes `receipt:{seq,hash,sig?}`.

### 5.2 Shared SDK

| Package | Language | Surface |
|---|---|---|
| `@agentnetwork/sdk` | TypeScript | `client(workspace, token)` — records, kernel, receipts, tasks, jobs, hunt, replay, git, sync, realtime; the offline kernel (`@agentnetwork/kernel`) is bundled so the SDK works with no server |
| `anl-sdk` | Rust | the same surface, `reqwest` + `serde`; used by the CLI, the Tauri sidecar and the FFI |
| `agentnetwork` (optional) | Python | thin REST client generated from OpenAPI |

All three are generated/validated against **OpenAPI 3.1** (`/openapi.json`) and share the same error codes, pagination (`limit`, `cursor`) and idempotency semantics.

### 5.3 MCP

Tools (same policy path as REST, JSON Schema inputs, `readOnlyHint` where true):

`kernel.evaluate` · `kernel.execute` · `records.list` · `records.get` · `records.create` · `records.update` · `receipts.verify` · `receipts.checkpoint` · `tasks.check` · `tasks.seal` · `qualification.run` · `validation.run` · `gates.cases` · `hunt.run` · `catalog.list` · `search.query` · `export.workspace` · `jobs.submit` · `jobs.status` · `replay.counterfactual` · `git.commit` · `git.log`

Transports: **STDIO** (`anl mcp serve --stdio`) and **Streamable HTTP** (`/mcp`). A denied tool call returns `isError:true` with the check strings — never a silent success.

### 5.4 Realtime and webhooks

- `WS /v1/realtime?workspace=…&token=…` channels `receipts`, `events`, `jobs`, `presence`.
- Webhooks: `X-ANL-Signature: sha256=<hmac(body, secret)>`, 3 retries with backoff, dead-letter after 24 h.

---

## 6. THE FIVE SURFACES — WHAT CHANGES FROM 5.4

The UI does not change. The data path behind it does.

| Surface | Today (5.4) | 7.0 | Preserved |
|---|---|---|---|
| **Web PWA** | single HTML, localStorage, TS kernel | same 63 views; SDK talks to the gateway when online, falls back to the offline kernel + IndexedDB | everything (tokens, boot, nav, catalog, actions) |
| **Android** | Room + Kotlin kernel | Room stays the device store; sync via WorkManager to the gateway; Kotlin kernel kept as the offline mirror; optional FFI to the Rust kernel via UniFFI | 63 screens, bottom nav, boot, biometrics, share target |
| **Tauri Desktop** | SQLite + TS kernel | Tauri sidecar runs `anl-kernel` locally (bundled binary); SQLite file shared; optional remote gateway | window, tray, deep link, keyring/Keychain/Credential Manager, updater |
| **Rust CLI** | `anl` over REST | `anl` links `anl-sdk` directly; `anl kernel …` runs in-process when a local store is configured; exit codes 0/1/2/3/4 | all commands and `--json` |
| **API / MCP** | none | the gateway + MCP server are the surface | — |

Boot sequence and the `REPLAY BOOT` control stay as they are; `bootdiag` now shows the kernel role, the signing key id and the store (SQLite/PostgreSQL).

---

## 7. PROGRESSIVE REPLACEMENT — PHASES R0–R9

Each phase is shippable on its own, behind a flag, with parity and rollback.

| # | Phase | Replaces | Ships | Parity gate | Rollback |
|---|---|---|---|---|---|
| **R0** | Freeze the surface | — | golden vectors exported from the TS kernel (`vectors/*.json`), regression suite over the 63 views, feature-flag plumbing | existing suites 8/8 · 14/14 · 4/4 | n/a |
| **R1** | Rust core + policy | `packages/kernel` | `anl-core`, `anl-policy`; `cargo test --test parity` against the golden vectors | zero divergence on all vectors | flag `kernel.rust=off` |
| **R2** | Evidence | localStorage receipts | `anl-evidence`: append, verify, checkpoint, **Ed25519 signing**, proof bundles | old receipts verify; signed receipts verify; tamper detected | flag `evidence.signed=off` |
| **R3** | Store | localStorage / IndexedDB | `anl-store`: PostgreSQL + SQLite, migrations, import from the 5.4 export | export → import → digest identical; chain verifies | keep the JSON export |
| **R4** | Gateway + identity | unauthenticated local keys | `anl-gateway`, `anl-identity`: sessions, API keys, scopes, roles, rate limits, idempotency | contract tests; 401/403 paths | flag `gateway.on=off` |
| **R5** | Admission | inline agent/cap checks | `anl-admission`: agents, contracts, caps, approvals — receipted | admission flow receipts; deny matrix | flag |
| **R6** | Isolated workers | in-process job simulation | `anl-workers` + `anl-aion`: job queue, sandbox, limits, egress allowlist, receipts | a job runs in a sandbox; limit hit is recorded | flag `workers.isolated=off` |
| **R7** | AutoVerify + ReplayX | browser checks | `anl-autoverify` (scan + 4 checks + seal), `anl-replayx` (deterministic replay, branch studies) | same verdicts as the TS path | flag |
| **R8** | AgentGit + Bugython | workspace git model, simulated hunts | `anl-agentgit` (real git objects, CAS, provenance), `anl-bugython` (scope-locked programs, hunts, triage, bounty) | git object hashes match `git hash-object`; scope-lock DENY | flag |
| **R9** | Surfaces cutover | local-first only | SDK in web/Android/desktop, CLI in-process mode, MCP live, sync on | all 63 views still green on the reference suite | flags off → 5.4 behaviour |

**Order is fixed:** R1 must be green before R2; R3 before R4; R6 before R7; R8 last. No phase may start with the previous parity gate red.

---

## 8. SECURITY & THREAT MODEL (7.0)

| ASI | Threat | Control | Where |
|---|---|---|---|
| ASI01 | goal hijack | D1 provenance + D2 policy; context screening at admission | `anl-policy`, `anl-admission` |
| ASI02 | tool misuse | D2, D3, D4; ChainReact on the **effect log** | `anl-chainReact` |
| ASI03 | privilege abuse | D3 scoped short-lived identity; quota; Revoke-X | `anl-identity`, `anl-policy` |
| ASI04 | supply chain | D4 tool hash pinning (ToolDrift); SkillLock | `anl-toolDrift` |
| ASI05 | code execution | D5 sandbox + egress allowlist; no eval in the notebook parser | `anl-workers` |
| ASI06 | memory poisoning | D1, D7; context quarantine; pack hashes | `anl-admission`, `anl-evidence` |
| ASI07 | inter-agent comms | D1, D3; signed principal identity | `anl-identity` |
| ASI08 | cascading failures | D5, D6; approvals for irreversible actions | `anl-admission` |
| ASI09 | trust exploitation | D6 approval bound to the exact action; receipts show the real action | `anl-admission`, `anl-evidence` |
| ASI10 | rogue agents | D6, D3, D7; trust threshold, suspension, signed receipt per call | `anl-policy`, `anl-evidence` |

**New production controls (7.0):**

- **Signed evidence** — Ed25519 receipt signatures; signed checkpoints; proof bundles verifiable offline.
- **Key management** — per-workspace key in the OS keychain or KMS; rotation with `key_id`; no key in logs or exports.
- **Tenancy isolation** — `workspace_id` from the session only; row-level filters in every query; cross-workspace reads are a 404.
- **Worker isolation** — cgroup/Landlock/seccomp on Linux, Job Objects/AppContainer on Windows, sandbox-exec on macOS; egress via an allowlisting proxy.
- **Audit** — every denial, key event, approval, admission and worker event is an `audit_events` row and a receipt.
- **Supply chain** — SBOM, pinned dependencies, `cargo audit`, `npm audit`, CodeQL, gitleaks; signed release artefacts.

---

## 9. QUALIFICATION, PARITY AND CI (7.0)

### 9.1 Suites that must stay green (unchanged)

| Suite | Checks | Where |
|---|---|---|
| Qualification | 8 | TS kernel, Rust kernel, UI QUALIFICATION, `anl qualification run` |
| Gate cases (G6) | 14 | TS + Rust parity, UI SECURITY → attack |
| Validation | 4 | TS + Rust |
| Reference run | ALLOW + DENY + verify | UI home, CLI |

### 9.2 New production suites (each a CI job)

| Suite | Checks | Pass |
|---|---|---|
| **Parity** | Rust kernel vs golden vectors (qualification, gate cases, policy matrix, receipts) | 0 divergence |
| **Evidence** | sign → verify → tamper → reject; checkpoint pin; proof bundle offline verify | 100 % |
| **Identity** | key issue → use → revoke → 401; scope matrix; role matrix | 100 % |
| **Tenancy** | workspace A cannot read B; idempotency replay; rate limit 429 | 100 % |
| **Workers** | sandbox spawn; CPU/mem/time limit hit recorded; egress denied outside allowlist | 100 % |
| **Migration** | 5.4 export → import → digest identical; chain verifies | 100 % |
| **Sync** | two devices converge; conflict logged | 100 % |
| **Parity of surfaces** | the 63 views render the same values from TS and Rust kernels | 100 % |

### 9.3 CI gates (block the merge)

1. `cargo fmt --check` · `cargo clippy -- -D warnings` · `cargo test` (incl. parity).
2. TS: typecheck, lint, unit ≥ 90 % on `kernel`.
3. Contract tests for every endpoint; 401/403/422/409/429 paths.
4. e2e: 63-view sweep on Chromium + WebKit.
5. Suites 8/8 · 14/14 · 4/4 · reference success on **both** kernels.
6. Evidence, identity, tenancy, workers, migration, sync suites.
7. SBOM + checksums + signed checkpoint attached.
8. gitleaks clean; `cargo audit` and `npm audit` clean.
9. Android Maestro; desktop smoke on three OSes.
10. axe 0 critical.

---

## 10. MILESTONES AND DEFINITION OF DONE (7.0)

| Milestone | Content | Exit criteria |
|---|---|---|
| **M7.0** | R0 freeze + vectors + flags | golden vectors committed; regression suite green |
| **M7.1** | R1 Rust core + policy | parity 0 divergence; `anl-kernel evaluate` = TS output |
| **M7.2** | R2 evidence | signed receipts + checkpoints + proof bundles verify offline |
| **M7.3** | R3 store | Postgres + SQLite + import; append-only triggers |
| **M7.4** | R4 gateway + identity | auth matrix; keys; rate limits; idempotency |
| **M7.5** | R5 admission | admission flow receipted; deny matrix |
| **M7.6** | R6 workers + AION | sandboxed job with limits + receipts |
| **M7.7** | R7 AutoVerify + ReplayX | same verdicts as the TS path |
| **M7.8** | R8 AgentGit + Bugython | git object parity; scope lock DENY |
| **M7.9** | R9 surfaces cutover | SDK in all shells; MCP live; sync on |
| **M7.10** | Certification | all suites + evidence package + signed release |

**Done for 7.0** = every phase R0–R9 shipped behind flags, all parity gates green, the 63 views unchanged, every receipt signed, the gateway authenticated, workers isolated, and the honest-status labels updated only where the phase is live.

---

## 11. BUILD PROMPTS (7.0)

### P0 — Freeze and vectors

> Export golden vectors from the TS kernel (`qualification`, `gate cases`, `validation`, `policy matrix`, `receipts`, `branch study`) to `vectors/*.json` with a fixed seed. Add the feature-flag plumbing (`kernel.rust`, `evidence.signed`, `store.postgres`, `workers.isolated`) and a regression suite that walks the 63 views. Do not change any UI or behaviour.

### P1 — Rust core and policy

> Build `anl-core` (canonical, sha256, receipt, verifyLedger, ids) and `anl-policy` (the 14 checks, same strings, same order, `execute` with receipts and replay capture). Add `cargo test --test parity` that loads `vectors/*.json` and asserts byte-equal decisions to the recorded TS output. No `unsafe` without justification; `clippy -D warnings`.

### P2 — Evidence

> Build `anl-evidence`: append-only ledger, Ed25519 receipt signatures (`sig`, `key_id` outside the hashed body), signed checkpoints, proof bundles, offline verification. Key stored in the OS keychain/KMS; rotation by `key_id`. Tests: sign → verify → tamper → reject; checkpoint pin; bundle verify with no database.

### P3 — Store and migration

> Build `anl-store` with sqlx (PostgreSQL 16) and rusqlite (SQLite): the tables of §4.1, append-only triggers, migrations, and `anl import workspace.json` from the 5.4 export (verify digest → validate → write in one transaction → verify chain → `migration.imported` receipt). Tests: export → import → digest identical.

### P4 — Gateway and identity

> Build `anl-gateway` (axum) with the envelope of §5.1, sessions, API keys (`anl_live_` + 43, SHA-256 stored, shown once), scopes, workspace roles, rate limits (Redis), idempotency, CSRF, audit. Every route authenticates before it touches data. Tests: 401/403/404/422/409/429, scope and role matrix, cross-workspace 404.

### P5 — Admission

> Build `anl-admission`: agents, templates, contracts, caps (expiry, quota, nonce), trust thresholds, approvals bound to the exact action. Every admission step writes a receipt (`admission.*`). Tests: the deny matrix from the gate cases; approval binding mismatch → DENY.

### P6 — Workers and AION

> Build `anl-workers` (sandbox per job: cgroup/Landlock/seccomp on Linux, Job Objects/AppContainer on Windows, sandbox-exec on macOS; CPU/mem/wall-clock limits; egress proxy allowlist) and `anl-aion` (swarms, job queue, scheduling). Receipts: `job.*`, `worker.*`. Tests: sandbox spawn; limit hit recorded; egress denied outside the allowlist.

### P7 — AutoVerify and ReplayX

> Build `anl-autoverify` (the 4 task checks, score, verification digest, seal gate) and `anl-replayx` (deterministic replay from the stored snapshot, branch studies with idempotency). Tests: same verdicts as the TS path; replay changes no state.

### P8 — AgentGit and Bugython

> Build `anl-agentgit` (blob/tree/commit with Git object hashing, content-addressed store, PRs, provenance proofs — hashes must equal `git hash-object`) and `anl-bugython` (programs with an authorized scope, scope-locked hunts on lab fixtures only, triage, bounty flow with evidence gates, payout metadata only). Tests: git hash parity; hunt without scope → DENY; no egress outside the lab allowlist.

### P9 — Surfaces, SDK, MCP

> Ship `@agentnetwork/sdk`, `anl-sdk`, OpenAPI 3.1 and the MCP server (§5.3). Wire the web PWA, Android, Tauri desktop and the Rust CLI to the gateway with an offline fallback to the local kernel. Keep every preserved surface identical (tokens, boot, nav, catalog, 63 views). Tests: the 63-view sweep on both kernels; MCP tools/list + tools/call including a denied call.

---

## 12. WHAT STAYS HONEST UNTIL IT SHIPS

Until its phase is live, a feature keeps its label:

| Label | Applies to | Cleared by |
|---|---|---|
| `NOT CONNECTED` | Rust control plane, MCP interception, tenanted auth | R4–R9 |
| `SIMULATED` | hunts, hunts results, notebook kernel | R8 |
| `METADATA ONLY` | bounty rewards | always (payments out of scope) |
| `REFERENCE FIXTURE` | the seed workspace | replaced by real records on import |

**Never claim:** production certification, external MCP interception, a model in the loop, or a payment — unless the phase that delivers it has shipped and its tests pass.

---

## 13. GLOSSARY

| Term | Meaning |
|---|---|
| **Rust security kernel** | the `anl-kernel` binary: policy · admission · identity · evidence |
| **Golden vectors** | the JSON fixtures exported from the TS kernel that the Rust kernel must match exactly |
| **Parity gate** | zero divergence between TS and Rust kernels on the golden vectors |
| **Signed receipt** | a receipt plus an Ed25519 signature over its hash (`sig`, `key_id`) |
| **Proof bundle** | receipts + checkpoint + public key, verifiable offline |
| **Isolated worker** | a sandboxed process executing one job under CPU/memory/time/egress limits |
| **Feature flag** | the switch that selects the reference or the production path per slice |
| **Dual-run** | both kernels evaluate the same input; the production result is used only after parity |
| **Admission** | the receipted flow that admits an agent, binds capabilities and approves irreversible actions |

---

*End of the Ultimate 7.0 MAX blueprint. Preserve the surface, replace the substrate, prove every step with parity, and label what is not yet real.*
