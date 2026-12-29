# RC4–RC11 — authorized live federation edge candidate (RC4)

The native Rust gateway, unchanged from the corrected RC3 binary/source, remains the authenticated ledger, policy, SQLite, MCP, signed receipts and workspace authority. Node 24 is a separate operator-run collector, not a replacement authority. Original frontend, boot sequence, routes and static assets are unchanged.

## Read-only direct integrations

| Provider | Operator command | Qualification boundary |
|---|---|---|
| ArcBox | `npm run collect:federation -- arcbox EXISTING_SANDBOX_ID` | Invokes installed abctl with fixed inspect arguments, validates/minimizes returned JSON. Actual authorized macOS/runtime host required; no sandbox creation, execution or isolation proof. |
| NetBird | `npm run collect:federation -- netbird` | Invokes installed netbird status --output json and validates/minimizes JSON. Actual authorized connected daemon required; no enrollment, ACL or VPN changes. |
| ANP | `npm run collect:federation -- anp https://YOUR_DOMAIN/.well-known/agent-descriptions` | Explicit HTTPS GET; structural description/collection validation, does not resolve DID or follow pagination/advertised endpoints. |
| LAD | `npm run collect:federation -- lad https://YOUR_DOMAIN/.well-known/lad/agents` | Explicit HTTPS well-known GET, exact vendored schema; no multicast discovery or identity resolution. |
| LAD card | `npm run collect:federation -- lad-card https://YOUR_DOMAIN/card --pem public.pem --pin INDEPENDENT_SPKI_SHA256` | Explicit HTTPS GET of compact JWS media, ES256 verification and independent pin with expiry; no organization identity/DID proof or tool invocation. |

Requirements: Node 24, authorized existing local provider binaries on the operator PATH for ArcBox/NetBird. HTTPS: public DNS name on 443, public IPv4 only, WebPKI verified, DNS pinned for socket resolution, no redirects, credentials/query/fragment, compression, or automatic follow-up requests. A deliberately narrow explicit loopback TLS mode supports independently operated local endpoints: `--local-https yes --ca public-ca.pem`. No insecure TLS bypass, private-address public mode, secret-bearing HTTP headers, or arbitrary shell. The collector is **not** a public HTTP endpoint. Commands are invoked directly with arguments, capped output and deadline; installation/authentication are out of scope.

Run on the same authorized edge host as the Rust gateway, not on public shared hosting. To commit the minimized observation, provide ANL_TOKEN in the secret-bearing process environment and append `--commit http://127.0.0.1:8787` (never put secrets in shell history, URLs, or public files). Command checks native Rust authority and role, freshness and revision/CAS, then verifies receipt's manifest digest. Independently verify exported ledger using an externally held key pin, tenant and head; the live transport observation itself does not constitute a vendor attestation. A failing request returns nonzero without inventing an observation or changing remote state. The existing offline inspector remains available.

## Release gates

| Gate | RC4 status | Remaining evidence |
|---|---|---|
| RC4 | Read-only provider adapters implemented; real TLS and native receipt integration tested | Actual native ArcBox/NetBird runtime qualification, isolation, multi-host federation |
| RC5 | Native ledger commitment with minimization and freshness | Independent external custody/TSA, third-party signed receipt and identity |
| RC6 | Existing Git manifest and release receipts maintained | Authorized rollout, rollback, actual remote source/deploy API |
| RC7 | Original UI/boot and static build retained | Current exact-head browser CI and independent accessibility review |
| RC8 | Direct ANP/LAD HTTPS and local provider CLI code | Authorized external endpoints, identity resolution, remote MCP/LLM and resilience |
| RC9 | Corrected RC3 x86_64 glibc 2.34 binary, native source unchanged | New exact-head artifact, macOS/Windows release binaries |
| RC10 | Original standalone works as static frontend | Native mobile distribution; secure remote edge transport |
| RC11 | Source manifest and deterministic archive, locally reproducible tests | Fresh exact-head CI, independent review, actual Hostinger/edge deployment and production acceptance |

A dedicated static frontend ZIP is safe to deploy on supported shared hosting after backing up the correct existing deployment. It is an offline/local UI, **not** a public Rust gateway: no backend credentials, private data, edge daemon or control port is bundled. Runtime remains private on loopback. The production reverse proxy, centralized identity, multi-tenant network access and durable remote execution require separately authorized infrastructure.

Local TLS conformance test launches a real ephemeral HTTPS service with generated test cert and signed LAD claims. It is not a third-party production provider and never pretends to be one; no replacement executable simulates abctl or netbird. Tests require openssl, available on the CI Ubuntu runners. Neither ArcBox nor NetBird daemon is available in this execution environment.

**Release decision: candidate, not 100/100 production qualified.**
