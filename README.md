
# AgentNetwork.live
<img width="1525" height="699" alt="agentnetwork-live-logo-icon-green" src="https://github.com/user-attachments/assets/68d63b8d-4f7a-445d-b335-049d9686a079" />

**The live network for autonomous agents. Proof over Promises.**

An offline-first, proof-carrying workspace where autonomous agents are registered, routed work, verified, sealed into a hash-chained receipt ledger, and constrained by a fail-closed security kernel.

| | |
|---|---|
| **Edition** | Live v2 Unified (AEV Master 5.4 shell) · next: **Ultimate 7.0 MAX** |
| **Shape** | 63 views · 21 nav sections · 50 collections · 174 actions · 1 receipt chain |
| **Design** | AEV6 — ground `#050807`, lime `#B6FF2E`, cyan `#22D3EE`, Space Grotesk + JetBrains Mono (embedded) |
| **Offline** | one HTML file, no build step, no network calls |

## Open the app

Open **`app/agentnetwork-live-v2.html`** in a browser. That single file is the whole workspace: the boot sequence, the 21 sections, the 63 views, the 60-entry catalog, the security net, and the hash-chained receipt ledger — all local.

## Repository layout

```
app/agentnetwork-live-v2.html        the 63-view standalone (Live v2 Unified)
archive/agentnetwork-unified.html    earlier 4-app unified console (reference only)
blueprint/
  AgentNetwork-Live-v2-MASTER-BLUEPRINT-BUILD-PROMPT.md        §0–§14 master blueprint + wire architecture
  AgentNetwork-Live-Ultimate-7.0-MAX-BLUEPRINT-BUILD-PROMPT.md  production architecture, phases R0–R9
prompts/                              10 per-platform build prompts (kernel · API · web · Linux · macOS · Windows · Android · CLI+MCP · security)
test-plans/                           10 per-platform test plans (KER · API · WEB · LNX · MAC · WIN · AND · CLI · SEC ids)
kernel-skeleton/                      the isomorphic TypeScript kernel — strict TS, 15 tests
```

## The kernel

`kernel-skeleton/` is the domain kernel every shell imports: canonical JSON, SHA-256, the receipt chain, `policy`/`execute`, `safeMath`, the security helpers, and the suites.

```bash
cd kernel-skeleton
npm ci
npm run typecheck
npm test        # 15/15 — qualification 8/8 · gate cases 14/14 · validation 4/4 · reference run
```

## What is real today, and what is not

Honest status — the UI labels these the same way:

- **Real and local:** the 63 views, the 50 collections, the receipt chain (SHA-256 over canonical JSON, `verifyLedger`), the 8-check qualification suite, the 14 gate cases, the 4 validation checks, the 60-entry catalog, the AgentSec security net (6 hunters · 4 targets · 10 ASI cases · 7 gates), ReplayX counterfactual replay, the boot sequence.
- **Reference only, not connected:** the Rust control plane, an authenticated gateway, signed receipts (Ed25519), PostgreSQL, and isolated workers. These are specified in the **Ultimate 7.0 MAX** blueprint (phases R0–R9) and are not built yet.
- **Always metadata:** bounty rewards (no payments); hunts run against lab fixtures only (ScopeGuard); no external network traffic.

## Reading order

1. `blueprint/AgentNetwork-Live-v2-MASTER-BLUEPRINT-BUILD-PROMPT.md` — what exists, the wire map, the 50 collections, the 63 view acceptance sentences.
2. `blueprint/AgentNetwork-Live-Ultimate-7.0-MAX-BLUEPRINT-BUILD-PROMPT.md` — how the reference architecture is replaced progressively by the Rust security kernel, PostgreSQL, signed receipts and isolated workers.
3. `prompts/00-MASTER.md` → the one platform prompt you need.
4. `test-plans/00-OVERVIEW.md` → the matching test plan.

## Documentation book (Jupyter Book · MyST)

The docs are a Jupyter Book project: `myst.yml` at the repository root is the table of contents and every page is the real document — the blueprints, the build prompts and the test plans are not copies.

```bash
npm install -g mystmd     # Node 22+
myst start                # preview
myst build --html         # static site → _build/html
```

See `docs/building-the-book.md` for the toc, the MyST conventions (admonitions, labels, cross-references) and the CI workflow (`.github/workflows/book.yml`).

## Releases

| Package | Identity |
|---|---|
| **RC3 master — accepted for Linux x86-64 distribution** `AgentNetwork-Live-Ultimate-7.0-MAX-FEDERATION-RC3-MASTER-glibc234.zip` | 10,345,683 B · 115 entries · SHA-256 `a7fbb6dc1a1a1dc9323d8ce32dc03b05b43225d7abd4291dfd3d09d514834bcd` · binary from CI run 52428797602, build head `f3421a7` |
| RC4 candidate (draft PR #1) `AgentNetwork-Live-Ultimate-7.0-MAX-FEDERATION-RC4-MASTER-CANDIDATE.zip` | 126 files · SHA-256 `7cefc1a871176d43ab32e369211a85e48221695cb55f9f7e33ea092e73d98c5c` · head `9780938` |
| RC2 `AgentNetwork-Live-Ultimate-7.0-MAX-NATIVE-RC2-MASTER.zip` | superseded — its Linux binary needed glibc 2.39 |

The accepted RC3 **glibc234** archive supersedes the original RC3 master: the bundled Linux x86-64 gateway is built on Ubuntu 22.04 (glibc 2.35) and needs **glibc 2.34 or newer** — Ubuntu 22.04+, Debian 12+, Fedora 36+, RHEL 9+. Its internal checksums are 114/114, source integrity 63/63, and the maximum required GLIBC symbol is 2.34. Everything else in the archive is unchanged from the RC3 build.


## License

Apache-2.0 — see [LICENSE](LICENSE).


## Ultimate 7.0 MAX candidate

See [working local candidate and instructions](ultimate7/README.md), [RC0–RC11 qualification](ultimate7/docs/QUALIFICATION-7.md) and [test evidence](ultimate7/evidence/node-tests.txt). The previous browser app and kernel remain unchanged. This is not a production release.
