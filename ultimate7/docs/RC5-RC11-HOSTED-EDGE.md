# AgentNetwork.live Ultimate 7.0 MAX — RC5 hosted-edge candidate

This is an actual native Rust process deployment adapter, not a remote provider simulator. The Rust binary owns SQLite, authorization, policy decisions, command receipts, MCP and evidence signing. Node 24 provides the optional TLS-terminating-platform-facing HTTP ingress and process supervision; it never substitutes the compatibility authority. The original static HTML is unchanged and its SHA-256 is pinned. The native hosted HTML makes the existing Rust server's CSP/PWA changes to enable same-origin API access; visual structure and boot assets are unchanged.

## Threat boundary and prerequisites

- Existing authorized Linux x86_64 runtime with glibc 2.34+, Node 24, and an exact-head native artifact independently pinned by SHA-256. Do not download an unverified binary or disable TLS.
- Existing initialized Rust workspace in a **separate private absolute directory** (0700), SQLite file named `workspace.sqlite` and signing key `workspace.sqlite.ed25519.pem` (0600). No web-accessible files or automatic initialization. Retain encrypted backups separately; the key is sensitive.
- A separately retained trusted checkpoint anchor containing exactly `tenant`, `keyPin`, `count` and `head`, plus SHA-256 of the exact anchor JSON file obtained through independent custody. Anchor file and an existing native verification bearer file are private 0600 files inside the data directory. Bearer value is read from private file only, never passed in command-line arguments, printed, or committed. Native bundle access requires a permitted operator/admin; use a dedicated scoped identity if policy permits.
- An explicit HTTPS public origin and a trusted host reverse proxy enforcing TLS and preserving the canonical Host. The process binds loopback by default; configure 0.0.0.0 only in a verified managed reverse-proxy deployment with direct ingress prevented. Neither the Rust loopback port nor plain HTTP listener may be exposed publicly without TLS termination. Do not open arbitrary ports or VPN enrollment on shared hosting.
- Single authoritative writer/supervisor; no HA, arbitrary-code sandbox, HSM, federated identity mapping or managed PostgreSQL claims. Hostinger process execution, persistent private data directory and proxy restrictions must be independently verified before switching the public site.

## Provision the trust material

On an authorized host, run the native `init` command once for a NEW private workspace. Keep its admin bearer securely in the operator's credential store; never put it in chat, logs or shared terminal output. For an existing workspace, do not reinitialize it. Use an authorized native bundle export, independently verify `anl-gateway verify` with separately pinned tenant/key/head, then have a separate custodian retain the checkpoint metadata at its actual ledger count. Save only the four public trust fields to the protected anchor file. The anchor MUST come from genuine prior independent retention to claim rollback resistance; the local test fixture uses a locally captured anchor solely for conformance and is not independent production custody.

Supply these through host secret/config management or protected shell environment (never commit the data or verification bearer):

    ANL_RUST_BIN=/absolute/path/to/native-dist/anl-gateway
    ANL_RUST_SHA256=INDEPENDENT_VERIFIED_BINARY_SHA256
    ANL_DATA_DIR=/absolute/private/workspace
    ANL_TRUST_FILE=/absolute/private/workspace/retained.json
    ANL_TRUST_SHA256=INDEPENDENT_ANCHOR_FILE_SHA256
    ANL_VERIFY_TOKEN_FILE=/absolute/private/workspace/verify-token
    ANL_PUBLIC_ORIGIN=https://your-authorized-domain
    ANL_EDGE_BIND=127.0.0.1
    PORT=3000
    npm run start:edge

No bootstrap or admin-token creation is available over HTTP. Startup refuses missing/insecure files, wrong executable or standalone digest, bad pinned anchor, stale/wrong ledger prefix or invalid signatures. It starts the actual Rust binary on an ephemeral loopback port, obtains a real authorized bundle, checks the independent retained prefix and invokes native verification of the entire present ledger before accepting requests. A private single-writer lock prevents duplicate edge supervisors. If the process crashes and leaves a lock, inspect and stop any surviving process before manually removing it. Never blindly remove the lock. Subsequent native calls verify local ledger consistency; startup trust verification is not continuous external timestamping. Restart verifies the retained prefix again. No trust material is sent to anonymous visitors.

## HTTP contract

- GET/HEAD /, /index.html, /sw.js, /manifest.webmanifest: Rust hosted UI/PWA.
- GET/HEAD /healthz: actual native readiness; does not expose key, tenant, token, head or private data.
- GET /api/v1/status, /api/v1/bundle, /api/v1/sync/pull?after=N and POST /api/v1/commands, /api/v1/sync/push: fixed native paths and native bearer RBAC. No arbitrary file serving, custom upstream, public init, public provider calls, CORS or arbitrary proxy. Noncanonical origins and hosts are rejected. Requests limited to 512 KiB, responses to 8 MiB, initial verification and upstream deadlines bounded. Large ledger bundles beyond this ceiling deliberately fail closed; retention/segmentation is an outstanding production scaling requirement.
- The supervisor reports unavailable (503) if its actual child exits. It does not silently fall back to a simulated authority. A platform supervisor should restart the service only after checking retained data and lock ownership. Native same-origin UI already provides explicit bearer entry.

## Release and rollback

1. Verify exact source manifest, exact-head CI browser/node/Rust jobs, downloaded native artifact SHA and all inner hashes. Reproduce the standalone input digest.
2. Stage on an authorized edge runtime with the intended binary, persistent data directory, genuine trust anchor and TLS proxy. Verify health, authenticated tool call, native signed receipt, browser UI, rejected malformed credentials/origin and restart persistence.
3. Test backup/restore with the operator on a separate isolated host. Stop/fence the writer before copying SQLite + key + any WAL; never copy a live mutable SQLite database as a backup. Verify imported ledger against the independently retained checkpoint before allowing any writes. Keep signing keys out of artifact ZIPs.
4. Only switch the existing public website after all required real infrastructure gates pass. Keep the previous Hostinger deployment/commit available; if new health fails, restore the prior deployment, verify actual HTTP 200 and the expected original UI.
5. Actual integration collection: on authorized hosts follow docs/RC4-RC11-EDGE-QUALIFICATION.md. ArcBox and NetBird adapters invoke the real installed fixed read-only CLI commands; ANP/LAD explicit HTTPS adapters require the real authorized endpoints and independent LAD key pin. Run these separately, not as a public arbitrary provider endpoint. No external provider supplied for this qualification.

## Gate status

| Gate | Candidate implementation/test | Production closure |
|---|---|---|
| RC5 | Actual pinned native bundle prefix verification, strict trust material handling and wrong-head rejection | Independent custody, TSA/HSM and live anchor procedures |
| RC6 | Actual process startup, authenticated routing, fail-closed health, restart persistence, rollback plan | Actual staged runtime, backup/restore drill and validated rollback |
| RC7 | Original UI/boot pins and existing browser qualification | Hosted edge browser interactions and independent accessibility audit |
| RC8 | Actual bounded read-only provider collection code and signed observations | Authorized ArcBox, NetBird, public ANP/LAD hosts, identity and real remote tool integrations |
| RC9 | Exact-head Linux binary qualification by GitHub Actions | Signed macOS/Windows distributions |
| RC10 | HTTPS-origin ingress candidate, bounded native connectivity | Actual TLS gateway deployment, remote edge auth and mobile distributions |
| RC11 | Local native/regression tests and reproducible master | Production resilience/load, external security review and independent acceptance |

The existing public RC4 static frontend remains operational and is deliberately not switched until mandatory checks pass. No new purchases. No fabricated provider outcomes.
