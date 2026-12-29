# RC7–RC11 bounded native workflow increment

This candidate is not production RC11. It retains the original UI and boot byte pins and the existing SQLite authority. There is no new provider or hosted deployment.

## R0/R1: feature inventory and native compatibility
Authenticated GET /api/v1/features reports capabilities, explicitly marking PostgreSQL authority and arbitrary execution false. The 27 actual TS policy cases and 12 canonical cases remain compatibility-only.

## R3: real PostgreSQL checkpoint replica
Use an explicit authorized PostgreSQL instance (PGHOST, PGDATABASE, PGUSER, PGPORT, secure libpq TLS/credential configuration). Run:
```
anl-gateway pg-checkpoint migrate
anl-gateway pg-checkpoint push bundle.json INDEPENDENT_KEY_PIN TENANT INDEPENDENT_HEAD
anl-gateway pg-checkpoint pull INDEPENDENT_KEY_PIN TENANT INDEPENDENT_HEAD
```
The proof is checked in Rust, the actual psql client runs the transaction, an advisory transaction lock serializes each tenant, and SQL refuses stale heads, divergent chains and key changes. The replica stores immutable signed checkpoint bundles, not private signing keys, bearer secrets, queue inputs, or full workspace recovery state. Pull verifies again. The CI test uses an actual PostgreSQL 16 service and two genuinely divergent signed local histories. It is not a PostgreSQL write authority, HA, full recovery importer, or substitute for independent key custody. DB administrators can alter schema: operational roles, external backups and trust pins are mandatory. The original 5.4 export format is not present, so no lossless importer is claimed.

## R4: signed session and rate boundary
Use bearer-authenticated typed command session.create {ttlMs:1000..86400000}. Only a principal's root bearer can mint sessions. The one-time returned token starts anl7s_; only its digest, actor, parent principal digest, expiration and ID are persisted. session.revoke {id} is owner/admin only, and parent revocation invalidates every derived session. HTTP global 600/min, same actor across all credentials 180/min; 24 concurrent requests. Limits are in-memory per process, not a distributed abuse-prevention service. Existing root bearer paths remain compatible. No cookie or OAuth session claims.

## R6: fixed pure worker
Linux x86-64/aarch64 worker installs mandatory seccomp allowlist after dynamic loading, closes all non-stdio descriptors, and applies Landlock deny-all when available. The actual worker has no sockets, file opens, clone, exec, or shell; the probe checks real forbidden socket/file operations. Existing CPU/memory/time limits remain. Other native platforms fail closed for worker execution, and cgroup deployment, full kernel coverage and broader arbitrary workload isolation are still open. No arbitrary command runner.

## R7: native signed workflows
autoverify.run {task,spec,files}: checks source/spec commitments, dependency and policy freshness, uses actual fixed SHA worker and verified receipt chain. autoverify.seal {id,digest}: checks recorded report and current bindings. ReplayX replay.study {sequence,capPresent} uses the actual signed receipt facts, never executes a tool, persists a policy counterfactual receipt, and distinguishes recorded execution from policy outcome. No invented trust number. These are bounded native workflows, not complete feature parity with the historical UI.

## R8: source workflow
source.put {content} encrypts tenant CAS content, stores SHA-256 commitment. GET /api/v1/source?digest=... owner/admin only; source.propose {branch,base,digest}; source.review {id,approve} distinct admin; source.merge {id} CAS rejects stale branch head and revoked reviewer. This is a local source-object review engine, not a GitHub PR mutation or remote Git service. hunt.authorize {digest,actor,ttlMs}, hunt.run {scope}: one-use, time-bound static triage of one authorized CAS object. Findings are three narrow heuristic classes with line digests, no source excerpts or network execution.

## R9: SDK and sync
sdk/client.mjs implements explicit HTTPS or loopback-only transport, one-time auth, bounded responses, explicit CAS/idempotency, signed checkpoint advancement against the prior independent pin and pull cursor. Signed desktop/mobile, distributed sync and conflict UX remain open.

## Production release blockers
No authorized ArcBox/NetBird/ANP/LAD endpoints have been supplied. No HSM/TSA, independent signer custody, persistent Hostinger native runtime or independently qualified HA. No release signing or mobile/desktop certificates. Do not expose gateway or switch Hostinger until all mandatory gates pass. No production purchase or simulated qualification.
