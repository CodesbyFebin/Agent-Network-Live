# 04 · DESKTOP · LINUX — Tauri app (.deb / .AppImage)

**Platform:** Linux x86_64 + arm64 (Ubuntu 22.04+, Fedora 38+, Debian 12+)
**Builds:** `apps/desktop` (shared Tauri project) — the Linux bundle and its packaging.
**Acceptance:** `.deb` and `.AppImage` install and launch; deep link works; keyring stores the API key; smoke test green.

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

Tauri v2 wraps the web bundle (`apps/web`). The Rust side owns storage, secrets, files and OS integration; the UI is the same 63 views.

```
apps/desktop/
  src-tauri/
    src/main.rs        commands: db_open, db_exec, keyring_get/set/delete, export_file, import_file, deep_link, updater
    tauri.conf.json    productName AgentNetwork, identifier live.agentnetwork.desktop, bundle targets
    capabilities/      only the permissions the app needs (fs scoped to app data, dialog, shell open, deep-link, tray, updater)
    icons/             generated for all sizes
  packaging/linux/     .desktop entry, AppImage recipe, deb maintainer scripts
```

## 2. Linux specifics

| Concern | Implementation |
|---|---|
| WebView | WebKitGTK 4.1 (`libwebkit2gtk-4.1-0`) — declare as a dependency in the `.deb`; fall back to a clear message if missing |
| Local store | SQLite at `$XDG_DATA_HOME/live.agentnetwork.desktop/workspace.db` (same 50 tables as the API) |
| Secrets | Secret Service via `libsecret` (GNOME Keyring / KWallet) — store the API key, never on disk in clear |
| Deep link | `x-scheme-handler/agentnetwork` in the `.desktop` file; `Exec=agentnetwork %u`; single instance forwards the URL |
| Tray | `libayatana-appindicator3` — menu: Open, Replay boot, Verify chain, Quit |
| Autostart | optional `.config/autostart/agentnetwork.desktop` |
| Fonts | bundle Space Grotesk + JetBrains Mono (woff2) — do not depend on system fonts |
| Sandbox | Flatpak optional (`--filesystem=xdg-data/agentnetwork:create`, `--socket=secret`) |

## 3. Packaging

- `pnpm tauri build` → `agentnetwork_<version>_amd64.deb`, `agentnetwork_<version>_amd64.AppImage` (and arm64 builds).
- `.desktop`: `Name=AgentNetwork.live`, `Comment=Proof over Promises`, `Categories=Development;Security;`, `Icon=agentnetwork`, `StartupWMClass=agentnetwork`.
- AppImage: `linuxdeploy` + `appimagetool`, update info (`zsync`) pointing to the release asset.
- Sign the `.deb` with the project GPG key; publish `SHA256SUMS`.

## 4. Update channel

Tauri updater with a signed manifest (`latest.json`: version, notes, url, signature). Channel: `stable` and `beta`. Never auto-update without verifying the signature.

## 5. Tests

- Tauri smoke (WebDriver): launch → boot skip → open 5 views → create a task → toggle a gate → close/reopen → state persists.
- Deep link: `xdg-open agentnetwork://gateway` opens the view.
- Keyring: set → restart → get returns the same value; no plaintext in the profile dir (`grep -r anl_live_ ~/.local/share/live.agentnetwork.desktop` → nothing).
- `dpkg -i` on a clean Ubuntu 22.04 container → app launches headless (`--version`).

## 6. Acceptance commands

```
pnpm tauri build --bundles deb,appimage
dpkg-deb -I target/release/bundle/deb/*.deb | head
./target/release/bundle/appimage/*.AppImage --version
```
