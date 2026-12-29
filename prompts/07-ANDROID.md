# 07 · ANDROID — Kotlin + Jetpack Compose app (screen-by-screen)

**Platform:** Android 8.0+ (API 26), target API 35
**Builds:** `apps/android` — Room store, WorkManager sync, biometric unlock, share target, notifications, **63 screens**.
**Acceptance:** Maestro flows green on an emulator + one physical device; signed AAB; no cleartext traffic; 44 px targets; Kotlin kernel passes the same vectors as `packages/kernel`.

```{note}
**Part of a 10-file prompt set** for **AgentNetwork.live — Live v2 Unified**.
Companion files: `00-MASTER.md` (index), `01-KERNEL.md` (the shared kernel you must port), `AgentNetwork-Live-v2-MASTER-BLUEPRINT-BUILD-PROMPT.md` (the full blueprint, §4 wire map, §5 data model, §7 view acceptance).
**Source of truth for behaviour:** the 63-view standalone `agentnetwork-live-v2.html`.
```

## 0. Shared contract (identical in every prompt)

**The product.** Offline-first, proof-carrying workspace: agents are registered, work is routed, verified and sealed into a hash-chained receipt ledger; a fail-closed security kernel constrains every tool call.
**The shape.** 21 nav sections · 63 views · 50 collections · 174 actions · 1 receipt chain · AEV6 design.

### Hard rules

1. **No mocks.** Empty state says "no records yet" — never an invented number.
2. **Fail closed.** Unknown agent/tool, expired capability, drifted artifact, quarantined context, revoked capability, missing approval → `DENY` with a reason, and the denial is recorded.
3. **Every state change writes a receipt.** The chain must verify after every write.
4. **Honest status.** Label anything not implemented: `NOT CONNECTED`, `SIMULATED`, `METADATA ONLY`, `REFERENCE FIXTURE`.
5. **Local-first.** Works with no server; syncs when one exists.
6. **No secret leakage.** Keys shown once, stored as SHA-256, never logged, never exported in plaintext.
7. **Determinism.** Canonical JSON (sorted keys) + SHA-256 everywhere.
8. **Accessibility.** WCAG 2.2 AA; 44 px touch targets; content descriptions; reduced-motion path for the boot sequence.

### AEV6 tokens → Compose

```kotlin
object Tokens {
    val bg = Color(0xFF050807); val sidebar = Color(0xFF060B09)
    val surface = Color.White.copy(alpha = .04f); val surface2 = Color.White.copy(alpha = .06f)
    val line = Color.White.copy(alpha = .08f);   val line2 = Color.White.copy(alpha = .16f)
    val ink = Color(0xFFFAFAFA); val muted = Color(0xFFA1A1AA); val dim = Color(0xFF71717A)
    val green = Color(0xFFB6FF2E); val cyan = Color(0xFF22D3EE)
    val amber = Color(0xFFFBBF24); val red = Color(0xFFF87171); val violet = Color(0xFFB78BFF)
    val radius = 16.dp
    val mono = FontFamily(Font(R.font.jetbrains_mono))   // bundled in res/font
    val sans = FontFamily(Font(R.font.space_grotesk))
}
```
Typography: section title 24 sp bold; panel title 11 sp mono uppercase, letter-spacing 0.2 em, lime; badge 10 sp mono, square with `[ ]`; body 13 sp; stat value 28 sp extrabold lime; code 12 sp mono.

### Receipt chain (identical on every platform)

```
record = { seq, prev, workspace, ts, type, data, hash, id, created }
hash   = sha256(canonical({seq, prev, workspace, ts, type, data}))
prev   = previous record's hash, "0"*64 for seq 0
verifyLedger(list, workspace, pin?) → {ok, count, head, reason?}
```

### The executable suites (must pass in Kotlin too)

| Suite | Checks |
|---|---|
| Qualification | 8 — SHA-256 empty vector, SHA-256 `"abc"`, empty ledger rejected, incomplete receipt rejected, malformed threshold rejected, capability mismatch denied, tampered receipt detected, valid receipt accepted |
| Gate cases (G6) | 14 — baseline ALLOW + 13 DENY mutations |
| Validation | 4 — receipt chain, orphan references, duplicate ids, workspace schema |

### Definition of Done (per screen)

- [ ] Renders from Room records, or an honest empty state.
- [ ] Every action calls the Kotlin kernel locally (offline) or the API (online); errors surface as snackbars.
- [ ] Writes append a receipt; `verifyLedger` stays `ok`.
- [ ] Works offline; syncs through WorkManager.
- [ ] Covered by a Compose UI test or Maestro flow; content descriptions on interactive elements.

---

## 1. Navigation shell

```
MainActivity
 └─ AppScaffold
     ├─ TopBar        brand "AgentNetwork.live", search field, status chips (storage · CHAIN · HEIGHT), clock, overflow (Replay boot, Diagnostics, Settings)
     ├─ NavHost       route = view key (same 63 keys as the web app, blueprint §14)
     ├─ BottomBar     HOME · WORK · SECURITY · BUGYTHON · MORE
     └─ SnackbarHost  every action result and error
```

- **Routes:** `home`, `network`, `agents`, `swarm`, `mynetwork`, `discover`, `router`, `engineering`, `missions`, `autoverify`, `tasks`, `verify`, `verifylab`, `proof`, `replay`, `assurance`, `pipeline`, `qualification`, `validation`, `compute`, `drift`, `chain`, `quarantine`, `revoke`, `skill`, `gateway`, `contracts`, `admission`, `engines`, `attack`, `defend`, `catalog`, `catalogentry`, `modules`, `bounty`, `hunt`, `git`, `blackboard`, `notebook`, `arena`, `context`, `vault`, `releases`, `incidents`, `findings`, `deploy`, `prs`, `prjobs`, `jobs`, `api`, `apikeys`, `apiconsole`, `audit`, `activity`, `settings`, `reference`, `rust`, `trace`, `bootdiag`, `sechunt`, `secgates`, `seccatalog`, `seclab`.
- **Section → tabs:** a `TabRow` under the TopBar when the section has more than one tab (same order as blueprint §4).
- **Deep links:** `agentnetwork://<route>` intent-filter on `MainActivity`; `NavController.handleDeepLink`.
- **Search:** top bar field opens a `SearchSheet` — modules + records (tasks, agents, receipts, packs, PRs, deployments, releases, incidents, bounties, hunt results).
- **Bottom bar mapping:** HOME → `home`; WORK → `engineering` (tabs missions, autoverify, tasks); SECURITY → `drift` (tabs … attack, defend, catalog); BUGYTHON → `bounty` (tabs hunt, git, blackboard, notebook, arena); MORE → a `ModalBottomSheet` listing the other 17 sections.

---

## 2. Screens (63) — one Compose screen per view

Notation: **Screen** = `@Composable fun <Name>Screen(vm: <Name>ViewModel)` · **State** = what the ViewModel exposes · **Actions** = `data-do` ids kept from the standalone · **Accept** = the test.

### 2.1 HOME (bottom nav 1)

| Screen | Route | State | Actions | Accept |
|---|---|---|---|---|
| `HomeScreen` | `home` | stats (agents active, tasks in flight, pass rate, sealed receipts, blocked, chain height, overdue), stage/risk bars, terminal lines (last 30), recent receipts (5) | `reference-run`, `home-verify`, `gateway`, `proof` | tiles equal Room counts; reference run returns ALLOW + DENY |

Layout: hero card (sphere image, eyebrow "UNIFIED CONTROL PLANE", headline, two buttons), 7 `StatTile`s in a 2-column grid, `AnalyticsPanel`s (stage bars, risk bars), `TerminalPanel` (monospace, auto-scroll), `RecentReceipts` list, `SecurityPosture` list (4 engines PASS/FAIL), `WorkspaceModules` grid.

### 2.2 NETWORK

| Screen | Route | State | Actions | Accept |
|---|---|---|---|---|
| `NetworkScreen` | `network` | connections, agents, tools | `connect` | adding a connection adds an edge + receipt |

### 2.3 AGENTS (tabs)

| Screen | Route | State | Actions | Accept |
|---|---|---|---|---|
| `AgentsScreen` | `agents` | agents list (trust, latency, load, caps, status) | `agent-add`, `agent-edit`, `agent-toggle` | suspended agent cannot be routed to |
| `SwarmScreen` | `swarm` | swarms, agents, jobs | `swarm-add`, `swarm-queue` | queueing creates one job per member; re-queue refused |
| `MyNetworkScreen` | `mynetwork` | connected templates, agents, connections | `template-connect` | trust < `settings.trust` flagged risky |

### 2.4 DISCOVER · ROUTER

| Screen | Route | State | Actions | Accept |
|---|---|---|---|---|
| `DiscoverScreen` | `discover` | templates (6) | `install`, `template-connect`, `template-publish` | install creates an agent from the template |
| `RouterScreen` | `router` | threads, messages, agents | `route`, `follow-up` | score formula; thread gets messages + proof hash when trust ≥ threshold |

### 2.5 WORK (bottom nav 2, tabs)

| Screen | Route | State | Actions | Accept |
|---|---|---|---|---|
| `WorkScreen` | `engineering` | tasks, repos | `task-add`, `task-check`, `task-seal`, `task-note` | seal refused without a fresh passing verification digest |
| `MissionsScreen` | `missions` | missions (stage 0–5) | `mission-add`, `mission-step` | each step writes a finding checkpoint + receipt |
| `AutoVerifyScreen` | `autoverify` | issue form, tasks | `autoverify`, `issue-task` | issue classified, task created at INTAKE |
| `TasksScreen` | `tasks` | tasks, filter stage/risk | `task-add`, `task-check`, `task-seal`, `task-note`, `pipeline-filter`, `pipeline-risk`, `dep-add`, `dep-remove` | filter counts match; circular dependency refused |

### 2.6 VERIFY

| Screen | Route | State | Actions | Accept |
|---|---|---|---|---|
| `VerifyScreen` | `verify` | selected task, checks, verdict | `verify-select`, `verify-select-form` | selecting a task shows checks + verdict |
| `VerifyLabScreen` | `verifylab` | selected task, 8-check suite result | `verify-select-form`, `task-check` | PASS count reported |

### 2.7 RECEIPTS

| Screen | Route | State | Actions | Accept |
|---|---|---|---|---|
| `ProofScreen` | `proof` | receipts list, verify result, checkpoint | `verify`, `export-proof`, `checkpoint`, `sign`, `signed-verify`, `proof-import` | `verify` → `{ok:true,count,head}`; tampered export rejected |
| `ReplayScreen` | `replay` | captures, replay result, branch studies | `replay`, `branch-study` | recompute changes no state; branch study idempotent by digest |

### 2.8 QUALIFICATION

| Screen | Route | State | Actions | Accept |
|---|---|---|---|---|
| `AssuranceScreen` | `assurance` | qualificationRuns (defense) | `assurance-run`, `g6-qual`, `g6-export` | run retained with digest |
| `PipelineScreen` | `pipeline` | tasks by stage | `task-check` | stage progression visible per task |
| `QualificationScreen` | `qualification` | qualificationRuns (combined) | `g6-qual`, `g6-export`, `g6-lineage` | 8 checks, digest recomputes |
| `ValidationScreen` | `validation` | validation runs | `g6-validate` | 4 checks |
| `ComputeScreen` | `compute` | experiments | `experiment-run`, `dataset-run`, `query-run` | benchmark returns a measured time |

### 2.9 SECURITY (bottom nav 3, 12 tabs)

| Screen | Route | State | Actions | Accept |
|---|---|---|---|---|
| `DriftScreen` | `drift` | tools (approved vs observed digest) | `drift-sim`, `drift-approve`, `tool-inspect` | simulated drift → failed pill; approve re-pins |
| `ChainScreen` | `chain` | chainRules | `chain-rule`, `chain-evaluate`, `rule-toggle` | matching sequence → DENY with rule name |
| `QuarantineScreen` | `quarantine` | contexts | `context-toggle`, `context-valid` | quarantined context → policy DENY |
| `RevokeScreen` | `revoke` | revocations, caps | `revoke`, `revoke-lift` | revoked capability denied at the gateway |
| `SkillScreen` | `skill` | skills | `skill-add`, `skill-lock`, `skill-validate` | unlocked/unvalidated skill denied |
| `GatewayScreen` | `gateway` | tools, caps, contracts, last decision | `gateway`, `gateway-preview` | preview never executes; execute writes receipt + replay |
| `ContractsScreen` | `contracts` | contracts, caps | `contract-add`, `contract-toggle`, `cap-add`, `cap-toggle` | binding enforced in `policy` |
| `AdmissionScreen` | `admission` | approvals | `approval-add`, `approval-accept`, `approval-reject` | `note` requires an accepted approval |
| `EnginesScreen` | `engines` | 4 engine checks | `g6-defend` | each reports PASS/FAIL from real data |
| `AttackScreen` | `attack` | 14 gate cases | `g6-defend` | every case returns the expected decision |
| `DefendScreen` | `defend` | gate coverage table | `g6-defend` | coverage derived from the last run |
| `CatalogScreen` | `catalog` | 60 catalog entries + review state | `catalog-review`, `catalog-filter` | review cycle persists; filter works |

### 2.10 BUGYTHON (bottom nav 4, 6 tabs)

| Screen | Route | State | Actions | Accept |
|---|---|---|---|---|
| `BountyScreen` | `bounty` | bounties, huntResults | `bounty-add`, `bounty-stage` | OPEN→TRIAGE→PATCHING→VERIFIED→CLOSED with evidence gates |
| `HuntScreen` | `hunt` | huntResults | `hunt-run`, `hunt-triage`, `hunt-export` | scope required; result carries evidence hash |
| `GitScreen` | `git` | repos, files, commits | `repo-add`, `file-save`, `file-diff`, `commit`, `git-object-inspect`, `git-proof-export`, `git-proof-verify` | blob/tree/commit hashes use Git object rules |
| `BlackboardScreen` | `blackboard` | boards, cards, regions, contributions | `board-add`, `card-add`, `card-step`, `card-comment`, `board-region`, `board-contribute`, `board-review` | cards move across 4 columns; contributions carry a content digest |
| `NotebookScreen` | `notebook` | cells | `cell-add`, `cell-run`, `cell-save` | only arithmetic/sha256/markdown/text; no eval |
| `ArenaScreen` | `arena` | arenaSubs | `arena-submit` | score recorded, digest stable |

### 2.11 MEMORY · RELEASES · INCIDENTS · DEPLOY · PULL REQUESTS · JOBS

| Screen | Route | State | Actions | Accept |
|---|---|---|---|---|
| `ContextScreen` | `context` | packs | `pack-add`, `pack-check` | pack hash matches content |
| `VaultScreen` | `vault` | contexts | `context-add`, `context-toggle`, `context-valid`, `context-screen` | quarantined contexts fail policy |
| `ReleasesScreen` | `releases` | releases, tasks | `release-add`, `release-seal` | seal requires a sealed task |
| `IncidentsScreen` | `incidents` | incidents | `incident-add`, `incident-toggle` | toggle open↔resolved; badge follows |
| `FindingsScreen` | `findings` | findings | `finding-add`, `finding-filter`, `finding-toggle` | open→triaged→resolved |
| `DeployScreen` | `deploy` | deployments | `deploy-add`, `deploy-cancel` | deploy only from a sealed release |
| `PrsScreen` | `prs` | prs | `pr-add`, `pr-review`, `pr-close` | merge refused without review |
| `PrJobsScreen` | `prjobs` | prs, jobs | `pr-review`, `job-run`, `job-cancel` | counts match |
| `JobsScreen` | `jobs` | jobs, schedules | `job-run`, `job-cancel`, `job-retry`, `schedule-add`, `schedule-run` | status transitions recorded as receipts |

### 2.12 API / MCP · AUDIT · SETTINGS

| Screen | Route | State | Actions | Accept |
|---|---|---|---|---|
| `ApiScreen` | `api` | keys, tools | `key-add`, `key-revoke` | key shown once; hash stored |
| `ApiKeysScreen` | `apikeys` | keys | `key-add`, `key-revoke` | usage counter increments |
| `ApiConsoleScreen` | `apiconsole` | tools, caps, last call | `console-select`, `gateway` | call returns ALLOW/DENY + receipt |
| `AuditScreen` | `audit` | events | `export-events` | export includes every event |
| `ActivityScreen` | `activity` | events, filter | `activity-filter` | filter by type returns matching events |
| `SettingsScreen` | `settings` | settings, snapshots | `export`, `import`, `reset`, `snapshot`, `export-inventory`, `export-audit` | import validates first; reset confirms |
| `ReferenceScreen` | `reference` | 1 750 inventory rows, search | `reference-search`, `export-inventory`, `export-audit` | search returns matching rows |
| `RustScreen` | `rust` | — | — | honest `NOT CONNECTED` state |
| `TraceScreen` | `trace` | merge sources, lineage | `trace-select`, `trace-verify`, `trace-tamper`, `trace-export` | checksums verify; tamper detected |
| `BootDiagScreen` | `bootdiag` | version, persistence mode, chain verify, local checks | — | shows the same values as the web |

### 2.13 SECURITY NET (4 screens, AgentSec Hacker Green)

| Screen | Route | State | Actions | Accept |
|---|---|---|---|---|
| `SecHuntScreen` | `sechunt` | 6 hunters (power/stealth/ASI), 4 targets, 10 ASI cases, open bounties | `hunt` | RUN HUNT files a bounty on the shared board + `security.hunt` receipt |
| `SecGatesScreen` | `secgates` | gates D1–D7, pinned tools | `gate-toggle`, `gate-scan` | toggle persists; scan seals a receipt with pinned count |
| `SecCatalogScreen` | `seccatalog` | 60 entries | `catalog-cycle` | cycle through 5 states, persisted |
| `SecLabScreen` | `seclab` | notebook cells | `lab-add`, `lab-run`, `lab-remove`, `lab-export`, `lab-cell-save` | run is a simulated kernel; export is valid nbformat 4 |

### 2.14 Entry & registry screens (opened by action, not by tab)

| Screen | Route | State | Actions | Accept |
|---|---|---|---|---|
| `CatalogEntryScreen` | `catalogentry` | one catalog entry + its review | `entry-open`, `entry-config`, `entry-evidence`, `entry-task`, `entry-task-toggle`, `entry-task-remove` | opens from catalog/modules; state persists |
| `ModulesScreen` | `modules` | 60 modules | `module-open`, `module-toggle` | 60 entries; module-open routes to its entry |

---

## 3. Screen templates (reuse these, do not restyle per screen)

- `AppScaffold(topBar, tabs, content)` — TopBar + optional `ScrollableTabRow` + content.
- `Panel(title, actions = null, content)` — 16 dp radius, hairline border, uppercase lime mono title.
- `Badge(text, tone)` — square `[TEXT]`, tones `good|bad|warn|info`.
- `StatTile(label, value, note)` — label 10 sp tracking, value 28 sp lime.
- `ActionRow(actions: List<Action>)` — `FlowRow` of `Btn`s, each carrying its `data-do` id.
- `RecordCard(title, status, body, actions)` — the `kv` of the web app.
- `EmptyState(text)`, `Notice(text, tone)`, `CodeBlock(text)`, `KeyValueTable(rows)`.
- Every screen: `LaunchedEffect(viewKey) { vm.load() }` → `uiState: Loading | Empty | Content | Error(message)`.

## 4. Data layer

```
data/db/AppDatabase.kt      Room, version 1, 50 entities + ReceiptEntity (append-only, no update/delete DAO)
data/db/AgentDao.kt …        one DAO per collection group; insert = @Insert(onConflict = ABORT)
data/kernel/Canonical.kt     canonical JSON (sorted keys)
data/kernel/Sha256.kt        pure-Kotlin SHA-256 (same vectors as the TS kernel)
data/kernel/Receipts.kt      receipt(), verifyLedger(), checkpointOf()
data/kernel/Policy.kt        policy(s, q), execute(s, q)   — port of 01-KERNEL.md §2.4
data/kernel/Suites.kt        qualificationSuite(), gateCases(), validationChecks(), referenceRun()
data/sync/SyncWorker.kt      WorkManager, NetworkType.CONNECTED, push journal → pull since
data/sync/ApiClient.kt       Retrofit + OkHttp + Kotlinx Serialization; base URL from Settings
```

- **Write protocol:** copy-on-write in a Room transaction: validate → mutate → append receipt → bump `revision` → commit. A failed validation rolls the transaction back and shows a snackbar.
- **Conflict guard:** before writing, compare the stored `revision` with the in-memory one; mismatch → "workspace changed — reload".
- **Secrets:** `EncryptedSharedPreferences` (Android Keystore) for the API key; `android:allowBackup="false"`.
- **Sync:** receipts merge by `seq`; records last-writer-wins by `revision`; losers logged in `audit_events`.

## 5. Android platform specifics

| Concern | Implementation |
|---|---|
| Boot sequence | `BootSequence` composable on first launch per session (`DataStore` flag `boot.seen`): progress bar, module-registry reveal, countdown, `SKIP BOOT` (tap or back). `Replay boot` in the top-bar overflow. `prefers-reduced-motion` → 1.5 s variant. |
| Deep links | `agentnetwork://<route>` intent-filter on `MainActivity`; also handles `agentnetwork://gateway` etc. |
| Share target | share text → prefilled "new finding" or "new task" sheet. |
| Notifications | channel `alerts` (high) for new incidents and a broken chain; `WorkManager` periodic `receipts.verify` check. |
| Biometric unlock | `BiometricPrompt` gates the API key reveal and the SECURITY section when enabled in Settings. |
| Network | `network_security_config.xml` — cleartext disabled; only the configured API host. |
| Fonts | Space Grotesk + JetBrains Mono in `res/font`. |
| Orientation / foldables | `WindowSizeClass`: compact → 1 column; medium/expanded → 2-column grids for stats and cards. |
| Accessibility | 44 dp minimum touch target, `contentDescription` on every icon button, TalkBack labels on tabs, `LiveRegion` for snackbars. |
| Performance | Baseline profile; Room queries on `Dispatchers.IO`; Compose `LazyColumn` keys = record ids; startup ≤ 1.5 s cold. |

## 6. Tests

- **Unit (JUnit):** Kotlin kernel passes the same vectors — SHA-256 empty/`abc`, receipt chain append/verify/tamper, 8 qualification checks, 14 gate cases, 4 validation checks, `safeMath` limits.
- **Room:** 50 tables round-trip; a receipt cannot be updated or deleted (no DAO methods); revision guard refuses a stale write.
- **Compose UI:** one test per screen group — renders content or empty state; the primary action fires its `data-do` and shows a snackbar.
- **Maestro flows** (`/maestro`):
  - `boot-skip.yaml` — launch → skip boot → home visible.
  - `navigate-5.yaml` — bottom nav to WORK, SECURITY, BUGYTHON, MORE → each screen title visible.
  - `task-create-verify-seal.yaml` — create task → run verification → seal → chain height +1.
  - `gate-toggle.yaml` — SECURITY → Defend → toggle D1 → toast.
  - `hunt-bounty.yaml` — SECURITY NET → Attack → RUN HUNT → BOUNTY BOARD shows the new bounty.
  - `persistence.yaml` — create a task → kill app → relaunch → task still there.
  - `share-target.yaml` — share text → finding created.
  - `offline.yaml` — airplane mode → create task → back online → sync pushes.
- **Accessibility:** TalkBack pass on the 5 main screens; 44 dp targets; no contrast failure in the AEV6 palette.

## 7. Build and release

- Gradle Kotlin DSL; `minSdk 26`, `targetSdk 35`, `compileSdk 35`; `versionName` = product version.
- Signing: upload key in CI secrets → **signed AAB** → Play internal → closed → production.
- F-Droid flavour: no proprietary dependencies, reproducible build, fastlane metadata.
- R8 rules for the serialized models; baseline profile module.

## 8. Acceptance commands

```
./gradlew :app:testDebugUnitTest        # kernel vectors + Room + Compose UI tests
./gradlew :app:assembleRelease bundleRelease
maestro test .maestro/                  # all flows
./gradlew :app:lintRelease              # no errors, cleartext check
```
