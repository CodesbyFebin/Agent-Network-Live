# RC9: governed transport, real broker interoperability, review UI and distribution trust

RC9 builds on all nine audited snapshots and the latest contributor SDK synchronization. Existing boot assets, navigation (65 routes), CSS and layout are unchanged; a functional panel is appended to the authenticated Rust route. The generated HTML digest necessarily changes. Offline mode never makes third-party requests.

## Skill supply chain
All 3,923 direct skill documents remain metadata-only and quarantined. `stack.skill.search {query,offset}` provides bounded 25-record, hash-pinned, case-insensitive ID search. `stack.item.list {offset}` is tenant/owner scoped (admin sees tenant records). Supply the real source bytes via existing `source.put`, then `stack.register` with exact digest and skill ID. A different enabled administrator reviews via `stack.review`; approval permits local analysis, not executing unknown instructions. Source stays encrypted and never enters the public skill index. No automatic import or wholesale upstream runtime installation; the AGPL/GPL projects are not linked or copied. Nested asset licensing and independent skill safety remain individually reviewable, not blanket-approved.

## Linker-style read-only network transport
The native admin `stack.route.set {hosts:[...]}` defines canonical DNS hosts HTTPS/443. `stack.transport.local.set {port,caDigest}` is an explicit separate loopback TLS-only policy, for an operator-owned test or local service. The bounded Node operator adapter invokes `stack.transport.authorize` with exact URL SHA-256, host/port and CA digest, makes one GET using the existing DNS pinning, TLS verification, no credentials, no redirects, no proxy, 180KB/10s limit, then records the response hash and media in `stack.transport.record`. Native grant is actor-bound, expires in 30s, cannot record twice, and refuses stale policy. Native receipt proves the operator recorded a result, not independent gateway-side execution. No raw response is output by this adapter. An in-flight network request cannot be undone by a later policy revocation; its record will be refused. No tunnel/VPN/routing manipulation is implemented.

Both network adapters require an independently retained public JSON trust file containing `tenant`, `keyPin`, and the exact `publicKey` JWK from a separately verified bundle. Set `ANL_GATEWAY_TRUST_FILE` to this file; adapter validates every receipt signature, native actor, exact request hash, revision, and outcome before accepting it. Trust pins must not be derived from an unverified gateway.

Run (only authorized endpoint):
```sh
ANL_GATEWAY_TRUST_FILE=trusted-public.json ANL_TOKEN=... node integrations/linker-read.mjs http://127.0.0.1:8787 https://your-authorized-host.example/path
```
For explicit loopback TLS, append `--local-ca path/to/public-ca.pem`; hash and approve that CA's actual bytes, plus exact ephemeral port. The normal gateway stays loopback-only.

## Apache RocketMQ interoperability
The original native lease queue remains the authority. This operator connector uses the official Apache RocketMQ 5.x Java gRPC SDK (Maven dependency `org.apache.rocketmq:rocketmq-client-java:5.0.7`). Production operator provisions an authorized existing broker+gRPC proxy and dedicated normal topic. Build the original small adapter with JDK 17+ and Maven:
```sh
mvn -B -f integrations/rocketmq/pom.xml package
sha256sum integrations/rocketmq/target/anl-rocketmq-1.0.0.jar
```
Review dependency/control-plane trust before independently pinning the exact JAR. Configure admin `stack.broker.set {endpointDigest,topic,clientDigest}`, where endpointDigest hashes the exact host:port UTF-8 text and clientDigest hashes the exact JAR bytes. Grant no broad topic access. Store optional broker credentials locally in a secret store and inject only into the adapter environment, not chat/repo. Use TLS for remote endpoints; local plaintext is deliberately allowed only for explicit 127.0.0.1 CI/test mode. SDK TLS and broker authorization must be separately qualified in production, including any returned broker routes.

A distinct reviewer approves a real artifact, then its owner enqueues the artifact and assigns a consumer, who claims a 60-second fenced lease. With `ANL_GATEWAY_TRUST_FILE`, `ANL_MQ_JAR`, `ANL_MQ_JAR_SHA256`, `ANL_MQ_ENDPOINT`, `ANL_MQ_TOPIC` and consumer `ANL_TOKEN` supplied locally:
```sh
node integrations/rocketmq-publish.mjs http://127.0.0.1:8787 EVENT_ID EPOCH
```
The gateway exports **only** canonical event ID and artifact digest (not raw content, tenant identity, credentials or instructions). The operator launcher copies the pinned JAR into a private temp directory, starts a fixed Java command, checks the real SDK send acknowledgement, then submits `stack.event.published` for the same live epoch, exact payload hash and policy. No success is recorded for failed Java requests. A lost broker reply or lost local acknowledgement can duplicate an event on a later lease: at-least-once semantics, stable event ID for caller deduplication, no exactly-once claim. Native proof is an operator-reported SDK acknowledgement, not independently signed broker receipt. CI's real separate consumer verifies exact payload bytes and acknowledges them. The broker test group must be dedicated and pre-created.

## Database HA and trust
The physical PostgreSQL 16 standby qualification creates two real isolated disposable containers, replicates actual signed checkpoint bundles, stops the primary before promotion, verifies the retained head, then appends and reads a new signed checkpoint on the promoted standby. This qualifies **checkpoint replica failover only**. SQLite remains the application write authority; distributed primary storage and production multi-node failover require a separately designed migration, transactional fencing, independent disaster recovery and operator-owned infrastructure. Do not describe a checkpoint replica as a fully recovered application DB: encrypted source CAS and signing custody are not reconstructible from a proof bundle.

`tools/verify-release-trust.mjs` verifies the exact source head and SHA-256/length of release artifacts against a detached Ed25519 signature and an actual RFC 3161 timestamp response, pinned SPKI SHA-256 and pinned public CA file SHA-256. Refuses stale or future time, symlink/path escape, changed member bytes, wrong head or pins. The local qualification uses real ephemeral cryptographic keys and OpenSSL TSA, never claims independent custody. Production requires an independently held release signing key, a trusted TSA response over exact manifest bytes, and out-of-band pins. No keys or test CA are shipped. The platform workflow compiles and verifies initialization/checkpoint on macOS and Windows; these are **unsigned candidates**, not notarized, Authenticode-signed or fully worker-qualified. The existing Linux worker boundary remains fail closed on unsupported platforms. Android/iOS remain unbuilt; require signing/entitlements and device tests.

## Mandatory production acceptance (all must pass before Hostinger changes)
- Authorized ArcBox edge host; actual sandbox identity and containment evidence.
- Authorized NetBird mesh; actual peer identity and connectivity evidence.
- Authorized ANP/LAD HTTPS endpoints and independent LAD public signing pin.
- Production RocketMQ dedicated topic, authenticated TLS broker, actual receive and workload recovery test.
- Production app authoritative storage migration and HA fencing; real restore of encrypted data plus retained checkpoints.
- Separate custodian and trusted timestamp response for exact release manifest, real cross-platform OS signatures and mobile device acceptance.
- Existing Hostinger native runtime staging with durable private storage, readiness, exact new UI digest, authenticated public origin, independently retained checkpoint, tested rollback; no switch of public RC4 until all pass. No purchases.

Reference implementation sources: https://rocketmq.apache.org/docs/sdk/02java/ ; https://rocketmq.apache.org/docs/quickStart/04quickstartWithHelmInKubernetes/ ; https://rocketmq.apache.org/docs/deploymentOperations/01deploy/ . All new adapter code is original; official dependencies are resolved by the ordinary Maven build. Do not redistribute the shaded JAR without verifying all bundled dependency license/notice obligations.
