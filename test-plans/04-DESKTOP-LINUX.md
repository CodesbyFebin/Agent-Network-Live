# 04 · TEST PLAN — DESKTOP · LINUX (Tauri `.deb` / `.AppImage`)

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

**Scope:** the Linux bundle of `apps/desktop` — WebKitGTK webview, SQLite store, libsecret keyring, deep link, tray, packaging.
**Runner:** Tauri WebDriver smoke on Ubuntu 22.04 + Fedora 38 containers; a clean-VM install script.

## I — Integration

| ID | Case | Steps | Expected |
|---|---|---|---|
| LNX-01 | launch | run the AppImage | window opens, boot sequence plays once |
| LNX-02 | SQLite path | create a task | file at `$XDG_DATA_HOME/live.agentnetwork.desktop/workspace.db` |
| LNX-03 | persistence | create task → quit → relaunch | task + chain survive |
| LNX-04 | keyring set/get | save an API key → restart | value returned by libsecret; not on disk |
| LNX-05 | no plaintext secret | `grep -r anl_live_ ~/.local/share/live.agentnetwork.desktop` | no matches |
| LNX-06 | deep link | `xdg-open agentnetwork://gateway` | gateway view opens; single instance |
| LNX-07 | tray | click tray → Verify chain | toast with verify result |
| LNX-08 | export dialog | Settings → export | native save dialog; file written; digest matches |
| LNX-09 | import | import that file | workspace restored |
| LNX-10 | offline | disable network → all views work | no errors; sync queue grows |
| LNX-11 | updater | point to a newer signed manifest | update offered; signature checked; unsigned refused |
| LNX-12 | WebKitGTK missing | run on a system without `libwebkit2gtk-4.1-0` | clear message, no crash |

## P — Packaging

| ID | Case | Expected |
|---|---|---|
| LNX-20 | `.deb` metadata | `dpkg-deb -I` shows Name, Version, Depends incl. webkit2gtk |
| LNX-21 | `.deb` install | `dpkg -i` on a clean Ubuntu 22.04 → app launches |
| LNX-22 | `.desktop` entry | `x-scheme-handler/agentnetwork` present; icon resolves |
| LNX-23 | AppImage | `--appimage-extract-and-run` works; no missing libs |
| LNX-24 | arm64 build | `uname -m` on arm64 → launches |
| LNX-25 | checksums | `sha256sum -c SHA256SUMS` ok |
| LNX-26 | Flatpak (optional) | installs with the declared permissions only |

## M — Manual (release checklist)

- [ ] Tray icon visible on GNOME (with AppIndicator extension) and KDE.
- [ ] Fonts render (Space Grotesk, JetBrains Mono) without system installs.
- [ ] Window remembers size/position.
- [ ] Autostart toggle works.

## Commands

```
pnpm tauri build --bundles deb,appimage
dpkg-deb -I target/release/bundle/deb/*.deb | head
./target/release/bundle/appimage/*.AppImage --version
```
**Exit criteria:** LNX-01…LNX-26 green on Ubuntu 22.04 and Fedora 38; no plaintext secret on disk.
