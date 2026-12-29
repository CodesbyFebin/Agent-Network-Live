# Ultimate 7.0 MAX — local release candidate qualification
Basis: verified 6.0 MAX standalone (SHA-256 100d46d9149e8d70fcfede3a8646de1c5a591ae7e5aed1e1273fe6c3d8a3ee44), roadmap audit and repository baseline. Existing repository paths remain intact. New files are additive.

| Gate | Implemented / tested | Remaining |
|---|---|---|
| RC0 | Exact 6.0 pin, preserved UI/boot CSS and images; baseline regression | Current repo app v2 retained separately; not a visual diff |
| RC1 | Browser state commitment, strict timestamp/identity and signed checkpoint schema, critical reference/dependency checks, live consecutive operation rule | Local owner can rehash; independent custody and full semantic validation remain |
| RC2 | Rust pure canonical JSON, SHA-256, Ed25519 verification and policy facts crate; 32 vectors generated and run on Node | Cargo not installed locally, native Rust authority and full golden parity not verified |
| RC3 | Node 24/SQLite WAL, signed commitments, transactions, revocable bearer, role/tenant checks, CAS and idempotency | Remote TLS, PostgreSQL/HA, encryption-at-rest and enterprise auth |
| RC4 | Real bounded MCP stdio tool adapter, pin drift, explicit reapproval/regrant, durable queue with fenced lease/restart | External MCP proxy, manifests from real installations, OS isolation, arbitrary work |
| RC5 | Ed25519 signed ledger and full state export, pin/tenant/head verification and minimal captured fact replay; tamper tests | External custody/time, full historical input snapshots and browser/server proof parity |
| RC6 | Actual byte source manifest, dependency seal invalidation, release seal and staging/production *intent* gate | Real isolated check runners, artifact build/deploy, external Git CI proof |
| RC7 | Same-origin authenticated UI, explicit typed commands, pull/push with revision conflict, static PWA cache | Unified offline queue/state merge, mobile install and accessibility verified in real browsers |
| RC8 | Bounded hashing/arithmetic execution, actual MCP stdio; no external network actions | Real authorized external provider/supply-chain connectors |
| RC9 | Working Node CLI, shell and Windows launchers | Compiled Rust CLI and signed native Tauri packages |
| RC10 | Browser/PWA path on mobile, no native application claimed | Android Kotlin/Compose, APK/AAB signing, device/Play review |
| RC11 | Local VM, actual HTTP/SQLite/child process tests, source rebuild and release hashes | Hosted Rust/browser qualification, independent review, penetration tests, production and native platform gates |

**Local verdict:** verified for the explicitly bounded local standalone and local authority, **NO-GO for production**. The server uses self-hosted Ed25519, full-chain verification per command (linear cost), plaintext local queue payloads and local bearer tokens. Full ledger scans are intentionally conservative for this candidate and are not scalability evidence. A self-signed state does not establish independent authenticity; retain public pin and head out-of-band. The two tool types cannot execute shell or network commands. No credentials, tokens, DBs or private keys are distributed.

The 6.0 baseline VM suite is separate from 7.0. Three additional V7 checks cover state tampering, protected commitment, and exact timestamps. The amended legacy migration tests now use actually uncommitted legacy fixtures instead of modifying a committed V7 state. Standalone tests use a minimal DOM harness; they don't establish layout or accessibility. Browser and Cargo workflow definitions are supplied, not a local pass. The policy facts vectors cover boolean admission logic, not full historical Rust parity.
