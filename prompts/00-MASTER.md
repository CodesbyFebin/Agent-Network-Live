(prompts-index)=
# 00 · MASTER — AgentNetwork.live Live v2 Unified — the prompt set

This folder splits the master blueprint into **ten build prompts**, one per platform or cross-cutting concern. Give an agent (or a team) the **master file + the one prompt for their part**. Each prompt is self-contained: it repeats the shared contract (rules, tokens, receipt chain, suites, Definition of Done) and then specifies only its own part.

| # | File | Builds | Shell |
|---|---|---|---|
| 00 | `00-MASTER.md` | this index | — |
| 01 | `01-KERNEL.md` | the isomorphic domain kernel (`packages/kernel`) — hashing, receipts, policy, suites | shared |
| 02 | `02-API-SERVER.md` | Fastify API, PostgreSQL, Redis, S3, auth, sync, realtime, webhooks | server |
| 03 | `03-WEB-PWA.md` | the 63-view web app, offline store, PWA | **Web** |
| 04 | `04-DESKTOP-LINUX.md` | Tauri app for Linux — .deb / .AppImage | **Linux** |
| 05 | `05-DESKTOP-MACOS.md` | Tauri app for macOS — universal .dmg, notarised | **macOS** |
| 06 | `06-DESKTOP-WINDOWS.md` | Tauri app for Windows — signed .msi | **Windows** |
| 07 | `07-ANDROID.md` | Kotlin + Compose app, Room, WorkManager, biometrics | **Android** |
| 08 | `08-CLI-MCP.md` | `anl` CLI + `anl mcp serve` (STDIO and Streamable HTTP) | CLI / MCP |
| 09 | `09-SECURITY-QUALIFICATION.md` | ASI01–ASI10 ↔ gates D1–D7 controls, suites, CI gates, release evidence | cross-cutting |

## Order of work

1. **01 KERNEL** — everything else imports it. Do not start a shell before the kernel's suites are green (8/8 qualification, 14/14 gate cases, 4/4 validation).
2. **02 API-SERVER** — the online half of the data path (the offline half lives in each shell).
3. **03 WEB-PWA** — the reference shell; all 63 views, all 21 sections.
4. **04 / 05 / 06 DESKTOP** — the same web bundle inside Tauri, one per OS.
5. **07 ANDROID** — the mobile shell over the same collections.
6. **08 CLI + MCP** — every endpoint reachable from a terminal and from an MCP client.
7. **09 SECURITY + QUALIFICATION** — gates every merge; runs in CI.

## How to feed a prompt to a coding agent

```
You are building part <N> of AgentNetwork.live — Live v2 Unified.
Read the attached prompt <file> in full. Follow its scope exactly; do not
build other parts. Import `packages/kernel` (do not fork it).
When done: run the acceptance commands in the prompt, then list which
Definition-of-Done boxes are ticked and which are not, with the reason.
```

## What the product is (one paragraph)

AgentNetwork.live is the live network for autonomous agents: **Proof over Promises**. A workspace holds agents, tools, contracts and capabilities; work is routed to agents, verified by a local check suite, and sealed into a hash-chained receipt ledger. A fail-closed security kernel decides every tool call. Six named agents (ARCHITECT, FORGE, SENTINEL, ORACLE, VERIFIER, SEALER) run the pipeline; six hunters (SPECTRE, MIMIC, RUGPULL, ECHO, SUDO, SHELLGHOST) run lab-only hunts against four fixture targets; gates D1–D7 guard the ASI01–ASI10 threat cases. Everything works offline in a single file today (63 views) and is being rebuilt as a full stack across five shells.

## The invariants every part must honour

- 21 sections · 63 views · 50 collections · 174 actions · 1 receipt chain · AEV6 design.
- The kernel is **isomorphic**: the same TypeScript runs in the browser, Node, Tauri, the Android WebView and the CLI. Never fork it.
- Nothing claims a capability it does not have: the Rust control plane, MCP interception, tenanted auth and production qualification are labelled honestly until built.
