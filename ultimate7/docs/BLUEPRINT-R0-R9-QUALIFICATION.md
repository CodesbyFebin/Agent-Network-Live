# Blueprint R0–R9 — source-derived phase qualification

The user-supplied phase inventory is the acceptance baseline, not a promise of production completion. This upgrade adds actual source-derived TypeScript policy and canonical vectors and a compatibility-only Rust policy auditor; the existing native v7 admission path is unchanged.

## R0 / R1 evidence

- Exact 8 source members of the user-provided unified v2 2.0.0 archive are retained with their SHA-256 pins in qualification/legacy-ts. Only import extensions are adapted in an ephemeral directory; the actual original TypeScript policy and canonical implementation execute under Node 24.
- qualification/legacy-vectors.mjs generates 27 full-state policy outcomes covering all 14 checks, successful hash/read/note/key/skill paths, simultaneous denials and missing records, plus 12 canonical/digest vectors from the original TypeScript code. The test fixture clock is fixed for repeatability; fixture bearer is nonproduction.
- Rust legacy_policy::audit evaluates actual record bindings, expiry, scope/quota, digest, trust, revocation, context, skill, input budget, key scope/quota and exact approval. It takes explicit strict UTC ISO time, rejects malformed collection structures, and deliberately operates on the strict safe-integer canonical subset. Native v7 signed semantics are NOT changed to silently accept broader JS numbers or permissive date parsing.
- The native offline `anl-gateway legacy-policy-audit input.json` CLI returns a read-only decision and effects:0. No legacy decision can issue a v7 grant, execute a tool, or become a live provider claim. CI tests distinct original TS regeneration and native Rust full-state parity and CLI results. No live gateway API changes.

## Phase acceptance scorecard (status is deliberately scoped)

| Phase | Current candidate work | Remaining closure |
|---|---|---|
| R0 | Existing 32 native policy vectors; original TS 27 full-state policy and 12 canonical vectors; source pins and deployment gates | Full feature flag/surface registry and golden vectors for every legacy feature |
| R1 | Pure Rust compatibility-only 14-check policy audit over state/query, TS parity and strict canonical constraints | Full v7 authoritative native semantic migration; do not grant legacy authority |
| R2 | Native Ed25519 receipts, checkpoints and offline proof bundle verifier | Independent key custody, TSA, external release acceptance |
| R3 | Durable SQLite WAL and actual restart checks; concurrent PostgreSQL 16 schema added | Actual PostgreSQL storage adapter/migrations/HA, original 5.4 importer |
| R4 | Native bearer/RBAC/tenants/idempotency/CAS; supervised authenticated hosting ingress, expiry/prefix trust and rejection tests | Session lifecycle and full rate-limit abuse suite, actual managed hosted runtime |
| R5 | Actual native admission/grants/tool pins/sequence rules | Cross-provider production validation |
| R6 | Prior bounded real fixed worker subprocess and process supervision | cgroups/Landlock/seccomp/network policy, arbitrary workload isolation |
| R7 | Merged actual native AutoVerify task checks and ReplayX counterfactual building blocks alongside native signed evidence and audit | Wire engines into authenticated workflow, persist captures/branch studies and validate complete runtime |
| R8 | Native exact-commit Git manifest and receipt evidence | CAS/PR engine, authorized defensive scope-locked hunt |
| R9 | Existing web and Rust UI; runtime ingress | Signed desktop/mobile, SDK, complete sync/conflict resolution |

The actual Hostinger site is no longer unidentified: it serves RC4 standalone frontend, HTTP 200 and exact original digest. RC5.1 native edge was qualified locally; production switch is held until mandatory gates (persistent data, external independent trust, endpoint credentials/hosts, staging and rollback) are met. There are no currently supplied actual ArcBox/NetBird/ANP/LAD external hosts. No fabricated qualification or purchases.
