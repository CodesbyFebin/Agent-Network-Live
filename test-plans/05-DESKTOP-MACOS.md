# 05 · TEST PLAN — DESKTOP · MACOS (universal `.dmg`, notarised)

```{note}
**Part of the AgentNetwork.live — Live v2 Unified test plan set** (10 files).
Companion: `AgentNetwork-Live-v2-MASTER-BLUEPRINT-BUILD-PROMPT.md` (blueprint §10 = suites and CI gates), `prompts/` (the build prompts).
Test IDs are stable: `KER-…` kernel · `API-…` server · `WEB-…` web · `LNX-…` Linux · `MAC-…` macOS · `WIN-…` Windows · `AND-…` Android · `CLI-…` CLI/MCP · `SEC-…` security/qualification.
```

## Conventions (same in every file)

- **Levels:** U unit · C contract · I integration · E e2e · M manual (release checklist only).
- **Fixtures:** `seed()` = the reference workspace (6 agents, 4 tools, 4 contracts + caps, 1 context, 1 skill, 1 board + 4 cards, 2 cells, repo + file, mission, task, pack, genesis receipt).
- **Exit criteria for a release:** every automated test green on the CI matrix; every manual item ticked in the release checklist; suites 8/8 · 14/14 · 4/4 · reference `success:true`.
- **No false green:** a test that cannot run (device missing, service down) is `SKIPPED` and reported as such — never counted as passed.

**Scope:** the macOS bundle of `apps/desktop` — WKWebView, SQLite store, Keychain, deep link, menu bar, notarisation.
**Runner:** Tauri WebDriver smoke on macOS 14 (arm64) + macOS 13 (x86_64 via Rosetta); `spctl`/`codesign` checks in CI.

## I — Integration

| ID | Case | Steps | Expected |
|---|---|---|---|
| MAC-01 | launch (arm64) | open the app | window opens, boot sequence plays once |
| MAC-02 | launch (x86_64) | run the universal binary on Intel | same behaviour |
| MAC-03 | SQLite path | create a task | `~/Library/Application Support/live.agentnetwork.desktop/workspace.db` |
| MAC-04 | persistence | create → quit → relaunch | state + chain survive |
| MAC-05 | Keychain | save API key → restart | returned from Keychain; not on disk |
| MAC-06 | no plaintext secret | `grep -r anl_live_ ~/Library/Application\ Support/live.agentnetwork.desktop` | no matches |
| MAC-07 | deep link | `open agentnetwork://gateway` | gateway view opens; single instance |
| MAC-08 | menu bar | View → Replay boot | boot sequence replays |
| MAC-09 | notifications | trigger an incident | macOS notification (permission asked once) |
| MAC-10 | Touch ID gate | enable → reveal API key | Biometric prompt when available |
| MAC-11 | export/import | Settings → export → import | round-trip digest identical |
| MAC-12 | offline | disable network | all views work; sync queue grows |
| MAC-13 | updater | newer signed manifest | update offered; unsigned refused |

## S — Signing / notarisation

| ID | Case | Expected |
|---|---|---|
| MAC-20 | codesign | `codesign -dv --verbose=4 AgentNetwork.app` | Developer ID, hardened runtime |
| MAC-21 | entitlements | `codesign -d --entitlements -` | only network client + user-selected files |
| MAC-22 | notarisation | `xcrun notarytool log` | Accepted |
| MAC-23 | stapled | `xcrun stapler validate` | ticket stapled |
| MAC-24 | Gatekeeper | `spctl -a -vv` on a clean profile | accepted |
| MAC-25 | universal | `lipo -info` on the binary | x86_64 + arm64 |
| MAC-26 | dmg | mount, drag to Applications, launch | launches without a quarantine block |

## M — Manual

- [ ] Menu bar and Dock icon correct; app name `AgentNetwork`.
- [ ] Trackpad scrolling and keyboard navigation on every tab strip.
- [ ] Window state restored after relaunch.

## Commands

```
pnpm tauri build --target universal-apple-darwin
codesign -dv --verbose=4 target/universal-apple-darwin/release/bundle/macos/AgentNetwork.app
spctl -a -vv target/universal-apple-darwin/release/bundle/dmg/*.dmg
```
**Exit criteria:** MAC-01…MAC-26 green; notarisation accepted; no plaintext secret on disk.
