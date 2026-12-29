# AgentNetwork.live Ultimate 7.0 MAX — native Rust candidate
Preserves the original 65-view standalone UI, CSS, boot script and assets. For offline use open standalone/AgentNetwork-Live-Ultimate-7.0-MAX-Standalone.html.

Native local control plane (run these commands at the project root):

    npm run build:standalone
    npm run build:native
    rust/target/debug/anl-gateway init data/workspace.sqlite
    rust/target/debug/anl-gateway serve data/workspace.sqlite 8787

Windows uses rust/target/debug/anl-gateway.exe. Rust/cargo and Python 3 needed for source builds. Node 24 needed for JS tests and optional compatibility server only. The runtime executable itself does not invoke Node.

**Linux glibc requirement:** the prebuilt Linux x86-64 executable in the release package is built on Ubuntu 22.04 (glibc 2.35) and needs glibc 2.34 or newer — Ubuntu 22.04+, Debian 12+, Fedora 36+, RHEL 9+. On an older distribution build from `rust/` with a Rust toolchain. Run `serve` from the package root: it reads `standalone/AgentNetwork-Live-Ultimate-7.0-MAX-Standalone.html` relative to the working directory.

Connect explicitly from the Rust view at http://127.0.0.1:8787 using the token from initialization. Keep the public key pin and head independently. The gateway is intentionally loopback-only, not a publicly exposed production server. Avoid putting credentials or sensitive text in commands. Token and key files must not be shared. For existing Node DBs, retain a backup; the native runtime reads the current ledger and signer. Existing key and signer are not rotated on migration. New queued payloads encrypted; old plaintext records are not retroactively encrypted. Do not switch back to Node while Rust-encrypted queued jobs are pending.

Commands: init, serve, status, command (JSON stdin), bundle, git-proof [repo] [full commit ID], verify bundle.json keyPin tenant [head], mcp (stdio); authenticated CLI uses ANL_TOKEN. Native hash and arithmetic only, no arbitrary shell/network access. Deployment gate records intent only. To launch Node explicitly: npm run start:compat.

Tests: npm test; npm run test:standalone; cargo test --manifest-path rust/Cargo.toml --all-targets; npm run test:native (build native first); ANL_BROWSER_NATIVE=1 node tests/browser.mjs (requires installed Playwright).

Read docs/NATIVE-AUTHORITY-RC2.md and evidence/ before release. No unrestricted production certification or signed platform distributions claimed.

## RC3 federation evidence intake
Network → Open federation inspector in the existing Rust control-plane view. Inspect LAD/A2A, ANP, ArcBox, NetBird and Agentizable exports; verify a signed LAD card with an independent public-key pin; save a minimized observation or explicitly commit it to the authenticated native ledger. No provider traffic or VM/VPN/payment actions. Run `node federation/inspect.mjs --help` for CLI usage. See docs/FEDERATION-MERGE-RC3.md for the exact archive and licensing decisions.

## RC4 live edge intake

See [RC4–RC11 edge qualification](docs/RC4-RC11-EDGE-QUALIFICATION.md). Run `npm run collect:federation -- --help` on an authorized edge host. The native runtime remains unchanged.

## RC5 hosted native edge

See [RC5–RC11 hosted-edge qualification](docs/RC5-RC11-HOSTED-EDGE.md). Operator-only provisioned runtime; mandatory independent checkpoint and executable pins required. The public RC4 frontend is not switched until real external readiness gates pass.

## Blueprint compatibility qualification

See [R0–R9 phase review](docs/BLUEPRINT-R0-R9-QUALIFICATION.md) for original TypeScript oracle, source pins and the read-only Rust audit, which never changes native v7 admission.

## RC7 native workflow increment

See [RC7–RC11 native workflow qualification](docs/RC7-RC11-NATIVE-WORKFLOW-QUALIFICATION.md) for actual sessions/rate limits, fixed worker isolation, PostgreSQL checkpoint replication, AutoVerify, ReplayX, CAS review, defensive local static scope and the Node SDK. This is not a production release or a PostgreSQL primary authority.

## RC8 audited upstream capability stack

See [nine-source audit and native capability merge](docs/RC8-NINE-UPSTREAM-AUDIT-AND-MERGE.md). Audited snapshot pins, quarantined skill metadata, offline evidence evaluation, dependency plans, local fenced event workflow and deny-default network intent. No upstream executables, stealth automation, offensive execution or live provider claims.

## RC9 production-boundary adapters

See [RC9](docs/RC9-PRODUCTION-BOUNDARY-QUALIFICATION.md) for pinned skill search and review, authenticated operator HTTPS observation, an official RocketMQ 5.x SDK bridge, exact-head distribution trust verification and the PostgreSQL standby qualification. The current release is a candidate; all remote production gates are enforced separately. Boot assets and existing navigation stay unchanged.
