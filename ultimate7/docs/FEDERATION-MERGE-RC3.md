# AgentNetwork.live Ultimate 7.0 MAX — RC3 selective federation merge

The RC2 Rust authority, original boot script, CSS, and 65-route standalone navigation are retained. This merge adds an offline evidence intake and a real native ledger commitment, not an unrestricted federation runtime.

## Inspected archives and decisions

See federation/sources.json for exact input SHA-256, entry counts and file-level hashes. Selected files were read by exact archive-member name without extracting executables, scripts, symlinks or credentials. Upstream copyright and license files travel with the selected artifacts. User-supplied v2 original ZIP is reference-only in the downloadable package; it is not a second authority.

| Input | Selected integration | Not activated |
| --- | --- | --- |
| ArcBox (MIT/Apache-2.0) | Sandbox protobuf contract; inspect JSON validates lifecycle and minimizes output | macOS virtualization, sandbox start/exec/port exposure |
| Agent Network Protocol (Apache-2.0) | Agent Description/Discovery specs, real uploaded example inspected privately, synthetic distributable conformance fixture; structural validation of descriptions and collection pages | DID resolution, E2EE, remote discovery or negotiation |
| LAD-A2A (Apache-2.0) | Exact upstream discovery schema + local URL and duplicate checks; compact ES256 JWS with independently supplied SPKI key pin, time bounds | mDNS broadcasts, remote AgentCard fetching, trust/consent automation |
| NetBird (BSD-3-Clause root notice) | Status JSON counts and management/signal state from actual documented CLI shape; strip private peer data | VPN setup, identity-aware proxy, ACL provisioning, network changes |
| Agentizable / agent-bounties (Apache-2.0 stated; archive short license notice preserved with full Apache text) | Exact upstream discovery schema; inspect supplied manifest and report schema drift | Accounts, payment rails, on-chain settlement, bounty writes |
| 0xsp Mongoose RED (GPL-3.0) | Static archive name/hash/count only; defensive inventory exclusion | Executables, scripts, command channel, exploit and scanning modules |
| AgentNetwork.live v2 Unified 2.0.0 | Checksum-verified original source reference; 41 kernel tests rerun using native Node TypeScript stripping with only local import-extension adaptation in a temporary copy | Its single-user nonauthenticated API, different workspace writer, 63-route duplicate UI |

The real ANP archive example passed inspection locally before it was removed from the distribution to avoid redistributing third-party contact/location details. The shipped example and browser/native tests use an explicitly synthetic protocol fixture. No claim of live agent reachability.

The uploaded Agentizable manifest fails its own vendored schema: default_cta.label differs from const "Post your own bounty". Both original inputs are preserved unmodified. The inspector records **schema rejected**, not an approved provider. A test changes only that label in an in-memory fixture to confirm other schema fields pass; it does not repair upstream distribution or establish settlement.

## User workflow

Open the standalone or native local web UI. Network → Open federation inspector (existing Rust page). Choose an input format and paste an export. Inspect and export the minimized observation independently, or explicitly log in as Rust operator/admin and use "Commit observation to native ledger." The existing task.create operation persists the report's file path, SHA-256 and size, with signed receipt. The full raw export is intentionally not sent to the authority. The browser report is not independent proof of live remote state. Store the original export separately when its reproducibility is needed; the hash detects changes, not truth. All input is bounded; no remote URLs are dereferenced. Data displayed uses existing HTML escaping; the inspector has no autonomous execution path. Unsigned sources are structural evidence only; signed LAD verifies exactly the supplied independently pinned public key, not DID ownership or consent.

CLI (Node 24 tooling only; native gateway remains Rust):

    node federation/inspect.mjs anp federation/fixtures/anp-description.json
    node federation/inspect.mjs netbird netbird-status.json
    node federation/inspect.mjs arcbox arcbox-inspect.json
    node federation/inspect.mjs lad-card signed-card.jws --pem public.pem --pin <independently-recorded-SPKI-SHA256>

Obtain local exports yourself from already installed, authorized runtimes:

    netbird status --output json > netbird-status.json
    abctl sandbox inspect YOUR_EXISTING_SANDBOX_ID > arcbox-inspect.json

There is no automatic execution, connection or installation of these tools. Real ArcBox/NetBird external daemon calls are not qualified in this environment. These commands are read-only examples from the uploaded source's CLI implementation. Check outputs for confidential content before sharing. To commit a report with the already running loopback native gateway, set ANL_TOKEN locally (never share it) and append:

    --commit http://127.0.0.1:8787

The CLI refuses nonloopback targets, disables redirects, uses a deadline, and requires the authenticated native operator/admin. It signs a manifest observation through the existing Rust authority rather than fabricating provider receipts.

## Qualification boundary

This is a working local evidence layer, not complete federated networking. Uploaded upstream repositories were not built wholesale. The v2 reference tests are a source-level rerun, not a fresh TypeScript compile, API/CLI or browser rebuild of that historical project. The new external daemon integrations are import-only; no genuine provider state, wallets, mDNS network or VM were available. RC2 production gaps still apply. Existing Rust binary remains compatible; new workflow qualifies the new source head independently when completed. No protected offensive code, external credentials, third-party writes or purchases.
