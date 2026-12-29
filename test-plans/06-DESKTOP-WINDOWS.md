# 06 · TEST PLAN — DESKTOP · WINDOWS (signed `.msi` + NSIS)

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

**Scope:** the Windows bundle of `apps/desktop` — WebView2, SQLite store, Credential Manager, registry deep link, tray, installer.
**Runner:** Tauri WebDriver smoke on Windows 11 (x64) + Windows 10 1809 in a clean VM; silent-install script in CI.

## I — Integration

| ID | Case | Steps | Expected |
|---|---|---|---|
| WIN-01 | launch | start `AgentNetwork.exe` | window opens, boot sequence plays once |
| WIN-02 | WebView2 present | clean Win11 | launches |
| WIN-03 | WebView2 missing | clean Win10 without the runtime | bootstrapper installs it, or a clear message |
| WIN-04 | SQLite path | create a task | `%LOCALAPPDATA%\live.agentnetwork.desktop\workspace.db` |
| WIN-05 | persistence | create → close → reopen | state + chain survive |
| WIN-06 | Credential Manager | save API key → restart | returned by the OS store |
| WIN-07 | no plaintext secret | search `%LOCALAPPDATA%` for `anl_live_` | no matches |
| WIN-08 | deep link | `start agentnetwork://gateway` | gateway view opens; single instance |
| WIN-09 | tray | right-click tray → Verify chain | toast with verify result |
| WIN-10 | notifications | trigger an incident | Windows toast |
| WIN-11 | export/import | Settings → export → import | round-trip digest identical |
| WIN-12 | offline | disable adapter | all views work; sync queue grows |
| WIN-13 | DPI | 100 %, 125 %, 150 % | no clipping, readable text |
| WIN-14 | updater | newer signed manifest | update offered; unsigned refused |

## P — Packaging / signing

| ID | Case | Expected |
|---|---|---|
| WIN-20 | msi build | `agentnetwork_<v>_x64_en-US.msi` produced |
| WIN-21 | silent install | `msiexec /i … /qn` on a clean VM | exit 0; app in Program Files |
| WIN-22 | interactive install | wizard | completes; Start-menu shortcut |
| WIN-23 | uninstall | Control Panel → uninstall | app removed, no leftover service |
| WIN-24 | signature | `signtool verify /pa /v` on exe + msi | Success |
| WIN-25 | arm64 | `--target aarch64-pc-windows-msvc` build | launches on arm64 |
| WIN-26 | checksums | `certutil -hashfile … SHA256` matches `SHA256SUMS` |

## M — Manual

- [ ] Tray icon and tooltip correct; window state restored.
- [ ] Keyboard: Ctrl+K palette, Alt+Tab back, Esc closes dialogs.
- [ ] Antivirus (Defender) does not quarantine the signed installer.

## Commands

```
pnpm tauri build --bundles msi,nsis
signtool verify /pa /v target/release/bundle/msi/*.msi
msiexec /i target/release/bundle/msi/*.msi /qn
```
**Exit criteria:** WIN-01…WIN-26 green on Windows 11 and 10 1809; signature valid; no plaintext secret.
