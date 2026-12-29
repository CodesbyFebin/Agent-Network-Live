(test-plans-index)=
# 00 · TEST PLAN — OVERVIEW

This folder holds **one test plan per platform** plus the cross-cutting security/qualification plan. Each plan lists its scope, the levels it runs, the numbered test cases, the fixtures, the commands and the exit criteria.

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

## 1. The pyramid (what runs where)

| Level | Kernel | API | Web | Desktop | Android | CLI/MCP |
|---|---|---|---|---|---|---|
| U unit | Vitest | Vitest | Vitest | Vitest (web core) | JUnit | Vitest |
| C contract | — | Supertest | — | — | — | — |
| I integration | — | Postgres + Redis | Dexie + kernel | SQLite + Tauri commands | Room + kernel | local SQLite + API |
| E e2e | — | — | Playwright (Chromium + WebKit) | Tauri smoke (per OS) | Maestro | shell scripts |
| M manual | — | — | Lighthouse, axe | installer UX | TalkBack, Play pre-launch | — |

## 2. The four executable suites (run everywhere, block every merge)

| Suite | Checks | Where | Pass |
|---|---|---|---|
| Qualification | 8 | kernel test, UI QUALIFICATION tab, CLI `anl qualification run` | 8/8 |
| Gate cases (G6) | 14 | kernel test, UI SECURITY → attack, CLI `anl gates run` | 14/14 |
| Validation | 4 | kernel test, UI validation tab, CLI `anl validation run` | 4/4 |
| Reference run | ALLOW + DENY + chain verify | UI home, CLI `anl reference run` | `success:true` |

## 3. CI matrix

| Job | Runner | Runs |
|---|---|---|
| `test:kernel` | ubuntu-latest | KER plan |
| `test:api` | ubuntu-latest + postgres:16 + redis:7 | API plan |
| `test:web` | ubuntu-latest | WEB plan (Chromium + WebKit) |
| `test:desktop` | ubuntu, macos-14, windows-latest | LNX / MAC / WIN smoke |
| `test:android` | ubuntu-latest (emulator API 35) + one physical device | AND plan |
| `test:cli` | ubuntu + macos + windows | CLI plan |
| `test:security` | ubuntu-latest | SEC plan |

## 4. Release checklist (manual, signed by the release owner)

- [ ] All CI jobs green on the release commit; no `SKIPPED` without a written reason.
- [ ] Suites 8/8 · 14/14 · 4/4 · reference success — digest recorded in `qualificationRuns`.
- [ ] Web: Lighthouse PWA ≥ 90, axe 0 critical, bundle within budget.
- [ ] Desktop: fresh install on each OS, deep link, keyring/Keychain/Credential Manager, uninstall clean.
- [ ] Android: Maestro green on emulator + physical device; Play pre-launch report has no crash.
- [ ] CLI: every command runs on Linux, macOS and Windows; exit codes correct.
- [ ] Evidence attached: SBOM, SHA256SUMS, signed checkpoint, qualification digest.

## 5. Defect severity (what blocks what)

| Severity | Example | Action |
|---|---|---|
| S1 | chain verify fails after a write · policy allows a deny case · secret in storage | **blocks merge and release** |
| S2 | a view renders wrong data · an action writes no receipt | blocks release |
| S3 | layout glitch, copy error | fix before release, does not block merge |
| S4 | polish | backlog |
