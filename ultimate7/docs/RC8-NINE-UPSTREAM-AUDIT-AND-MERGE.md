# RC8 — nine upstream snapshot audit and independent capability merge

**Scope:** uploaded ZIP snapshots, not installed apps. The archive comment for each project resolved to the public upstream Git commit. Three source files per project were compared byte-for-byte against that commit. Full archive SHA-256 and selected source SHA-256 are in `qualification/upstream/catalog.json`. This does not certify entire Git trees, upstream binaries, licenses of nested resources, or absence of vulnerabilities. No bundled upstream commands, hooks, scripts, dependencies, skill bodies or attack payloads were executed.

## Individual review

| Upstream | Selected functional source | Root license | Adopted | Deliberately not adopted |
|---|---|---|---|---|
| ARTEX | evidence store validates hash/length; bounded export verifier; sandbox policy | AGPL-3.0 | encrypted CAS-backed signed evidence registration and independent review | agent-driven exploitation, traffic interception, external targets |
| Agent Reach | channel/action contract, typed parameters, secure config and public URL handling | MIT | local document registration, source digest, typed connector family | automatic account/session import, credential scraping, web scraping |
| Decepticon | work graph scope, legacy checkpoint audit, middleware slots | Apache-2.0 | signed dependency-order plan validated against reviewed items | red-team execution, arbitrary workspace commands |
| Moltskin Browser | confirmation gates, typed tools, backup handling | MIT | capture and anchor actual ordinary local browser DOM observations, explicit review | anti-detection fingerprint changes, cookie import, credential automation, proxy rotation |
| OpenHack | bounded snapshot reader, coverage planning and finding store | AGPL-3.0-only | bounded lexical source review with digest-only findings | autonomous attack/pentest engine and remote scanning |
| Agentic Awesome Skills | skill lookup, schema validation and catalog manifest | MIT root; nested terms vary | 3,923 actual direct skill metadata entries, 20 pinned shards, quarantined index lookup and exact content match | automatic install, executing or republishing skill instructions |
| garak | attempt model, detector interface, evaluator/report | Apache-2.0 | offline recorded-output exact digest and harmless marker checks | adversarial prompt generation, live model probes or target scanning |
| Linker | tool class policy, helper configuration shape and cached status | GPL-3.0-or-later | exact-host HTTPS/443 intent policy, default deny, signed checks | tunnel/proxy creation, bypass, routing changes or network access |
| RocketMQ Rust | ack result, retry/idempotency policy and recovery | Apache-2.0 (root Apache license) | durable local signed event delivery, assigned consumer, bounded retry and lease epoch fencing | real broker connection, nameserver, cross-host replication or claims about RocketMQ interoperability |

No upstream code is linked, copied, modified, or vendored in the runtime. The catalog contains metadata, archive hashes, commit IDs, source paths, independent byte-match observations, and root license hashes only. No decision about relicensing is assumed. Three special/symlink archive members were inventoried but never followed. See `tools/audit_upstreams.py` for reproducibility; membership and lexical flags are not content safety or licensing approval. There are 12,703 total SKILL.md occurrences in the AAS archive including nested copies and versions; only direct `skills/<id>/SKILL.md` entries are indexed. 3,902 direct entries have at least one conservative lexical review flag (not a vulnerability count). All 3,923 remain quarantined.

## Native typed command surface (existing authenticated /api/v1/commands or CLI)

- `stack.catalog`, `stack.skill.lookup {id}`: actual pinned metadata, no execution.
- `source.put {content}`, `stack.register {upstream,digest,skillId}`: verify actual encrypted tenant CAS content. Set skillId to null for ordinary observed data; skill input must match exact catalog hash.
- `stack.review {id,digest,approve}`: a different enabled admin must review. Review is **local analysis permission only**, never execution permission. `stack.revoke {id}` invalidates future plans/events/evaluations.
- `stack.evaluate {id,expectedDigest,forbiddenMarker}`: evaluate already-recorded output from a reviewed evaluation artifact, persist only hashes/results. No LLM call or model claim.
- `stack.plan {steps:[{item,dependsOn:[]}]}`: reviewed items, distinct ordered dependencies, no cycle, no arbitrary action execution.
- `stack.event.enqueue {id,consumer}`, `stack.event.claim {id,ttlMs}`, `stack.event.ack {id,epoch}`: durable local queue; wrong principal, expiry, stale epoch and repeated ack are rejected. No external broker or side effects. Bounded five attempts.
- `stack.route.set {hosts:[...]}`, `stack.route.check {host,port}`: admin intent policy, exact canonical DNS host, HTTPS/443, default deny. Does not resolve or connect to any host. Actual transport authorization always false.

Browser CI records actual normal local DOM observations through the same native CAS/registration command, then confirms quarantine; the original 65 routes and boot remain untouched. All other imported features remain scoped to local supplied data; the reviewed upstream programs were not launched. All data and commands use the existing signed transaction and tenant authorization. Proof of local receipt integrity is not proof of upstream execution or independent operator identity.

## Audit rerun

`python3 tools/audit_upstreams.py /path/to/nine/zip/files`

All paths are inspected without extraction. The script produces the catalog, shards and a full metadata-only skill index. The 20 shards are part of native compile-time inputs and are independently hash-checked on lookup. The full aggregate index is also included in the master package as a convenience, not a runtime dependency.

## Release qualification boundary

This engineering increment does not close the previously missing external provider hosts, PostgreSQL primary/HA, independent signer custody, distributed rate limiting, full sandbox and Landlock, mobile signing, or production Hostinger gates. Preserve public RC4; do not deploy this candidate before mandatory production acceptance.
