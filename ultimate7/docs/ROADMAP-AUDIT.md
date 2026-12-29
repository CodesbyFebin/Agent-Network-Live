# AgentNetwork.live — Master Blueprint Audit & Upgrade Roadmap
**CodesbyFebin • 29 December 2026 • Audit of blueprint v1.0 against Ultimate 6.0 MAX**

## Executive decision

**GO: preserve and qualify the 6.0 MAX local application, then implement a narrowly scoped Rust-first production control plane. NO-GO: execute the attached blueprint verbatim, rewrite the UI, or label the current standalone production-ready.**

The blueprint is comprehensive as a product inventory and cross-platform vision. It is not a reliable implementation contract without amendments. It targets the older 63-view reference, has incomplete authorization and sync semantics, and reverses several fixes in the current 6.0 release. The highest-value upgrade is a trustworthy, proof-carrying tool-execution boundary with exact-source verification and externally checkable evidence — not adding more dashboards or services. This document recommends the next version, **Ultimate 7.0 MAX**, as a roadmap; no new application build is claimed.

## 1. Audit methodology and source identity

| Input | Evidence |
|---|---|
| Attached AgentNetwork-Live-v2-MASTER-BLUEPRINT-BUILD-PROMPT.md | 69,387 bytes; 943 lines; SHA-256 `9f752400a7eb353482bf1790500c5317a532f3b965d45467eadbb5fad3f24bfb`. Read its product inventory, architecture, 21 section map, 50 collections, API/MCP contract, 63 feature rows, platforms, threat model, tests and M0–M11 prompts. |
| Ultimate 6.0 MAX standalone | 1,701,435 bytes; SHA-256 `100d46d9149e8d70fcfede3a8646de1c5a591ae7e5aed1e1273fe6c3d8a3ee44`; matches saved release qualification. |
| 6.0 MAX source and prior audit | Inspected aev60/core.js, ui.js, aev.js, g6.js, g7.js, g8.js, boot.js, g9.js, reference.json, shell.html, existing test harness and qualification.json. |
| Fresh execution | 229/229 existing tests passed, zero render errors, 65 native routes rendered under Node VM. Additional nine focused synthetic probes plus inventory extraction executed against the exact inline script. |

No changes to the uploaded blueprint or released HTML. No network targets, hosted deployment, external model provider, OS sandbox, or actual browser/device qualification attempted. The Node harness supplies minimal DOM/localStorage substitutes; this is not real browser E2E. The nine probes are separately reported observations, not extra passed release tests. Scope is design and local implementation audit; no fresh external competitor research, standards conformance certification, or hackathon rule re-verification.

## 2. Quantitative reconciliation

| Item | Uploaded blueprint | Observed 6.0 MAX | Decision |
|---|---:|---:|---|
| Native view keys | 63 | 65 | Preserve all prescriptive 63 and add `policyrules`, `migration` to blueprint |
| Top-level sections | 21 | 20 | Follow latest 20-nav shell. Security Net's four views are nested under Security; compatible secnet links remain; don't duplicate state |
| Workspace collection keys | 50 | 54 | All 50 exist; add `securityRuns`, `gateReviews`, `taskRules`, `legacyImports` |
| Catalog entries / suites | 60 / 12 | 60 / 12 | Preserve shared review records; entries aren't installed engines |
| Source inventory rows | 1,750 | 1,937 | Update inventory reference; rows are source declaration matches, not individually executable features |
| Qualification | 8 proposed checks | 12 localCheck assertions + 14 G6 fixtures + 7 graph checks (=33 combined by G6 handler) | Preserve suite names/semantics; no conflation with 229 release tests |
| Security fixtures | 14 | 14 G6 + 3 additional MAX =17 Security Net | Retain both suite identifiers and executable predicates |
| Validation checks | 4 abstract checks | 7 graphValidation categories | Expand contract: schema, receipts, references, capability bindings, drift, pack integrity, evidence links |
| Reference profiles / targets | 6 / 4 | 6 / 4 | 24 profile combinations exercised |
| Boot sequence | 20s, 11 icons | 20s, 11 icons | Keep current assets, order, skip/replay/reduced-motion behavior |
| Data actions | 174 advertised | Not comparable as a verified action count; source contains unique static switch case labels including non-UI dispatch cases | Build generated action registry and reachability tests instead of inflated action count |
| Server/API/CLI/native apps | Targeted | Not implemented as real production surfaces in this standalone | New engineering, not a ported success |

All 63 blueprint appendix routes and 63 unique §7 feature rows are present as native view names in the 6.0 baseline. This is route inventory coverage only, not all acceptance sentences or real endpoints implemented. Exact route/collection delta is supplied in inventory-delta.json in the evidence ZIP.

## 3. Individually reviewed upgrade matrix (21 requested sections)

Legend: **Local** = real bounded local computation or state behavior; **Metadata** = local record/reference, not remote execution; **Partial** = local control with missing production authority; **New** = production implementation required. Prior 6.0 audit documents all 65 views; this comparison focuses on the blueprint's delta and acceptance gaps.

| Blueprint section | Current 6.0 baseline | Required upgrade and qualification | Priority |
|---|---|---|---|
| HOME | Local calculated counts / reference workflow / Green Boot | Drive stats from authoritative projected events, label offline/stale data; retain original UI | P1 |
| NETWORK | Local graph/link metadata | Authenticated principal identities, relationship authorization and signed discovery; no claim of actual network mesh until transport tested | P1 |
| AGENTS / AION | Registry, capability-based routing and local swarm/job records | Server-owned identity, registry state, leases, explicit delegate scopes and revocation | P0 |
| DISCOVER | Template installation metadata | Pinned immutable artifact manifest, revision and publisher trust; explicit approval before connecting | P1 |
| ROUTER | Deterministic weighted local scoring and queueing | Filter authorization/compatibility/privacy before score; measured latency/load; resource budgets; no fallback to unauthorized model/provider | P1 |
| WORK / AutoVerify | Local source manifest + spec + policy + dependency-bound task verification, rule evaluator | Preserve 6.0 semantics; add exact artifact-backed tests/build reports rather than claiming issue classification or four local checks constitute code certification | P0 |
| VERIFY / Verify Lab | Local checks and source evidence; re-check/re-seal stale tasks | Worker attestation, check implementation digest, reproducible input versions, independently executable evidence | P0 |
| RECEIPTS / ReplayX | SHA-256 chain, optional pinned head, ephemeral Ed25519 signer, bound local capture | State commitment, durable signer, strict checkpoint schema, tenant/key policy, independently retained checkpoint; replay with recorded evaluation time | P0 |
| QUALIFICATION | 33 combined local assertions/fixture/validation categories, separate MAX17 suite | Version suite manifests, keep all 229 baseline tests, add property/concurrency/fault/real-transport tests; sign exact build/checkpoint | P0 |
| SECURITY / ToolDrift | Four bounded tools, contract/capability/expiry, revocation, pinning, quarantine, one-use note approval, scoped key; ChainReact separate reference evaluation | Authoritative gateway, live chain policy, typed authenticated commands, scoped identity lease and OS egress isolation | P0 |
| BUGYTHON | Controlled local hunts, evidence-gated metadata bounty, Git object hashes, board review, notebook | Preserve deterministic checks; no randomized finding, real payout or fake execution. Optional isolated interpreter is separate major qualification | P1 |
| MEMORY | Hashed context packs and local quarantine | Provenance, sensitivity classification, scoped retrieval, size limits, retention; no implicit remote model fallback | P0 |
| RELEASES | Seals bound to exact current source and rules | Bind real artifact and signed test evidence; verify external provenance; no generic release mutation | P0 |
| INCIDENTS | Manual incident and finding lifecycle | Correlate actual denied events with operator review; no invented findings or simulated SOC alerts | P1 |
| DEPLOY | Intent-only staging/production records; exact release seal binding | Optional real adapter, dry run, approval, artifact digest, read-after-write verification and rollback; status only based on provider result | P1 |
| PULL REQUESTS | Local review/merge metadata, actual Git object ID computation | If scope expands, real provider connector, protected branch review and exact-head CI; otherwise retain honest local records | P2 |
| JOBS QUEUE | Manual bounded execution, local cancel/retry/scheduling intent | Durable claim transaction, fencing epoch, renew/expire/recover, outbox, idempotent operation keys, bounded retry and DLQ | P0 |
| API/MCP | Local policy explorer, scoped demo keys; external MCP not connected | Actual REST + MCP stdio first; then authenticated HTTP transport, schemas, size limits, authorization and isolated execution | P0 |
| AUDIT LOG | Local event/receipt export | Append-only protected journal, state commitment, tenant authorization, redaction, event continuity and independent audit | P0 |
| SETTINGS | Local backup, recovery, policy settings, reference/trace, honest Rust status | Transactional schema migrations, backup/restore pin check; KMS/keyring configuration; preserve legacy recovery and provenance | P0 |
| SECURITY NET | Four nested views, 6×4 fixtures, 17 actual gate predicates, shared catalog, deterministic case runs, read-only review marks | Keep nested routes; label ASI mapping as taxonomy not measured coverage; extend D1–D7 tests when actual gateway and sandbox exist | P0 |

## 4. Regression risks in the blueprint — do NOT port as written

1. **§2.1, §4, §5, §7, §10, §12 and appendix:** older version, 63 views/50 collections and older suite counts omit MAX changes. Rewrite as 65/54 plus aliases; raise schema version for actual migration, not by silently replacing data.
2. **§2.3, §4.21:** reinstates a separate security-net store. 6.0 imports it additively into shared state with preview, raw digest/receipt and inert legacy content. Keep old key read-only for recovery, not a second live database.
3. **§2.6, §4.21, §6.2, §7.5 and §10.2:** “hunt files bounty” acceptance conflates a simulated scenario with a real result. 6.0 records actual deterministic fixture checks, makes prior random bounties archive-only, and creates no vulnerability bounty automatically. Require evidence and explicit operator review for a separate finding.
4. **§4.21/§7.5 lab:** print-like simulated kernel is intentionally removed; preserve bounded arithmetic, SHA-256 and inert text/Markdown. Exporting source to a notebook is allowed but no claim it ran outside sandbox.
5. **§4.21/§7.5 gate toggles:** 6.0 toggles are review metadata. An enforcement gate may only be changed through a versioned authorized policy command; production fail-closed mandatory gates cannot be disabled by a display toggle.
6. **§4.6/§4.7/§6 verifier:** 6.0 requires all four local checks, canonical source manifest, policy/settings/rules and exact dependency receipts. Preserve rule-set invalidation and stale check/re-seal. Passing a specification-length/hash test is not actual source-code verification.
7. **§4.13/§4.15/§7.4 releases:** merely having a sealed task/release is inadequate. 6.0 requires current exact task proof, exact release receipt and staging intent for that receipt; intent is not an actual deployment.
8. **§2.6 seed names:** blueprint names SEALER/VERIFIER/ARCHITECT differ from actual Vault/Scribe/Scout; current IDs and role/capability mappings should migrate explicitly, not be renamed by destructive reseed.
9. **§5 data types:** blueprint approval statuses and key field names/scopes don't match the local model (approved/consumed and prefix, tool-operation scopes). Schedule records are jobs of kind schedule; define schema adapters. Do not rely on a shared string name to prove equivalent meaning.
10. **§8.5, §12 and §2.4:** use explicit kernel protocol versions and domain-separated evidence. Git SHA-1 object IDs are a compatibility exception to all-SHA-256 language. Preserve SHA-256 file commitments as the security proof even when calculating Git object IDs.

## 5. Nine focused source probes — independent of the 229 suite

These tests exercised only synthetic local data in a separate Node VM. True observations reproduce design gaps, not new remote exploits. Probe script and raw results accompany this audit. See production limitations in §6.

| Probe / code evidence | Observed result | Upgrade requirement |
|---|---|---|
| core.js: validateState + verifyLedger | Changing an ordinary agent trust value in a copied state retained a valid schema and identical ledger head | Bind protected state transition or state-root commitment to every authoritative transaction. Receipt-chain consistency alone is not state authenticity |
| core.js: validateState; g6.js: graphValidation | Orphan task repo accepted by primary validator; reconciliation reported failure | Reject critical orphan links before import/commit and enforce foreign keys, dependency graph rules and typed references |
| core.js: policy/execute; aev.js: chain-evaluate | Enabled synthetic abstract sequence rule not applied to two actual local hash calls | Apply live rule evaluation to authenticated task/agent event sequence in same transaction as admission; keep abstract preview separate |
| core.js: sanitized/execute; ui.js: export | Synthetic marker in gateway input remained in capture and full export | Classify, redact/minimize, retain content hashes or encrypted payload references; no raw production secrets in immutable evidence |
| core.js: policy; ui.js/g6.js ReplayX | Expired capability now denied; replay code intentionally uses current expiry time | Separate exact historical decision replay at recorded evaluation instant from present-time counterfactual |
| core.js: validateState/dateOK | Non-24-hex display ID and date-only string accepted | Explicit strict wire schema, ISO instant format, numeric bounds and canonical serialization contract |
| core.js: verifyLedger | Unpinned ledger valid with self-consistency warning; wrong pin correctly rejected | Good primitive; require authentic independent checkpoint for trusted verification, not merely local hash chain success |
| ui.js: mutation | Ordinary agent-add receipt data contained only result string, not full agent state transition | Record actor/tenant, command, canonical inputs or commitments, pre/post versions and protected state delta/root |
| ui.js: verifySigned | Correctly signed synthetic non-checkpoint object accepted as signature valid with matching supplied key pin | Validate exact checkpoint type/domain, workspace, count/head, signer authorization, key rotation and chain context before signature trust; distinguish signature validity from checkpoint validity |

The ephemeral signing implementation truthfully documents weak trust. The probe does not mean Ed25519 hashing/signature operations are broken. It reveals missing semantic validation beyond cryptographic authenticity. The local workspace owner can edit their own storage; these are release-blocking production gaps rather than evidence of a remotely exploitable service.

## 6. Production design audit — severity and decision

| ID | Priority | Blueprint location | Finding and mandatory correction |
|---|---|---|---|
| B01 | P0 | §3.8 | **Receipt forks:** two offline devices can create different valid entries at the same sequence and previous hash. Merge by seq is impossible without dropping/re-writing evidence. Keep device-local provisional journals separate with device ID, event IDs, local sequence and signed local head. Server canonically admits accepted immutable commands under one ledger transaction and returns mappings; rejected/conflicted commands remain auditable. |
| B02 | P0 | §3.8 | LWW revision is unsafe for caps, approvals, revocations, policy rules, source proofs and release seals; independent device revisions not globally comparable. Use record-version CAS, explicit conflict resolution; fail closed/re-authorize on authoritative state. LWW only for explicitly harmless UI preferences. |
| B03 | P0 | §3.2/§6.2/§6.3 | Generic record CRUD including sensitive collections can bypass command guards and mutate/delete receipts. Read-only projection API; typed commands for capabilities, approvals, tasks, policies, releases and receipts. No generic protected writes; use transaction invariants and negative per-role tests. |
| B04 | P0 | §3.4 and §2.4 | Append-only receipt and event don't prove arbitrary protected state. Bind actor, workspace, operation, expected revision, request digest, policy/manifest version, outcome, pre/post state commitments, and event/receipt link. Add strict checkpoint schema and domain separation; keep explicit legacy validation separate. |
| B05 | P0 | §3.5 and §6 | Request-supplied agent, role, workspace, optional requireKey and bearer flags cannot define authority. Derive principal, tenant and scope on trusted server; separate UI user, service account, agent and delegated task scope. Tenant-qualified foreign keys and RLS/transaction boundaries with tests. Reject unauthorized tenant access uniformly. |
| B06 | P0 | §3.5 and §6.4 | Hashing is appropriate for high-entropy verification-only tokens, not passwords or reusable provider/webhook signing secrets. Use audited password KDF where passwords supported; encrypted secret vault/keyring/KMS for secrets that must be retrieved; rotate/revoke and redact. Never store credentials in plain localStorage or export them. |
| B07 | P0 | §3.4/§3.7/§6.1 | “Never double execute” and 24-hour idempotency cache do not ensure exactly-once external side effects. Use unique tenant/principal/operation + canonical request digest, durable job admission and epoch-fenced lease, atomic effect-intent/outbox, connector native idempotency keys, reconciliation and explicit unsupported semantics; test lost response/retries/crashes. |
| B08 | P0 | §9 | Browser safe parser and CSP are not process sandbox or LLM defense, and context-valid flag is not provenance. Mandatory deny of unapproved tool effect, signed tool manifest, output/schema validation, bounded resource and egress control enforced outside agent runtime. |
| B09 | P0 | §3.6 | Local-first provider selection must not leak confidential data through hosted fallback. Classify permitted data/provider/region and require explicit consent by policy; omit remote fallback by default; model proposal is untrusted structured candidate, not executable code. |
| B10 | P0 | §6.5 | WS bearer token in query risks logging; per-subscription authorization, short-lived scoped ticket or authenticated handshake; origin check for cookie sessions, revoke disconnect, limit buffers, monotonic event cursor. |
| B11 | P0 | §6.4 | Webhook endpoint is outbound untrusted URL. Isolate connector egress; deny internal/private/local destinations and unsafe redirects unless explicit approved local lab, validate resolved destination, cap response bytes/time, retry and signed payload with timestamp/event ID. |
| B12 | P0 | §2.4/§3.8 | JS JSON number representation, key ordering, duplicate keys, dates and Unicode must be consistent across Rust/JS/JVM. Write versioned normative byte contract, strict parser/finite safe numeric policy, cross-language fixture vectors, preserve historic v1 receipt semantics. No casual rehash of old ledger. |
| B13 | P1 | §3.2/§3.3/§5 | 17 service roles plus Redis/S3/Qdrant is excess initial deployment complexity and schema conflict (“tables per collection” vs single records table). Start modular single process, SQLite/local and Postgres/server transaction model, protected typed tables, optional encrypted blob storage; split queues/search later only with measurements. |
| B14 | P1 | §8.1/§8.4 | One isomorphic TypeScript implementation cannot run natively in Kotlin Compose without bridge/second implementation. Recommend Rust core + native/wasm adapters, share TypeScript UI/SDK; Compose is optional after cross-platform parity; use wrapper initially. Portable signatures may need platform support tests rather than assuming all key stores behave identically. |
| B15 | P1 | §8.2 | A single file offline with inline scripts and embedded assets is a different distribution profile from strict served PWA with split chunks, HTTPS/service worker and CSP. Maintain exact offline standalone (compatibility) + hosted PWA output separately; never weaken production CSP globally. Budget excludes lazy assets/reference inventory; measure real device. |
| B16 | P1 | §8.3/§8.7 | Cross-OS signed installers, macOS notarization, mobile signing and app-store submission depend on real signing credentials, platforms, and enrollment. Keep status unverified until actual builds/tests/signing. No purchase authorization implied. |
| B17 | P0 | §10/§11 | Gate suite counts and 90% unit coverage don't prove security. Auth before exposing mutating API; enforce negative authorization, concurrency/crash, invalid import, deterministic replay, privacy and real browser/mobile qualification. Exact artifact digest + logs independent reviewer. |
| B18 | P1 | §9 | Threat mapping is a design claim, not implemented defense. Measure per control and scope; keep 17 fixture predicates separate from real signed communications, signed receipts per call, D5 isolation and model instruction handling. |
| B19 | P1 | §6.1/§7 | Abridged endpoint list misses concrete sync, router, lifecycle, state transitions and several read routes. Generated machine-checkable versioned OpenAPI + MCP schemas, registry of command IDs and 65 routes; contract tests and coverage for each route/action. |

## 7. Recommended Ultimate 7.0 MAX architecture (target, not present)

Keep existing AEV interface and Green Boot byte-identical as compatibility distribution when possible. Existing catalog, trace and aliases remain. New server status always based on authenticated connectivity, not animation. Three deployment profiles:
- **Standalone:** retained 6.0 HTML with later safe offline fixes and 54 collections; no external effects. Preserve copy-to-file workflow.
- **Trusted local:** Rust kernel crate + SQLite, offline CLI and local bounded MCP stdio/authorized local worker, optionally Tauri. Browser/desktop UI may call Rust/WASM for pure predicates but browser cannot own real authority.
- **Hosted control plane:** same core policy and evidence types compiled natively; Rust API, Postgres for durable tenant transactions, authorized workers and adapter-specific effects. PWA shares visuals and workflows, local IndexedDB cache contains only permissible data and pending intents.

```
AEV Web UI / PWA / Tauri / Android wrapper / CLI
                | versioned SDK + authenticated commands
                v
Rust API / local IPC / MCP transport
  -> identity + tenant authorization
  -> immutable request + artifact/policy/context pins
  -> policy decision, scoped lease, effect intent + audit transaction
  -> bounded worker/connector with external isolation + reconciliation
  -> signed receipt/core state commitment + independent verifier
  -> read-only projections; offline commands are PROVISIONAL until admitted
```

Rust crate boundaries: `anl-types` (versioned DTO and serde validation), `anl-canonical` (cross-language bytes), `anl-policy` (pure deterministic evaluation with injected time), `anl-evidence` (receipt/proof verification), `anl-store` (SQLite/Postgres transactions and migrations), `anl-runtime` (admission, leases, reconciliation), `anl-mcp` (actual transports), `anl-api` (auth endpoints, policy commands, read projections), `anl-cli` (verify/run/export), `anl-wasm` (pure checks only). Choose a Rust-first production policy authority instead of a second independent authoritative TypeScript policy engine. TypeScript SDK and compatibility HTML remain; cross-check outputs using shared fixture corpus, version and exact artifact digest. The user has a Rust preference; this is a recommendation, not an implementation or dependency/version verification.

### Differentiating feature — proof-carrying Tool Change Admission

For each permitted agent tool call, tie the decision to the exact manifest/schema version, scoped principal/task, current policy ID, context/classification commitment, approval (if required), evaluation time, operation ID and evidence. If tool schema changes while the agent is running, deny or require explicit new authorization. Generate portable redacted evidence including original decision, observed artifact and new decision. A standalone verifier can verify chain/manifest/receipt plus independently trusted key/checkpoint without any LLM. Distinguish metadata checks from actual execution. This is a coherent product wedge; not a claim of monopoly or first-in-market without research.

## 8. Prioritized RC execution roadmap

Each phase has a separate deliverable and an exit gate. No production release until all mandatory gates are measured. Avoid changing UI or boot presentation until interface parity qualifies. Estimates are planning estimates for a proficient solo developer, not deadlines/guarantees.

| RC | Scope | Required evidence / exit gate | Estimate |
|---|---|---|---|
| RC0 | Pin baseline, inventory and regression | Manifest 65 routes/54 collections, 229 regression checks, source/build hashes; generated action registry; no change to original HTML | 1–2 days |
| RC1 | 6.1 local hardening (separate candidate) | Strict checkpoint schema (reject correctly signed invalid object), ID/instant/numeric schema, protected state commitments, critical foreign-key/dependency checks; all 9 audit observations resolved or explicitly scoped; keep legacy evidence format/read-only | 3–5 days |
| RC2 | Rust policy/evidence core | Shared versioned cross-language canonical/crypto/property vectors; time injection; 17 gate case parity and new live rule tests; offline independent verifier | 5–8 days |
| RC3 | SQL authority, migrations + identity | Transaction rollback, tenant isolation, least privilege, no protected generic CRUD, keys and sessions; migrations/backup restore; concurrent writers never fork ledger | 5–8 days |
| RC4 | Durable execution and actual MCP stdio | Authenticated scope/contract/pin admission; epoch leases; duplicate/lost response/failure tests; only authorized bounded local fixture tool effects; cancellation/recovery | 5–8 days |
| RC5 | Independent provenance and ReplayX | Signed versioned checkpoint tied to exact workspace and state, separate verifier, revocation/rotation/trust registry, independent pin, redacted portable replay bundle, historical vs current-time replay tests | 5–8 days |
| RC6 | Source → verify → seal → release | Real check runner under isolated workload; exact source, build artifact, dependency and policy versions; stale proof denied; staging verified before production intent | 5–8 days |
| RC7 | Offline sync & PWA | Device-local provisional journal, explicit conflict policy, idempotent push/pull, no stale offline authorization; original UI boot, route parity, actual browser tests and accessibility | 5–8 days |
| RC8 | Runtime/connectors and observability | Real model/worker integration only if user configures provider; policy-bounded privacy/egress and quotas, failure handling, no secrets in logs; optional webhooks and HTTP MCP | 5–8 days |
| RC9 | Desktop + CLI distribution | Linux/macOS/Windows verified individually; OS credential store, build/checksum/SBOM; signing/notarization only with authorized prerequisites | 4–8 days |
| RC10 | Android responsive wrapper first | Actual device/emulator tests, offline/restore, accessibility; signing/Play enrollment only with authorization; Compose native UI deferred unless needed | 4–8 days |
| RC11 | Independent release qualification | Exact-head CI, external key pin/checkpoint, documented security limitations, real benchmark runs, test artifacts, deployment rollback/readiness | 5–10 days |

Expected scope is weeks to months solo, depending on integrations/signing and concurrent work. A narrow RC0–RC5 vertical slice is the recommended first product milestone. Do not recreate existing code for a competition that prohibits prior projects: confirm eligibility/rules separately and build a genuinely new competition-scoped project during the allowed window if required.

## 9. Test plan and benchmarks (targets, not measurements)

| Gate | Required evidence |
|---|---|
| Local parity | 229 existing regression pass, 65 native routes, 54 data collections, 60 catalog entries, all 20 nav sections, 20s boot skip/replay reduced-motion, all previous proof/stale/legacy behavior retained |
| Contract | Every documented command/endpoint and actual MCP tool happy + invalid + permission + version-conflict path, no protected generic writes, no unauthorized principal, tenant, callback or subscription |
| Integrity | Cross-language vectors with edge cases; signed wrong workspace/head/key/schema denied; ordinary record edit with old head rejected; state commitment matches exact post-transaction snapshot; tampered/partial/old-format correctly labeled |
| Concurrency / recovery | 100 concurrent requests under agreed reference config, same-operation retries, crash before/after external effect, duplicate observation, expired lease and stale fence worker tests; zero unauthorized effects; no lost committed events |
| Offline | Two device fork fixture, divergent policy approval/revocation, reconnect, conflict rejection/review, correct canonical server ledger and immutable pending local history |
| Security | 17 baseline predicates + actual transport policy tests; D5 process isolation/egress enforced by trusted system; no external target tests; secret classification/export tests; no unsafe defaults |
| Performance | Target p95 local pure decision ≤5 ms (fixed hardware and fixture/workload), p95 server admit+receipt ≤100 ms excluding connector latency; initially test 10k records/100k receipts under bounded storage architecture, not force these sizes into old localStorage |
| UI | Actual Chromium/Firefox/WebKit desktop/mobile qualification and accessibility checks (keyboard, focus, contrast, reduced motion); measure startup, interactions, offline reload, and low-end device memory instead of inferring from HTML size |
| Distribution | Reproducible build or documented nondeterminism for each platform, artifact hashes, SBOM/license inventory, signed provenance only with real keys and independent verification |
| Evidence integrity | Exact source commit, binary/wasm/HTML digest, test runner/toolchain versions, fixture revision, machine characteristics, methodology, p50/p95/p99 and raw results for each benchmark; disclose blocked gates |

## 10. Final recommendation

First implement RC1, not new navigation or cosmetic v7 branding. Then prove one narrow vertical slice: authenticated local agent -> actual MCP bounded tool -> pinned artifact -> policy deny/allow decision -> transactional preserved state -> signed independently verifiable receipt -> ReplayX. The existing UI can display it. Expand to full stack and other shells only once those gates work. The uploaded blueprint has excellent breadth and a valuable inventory, but the port must preserve the more recent proof, rule, migration and deterministic fixture behavior and resolve the deeper authority/trust gaps.

**Status at audit close:** 6.0 remains unchanged. 229/229 existing suite tests pass in the harness; source and audit probes demonstrate targeted production gaps. No new production code, deployment, purchases, or cross-platform qualification completed in this audit.
