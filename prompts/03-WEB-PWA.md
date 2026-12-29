# 03 · WEB — the 63-view PWA

**Platform:** Web (React 18 + Vite + TypeScript strict, PWA)
**Builds:** `apps/web` — all 21 sections, all 63 views, the boot sequence, the palette, the offline store.
**Acceptance:** Playwright e2e green on Chromium + WebKit; Lighthouse PWA pass; axe 0 critical.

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

```
apps/web/src/
  app/router.ts          hash routes — one per view key (blueprint §14)
  app/shell.tsx          top bar (brand, tagline, global search, status chips, clock, INCIDENTS, ALERTS, REPLAY BOOT)
  app/boot.tsx           the boot sequence (countdown, module-registry reveal, SKIP BOOT, once per session, replay from the header)
  app/palette.tsx        ⌘/Ctrl+K command palette over all 63 views + record search
  views/<key>.tsx        one file per view (63)
  store/db.ts            Dexie schema mirroring the 50 collections
  store/kernel.ts        import packages/kernel (the same file the API uses)
  store/sync.ts          offline queue + push/pull
  design/tokens.css      AEV6 tokens (copy from the shared contract)
  design/ui.tsx          Panel, Badge, Btn, Stat, Table, Toast, Dialog, Empty
```

## 2. The 21 sections and their tabs (exact order)

HOME `home` · NETWORK `network` · AGENTS `agents|swarm|mynetwork` · DISCOVER `discover` · ROUTER `router` · WORK `engineering|missions|autoverify|tasks` · VERIFY `verify|verifylab` · RECEIPTS `proof|replay` · QUALIFICATION `assurance|pipeline|qualification|validation|compute` · SECURITY `drift|chain|quarantine|revoke|skill|gateway|contracts|admission|engines|attack|defend|catalog` · BUGYTHON `bounty|hunt|git|blackboard|notebook|arena` · MEMORY `context|vault` · RELEASES `releases` · INCIDENTS `incidents|findings` · DEPLOY `deploy` · PULL REQUESTS `prs|prjobs` · JOBS QUEUE `jobs` · API / MCP `api|apikeys|apiconsole` · AUDIT LOG `audit|activity` · SETTINGS `settings|reference|rust|trace` · SECURITY NET `sechunt|secgates|seccatalog|seclab`.
Plus `catalogentry`, `modules`, `bootdiag` reached by action/route.
The section header shows the section name, the tab strip (`aria-current`), the view title and its one-line subtitle (blueprint §4).

## 3. Behaviour per view

Port every row of blueprint §7 (purpose · data · actions · acceptance). The action names are the `data-do` ids in the standalone — keep them (`task-check`, `gate-toggle`, `hunt`, `catalog-cycle`, `lab-run`, `g6-qual`, …). Forms use `data-action` and the 41 submit actions.

## 4. Shell behaviour

- **Boot sequence** on first load per session (`sessionStorage` flag `agentnetwork.live.boot.seen.v1`): progress, module registry reveal, countdown, `SKIP BOOT` (Esc). `prefers-reduced-motion` → 1.5 s variant. `⟲ REPLAY BOOT` in the header restarts it.
- **Global search**: ≥ 2 chars → dropdown of matching modules and records (tasks, agents, receipts, packs, PRs, deployments, releases, incidents, bounties, hunt results).
- **Status chips**: storage mode (`LOCAL · OFFLINE` / `MEMORY · OFFLINE`), `JOBS n QUEUED · CHAIN INTACT|INVALID · HEIGHT n`, clock, `INCIDENTS n`, `ALERTS n`.
- **Toasts** for every action result and error; dialogs for edit forms.
- **Deep links**: `#/<view>`; `hashchange` re-renders; unknown route → honest not-found.

## 5. Offline, PWA, CSP

- Dexie/IndexedDB store with the same 50 collections; `localStorage` only for the boot flag.
- Service worker precaches the app shell + fonts (Space Grotesk, JetBrains Mono as woff2 data URIs or `/fonts/*.woff2`); background sync flushes the queue.
- `manifest.webmanifest`: name, `display: standalone`, theme `#050807`, icons 192/512.
- CSP: `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self' https://api.agentnetwork.live`.
- Budget: initial ≤ 250 KB gz; one chunk per nav section.

## 6. Accessibility

Skip link; visible focus (`2px solid var(--cyan)`); `aria-current` on the active nav item; `role="tablist"` on tab strips; labels on every input; toasts `role="status"`; dialogs `aria-modal`; keyboard map: `⌘/Ctrl+K` palette, `Esc` closes, arrows navigate the palette.

## 7. Tests

- **Playwright**: boot → skip → visit all 63 views (no console error, non-empty heading) → hunt files a bounty → task check → seal → verify chain → export/import round-trip → reload keeps state → offline reload works.
- **axe-core** on every view (0 critical).
- **Unit** (Vitest): router, palette filter, store write protocol (revision guard), receipt append.

## 8. Acceptance commands

```
pnpm --filter web dev
pnpm --filter web test && pnpm --filter web e2e
pnpm --filter web build && du -sh dist   # budget check
```
