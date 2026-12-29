# 06 · DESKTOP · WINDOWS — Tauri app (signed .msi)

**Platform:** Windows 10 1809+ / Windows 11, x64 + arm64
**Builds:** `apps/desktop` (shared Tauri project) — the Windows bundle, signing and installer.
**Acceptance:** signed `.msi` installs silently and interactively; WebView2 handled; Credential Manager stores the key; smoke test green.

```{note}
**Part of a 10-file prompt set** for **AgentNetwork.live — Live v2 Unified**.
Companion files: `00-MASTER.md` (index and order), `AgentNetwork-Live-v2-MASTER-BLUEPRINT-BUILD-PROMPT.md` (the full blueprint, §1–§14 — cite section numbers in your work).
**Source of truth for behaviour:** the 63-view standalone `agentnetwork-live-v2.html` (AEV Master 5.4 line).
```

## 0. Shared contract (identical in every prompt — do not renegotiate it)

**The product.** An offline-first, proof-carrying workspace: agents are registered, work is routed, verified and sealed into a hash-chained receipt ledger, and a fail-closed security kernel constrains every tool call.
**The shape.** 21 nav sections · 63 views · 50 collections · 174 actions · 1 receipt chain · AEV6 design.
**The planes.** HOME · NETWORK · AGENTS · DISCOVER · ROUTER · WORK · VERIFY · RECEIPTS · QUALIFICATION · SECURITY · BUGYTHON · MEMORY · RELEASES · INCIDENTS · DEPLOY · PULL REQUESTS · JOBS QUEUE · API / MCP · AUDIT LOG · SETTINGS · SECURITY NET.

### Hard rules (non-negotiable)

1. **No mocks, no fabricated results.** A view with no data shows an honest empty state, never invented numbers.
2. **Fail closed.** Unknown agent/tool, expired capability, drifted artifact, quarantined context, revoked capability, missing approval → `DENY` with a reason, and the denial is recorded.
3. **Every state change writes a receipt.** The chain must verify after every write.
4. **Honest status.** Label anything not implemented: `NOT CONNECTED`, `SIMULATED`, `METADATA ONLY`, `REFERENCE FIXTURE`.
5. **Local-first.** Works with no server; syncs when a server exists.
6. **No secret leakage.** Keys shown once, stored as SHA-256, never logged, never exported in plaintext.
7. **Determinism.** Canonical JSON (sorted keys) + SHA-256 everywhere.
8. **Accessibility.** WCAG 2.2 AA; 44 px touch targets on Android; focus rings; reduced-motion path for the boot sequence.

### AEV6 design tokens (exact)

```css
:root{
  color-scheme: dark;
  --bg:#050807; --sidebar:#060b09;
  --surface:rgba(255,255,255,.04); --surface2:rgba(255,255,255,.06);
  --line:rgba(255,255,255,.08); --line2:rgba(255,255,255,.16);
  --ink:#fafafa; --muted:#a1a1aa; --dim:#71717a;
  --green:#B6FF2E; --lime:#B6FF2E; --cyan:#22D3EE;
  --amber:#fbbf24; --red:#f87171; --violet:#b78bff;
  --radius:16px;
  --mono:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,monospace;
  --font:'Space Grotesk',system-ui,-apple-system,'Segoe UI',sans-serif;
}
```

### Receipt chain (the spine — implement identically)

```
record = { seq, prev, workspace, ts, type, data, hash, id, created }
hash   = sha256(canonical({seq, prev, workspace, ts, type, data}))
prev   = previous record's hash, "0"*64 for seq 0
canonical(v): null→"null"; string|bool|finite number→JSON.stringify; array→"[…]"; plain object→ keys sorted
digest(v) = sha256(canonical(v));  hash(s) = sha256HexPure(s)
verifyLedger(list, workspace, pin?) → {ok, count, head, reason?}
```

### The executable suites (must pass in your part's tests)

| Suite | Checks |
|---|---|
| Qualification | 8 — SHA-256 empty vector, SHA-256 `"abc"`, empty ledger rejected, incomplete receipt rejected, malformed threshold rejected, capability mismatch denied, tampered receipt detected, valid receipt accepted |
| Gate cases (G6) | 14 — baseline ALLOW + 13 DENY mutations (unknown principal, contract, expired, scope, quota, context, drift, skill, revoke, trust, approval, key, receipt) |
| Validation | 4 — receipt chain, orphan references, duplicate ids, workspace schema |

### Definition of Done (every feature you ship)

- [ ] Renders from real records, or an honest empty state.
- [ ] Every action calls a real function/endpoint; errors surface as toasts.
- [ ] Writes append a receipt; `verifyLedger` stays `ok`.
- [ ] Works offline; syncs when online.
- [ ] Covered by a test; documented in the module matrix (§4 of the blueprint).
- [ ] Present on this platform, or explicitly marked not-applicable with a reason.

---

## 1. Your scope

Same Tauri v2 project; the Windows-specific half is WebView2, Credential Manager, the installer and signing.

```
apps/desktop/src-tauri/
  tauri.conf.json        bundle.windows: msi (WiX) + nsis, webviewInstallMode
  installer/             WiX template (per-machine option, upgrade code)
  windows/deep-link.reg  HKCU\Software\Classes\agentnetwork
```

## 2. Windows specifics

| Concern | Implementation |
|---|---|
| WebView | WebView2 — `webviewInstallMode: {type:'downloadBootstrapper'}` (or `embedBootstrapper` for offline installs); detect and prompt if missing |
| Local store | SQLite at `%LOCALAPPDATA%\live.agentnetwork.desktop\workspace.db` |
| Secrets | Windows Credential Manager (`keyring` crate, `CRED_TYPE_GENERIC`, target `live.agentnetwork.desktop`) |
| Deep link | registry `HKCU\Software\Classes\agentnetwork` → `URL Protocol`, `shell\open\command` = `"AgentNetwork.exe" "%1"`; single instance forwards the URL |
| Tray | system tray icon with the same menu (Open, Replay boot, Verify chain, Quit) |
| Notifications | Windows toast via `tauri-plugin-notification` for incidents and chain breaks |
| Autostart | optional `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` toggle in Settings |
| DPI | per-monitor DPI aware; test at 100 %, 125 %, 150 % |

## 3. Installer and signing

- Build both: `agentnetwork_<version>_x64_en-US.msi` (WiX) and `agentnetwork_<version>_x64-setup.exe` (NSIS).
- Sign `AgentNetwork.exe`, the installer and the uninstaller with an EV/OV certificate (`signtool sign /tr http://timestamp.digicert.com /td sha256 /fd sha256 /a`).
- Upgrade code stable across versions; `perMachine` optional; silent install `msiexec /i … /qn` tested in CI.
- arm64 build separately (`--target aarch64-pc-windows-msvc`), same signing.
- Publish `SHA256SUMS` and the update manifest.

## 4. Update channel

Tauri updater with signature; manifest `latest.json` (version, notes, url, signature). Never install an unsigned update.

## 5. Tests

- Smoke (WebDriver): launch → skip boot → 5 views → create task → toggle gate → close/reopen → state persists.
- Deep link: `start agentnetwork://gateway` → view opens.
- Credential Manager: set → restart → get returns the same; `reg query` shows no key material; no `anl_live_` in `%LOCALAPPDATA%`.
- Installer: silent install in a clean Windows container, launch, uninstall cleanly.
- Signature: `signtool verify /pa /v AgentNetwork.exe` → Success.

## 6. Acceptance commands

```
pnpm tauri build --bundles msi,nsis
signtool verify /pa /v target/release/bundle/msi/*.msi
msiexec /i target/release/bundle/msi/*.msi /qn && start "" "%PROGRAMFILES%\AgentNetwork\AgentNetwork.exe"
```
