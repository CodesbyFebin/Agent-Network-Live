# 03 · TEST PLAN — WEB PWA (`apps/web`)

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

**Scope:** 21 sections, 63 views, boot sequence, palette, offline store, PWA, accessibility.
**Runner:** Vitest (unit), Playwright (e2e, Chromium + WebKit), axe-core, Lighthouse.

## U — Unit

| ID | Case | Expected |
|---|---|---|
| WEB-01 | router parses `#/<view>` | unknown → not-found view |
| WEB-02 | palette filters 63 views | query `drift` → DriftGuard + Defend; `Enter` navigates |
| WEB-03 | store write protocol | stale revision → refused with message |
| WEB-04 | receipt append in Dexie | chain verifies after 10 writes |
| WEB-05 | boot flag | second load in the same session skips boot |

## E — E2E (Playwright)

| ID | Case | Steps | Expected |
|---|---|---|---|
| WEB-10 | boot | first load | boot overlay visible; SKIP BOOT (or Esc) closes it; home renders |
| WEB-11 | all 63 views | loop over blueprint §14 routes | each: heading visible, no console error, no uncaught exception |
| WEB-12 | section tabs | open SECURITY | 12 tabs; clicking each changes the view |
| WEB-13 | task cycle | WORK → create task → run verification → seal | stage advances; chain height +1 |
| WEB-14 | seal guard | try to seal without a fresh verification | toast explains refusal |
| WEB-15 | gateway allow/deny | LIVE GATEWAY → hash call | ALLOW + output sha256; drift a tool → DENY |
| WEB-16 | hunt → bounty | SECURITY NET → Attack → RUN HUNT | bounty appears in BUGYTHON → Bounty board |
| WEB-17 | gate toggle | Defend → D1 | toast `D1 OFF`; state persists after reload |
| WEB-18 | catalog | Catalog → cycle | status moves not-started → in-progress |
| WEB-19 | lab | HuntStrong → RUN cell → export | output shown; `.ipynb` downloads and parses (nbformat 4) |
| WEB-20 | qualification | QUALIFICATION SUITE → run | `8/8 passed`; run stored |
| WEB-21 | export/import | Settings → export → import | digest identical |
| WEB-22 | reload persistence | reload after a write | state and chain survive |
| WEB-23 | offline | go offline → create task → reload | still works from IndexedDB; no network error |
| WEB-24 | deep link | open `#/gateway` directly | gateway view renders |
| WEB-25 | global search | type `receipt` | dropdown lists modules + records |
| WEB-26 | palette keyboard | `Ctrl/⌘+K`, arrows, Enter, Esc | navigates; closes |
| WEB-27 | replay | RECEIPTS → ReplayX → recompute | result shown; no state changed |
| WEB-28 | trace tamper | MERGE TRACE → tamper → verify | tamper detected |

## A — Accessibility

| ID | Case | Expected |
|---|---|---|
| WEB-40 | axe on every view | 0 critical, 0 serious |
| WEB-41 | keyboard only | every action reachable; focus visible |
| WEB-42 | `aria-current` | active nav item marked |
| WEB-43 | reduced motion | boot overlay shortens, no animation |

## P — PWA

| ID | Case | Expected |
|---|---|---|
| WEB-50 | manifest | name, `display:standalone`, icons 192/512, theme `#050807` |
| WEB-51 | service worker | app shell precached; offline reload works |
| WEB-52 | Lighthouse | PWA ≥ 90, performance ≥ 85 |
| WEB-53 | bundle | initial ≤ 250 KB gz |
| WEB-54 | CSP | no `unsafe-eval`; no external requests on load |

## Commands

```
pnpm --filter web test && pnpm --filter web e2e
pnpm --filter web build && du -sh dist
npx lighthouse http://localhost:4173 --only-categories=pwa,performance
```
**Exit criteria:** WEB-10…WEB-54 green; zero console errors across the 63-view sweep.
