# 07 · TEST PLAN — ANDROID (`apps/android`)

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

**Scope:** Kotlin + Compose app — 63 screens, Room, WorkManager sync, biometrics, share target, notifications.
**Runner:** JUnit + Robolectric (unit), Compose UI tests, Maestro on an API 35 emulator **and** one physical device.

## U — Unit (JUnit)

| ID | Case | Expected |
|---|---|---|
| AND-01 | Kotlin SHA-256 vectors | empty + `abc` match the TS kernel |
| AND-02 | canonical JSON | sorted keys, rejects non-plain |
| AND-03 | receipt chain append/verify | same as KER-07…KER-14 |
| AND-04 | qualification suite | 8/8 |
| AND-05 | gate cases | 14/14 |
| AND-06 | validation checks | 4/4 |
| AND-07 | safeMath | values + refusals |
| AND-08 | screenContext / chain rule | flags + match |

## I — Integration (Room)

| ID | Case | Expected |
|---|---|---|
| AND-10 | 50 tables round-trip | insert → read → equal |
| AND-11 | receipts append-only | no update/delete DAO exists (compile-time) |
| AND-12 | revision guard | stale write refused with message |
| AND-13 | write = validate → mutate → receipt | invalid state rolls back, no receipt |
| AND-14 | sync push/pull | two devices converge; loser logged |
| AND-15 | secret storage | API key in EncryptedSharedPreferences; `allowBackup=false` |

## C — Compose UI (one test per screen group)

| ID | Case | Expected |
|---|---|---|
| AND-20 | HOME | 7 stat tiles equal Room counts; reference run shows ALLOW + DENY |
| AND-21 | WORK tabs | 4 tabs render; task create → verify → seal advances the stage |
| AND-22 | SECURITY tabs | 12 tabs render; gate toggle persists |
| AND-23 | BUGYTHON tabs | 6 tabs; hunt files a bounty visible on the board |
| AND-24 | MORE sheet | lists the remaining 17 sections; each opens |
| AND-25 | empty states | a fresh workspace shows honest empty states, no fake numbers |
| AND-26 | error snackbar | an invalid action shows the kernel message |

## E — Maestro flows (`/maestro`)

| ID | Flow | Steps | Expected |
|---|---|---|---|
| AND-30 | `boot-skip.yaml` | launch → SKIP BOOT | home visible |
| AND-31 | `navigate-5.yaml` | bottom nav HOME→WORK→SECURITY→BUGYTHON→MORE | each title visible |
| AND-32 | `task-cycle.yaml` | create task → verify → seal | chain height +1 |
| AND-33 | `gate-toggle.yaml` | SECURITY → Defend → D1 | toast `D1 OFF` |
| AND-34 | `hunt-bounty.yaml` | SECURITY NET → Attack → RUN HUNT → Bounty board | bounty listed |
| AND-35 | `persistence.yaml` | create task → kill app → relaunch | task present |
| AND-36 | `share-target.yaml` | share text from another app | finding form prefilled |
| AND-37 | `offline-sync.yaml` | airplane mode → create task → online | task pushed |
| AND-38 | `deep-link.yaml` | `adb shell am start -a android.intent.action.VIEW -d "agentnetwork://gateway"` | gateway opens |
| AND-39 | `biometric-gate.yaml` | enable gate → reveal key | prompt appears; cancel hides the key |

## A — Accessibility

| ID | Case | Expected |
|---|---|---|
| AND-40 | touch targets | ≥ 44 dp on every action |
| AND-41 | TalkBack | 5 main screens navigable; labels present |
| AND-42 | font scale 200 % | no clipping on stat tiles |

## R — Release

| ID | Case | Expected |
|---|---|---|
| AND-50 | signed AAB | `bundletool validate` ok; Play pre-launch has no crash |
| AND-51 | cleartext | `network_security_config` blocks http; lint no `usesCleartextTraffic` |
| AND-52 | F-Droid flavour | builds from source with no proprietary deps |
| AND-53 | startup | cold start ≤ 1.5 s on a mid-range device |

## Commands

```
./gradlew :app:testDebugUnitTest
./gradlew :app:assembleRelease bundleRelease
maestro test .maestro/
./gradlew :app:lintRelease
```
**Exit criteria:** AND-01…AND-53 green on the emulator and one physical device.
