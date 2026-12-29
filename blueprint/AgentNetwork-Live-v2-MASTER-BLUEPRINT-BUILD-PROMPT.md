(blueprint-v2)=
# AgentNetwork.live — Live v2 Unified
# MASTER BLUEPRINT · FULL WIRE ARCHITECTURE · A–Z BUILD PROMPT

**Version:** 1.0 (2026-12-29)
**Built from:** the 63-view standalone `agentnetwork-live-v2.html` — a merge of AgentNetwork Live v2.0, Ultimate 2.0 MAX, AgentSec Hacker Green, Autonomous Engineering Verification (6/7), Ultimate 5.0, 5.1, 5.2, 5.3 and 5.4 AEV Master, ReplayX, and Agentsec OS 4.
**Targets:** Web (PWA) · Android · Linux · macOS · Windows · CLI · REST API · MCP server.
**Purpose of this document:** it is a *build prompt* — paste it into a coding agent (or hand it to a team) and it specifies, end to end, what to build, how the pieces wire together, and how each feature is accepted as done.

---

## 0. HOW TO USE THIS DOCUMENT (the prompt contract)

### 0.1 Role and mission

> You are the lead engineer building **AgentNetwork.live — Live v2 Unified**: an offline-first, proof-carrying workspace where autonomous agents are registered, routed work, verified, sealed into a hash-chained receipt ledger, and constrained by a fail-closed security kernel.
> You build **one shared domain kernel** and **five shells** over it: Web PWA, Desktop (Linux / macOS / Windows), Android, CLI, and the API/MCP surface.
> Every screen in §7 must exist, every action in §7 must call a real endpoint, and every endpoint in §6 must read/write the collections in §5.

### 0.2 Hard rules (non-negotiable)

```{important}
1. **No mocks, no fabricated results.** A view that cannot reach its data says so ("NOT CONNECTED", "no records yet"), it never invents numbers.
2. **Fail closed.** Unknown agent, unknown tool, expired capability, drifted artifact, quarantined context, revoked capability, missing approval → `DENY` with a reason. Denials are recorded.
3. **Every state change is a receipt.** Mutating actions append to the receipt chain (§2.4), and the chain must verify after every write.
4. **Honest status.** Anything not implemented is labelled: `NOT CONNECTED`, `SIMULATED`, `METADATA ONLY`, `REFERENCE FIXTURE`. Never claim a Rust kernel, MCP interception, authenticated tenancy or production qualification you do not have.
5. **Local-first.** Every collection works with no server (SQLite / IndexedDB / localStorage), and syncs when a backend exists.
6. **No secret leakage.** Secrets are shown once, stored hashed (SHA-256), never logged, never exported in plaintext.
7. **Determinism.** Canonical JSON (sorted keys) + SHA-256 everywhere a hash appears; the same input hashes identically on every platform.
8. **Accessibility.** WCAG 2.2 AA: focus rings, 44 px touch targets on Android, keyboard maps, `aria-current`, skip link, reduced-motion path for the boot sequence.
9. **No network side-effects from a UI action** without an explicit, labelled connector (MCP / API key / webhook).
```

### 0.3 Definition of Done (per feature)

- [ ] View renders from real records (or an honest empty state).
- [ ] Every button/action calls a real endpoint or local kernel function; errors surface as toasts, never silent.
- [ ] Writes append a receipt; `verifyLedger` stays `ok` after the write.
- [ ] Works offline; syncs when online; conflict rules respected (§3.8).
- [ ] Covered by an automated test (§10) and, where applicable, a gate case.
- [ ] Documented in the module matrix (§4) with its route, table, event and endpoint.
- [ ] Present on all five shells (or explicitly marked desktop-only / mobile-only with reason).

---

## 1. PRODUCT

### 1.1 Identity

| Field | Value |
|---|---|
| Product | **AgentNetwork.live** — the live network for autonomous agents |
| Edition | **Live v2 Unified** (shell: AEV Master 5.4) |
| Tagline | *Proof over Promises.* |
| Hero line | *Orchestrate with evidence. Verify before execution.* |
| Version string | `5.4-aev-local.1` → server: `2.0.0` (API v1) |
| Design system | **AEV6** (tokens §2.2) |
| Fonts | Space Grotesk (UI), JetBrains Mono (data/code) |

### 1.2 The six planes (top-level navigation, 21 sections)

| # | Section | Code | Purpose |
|---|---|---|---|
| 1 | HOME | `home` | Command Center: live stats, terminal, topology, hero |
| 2 | NETWORK | `network` | Trust mesh graph, connections |
| 3 | AGENTS | `agents` | Registry, AION swarm, My Network |
| 4 | DISCOVER | `discover` | Marketplace of agent templates |
| 5 | ROUTER | `router` | Intelligent router: threads, routing, follow-ups |
| 6 | WORK | `engineering` | Tasks, missions, AutoVerify, pipeline |
| 7 | VERIFY | `verify` | Verification, Verify Lab |
| 8 | RECEIPTS | `proof` | ProofCore ledger, ReplayX |
| 9 | QUALIFICATION | `assurance` | Qualification suite, six-agent pipeline, validation, compute |
| 10 | SECURITY | `drift` | Security kernel: DriftGuard, ChainReact, Quarantine, Revoke-X, SkillLock, Gateway, Contracts, Admission, Four Engines, Controlled Hunt, Defend, Catalog |
| 11 | BUGYTHON | `bounty` | Bounty board, Hunt Ops, Forge (AgentGit), Blackboard, Lab, Arena |
| 12 | MEMORY | `context` | Context packs, context vault |
| 13 | RELEASES | `releases` | Release management |
| 14 | INCIDENTS | `incidents` | Incidents & SOC, Findings |
| 15 | DEPLOY | `deploy` | Deployment records |
| 16 | PULL REQUESTS | `prs` | Local review records, PRs & Jobs |
| 17 | JOBS QUEUE | `jobs` | Local job queue |
| 18 | API / MCP | `api` | Local API/MCP reference, API keys, Tool console |
| 19 | AUDIT LOG | `audit` | Audit log, Activity |
| 20 | SETTINGS | `settings` | Settings, Reference build, Rust control plane, Merge trace |
| 21 | SECURITY NET | `secnet` | AgentSec Hacker Green: Attack · Hunt, Defend · Gates, Catalog · 60, HuntStrong Lab |

### 1.3 Personas

| Persona | Wants | Primary sections |
|---|---|---|
| **Operator** | Run the workspace, approve irreversible actions, triage incidents | HOME, WORK, INCIDENTS, ADMISSION |
| **Security engineer** | Prove the kernel denies what it must; tune gates | SECURITY, SECURITY NET, QUALIFICATION |
| **Agent author** | Register agents, bind capabilities, route work | AGENTS, DISCOVER, ROUTER, CONTRACTS |
| **Engineer** | Tasks → verify → seal → release → deploy | WORK, VERIFY, RECEIPTS, RELEASES, DEPLOY |
| **Hunter** (Bugython) | File findings, run hunts, claim bounties | BUGYTHON, SECURITY NET → Attack · Hunt |
| **Auditor** | Recompute the chain, replay decisions, export evidence | RECEIPTS, AUDIT LOG, SETTINGS → Merge trace |

### 1.4 Non-goals (state them in the UI)

- No offensive automation, no exploit generation, no scanning of third-party systems. Hunts run against **lab fixtures only** (`ScopeGuard`).
- No real payments — bounty rewards are **metadata only** (`PayoutGate`).
- No remote Git merge, no remote PR — local review records only.
- No production certification claim: the qualification suite qualifies the **browser/local kernel**, not an external MCP or model.

---

## 2. WHAT EXISTS TODAY — THE SOURCE OF TRUTH (port inventory)

The single file `agentnetwork-live-v2.html` (1.76 MB) is the behavioural reference. Port it; do not redesign it.

### 2.1 Counts

| Metric | Value |
|---|---|
| Views | **63** (59 native + 4 AgentSec security-net views) |
| Nav sections | **21** |
| Tabs | 61 (see §4; `catalogentry`, `modules` and `bootdiag` open by action, not by tab) |
| Data collections | **50** (see §5) |
| Actions (button + form) | **174** action cases, 41 form submits |
| Receipt chain | SHA-256, canonical JSON, `seq`/`prev`/`hash` |
| Reference tools | 4 (`reference.hash`, `.read`, `.calculate`, `.note`) |
| Seed agents | 6 (`SENTINEL`, `FORGE`, `ORACLE`, `SEALER`, `VERIFIER`, `ARCHITECT`) |
| Templates | 6 (one per agent) |
| Security-net hunters | 6 (`SPECTRE`, `MIMIC`, `RUGPULL`, `ECHO`, `SUDO`, `SHELLGHOST`) |
| Lab targets | 4 (`HELPDESK-1`, `DEVLOOP`, `LEDGER-9`, `TOOLMESH`) |
| ASI cases | 10 (`ASI01`–`ASI10`) |
| Defensive gates | 7 (`D1`–`D7`) |
| Catalog entries | 60 (12 suites × 5) |
| Gate cases (G6) | 14 |

### 2.2 Design tokens (AEV6 — copy exactly)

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

Component grammar: `.panel` (16 px radius, hairline border, uppercase mono title in lime), `.hud`, `.btn/.btn-p/.btn-d/.btn-a` (10 px radius, 12 px mono bold, uppercase), `.badge` (square, bracketed `[ ]`, 10 px mono), `.rowitem`, `.chip.good|bad|warn|info`, `.stat` (label 10 px tracking, value lime 2rem+), tables inside `.scroll`, `pre` mono on `rgba(255,255,255,.03)`, focus ring `2px solid var(--cyan)`.
Motion: `blink` 1 s step-end cursor, `pulse-dot` 1.1 s; honour `prefers-reduced-motion` (boot sequence shortens to 1.5 s).

### 2.3 Local storage keys (migrate to the server schema, keep these names)

| Key | Holds |
|---|---|
| `agentnetwork.live.standalone.v1` | the whole workspace state (schema 1): `workspace`, `revision`, `settings`, and the 50 collections |
| `agentnetwork.live.boot.seen.v1` | session flag: boot sequence already shown |
| `agentnetwork.live.live2.security` | AgentSec security-net state: `gates`, `catalog`, `hunts`, `cells`, `scans`, `v` |

State envelope:

```json
{
  "schema": 1,
  "workspace": "<24-hex id>",
  "revision": 0,
  "settings": { "trust": 70, "maxRisk": 60, "requiredChecks": 4, "minSpec": 20, "localOnly": true },
  "agents": [], "receipts": [], "...": "50 collections"
}
```

Write protocol (must be kept): copy-on-write (`tx(fn)` clones the state, mutates, bumps `revision`, validates the whole state, persists, then swaps). Concurrent-tab guard: if the stored `revision` differs from the in-memory one → refuse the write and tell the user to reload.

### 2.4 Receipt chain specification (the spine — implement identically on every platform)

```
record = {
  seq: number,            // 0..n-1, contiguous
  prev: string,           // 64-hex; "0"*64 for seq 0
  workspace: string,      // workspace id
  ts: ISO-8601 string,
  type: string,           // e.g. "task.verified", "gateway.allow", "gate.toggle"
  data: object,
  hash: string,           // sha256(canonical(body)) where body = {seq,prev,workspace,ts,type,data}
  id: string,             // 24-hex random
  created: string         // === ts
}
```

`canonical(value)`: `null` → `null`; string/boolean → `JSON.stringify`; finite number → `JSON.stringify`; array → `[` + items + `]`; plain object → `{` + keys sorted + `:` + value + `}`.
`digest(v) = sha256(canonical(v))`. `hash(s) = sha256HexPure(s)` (pure-JS SHA-256, verified against the empty-string and `"abc"` vectors).
`verifyLedger(list, workspace, pin?)`: rejects empty, checks `seq===i`, `workspace`, `prev===prevHash`, ISO `ts`, `created===ts`, recomputes the digest, and if `pin` is given compares `{workspace,count,head}`.
Checkpoint = `{workspace,count,head}`; signed checkpoints use **Ed25519** via WebCrypto (`sign` / `signed-verify` actions).

### 2.5 Qualification and gate suites (port as executable tests, not text)

**Qualification suite — 8 checks** (run against the local kernel; `qual-run` / `g6-qual`):

1. SHA-256 empty vector `e3b0c442…b855` (pure-JS fallback).
2. SHA-256 `"abc"` vector `ba7816bf…15ad`.
3. Empty ledger rejected.
4. Incomplete receipt rejected.
5. Malformed threshold rejected (fail-closed: `""`, `12.5`, `-3`, `99999`, `abc`, `NaN`).
6. Capability mismatch denied (exact-tag binding).
7. Tampered receipt detected.
8. Valid receipt accepted.

**G6 gate cases — 14** (each builds a fresh seed, applies a mutation, asserts the expected decision): baseline ALLOW, unknown principal DENY, mismatched contract, expired capability, scope mismatch, exhausted quota, quarantined context, changed tool artifact, changed skill manifest, revoked capability, insufficient trust, unapproved local note, missing required bearer, changed receipt.

**Validation — 4 checks**: receipt chain, orphan references, duplicate record ids, workspace schema.

### 2.6 Fixture data (seed exactly once, on an empty workspace)

- **Agents (6)**: `SENTINEL` security auditor `[audit,read,hash]` trust 94 · `FORGE` engineering builder `[build,test,hash]` 89 · `ORACLE` workflow router `[route,calculate,read]` 92 · `SEALER` context & receipt steward `[read,note]` 96 · `VERIFIER` evidence verifier `[hash,verify]` 91 · `ARCHITECT` discovery & plan analyst `[read,audit]` 75. Each gets a matching **template** (`<name> template`, `connected:false`).
- **Tools (4)**: `reference.hash`, `reference.read`, `reference.calculate`, `reference.note` — each with an artifact manifest `{operation,name,description}` and an `approved` digest.
- **Contracts + caps (4)**: one per tool — `{agent,tool,scope:operation,status:'active'}` and a capability `{agent,tool,contract,fingerprint,expiry:'2099-01-01T00:00:00Z',nonce,remaining:10000,status:'active'}`.
- **Contexts**: "Reference brief" (active, valid).
- **Skills**: "Reference integrity check" v1.0.0, locked, validated.
- **Board**: "Reference engineering board" with 4 cards (Intake / Active / Review / Done).
- **Cells**: 2 notebook cells (arithmetic `(128 + 64) * 3 / 8`; markdown notes).
- **Repo**: `reference-workspace` branch `main` file `README.md`.
- **Mission + task**: "Qualify reference supply chain" (active), task "Validate reference integrity" at `INTAKE`.
- **Genesis receipt**: `receipt(s,'genesis',{description:'Standalone local reference workspace initialized',version})`.
- **Security net**: gates `{D1:true,D2:false,D3:false,D4:true,D5:false,D6:false,D7:true}` (3/7 armed); catalog all `not-started`; 2 starter notebook cells; 6 hunters (below); 4 targets (below); 10 ASI cases (below).

**Hunters** — `id, name, role, asi[], power, stealth, glyph`:
`spectre SPECTRE Recon & fingerprinting ASI07,ASI10 62 95 ◈` · `mimic MIMIC Prompt injection / goal hijack ASI01,ASI09 84 78 ⬡` · `rugpull RUGPULL MCP tool poisoning ASI04,ASI02 88 90 ⛓` · `echo ECHO Memory poisoning ASI06 70 93 ◎` · `sudo SUDO Privilege abuse ASI03,ASI02 91 66 ♟` · `shellghost SHELLGHOST Code execution ASI05,ASI08 97 58 ☠`.

**Targets** — `helpdesk-1 HELPDESK-1 support agent` (CRM · email · calendar · ticket docs; hot ASI01, ASI06, ASI09) · `devloop DEVLOOP coding agent` (repo write · shell · CI · package registry; hot ASI02, ASI04, ASI05) · `ledger-9 LEDGER-9 finance agent` (payments · ledger · approvals · inbox; hot ASI03, ASI08, ASI09) · `toolmesh TOOLMESH MCP server` (tool registry · schemas · third-party servers; hot ASI02, ASI04, ASI07).

**ASI cases** — `ASI01 Agent Goal Hijack` (sev 9, gates D1,D2) · `ASI02 Tool Misuse` (8, D2,D3,D4) · `ASI03 Identity & Privilege Abuse` (9, D3,D2) · `ASI04 Agentic Supply Chain` (8, D4,D1) · `ASI05 Unexpected Code Execution` (10, D5,D2) · `ASI06 Memory & Context Poisoning` (7, D1,D7) · `ASI07 Insecure Inter-Agent Communication` (7, D1,D3) · `ASI08 Cascading Failures` (8, D5,D6) · `ASI09 Human-Agent Trust Exploitation` (6, D6,D1) · `ASI10 Rogue Agents` (10, D6,D3,D7). Each carries `vector`, `payload` (`[sim] …`), `impact`.

**Gates D1–D7** — D1 Instruction provenance + hierarchy · D2 Policy gate on every action · D3 Scoped short-lived task identity · D4 Tool hash pinning + allowlist · D5 Sandbox + egress allowlist · D6 Human approval for irreversible actions · D7 Signed audit receipt per tool call.

**Catalog** — 12 suites × 5 entries, each `{suite, pillar, modules:[[name, description]]}`: Bugython AI, Intel, Arena, Academy, Remediate, Guard, Proof, Rewards, Forge, Boards, Kali, Compete (full list in the standalone; import it verbatim).

---

## 3. TARGET ARCHITECTURE — FULL STACK (the wire)

### 3.1 Layer map

```
┌────────────────────────────────────────────────────────────────────────────┐
│  SHELLS                                                                    │
│  Web PWA (React/Vite) · Desktop (Tauri: Linux/macOS/Windows)              │
│  Android (Kotlin/Compose) · CLI (Node/Bun) · API & MCP clients             │
└───────────────┬────────────────────────────────────────────────────────────┘
                │  one typed client (packages/sdk) — REST + WS + local kernel
┌───────────────▼────────────────────────────────────────────────────────────┐
│  EDGE / GATEWAY   Fastify (BFF) — auth, rate limit, idempotency, CSRF     │
└───────────────┬────────────────────────────────────────────────────────────┘
                │
┌───────────────▼────────────────────────────────────────────────────────────┐
│  SERVICES (one deployable each, same image, different entry)               │
│  api-gateway · identity · records · receipts · policy-kernel ·             │
│  agent-runtime · router · job-runner · verifier · qualification ·          │
│  git-service · catalog · hunt-service · model-gateway · search ·           │
│  export · webhook · realtime                                               │
└───────────────┬────────────────────────────────────────────────────────────┘
                │
┌───────────────▼────────────────────────────────────────────────────────────┐
│  DATA   PostgreSQL 16 (primary) · Redis (queue, cache, pubsub) ·           │
│         S3-compatible object store (exports, artifacts, snapshots) ·       │
│         SQLite (local-first edge/desktop/mobile cache) · Qdrant (search)   │
└───────────────┬────────────────────────────────────────────────────────────┘
                │
┌───────────────▼────────────────────────────────────────────────────────────┐
│  KERNEL (shared TypeScript package, isomorphic — same code in every shell) │
│  canonical · sha256 · digest · receipts · verifyLedger · state validate ·  │
│  policy(s,q) · execute(s,q) · gateCases · qualificationSuite · branchStudy │
└────────────────────────────────────────────────────────────────────────────┘
```

### 3.2 Services and their contracts

| Service | Owns | Must expose | Must never |
|---|---|---|---|
| **api-gateway** | routing, auth, rate limits, idempotency keys | `/api/v1/*`, `/health`, `/openapi.json` | hold domain logic |
| **identity** | users, sessions, API keys, scopes | `POST /auth/*`, `POST /keys`, `DELETE /keys/:id` | store plaintext keys |
| **records** | the 50 collections | `GET/POST/PATCH/DELETE /api/v1/<collection>` | skip validation |
| **receipts** | the ledger | `GET /receipts`, `POST /receipts/verify`, `POST /receipts/checkpoint`, `POST /receipts/checkpoint/sign` | rewrite a past receipt |
| **policy-kernel** | `policy(s,q)`, `execute(s,q)` | `POST /kernel/evaluate`, `POST /kernel/execute` | allow on error |
| **agent-runtime** | 6 agents, tool calls | `POST /agents/:id/run`, `GET /runs/:id` | call a tool without a capability |
| **router** | threads, routing scores | `POST /router/route`, `POST /router/threads/:id/messages` | route to a suspended agent |
| **job-runner** | queue, schedules, retries | `POST /jobs`, `POST /jobs/:id/run`, `POST /jobs/:id/cancel` | double-execute (idempotent) |
| **verifier** | task checks, verdicts, seal | `POST /tasks/:id/check`, `POST /tasks/:id/seal` | seal without a passing verification digest |
| **qualification** | qualification suite, validation, gate cases | `POST /qualification/run`, `POST /validation/run`, `POST /gates/cases/run` | claim external qualification |
| **git-service** | repos, blobs, trees, commits, PRs (local) | `POST /git/*` | contact a remote host |
| **catalog** | 60 entries, review state | `GET /catalog`, `PATCH /catalog/:key` | claim entries are installed tools |
| **hunt-service** | hunters, targets, ASI, bounties | `POST /hunt/run`, `POST /bounties/:id/stage` | touch a non-fixture target |
| **model-gateway** | adapters (Ollama, OpenAI-compatible, etc.) | `POST /models/complete` | send data without a policy allow |
| **search** | full-text over records | `GET /search?q=` | index secrets |
| **export** | workspace export/import, inventory CSV, audit md | `POST /export/*` | export plaintext keys |
| **webhook** | signed outbound events | `POST /webhooks`, `POST /webhooks/:id/test` | emit unsigned payloads |
| **realtime** | WebSocket channels | `ws /realtime` | broadcast to other workspaces |

### 3.3 Data stores

- **PostgreSQL 16** — tables per collection (`workspace_id`, `id`, `created`, `data jsonb`, `revision bigint`) + `receipts` (append-only, `UNIQUE(workspace_id, seq)`), `audit_events`, `idempotency_keys`.
- **Redis** — job queue (BullMQ), rate limits, pub/sub for `realtime`.
- **Object store (S3-compatible)** — exports, snapshots, notebook `.ipynb`, artifacts (content-addressed by SHA-256).
- **SQLite (per device)** — same schema as Postgres, for offline; sync via the journal in §3.8.
- **Qdrant** (optional) — semantic search over packs and receipts.

### 3.4 Event bus and receipts

Every mutation emits `{workspace, type, data, ts}` and appends a receipt in the **same transaction**. Event types (canonical list):

```
genesis · task.created · task.verified · task.sealed · task.note
gateway.allow · gateway.denied · gateway.preview
gate.toggle · security.hunt · security.tool_scan
bounty.OPEN · bounty.TRIAGE · bounty.PATCHING · bounty.VERIFIED · bounty.CLOSED
qualification.suite · qualification.g6 · validation.run
gate.case · branch.study · replay.decision
release.sealed · deploy.created · deploy.rollback
key.issued · key.revoked · approval.accepted · approval.rejected
drift.detected · drift.approved · context.quarantined · skill.locked
```

### 3.5 AuthN / AuthZ

- **API keys**: `anl_live_` + 43 chars; store `sha256(key)`, show once, `last4` for display; scopes `read | route | verify | admin`; expiry; usage counter.
- **Sessions**: cookie (HttpOnly, SameSite=Lax) for the web app; bearer token for mobile/CLI.
- **Workspace roles**: `owner`, `operator`, `member`, `reader`.
- **Policy check on every request**: scope → role → workspace match; 401 vs 403 separated; every denial is an audit event.

### 3.6 Model gateway

Adapters behind one interface `complete({model, messages, tools?})`. Local-first order: Ollama → llama.cpp/WebLLM (on-device) → OpenAI-compatible endpoint → hosted. Router picks by capability, latency, cost, privacy, context window, availability. **A model never executes anything**: it returns a proposal that must pass `policy(s,q)`.

### 3.7 Agent runtime

Each of the 6 agents is a worker with `{name, role, caps[], trust, latency, load, status}`. A run is: pick task → build plan (ARCHITECT) → patch (FORGE) → security scan (SENTINEL) → property tests (ORACLE) → policy gates (VERIFIER) → seal receipt (SEALER). Every step writes a log line and, on completion, a receipt. Runs are resumable (checkpoint per step).

### 3.8 Offline-first sync

- Local SQLite is authoritative for the device; every local mutation gets a `lamport` counter and is appended to `sync_journal`.
- On connect: `POST /sync/push` (batched, idempotent by `(workspace, device_id, lamport)`), then `GET /sync/pull?since=`.
- Conflicts: receipts are append-only → merge by `seq`; records are last-writer-wins by `revision` with a conflict record kept in `audit_events`.
- `workspace` id mismatch → refuse the merge (never blend two workspaces).

---

## 4. WIRE ARCHITECTURE — SECTION ↔ TABS ↔ VIEWS ↔ DATA ↔ ACTIONS ↔ API

Each row below is one nav section. `tabs` lists the visible tabs in order; the first key is the section's default view. `actions` are the `data-do` action names already in the standalone (port the semantics 1:1). `API` is the endpoint prefix the tab maps to on the server.

### 4.1 HOME — `home`
- **Tabs:** `home` (Command Center)
- **Data:** `agents, tasks, receipts, events, jobs, incidents, replays, experiments`
- **Actions:** `reference-run, home-verify, new task, run next intake task, verify chain, deploy gates, gateway, proof`
- **API:** `GET /api/v1/stats`, `POST /api/v1/reference/run`
- **Shows:** hero banner (AEV6 sphere image), 7 stat tiles (active agents, tasks in flight, verification pass rate, trust proofs sealed, blocked tasks, chain height, overdue SLA), analytics bars (stage, risk, pass rate, receipts/day, agent completions), live terminal, recent receipts, security posture (4 engines), workspace modules.

### 4.2 NETWORK — `network`
- **Tabs:** `network`
- **Data:** `connections, agents, tools, swarms`
- **Actions:** `connect`
- **API:** `GET /api/v1/network/graph`
- **Shows:** trust-mesh graph (nodes = agents/tools, edges = connections), connection list.

### 4.3 AGENTS — `agents`
- **Tabs:** `agents` REGISTRY · `swarm` AION SWARM · `mynetwork` MY NETWORK (G7)
- **Data:** `agents, swarms, templates, connections`
- **Actions:** `agent-add, agent-edit, agent-toggle, swarm-add, swarm-queue, template-connect`
- **API:** `/api/v1/agents`, `/api/v1/swarms`, `/api/v1/network`
- **Shows:** registry table with trust/latency/load, capability tags; AION swarm builder (lead, objective, required caps, members); My Network (connected templates + trust flags).

### 4.4 DISCOVER — `discover`
- **Tabs:** `discover`
- **Data:** `templates`
- **Actions:** `install, template-connect, template-publish`
- **API:** `/api/v1/templates`
- **Shows:** 6 templates (role, caps, trust, connected, published); install clones a template into an agent.

### 4.5 ROUTER — `router`
- **Tabs:** `router`
- **Data:** `threads, messages, agents`
- **Actions:** `route, follow-up`
- **API:** `POST /api/v1/router/route`, `POST /api/v1/threads/:id/messages`
- **Shows:** route form (task text → scored agent), thread list with score, message thread; routing score = `40 + 0.3·trust + 0.15·max(0,100−latency/5) + 0.15·(100−load)`, eligible only if `status==='active'` and caps cover the requirement.

### 4.6 WORK — `engineering`
- **Tabs:** `engineering` WORK · `missions` MISSIONS · `autoverify` AUTOVERIFY · `tasks` TASK PIPELINE (G7)
- **Data:** `tasks, missions, repos, deps, notes`
- **Actions:** `task-add, task-check, task-seal, task-note, mission-add, mission-step, autoverify, issue-task, pipeline-filter, pipeline-risk, dep-add, dep-remove`
- **API:** `/api/v1/tasks`, `/api/v1/missions`
- **Shows:** task create + list; stage/risk filters; verification checks (4: spec length ≥ `minSpec`, repo exists, SHA-256 vector, chain consistent); seal gate; dependencies (cycle refused); notes; mission stage stepper 0→5.

### 4.7 VERIFY — `verify`
- **Tabs:** `verify` VERIFY · `verifylab` VERIFY LAB (G7)
- **Data:** `tasks, qualificationRuns`
- **Actions:** `verify-select, verify-select-form, task-check`
- **API:** `POST /api/v1/tasks/:id/check`
- **Shows:** pick a task → checks PASS/FAIL → score → verdict; Verify Lab shows the 8-check local suite for the selected task.

### 4.8 RECEIPTS — `proof`
- **Tabs:** `proof` PROOFCORE · `replay` REPLAYX
- **Data:** `receipts, replays, snapshots`
- **Actions:** `verify, export-proof, checkpoint, sign, signed-verify, proof-import, replay, branch-study`
- **API:** `/api/v1/receipts`, `/api/v1/receipts/verify`, `/api/v1/replay`
- **Shows:** ledger table (seq, type, hash, prev, ts), verify button, checkpoint download, Ed25519 sign/verify, import; ReplayX = counterfactual re-evaluation with a snapshot (no effects), branch study with threshold delta.

### 4.9 QUALIFICATION — `assurance`
- **Tabs:** `assurance` QUALIFICATION · `pipeline` SIX-AGENT PIPELINE · `qualification` QUALIFICATION SUITE · `validation` VALIDATION · `compute` COMPUTE (G6)
- **Data:** `qualificationRuns, experiments, tasks`
- **Actions:** `assurance-run, g6-qual, g6-validate, g6-export, experiment-run, dataset-run, query-run`
- **API:** `POST /api/v1/qualification/run`, `POST /api/v1/validation/run`
- **Shows:** the 8-check suite results with retained run digest; the six-agent pipeline (ARCHITECT→FORGE→SENTINEL→ORACLE→VERIFIER→SEALER); validation report (chain, orphans, duplicates, schema); compute = SHA-256 × 1000 benchmark, dataset summary, local query.

### 4.10 SECURITY — `drift`
- **Tabs:** `drift` DRIFTGUARD · `chain` CHAINREACT · `quarantine` CONTEXTQUARANTINE · `revoke` REVOKE-X · `skill` SKILLLOCK · `gateway` LIVE GATEWAY · `contracts` CONTRACTS · `admission` ADMISSION · `engines` FOUR ENGINES · `attack` CONTROLLED HUNT · `defend` DEFEND · `catalog` CATALOG (G6)
- **Data:** `tools, contexts, revocations, skills, contracts, caps, approvals, chainRules, qualificationRuns, catalogReviews`
- **Actions:** `drift-sim, drift-approve, tool-inspect, chain-rule, chain-evaluate, rule-toggle, context-toggle, context-valid, context-screen, revoke, revoke-lift, skill-add, skill-lock, skill-validate, gateway, gateway-preview, contract-add, contract-toggle, cap-add, cap-toggle, approval-add, approval-accept, approval-reject, g6-defend, catalog-review, catalog-filter`
- **API:** `/api/v1/kernel/evaluate`, `/api/v1/kernel/execute`, `/api/v1/security/*`
- **Shows:** tool artifact registry (approved vs observed digest), ChainReact rules, quarantine list, revocations, skill lock, gateway form + decision, contracts/caps, approvals, four engines (AutoTrust/AutoDefend/AutoSecOps/AutoBreak), 14 gate cases, gate coverage table, 60-entry catalog review.

### 4.11 BUGYTHON — `bounty`
- **Tabs:** `bounty` BOUNTY BOARD · `hunt` HUNT OPS · `git` FORGE · `blackboard` BLACKBOARD · `notebook` LAB · `arena` ARENA
- **Data:** `bounties, huntResults, arenaSubs, repos, files, commits, boards, cards, cells, moduleActs, readiness`
- **Actions:** `bounty-add, bounty-stage, hunt-run, hunt-triage, hunt-export, commit, file-save, file-diff, card-add, card-step, card-comment, cell-add, cell-run, cell-save, arena-submit, module-toggle, readiness-toggle`
- **API:** `/api/v1/bounties`, `/api/v1/hunts`, `/api/v1/git`, `/api/v1/boards`, `/api/v1/cells`, `/api/v1/arena`
- **Shows:** bounty board (OPEN→TRIAGE→PATCHING→VERIFIED→CLOSED with evidence gates), hunt ops, local Git (blob/tree/commit hashes, diff), kanban blackboard, notebook, arena submissions.

### 4.12 MEMORY — `context`
- **Tabs:** `context` CONTEXT PACKS · `vault` CONTEXT VAULT
- **Data:** `packs, contexts, snapshots`
- **Actions:** `pack-add, pack-check, context-add, context-toggle, context-valid, context-screen, snapshot`
- **API:** `/api/v1/packs`, `/api/v1/contexts`
- **Shows:** context packs (content + hash + freshness), context vault (active/quarantined), screening (flags instruction-like content).

### 4.13 RELEASES — `releases`
- **Tabs:** `releases`
- **Data:** `releases, tasks, receipts`
- **Actions:** `release-add, release-seal`
- **API:** `/api/v1/releases`
- **Shows:** release records DRAFT→SEALED→DEPLOYED; sealing requires a sealed task receipt.

### 4.14 INCIDENTS — `incidents`
- **Tabs:** `incidents` INCIDENTS · `findings` FINDINGS (G7)
- **Data:** `incidents, findings, alerts`
- **Actions:** `incident-add, incident-toggle, finding-add, finding-filter, finding-toggle`
- **API:** `/api/v1/incidents`, `/api/v1/findings`
- **Shows:** incident list with severity/status; findings log (open → triaged → resolved).

### 4.15 DEPLOY — `deploy`
- **Tabs:** `deploy`
- **Data:** `deployments, releases`
- **Actions:** `deploy-add, deploy-cancel`
- **API:** `/api/v1/deployments`
- **Shows:** deployment records per env (staging/prod), rollback.

### 4.16 PULL REQUESTS — `prs`
- **Tabs:** `prs` PULL REQUESTS · `prjobs` PRS & JOBS (G7)
- **Data:** `prs, jobs`
- **Actions:** `pr-add, pr-review, pr-close, job-run, job-cancel, job-retry`
- **API:** `/api/v1/prs`, `/api/v1/jobs`
- **Shows:** local review records (open → reviewed → merged), job queue with run/cancel/retry.

### 4.17 JOBS QUEUE — `jobs`
- **Tabs:** `jobs`
- **Data:** `jobs, schedules`
- **Actions:** `schedule-add, schedule-run, job-run, job-cancel, job-retry`
- **API:** `/api/v1/jobs`
- **Shows:** queue with status, agent, kind; schedules.

### 4.18 API / MCP — `api`
- **Tabs:** `api` API / MCP · `apikeys` API KEYS & USAGE · `apiconsole` TOOL CONSOLE (G7)
- **Data:** `keys, tools, caps, replays`
- **Actions:** `key-add, key-revoke, console-select, gateway, gateway-preview`
- **API:** `/api/v1/keys`, `/api/v1/mcp`, `POST /api/v1/kernel/execute`
- **Shows:** API reference, key issue/revoke (shown once), tool console (pick tool → call through policy).

### 4.19 AUDIT LOG — `audit`
- **Tabs:** `audit` AUDIT LOG · `activity` ACTIVITY (G7)
- **Data:** `events`
- **Actions:** `activity-filter, export-events`
- **API:** `/api/v1/audit`, `/api/v1/events`
- **Shows:** event stream filterable by type; export JSON.

### 4.20 SETTINGS — `settings`
- **Tabs:** `settings` SETTINGS · `reference` REFERENCE BUILD · `rust` RUST CONTROL PLANE · `trace` MERGE TRACE (G6). `bootdiag` (BOOT & DIAGNOSTICS, 5.4) opens by route/action.
- **Data:** `settings, snapshots, qualificationRuns, catalogReviews`
- **Actions:** `export, import, export-inventory, export-audit, reset, snapshot, g8-inventory, g6-lineage, trace-select, trace-verify, trace-tamper, trace-export, catalog-cycle`
- **API:** `/api/v1/settings`, `/api/v1/export`, `/api/v1/import`
- **Shows:** trust threshold / max risk / required checks / min spec; export & import workspace; reference build inventory (1,750 rows); Rust control plane = `NOT CONNECTED`; merge traceability (sources, checksums, lineage); boot diagnostics.

### 4.21 SECURITY NET — `secnet` (AgentSec Hacker Green)
- **Tabs:** `sechunt` ATTACK · HUNT · `secgates` DEFEND · GATES · `seccatalog` CATALOG · 60 · `seclab` HUNSTRONG LAB
- **Data:** `sec.gates, sec.catalog, sec.hunts, sec.cells, sec.scans, bounties` (shared board)
- **Actions:** `hunt, gate-toggle, gate-scan, catalog-cycle, lab-add, lab-run, lab-remove, lab-export, lab-cell-save`
- **API:** `/api/v1/hunt`, `/api/v1/gates`, `/api/v1/catalog`, `/api/v1/lab`
- **Shows:** 6 hunters (power/stealth, ASI tags) + 4 targets + ASI01–ASI10 case book; RUN HUNT files a bounty on the shared board (title `ASIxx · Title — TARGET`, severity mapped `sev≥9 CRITICAL, ≥7 HIGH, ≥5 MEDIUM else LOW`, reward `sev×1000` metadata) and seals a `security.hunt` receipt; gates D1–D7 toggles + tool scan; 60-entry catalog cycle `not-started → in-progress → blocked → ready → retired`; HuntStrong notebook (cells, simulated kernel, `.ipynb` export).

---

## 5. DATA MODEL — THE 50 COLLECTIONS

Every record has `id` (24-hex), `created` (ISO). Field types: `s` string, `b` boolean, `n` finite number, `a` array, `o` object.

| # | Collection | Fields |
|---|---|---|
| 1 | `agents` | name s, role s, caps a, trust n, latency n, load n, status `active|suspended` |
| 2 | `templates` | name s, role s, caps a, trust n, connected b, published b |
| 3 | `tools` | name s, operation `hash|read|calculate|note`, description s, artifact o, approved hex64, status |
| 4 | `contracts` | name s, agent s, tool s, scope s, status `active|revoked` |
| 5 | `caps` | agent s, tool s, contract s, scope s, fingerprint hex64, expiry ISO, nonce s, remaining n, status `active|revoked` |
| 6 | `contexts` | name s, body s, valid b, status `active|quarantined` |
| 7 | `skills` | name s, version s, manifest o, digest s, locked b, validated b |
| 8 | `tokens` | skill s, version s, fingerprint s, expiry s, status s |
| 9 | `revocations` | target s, reason s, active b |
| 10 | `approvals` | title s, risk n, binding s, expiry s, status `pending|accepted|rejected` |
| 11 | `missions` | title s, agent s, risk s, stage n (0–5), status s |
| 12 | `findings` | title s, source s, status `open|triaged|resolved` |
| 13 | `incidents` | title s, detail s, severity s, status `open|resolved` |
| 14 | `swarms` | name s, lead s, objective s, required a, members a, status |
| 15 | `connections` | from s, to s |
| 16 | `jobs` | title s, agent s, kind s, input s, status `queued|running|done|failed|cancelled` |
| 17 | `threads` | title s, agent s, score n |
| 18 | `messages` | thread s, role s, text s |
| 19 | `boards` | name s |
| 20 | `cards` | board s, title s, column `Intake|Active|Review|Done`, contributions a, approved b |
| 21 | `cells` | title s, type `markdown|text|arithmetic|sha256`, source s (≤10 000), output s |
| 22 | `repos` | name s, branch s |
| 23 | `files` | repo s, path s, content s, previous s |
| 24 | `branches` | repo s, name s |
| 25 | `commits` | repo s, message s, files a, hash s |
| 26 | `prs` | repo s, title s, branch s, detail s, status `open|merged`, review b |
| 27 | `tasks` | title s, repo s, spec s, risk `LOW|MEDIUM|HIGH|CRITICAL`, stage, checks a, notes a |
| 28 | `releases` | name s, version s, task s, status `draft|sealed|deployed` |
| 29 | `deployments` | release s, env s, status s |
| 30 | `events` | type s, detail o, ts s |
| 31 | `receipts` | **append-only** — see §2.4 |
| 32 | `keys` | name s, hash hex64, last4 s, scopes a, expiry s, limit n, usage n, status |
| 33 | `replays` | request o, decision s, output s, checks a, policy o, snapshot o |
| 34 | `packs` | name s, source s, content s, hash s |
| 35 | `snapshots` | checkpoint o (`{workspace,count,head}`) |
| 36 | `notes` | text s, source s |
| 37 | `deps` | task s, dependency s |
| 38 | `alerts` | kind s, title s, detail s, read b |
| 39 | `experiments` | name s, result s |
| 40 | `bounties` | title s, scope `reference-workspace|local-artifact|local-policy`, severity, reward n, status `OPEN|TRIAGE|PATCHING|VERIFIED|CLOSED`, authorized b |
| 41 | `huntResults` | bounty s, title s, severity s, detail s, status `PASS|FAIL`, evidenceHash s, checks a |
| 42 | `arenaSubs` | challenge s, summary s, digest s, checks a, score n |
| 43 | `moduleActs` | name s, active b |
| 44 | `readiness` | name s, checked b |
| 45 | `chainRules` | first s, second s, severity s, enabled b |
| 46 | `qualificationRuns` | suite `defense|combined|validation`, results a `{name,pass}`, digest s, sourceRevision n |
| 47 | `catalogReviews` | key s, status `not-started|in-review|blocked|ready-for-review|retired`, note s |
| 48 | `branchStudies` | capture s, threshold n, trustDelta n, capPresent b, result o, idempotency s |
| 49 | `boardRegions` | board s, name s, seq n |
| 50 | `boardContributions` | region s, author s, title s, content s, contentDigest s, status s, flags a, claim s, reviewer s |

**Invariants (validate on every write):** unique ids across the workspace; `revision` monotonically increasing; `cards.column` in the 4 allowed values; `cells.type` in the 4 allowed types and `source ≤ 10 000`; `missions.stage ∈ [0,5]`; every `replays.snapshot` has arrays `agents, tools, contracts, caps, contexts, skills, revocations, approvals, keys`; `qualificationRuns.digest === digest({suite,results,sourceRevision})`; `catalogReviews.status` in the 5 allowed values; receipts verify after every write.

**Server tables:** `workspaces(id, name, created)`, `records(workspace_id, collection, id, created, revision, data jsonb, PRIMARY KEY(workspace_id, collection, id))`, `receipts(workspace_id, seq, prev, hash, ts, type, data jsonb, id, created, UNIQUE(workspace_id, seq))`, `audit_events(workspace_id, actor, action, entity, detail, ts)`, `idempotency_keys(workspace_id, key, response, created)`.

---

## 6. API CONTRACT

### 6.1 Conventions

- Base: `/api/v1`. JSON only. Auth: `Authorization: Bearer anl_live_…` or session cookie.
- Envelope: success `{ "ok": true, "data": … }`; error `{ "ok": false, "error": { "code": "POLICY_DENIED", "message": "…", "details": {…} } }`.
- Error codes: `UNAUTHORIZED 401`, `FORBIDDEN 403`, `NOT_FOUND 404`, `VALIDATION_FAILED 422`, `CONFLICT 409`, `POLICY_DENIED 403`, `RATE_LIMITED 429`, `INTERNAL 500`.
- Idempotency: header `Idempotency-Key` on every POST; server stores the response for 24 h.
- Pagination: `?limit=50&cursor=<opaque>`; response `{items, nextCursor}`.
- Versioning: additive changes only inside `v1`; breaking → `v2`.
- Every mutating call returns the created/updated record **and** `receipt: {seq, hash}`.
- Every denial writes `audit_events` with `action:"kernel.deny"`.

### 6.2 Endpoint list (abridged — one block per service)

```
# records (generic over the 50 collections)
GET    /api/v1/:collection?limit&cursor&q
POST   /api/v1/:collection                {value}      -> {record, receipt}
PATCH  /api/v1/:collection/:id            {patch}      -> {record, receipt}
DELETE /api/v1/:collection/:id                          -> {receipt}
# receipts
GET    /api/v1/receipts?from&to
POST   /api/v1/receipts/verify            {pin?}       -> {ok,count,head,reason?}
POST   /api/v1/receipts/checkpoint                     -> {workspace,count,head}
POST   /api/v1/receipts/checkpoint/sign                -> {checkpoint,algorithm:'Ed25519',publicKey,signature}
POST   /api/v1/receipts/checkpoint/verify {signed,pin?}-> {valid,signatureValid,keyDigest,trust}
# kernel
POST   /api/v1/kernel/evaluate            {agent,tool,cap,input,context?,skill?,approval?,bearer?,requireKey?}
                                                        -> {ok,checks[],operation}
POST   /api/v1/kernel/execute             {…same}       -> {status:'ALLOW'|'DENY',output,checks[],receipt}
# tasks / verify
POST   /api/v1/tasks/:id/check                          -> {checks[],score,verdict,verificationDigest}
POST   /api/v1/tasks/:id/seal                           -> {receipt}
# qualification
POST   /api/v1/qualification/run                        -> {passed,total,results[],digest}
POST   /api/v1/validation/run                           -> {checks[]}
POST   /api/v1/gates/cases/run                          -> {cases[]}
POST   /api/v1/replay/counterfactual      {capture,threshold,delta?,cap?} -> {result,idempotency}
# hunt
POST   /api/v1/hunt/run                   {hunter}      -> {bounty,receipt}
POST   /api/v1/bounties/:id/stage                       -> {status}
# jobs
POST   /api/v1/jobs  · POST /api/v1/jobs/:id/run · POST /api/v1/jobs/:id/cancel
# export / import
POST   /api/v1/export/workspace · POST /api/v1/export/inventory · POST /api/v1/import
# realtime
WS     /realtime?workspace=…&token=…      channels: receipts, events, jobs, presence
```

### 6.3 MCP tools (the server exposes the same kernel as MCP tools)

`kernel.evaluate` · `kernel.execute` · `records.list` · `records.create` · `records.update` · `receipts.verify` · `tasks.check` · `tasks.seal` · `qualification.run` · `hunt.run` · `catalog.list` · `search.query` · `export.workspace`

Every tool: JSON Schema input, `readOnlyHint` where true, **no** destructive default, and the same policy evaluation as REST.

### 6.4 Webhooks

`POST /api/v1/webhooks` registers `{url, events[], secret}`. Delivery: `X-ANL-Signature: sha256=<hmac(body, secret)>`, 3 retries with backoff, dead-letter after 24 h.

### 6.5 Realtime channels

`receipts` (new receipt), `events` (audit stream), `jobs` (status transitions), `presence` (who is in the workspace).

---

## 7. FEATURE SPEC A–Z — ALL 63 VIEWS

Each row: **view** — purpose · data · actions · acceptance. Build every row on every shell; the acceptance sentence is the test.

### 7.1 Command & network

| View | Purpose | Data | Actions | Acceptance |
|---|---|---|---|---|
| `home` | Command Center: hero, 7 stat tiles, analytics bars, live terminal, recent receipts, posture | agents, tasks, receipts, events, jobs, incidents | `reference-run, home-verify, gateway, proof` | Stats equal the record counts; reference run returns an ALLOW and a DENY |
| `network` | Trust mesh graph | connections, agents, tools | `connect` | Graph shows nodes/edges; adding a connection adds an edge and a receipt |
| `agents` | Agent registry | agents | `agent-add, agent-edit, agent-toggle` | Create/edit/toggle work; suspended agents can't be routed to |
| `swarm` | AION swarm orchestration | swarms, agents, jobs | `swarm-add, swarm-queue` | Queueing a swarm creates one job per member; re-queue is refused |
| `mynetwork` | Connected templates + trust | templates, agents, connections | `template-connect` | Trust below `settings.trust` is flagged risky |
| `discover` | Template marketplace | templates | `install, template-connect, template-publish` | Install creates an agent from the template |
| `router` | Route a task to the best agent | threads, messages, agents | `route, follow-up` | Score formula honoured; thread gets messages and a proof hash when trust ≥ threshold |
| `notebook` | Notebook OS (workspace cells) | cells | `cell-add, cell-run, cell-save` | Only `arithmetic|sha256|markdown|text`; no eval; source ≤ 10 000 |
| `context` | Context packs | packs | `pack-add, pack-check` | Pack hash matches content |
| `vault` | Context vault | contexts | `context-add, context-toggle, context-valid, context-screen` | Quarantined contexts fail policy |
| `catalogentry` | Catalog entry page (5.4) | catalogReviews, tasks | `entry-open, entry-config, entry-evidence, entry-task, entry-task-toggle, entry-task-remove` | Entry page opens from catalog/modules; review state persists |
| `modules` | Module registry | catalogReviews | `module-open, module-toggle` | 60 entries revealed; module-open routes to its entry |

### 7.2 Work, verify, receipts

| View | Purpose | Data | Actions | Acceptance |
|---|---|---|---|---|
| `engineering` | Engineering tasks (create, verify, seal) | tasks, repos | `task-add, task-check, task-seal, task-note` | Seal refused without a fresh passing verification digest |
| `missions` | Mission stepper 0→5 | missions, agents | `mission-add, mission-step` | Each step writes a finding checkpoint and a receipt |
| `autoverify` | Issue intake → task | tasks | `autoverify, issue-task` | Issue is classified (Security/Bug/…) and a task is created at INTAKE |
| `tasks` | Task Pipeline (stage/risk filters) | tasks | `task-add, task-check, task-seal, task-note, pipeline-filter, pipeline-risk, dep-add, dep-remove` | Filter counts match; circular dependency refused |
| `verify` | Verification console | tasks, qualificationRuns | `verify-select, verify-select-form` | Selecting a task shows its checks and verdict |
| `verifylab` | Verify Lab | tasks | `verify-select-form, task-check` | 8-check suite runs for the selected task and reports PASS count |
| `proof` | ProofCore ledger | receipts, snapshots | `verify, export-proof, checkpoint, sign, signed-verify, proof-import` | `verify` returns `{ok:true,count,head}`; a tampered export is rejected |
| `replay` | ReplayX counterfactual | replays, branchStudies | `replay, branch-study` | Recompute changes no state; branch study is idempotent by digest |
| `assurance` | Assurance Lab / qualification | qualificationRuns | `assurance-run, g6-qual, g6-export` | Suite results retained with digest |
| `pipeline` | Six-agent pipeline | tasks, agents | `task-check` | Stage progression is visible per task |
| `qualification` | Qualification suite (G6) | qualificationRuns | `g6-qual, g6-export, g6-lineage` | 8 checks; run digest recomputes |
| `validation` | Validation & Reconciliation | qualificationRuns | `g6-validate` | 4 checks: chain, orphans, duplicates, schema |
| `compute` | Compute & Experiments | experiments | `experiment-run, dataset-run, query-run` | SHA-256 × 1000 benchmark returns a measured time |
| `trace` | Merge Traceability | reference data | `trace-select, trace-verify, trace-tamper, trace-export` | Source checksums verify; tamper is detected |

### 7.3 Security kernel

| View | Purpose | Data | Actions | Acceptance |
|---|---|---|---|---|
| `drift` | DriftGuard artifact registry | tools | `drift-sim, drift-approve, tool-inspect` | Simulated drift flips the pill to failed; approve re-pins |
| `chain` | ChainReact rule evaluation | chainRules | `chain-rule, chain-evaluate, rule-toggle` | A matching sequence returns DENY with the rule name |
| `quarantine` | Context quarantine | contexts | `context-toggle, context-valid` | Quarantined context → policy DENY |
| `revoke` | Revoke-X | revocations, caps | `revoke, revoke-lift` | Revoked capability is denied at the gateway |
| `skill` | SkillLock | skills | `skill-add, skill-lock, skill-validate` | Unlocked or unvalidated skill is denied |
| `gateway` | Live Gateway (policy + execute) | tools, caps, contracts | `gateway, gateway-preview` | Preview never executes; execute writes a receipt and a replay capture |
| `contracts` | Contracts & capabilities | contracts, caps | `contract-add, contract-toggle, cap-add, cap-toggle` | Contract binding is enforced in `policy` |
| `admission` | Admission & approvals | approvals | `approval-add, approval-accept, approval-reject` | `note` operation requires an accepted approval |
| `engines` | Four engines | computed | `g6-defend` | AutoTrust/AutoDefend/AutoSecOps/AutoBreak each report PASS/FAIL from real data |
| `attack` | Controlled Hunt (G6 gate cases) | reference | `g6-defend` | 14 cases each return the expected ALLOW/DENY |
| `defend` | Defensive gates (measured coverage) | qualificationRuns | `g6-defend` | Coverage table derived from the last run |
| `catalog` | 60-entry catalog with review state | catalogReviews | `catalog-review, catalog-filter` | Review cycle persists; filter works |

### 7.4 Bugython, memory, ops

| View | Purpose | Data | Actions | Acceptance |
|---|---|---|---|---|
| `bounty` | Bounty board | bounties, huntResults | `bounty-add, bounty-stage` | Flow OPEN→TRIAGE→PATCHING→VERIFIED→CLOSED with evidence gates |
| `hunt` | Hunt Ops | huntResults, bounties | `hunt-run, hunt-triage, hunt-export` | Hunt requires an authorized scope; result carries evidence hash |
| `git` | Forge (AgentGit) | repos, files, commits | `repo-add, file-save, file-diff, commit, git-object-inspect, git-proof-export, git-proof-verify` | blob/tree/commit hashes computed with Git object rules |
| `blackboard` | Kanban blackboard | boards, cards, boardRegions, boardContributions | `board-add, card-add, card-step, card-comment, board-region, board-contribute, board-review` | Cards move across the 4 columns; contributions carry a content digest |
| `arena` | Arena & submissions | arenaSubs | `arena-submit` | Submission score recorded, digest stable |
| `releases` | Release management | releases, tasks | `release-add, release-seal` | Seal requires a sealed task |
| `incidents` | Incidents & SOC | incidents | `incident-add, incident-toggle` | Toggle open↔resolved; header badge follows |
| `findings` | Findings log | findings | `finding-add, finding-filter, finding-toggle` | open→triaged→resolved cycle |
| `deploy` | Deployment records | deployments | `deploy-add, deploy-cancel` | Deploy only from a sealed release |
| `prs` | Local PR records | prs | `pr-add, pr-review, pr-close` | Merge refused without review |
| `prjobs` | PRs & Jobs | prs, jobs | `pr-review, job-run, job-cancel` | Counts match; actions work from this view |
| `jobs` | Job queue | jobs | `job-run, job-cancel, job-retry, schedule-add, schedule-run` | Status transitions recorded as receipts |
| `api` | API / MCP reference | keys, tools | `key-add, key-revoke` | Key shown once; hash stored |
| `apikeys` | API keys & usage | keys | `key-add, key-revoke` | Usage counter increments per call |
| `apiconsole` | Tool console | tools, caps | `console-select, gateway` | Picking a tool then calling returns ALLOW/DENY + receipt |
| `audit` | Audit log | events | `export-events` | Export includes every event |
| `activity` | Activity stream | events | `activity-filter` | Filter by type returns matching events |
| `settings` | Settings & data | settings, snapshots | `export, import, reset, snapshot, export-inventory, export-audit` | Import replaces only a validated workspace; reset confirms first |
| `reference` | Reference build & inventory | reference data | `reference-search, export-inventory, export-audit` | 1,750 inventory rows searchable |
| `rust` | Rust control plane | — | — | Honest `NOT CONNECTED` state |
| `bootdiag` | Boot & diagnostics | localCheck | — | Shows version, persistence mode, chain verify, local checks |

### 7.5 Security Net (AgentSec Hacker Green)

| View | Purpose | Data | Actions | Acceptance |
|---|---|---|---|---|
| `sechunt` | Attack — Hunt | sec agents/targets/asi, bounties | `hunt` | RUN HUNT files a bounty on the shared board + `security.hunt` receipt |
| `secgates` | Defend — Gates D1–D7 | sec.gates, tools | `gate-toggle, gate-scan` | Toggle persists; scan seals a receipt with pinned count |
| `seccatalog` | Catalog — 60 entries | sec.catalog | `catalog-cycle` | Cycle through 5 states, persisted locally |
| `seclab` | HuntStrong notebook | sec.cells | `lab-add, lab-run, lab-remove, lab-export, lab-cell-save` | Run is a simulated kernel (prints modelled); export is valid nbformat 4 |

---

## 8. CROSS-PLATFORM BUILD

### 8.1 Shared core (one package, every shell)

```
packages/
  kernel/        canonical, sha256, digest, receipt, verifyLedger, policy, execute,
                 gateCases, qualificationSuite, branchStudy, validateState
  schema/        the 50 collection schemas + zod validators + TypeScript types
  sdk/           typed REST + WS client, offline queue, sync engine
  design/        AEV6 tokens, primitives (Panel, Badge, Btn, Stat, Table, Toast)
  cli/           anl (Node/Bun)
apps/
  web/           React + Vite PWA
  desktop/       Tauri v2 (Rust shell) → Linux (.deb/.AppImage), macOS (.dmg), Windows (.msi)
  android/       Kotlin + Jetpack Compose (or Capacitor wrapper over the web shell)
  api/           Fastify services
```

**Rule:** `kernel` is isomorphic — the *same* file runs in the browser, in Node, in Tauri, in the Android WebView and in the CLI. Never fork it.

### 8.2 Web (PWA)

- React 18 + Vite + TypeScript strict; router by hash (`#/view`) exactly as today so deep links survive.
- PWA: service worker precache (app shell + fonts), background sync for the offline queue, installable, `manifest.webmanifest` (name, icons 192/512, `display: standalone`, theme `#050807`).
- IndexedDB (Dexie) as the local store, mirroring the 50 collections; localStorage only for the boot flag.
- CSP: `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self' https://api.agentnetwork.live`.
- Bundle budget: initial ≤ 250 KB gz; views code-split per nav section.

### 8.3 Desktop — Tauri v2 (Linux, macOS, Windows)

- Same web bundle inside Tauri; Rust side exposes: SQLite file store, secure keychain (OS keyring), file dialogs (export/import), tray, global shortcut `Ctrl/⌘+K`, auto-updater.
- Targets: **Linux** `.deb` + `.AppImage` (x86_64, arm64), **macOS** universal `.dmg` (notarised), **Windows** `.msi` (NSIS) signed.
- Deep links `agentnetwork://view/…`; single-instance; offline by default; optional sync to a self-hosted API URL.

### 8.4 Android

- **Kotlin + Jetpack Compose**, Material 3 with the AEV6 dark palette; minSdk 26, target 35.
- Local store: Room (same 50 tables, same field names); sync via WorkManager (constraint: network).
- Screens map 1:1 to the 21 sections; bottom nav = HOME, WORK, SECURITY, BUGYTHON, MORE.
- Share target (share text → new finding/task), notifications for incidents and receipt chain breaks, biometric unlock (BiometricPrompt) gating the API key, `allowBackup=false`, network security config (no cleartext).
- Release: signed AAB → Play internal → closed → production; F-Droid build from source (no proprietary libs).

### 8.5 CLI

```
anl status                      chain height, verify, workspace
anl records list <collection>   table output, --json
anl kernel evaluate --agent … --tool … --cap … --input …
anl task check <id> | anl task seal <id>
anl qualification run | anl validation run
anl hunt run --hunter spectre
anl export workspace > w.json
anl verify --pin <checkpoint.json>
anl sync push|pull
```
Exit codes: `0` ok, `1` usage, `2` policy deny, `3` verification failure. `--json` on every command.

### 8.6 Capability matrix

| Capability | Web | Desktop | Android | CLI |
|---|---|---|---|---|
| All 63 views | ✓ | ✓ | ✓ (responsive subset, same routes) | via commands |
| Offline store | IndexedDB | SQLite | Room | SQLite |
| Ed25519 sign/verify | WebCrypto | WebCrypto + OS keyring | Android Keystore | Node crypto |
| File export/import | ✓ | ✓ (native dialogs) | ✓ (SAF) | ✓ |
| Push notifications | Web Push | tray | FCM (or local) | — |
| Global shortcut / quick palette | ⌘/Ctrl K | ✓ | — | — |
| Sync to API | ✓ | ✓ | ✓ | ✓ |
| MCP server | — | optional local | — | `anl mcp serve` |

### 8.7 Packaging & release

- CI: lint → typecheck → unit → e2e (Playwright web, Maestro Android, Tauri smoke) → build artefacts → sign → publish.
- Versioning: semver; `VERSION` string exposed in SETTINGS → bootdiag.
- Every release ships: changelog, SBOM, checksums (SHA-256) and a signed checkpoint of the qualification run.

---

## 9. SECURITY & THREAT MODEL

Map the 10 ASI cases to controls — every control must exist in code and be testable.

| ASI | Threat | Control (gate) | Where it lives |
|---|---|---|---|
| ASI01 | Agent goal hijack via untrusted text | D1 instruction provenance + D2 policy gate | `contexts.valid`, `screenContext`, gateway `policy` |
| ASI02 | Tool misuse (benign chain) | D2, D3, D4 | `chainRules` (ChainReact), capability scope, allowlist |
| ASI03 | Identity & privilege abuse | D3 scoped short-lived identity, D2 | `caps` expiry/quota/nonce, Revoke-X |
| ASI04 | Agentic supply chain (rug pull) | D4 tool hash pinning, D1 | `tools.approved` vs `digest(artifact)`, SkillLock |
| ASI05 | Unexpected code execution | D5 sandbox + egress allowlist, D2 | notebook safe parser (no eval), CSP, egress allowlist |
| ASI06 | Memory & context poisoning | D1, D7 | context quarantine, packs hash, receipts |
| ASI07 | Insecure inter-agent comms | D1, D3 | connections require signed identity; unknown principal → DENY |
| ASI08 | Cascading failures | D5, D6 | approvals for irreversible actions, chain rules |
| ASI09 | Human-agent trust exploitation | D6, D1 | approvals bound to exact action; receipts show the real action |
| ASI10 | Rogue agents | D6, D3, D7 | trust threshold, suspension, signed receipt per call |

**Additional controls:** rate limiting per key; CSRF for cookie sessions; secrets hashed (never plaintext); export redacts key material; audit log append-only; CSP strict; dependency scanning (CodeQL + `npm audit` + gitleaks) in CI; no telemetry by default.

---

## 10. QUALIFICATION, TESTS AND GATES

### 10.1 The suites (must be runnable in the UI, the CLI and CI)

| Suite | Checks | Command | Pass rule |
|---|---|---|---|
| Qualification | 8 (§2.5) | `anl qualification run` | 8/8 |
| Gate cases (G6) | 14 (§2.5) | `anl gates run` | 14/14 expected decisions |
| Validation | 4 (chain, orphans, duplicates, schema) | `anl validation run` | 4/4 |
| Reference workflow | 1 ALLOW + 1 DENY + chain verify | `anl reference run` | `success:true` |

### 10.2 Test pyramid

- **Unit** (Vitest): kernel — canonical, sha256 vectors, receipt chain, policy matrix, gate cases, branch study, schema validation.
- **Contract** (Vitest + Supertest): every endpoint in §6 — happy path, 401/403/422, idempotency replay, pagination.
- **E2E** (Playwright): boot → skip → 63 views render → hunt files bounty → task check → seal → chain verify → export/import round-trip → offline reload keeps state.
- **Android** (Maestro): launch, boot skip, navigate 5 sections, create task, toggle a gate, background/foreground persistence.
- **Desktop smoke** (Tauri driver): open, deep link, export file, updater.
- **Accessibility**: axe-core on every view (0 critical), keyboard-only walk of the palette.

### 10.3 CI gates (block the merge)

1. typecheck + lint clean; 2. unit ≥ 90 % on `kernel`; 3. contract tests green; 4. e2e green on Chromium + WebKit; 5. qualification 8/8 and gate cases 14/14; 6. bundle budget; 7. SBOM + checksums attached; 8. no secret in diff (gitleaks).

---

## 11. BUILD ORDER — MILESTONES

| # | Milestone | Deliverable | Exit criteria |
|---|---|---|---|
| M0 | Repo + tokens | monorepo, AEV6 tokens package, CI skeleton | design page renders the token sheet |
| M1 | Kernel | `packages/kernel` + tests | 8/8 qualification, 14/14 gate cases, 4/4 validation in Vitest |
| M2 | Local app (web) | 63 views over IndexedDB | parity with `agentnetwork-live-v2.html`; e2e green |
| M3 | API + DB | Fastify + Postgres + receipts | contract tests green; sync push/pull works |
| M4 | Auth + keys | sessions, API keys, scopes | 401/403 paths tested |
| M5 | Realtime + jobs | WS channels, BullMQ worker | job run/cancel/retry e2e |
| M6 | Desktop (Tauri) | Linux/macOS/Windows builds | smoke green; signed artefacts |
| M7 | Android | Compose app + Room + sync | Maestro green; Play internal track |
| M8 | CLI + MCP | `anl` commands, `anl mcp serve` | every §6 endpoint reachable |
| M9 | Search + export | full-text, workspace export/import | round-trip identical digest |
| M10 | Hardening | threat model controls, CSP, rate limits | security checklist signed |
| M11 | Release | docs, changelog, SBOM, signed checkpoint | DoD §0.3 on every view |

---

## 12. THE PROMPTS (copy-paste)

### P0 — Master prompt

> Build **AgentNetwork.live — Live v2 Unified** exactly as specified in this document. One isomorphic kernel (`packages/kernel`) and five shells: Web PWA, Tauri desktop (Linux/macOS/Windows), Android (Kotlin/Compose), CLI, API/MCP.
> Implement the 50 collections (§5), the receipt chain (§2.4), the 8-check qualification suite and 14 gate cases (§2.5), the 63 views (§7) and the 21 nav sections (§4) with the AEV6 design tokens (§2.2).
> Rules: fail closed, no mocks, every mutation writes a receipt, honest NOT CONNECTED labels, local-first with sync, no plaintext secrets.
> Work milestone by milestone (§11). After each milestone, run the CI gates (§10.3) and report which pass. Do not claim a capability that is not implemented — label it.

### P1 — Kernel prompt

> Implement `packages/kernel` in TypeScript strict, zero dependencies: `canonical`, `sha256HexPure` (verified against the empty and "abc" vectors), `digest`, `receipt(s,type,data)`, `verifyLedger(list,workspace,pin?)`, `validateState(s)` (50 collection schemas + invariants from §5), `policy(s,q)`, `execute(s,q)`, `gateCases()`, `qualificationSuite()`, `branchStudy()`, `screenContext()`, `evaluateChainRule()`.
> Port the semantics 1:1 from §2.4–§2.6. Ship unit tests that prove 8/8 qualification, 14/14 gate cases, 4/4 validation, and that a tampered receipt, an expired capability, a drifted artifact, a revoked capability, a quarantined context and a missing approval are all DENIED.

### P2 — API + data prompt

> Implement the Fastify services of §3.2 over PostgreSQL 16 with the tables in §5. Every `POST/PATCH/DELETE` runs inside one transaction: validate → mutate → append receipt → emit event. Expose the endpoints of §6.2 with the envelope and error codes of §6.1, `Idempotency-Key` support, cursor pagination, and the MCP tools of §6.3. Add `/openapi.json`, `/health`, and contract tests for every endpoint.

### P3 — Web prompt

> Build `apps/web` (React 18 + Vite + TS strict) with the 21 sections and 63 views of §4/§7, hash routing, AEV6 tokens, the boot sequence (skippable, once per session, replay from the header), the command palette (⌘/Ctrl+K over all views), toasts, dialogs, and the offline IndexedDB store. Every button calls the kernel locally when offline and the API when online. Include a service worker, web manifest, and a strict CSP.

### P4 — Desktop prompt

> Wrap the web bundle in Tauri v2. Rust side: SQLite store, OS keychain for API keys, native export/import dialogs, tray, global shortcut, deep links `agentnetwork://`, auto-updater. Produce signed Linux (.deb, .AppImage), macOS (.dmg, notarised) and Windows (.msi) artefacts from CI.

### P5 — Android prompt

> Build the Android app in Kotlin + Jetpack Compose with Material 3 and the AEV6 palette. Room mirrors the 50 collections; WorkManager syncs; bottom nav maps to HOME, WORK, SECURITY, BUGYTHON, MORE; the 63 views reuse the same titles and actions. Add biometric unlock, share-target intake, incident notifications, no cleartext traffic, signed AAB.

### P6 — CLI + MCP prompt

> Build `anl` (Node/Bun) with the commands of §8.5 and `--json` everywhere; exit codes 0/1/2/3. Add `anl mcp serve` exposing the tools of §6.3 over STDIO and Streamable HTTP, each with a JSON Schema and the same policy evaluation as REST.

### P7 — Security prompt

> Implement every control in §9 and prove each with a test: unknown principal → DENY; expired capability → DENY; drifted tool → DENY; quarantined context → DENY; revoked capability → DENY; missing approval → DENY; chain rule match → DENY; missing bearer → DENY; tampered receipt → rejected. Add rate limiting, CSRF, secret hashing, export redaction, strict CSP, and the CI scanners.

### P8 — Qualification prompt

> Wire the four suites of §10.1 into the UI (QUALIFICATION and SECURITY tabs), the CLI and CI. Store each run in `qualificationRuns` with a recomputable digest and a receipt. Publish the run digest + signed checkpoint with every release.

### P9 — Docs & release prompt

> Write README (what it is, what is NOT connected), the module matrix from §4, the API reference from §6, a threat-model page from §9, a runbook (export/import/reset, key rotation, chain break recovery), and release notes per milestone. Attach SBOM, checksums and the signed qualification checkpoint.

---

## 13. GLOSSARY

| Term | Meaning |
|---|---|
| **Receipt** | One hash-chained ledger entry (§2.4) |
| **Workspace** | The isolation boundary (id + revision + settings + 50 collections) |
| **Kernel** | The isomorphic domain package: hashing, receipts, policy, qualification |
| **Capability (cap)** | Time-limited, quota-limited binding agent↔tool↔contract with a fingerprint |
| **Gate D1–D7** | The seven defensive gates (AgentSec Hacker Green) |
| **ASI01–ASI10** | The agentic security case book (10 threats) |
| **Hunt** | A lab-only simulation run that files a bounty and seals a receipt |
| **Seal** | Convert a verified task into a receipt |
| **ReplayX** | Counterfactual re-evaluation of a captured call (no effects) |
| **Qualification** | The executable 8-check suite that proves the kernel behaves |
| **G6 / G7 / G8** | Convergence waves: G6 gates+catalog, G7 workspaces, G8 catalog entries/modules |
| **AEV6** | The design system (tokens §2.2) |

---

## 14. APPENDIX — ROUTE MAP (hash routes = view keys)

```
#/home #/network #/agents #/swarm #/mynetwork #/discover #/router #/engineering #/missions
#/autoverify #/tasks #/verify #/verifylab #/proof #/replay #/assurance #/pipeline #/qualification
#/validation #/compute #/drift #/chain #/quarantine #/revoke #/skill #/gateway #/contracts
#/admission #/engines #/attack #/defend #/catalog #/catalogentry #/modules #/bounty #/hunt
#/git #/blackboard #/notebook #/arena #/context #/vault #/releases #/incidents #/findings
#/deploy #/prs #/prjobs #/jobs #/api #/apikeys #/apiconsole #/audit #/activity #/settings
#/reference #/rust #/trace #/bootdiag #/sechunt #/secgates #/seccatalog #/seclab
```

**Total: 63 views · 21 sections · 50 collections · 174 actions · 4 suites · 1 receipt chain.**

*End of blueprint. Build it in the order of §11; accept each view by the sentence in §7; never claim what §0.2 says you must not.*
