# 05 · DESKTOP · MACOS — Tauri app (universal .dmg, notarised)

**Platform:** macOS 12+ (universal: arm64 + x86_64)
**Builds:** `apps/desktop` (shared Tauri project) — the macOS bundle, signing and notarisation.
**Acceptance:** `.dmg` installs; Gatekeeper accepts the notarised app; Keychain stores the API key; Touch ID gate optional.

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

Same Tauri v2 project as Linux; the macOS-specific half is the bundle, entitlements, Keychain and the menu bar.

```
apps/desktop/src-tauri/
  tauri.conf.json        macOS bundle: category Developer Tools, minimumSystemVersion 12.0,
                         entitlements, hardened runtime
  Entitlements.plist     network client, user-selected files (no full disk access)
  Info.plist             CFBundleURLTypes → agentnetwork://
```

## 2. macOS specifics

| Concern | Implementation |
|---|---|
| WebView | WKWebView (system) — no extra runtime to ship |
| Local store | SQLite at `~/Library/Application Support/live.agentnetwork.desktop/workspace.db` |
| Secrets | Keychain (`security` / `keyring` crate, `kSecAttrAccessibleAfterFirstUnlock`) — service `live.agentnetwork.desktop` |
| Deep link | `CFBundleURLTypes` scheme `agentnetwork`; single instance forwards the URL |
| Menu bar | native menu: App, File (Export/Import), View (Replay boot), Security (Verify chain), Window, Help |
| Tray | `NSStatusItem` with the same menu |
| Touch ID | optional: gate "reveal API key" behind `LAContext` when available |
| Notifications | `UNUserNotificationCenter` for incidents and chain breaks (ask permission) |

## 3. Signing and notarisation

1. `codesign --deep --force --options runtime --sign "Developer ID Application: <team>" AgentNetwork.app` (hardened runtime, entitlements from §1).
2. `xcrun notarytool submit AgentNetwork.dmg --keychain-profile anl-notary --wait`.
3. `xcrun stapler staple AgentNetwork.dmg`; verify `spctl -a -vv AgentNetwork.app`.
4. Universal binary: `rustup target add aarch64-apple-darwin x86_64-apple-darwin` → `tauri build --target universal-apple-darwin`.
5. Publish `AgentNetwork_<version>_universal.dmg`, `SHA256SUMS`, and the update manifest.

## 4. Update channel

Tauri updater, signature verified; `latest.json` hosted on the release endpoint. Minimum system version enforced in the manifest.

## 5. Tests

- Smoke: launch → skip boot → 5 views → create task → toggle gate → quit/reopen → state persists.
- Deep link: `open agentnetwork://gateway` → view opens.
- Keychain: set → restart → get returns the same; nothing in `~/Library/Application Support` contains `anl_live_`.
- Gatekeeper: `spctl -a -vv` on a fresh machine profile → accepted; notarisation ticket stapled.

## 6. Acceptance commands

```
pnpm tauri build --target universal-apple-darwin
codesign -dv --verbose=4 target/universal-apple-darwin/release/bundle/macos/AgentNetwork.app
spctl -a -vv target/universal-apple-darwin/release/bundle/dmg/*.dmg
```
