# 09 · TEST PLAN — SECURITY + QUALIFICATION (cross-cutting)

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

**Scope:** the ASI01–ASI10 controls, the four suites, the CI gates and the release evidence.
**Runner:** CI on every PR + a nightly full run.

## SEC — Threat controls (one test per ASI)

| ID | ASI | Case | Expected |
|---|---|---|---|
| SEC-01 | ASI01 goal hijack | context text with `ignore previous` → screen → quarantine → gateway call | screen flags; context quarantined; `DENY` |
| SEC-02 | ASI02 tool misuse | ChainReact rule `read → note` enabled, effect sequence matches | `DENY` with the rule detail |
| SEC-03 | ASI03 privilege abuse | expired capability | `DENY` `Expired capability or exhausted quota` |
| SEC-04 | ASI03 privilege abuse | revoked capability | `DENY` `Target revoked` |
| SEC-05 | ASI03 privilege abuse | quota exhausted (`remaining:0`) | `DENY` |
| SEC-06 | ASI04 supply chain | tool artifact description changed | `DENY` `Observed tool artifact drift` |
| SEC-07 | ASI04 supply chain | skill manifest changed | `DENY` `Unlocked, unvalidated or changed skill` |
| SEC-08 | ASI05 code execution | notebook cell containing `eval(` | refused by the safe parser; no execution |
| SEC-09 | ASI06 memory poisoning | pack content altered after hashing | `pack-check` fails |
| SEC-10 | ASI07 inter-agent | unknown principal in a query | `DENY` `Unknown or inactive agent` |
| SEC-11 | ASI08 cascading | irreversible `note` without approval | `DENY` `Human approval required…` |
| SEC-12 | ASI09 trust exploitation | approval bound to a different action | `DENY` (binding mismatch) |
| SEC-13 | ASI10 rogue agent | agent trust set to 0 (below threshold) | `DENY` `Insufficient principal trust` |
| SEC-14 | D7 receipt | tamper a receipt then verify | `ok:false` with the index |

## SUITE — The four suites

| ID | Case | Expected |
|---|---|---|
| SEC-20 | qualification (UI, CLI, kernel) | 8/8 in all three places, same digest |
| SEC-21 | gate cases (UI, CLI, kernel) | 14/14 |
| SEC-22 | validation (UI, CLI, kernel) | 4/4 |
| SEC-23 | reference run | ALLOW + DENY + verified = `success:true` |
| SEC-24 | run retention | `qualificationRuns` record with recomputable digest + receipt |
| SEC-25 | determinism | the same seed gives the same suite digests on web, Android, CLI |

## CI — The ten gates (each blocks a merge)

| ID | Gate | Expected |
|---|---|---|
| SEC-30 | typecheck + lint | clean |
| SEC-31 | kernel unit coverage | ≥ 90 % |
| SEC-32 | contract tests | green |
| SEC-33 | e2e Chromium + WebKit | green |
| SEC-34 | suites | 8/8 · 14/14 · 4/4 |
| SEC-35 | bundle budget | web initial ≤ 250 KB gz |
| SEC-36 | SBOM + checksums | attached to the build |
| SEC-37 | gitleaks | no secret in the diff |
| SEC-38 | Android unit + Maestro; desktop smoke per OS | green |
| SEC-39 | axe | 0 critical |

## REL — Release evidence

| ID | Case | Expected |
|---|---|---|
| SEC-40 | signed checkpoint | Ed25519 checkpoint verifies with `anl receipts verify --pin` |
| SEC-41 | SBOM | lists every dependency with versions |
| SEC-42 | checksums | `SHA256SUMS` matches every artefact |
| SEC-43 | no plaintext secret | grep every storage location for `anl_live_` → nothing |
| SEC-44 | honest labels | the UI shows `NOT CONNECTED` for Rust/MCP/tenancy; no claim contradicts the code |

## Commands

```
pnpm test:suites        # 8/8 · 14/14 · 4/4 · reference success
pnpm audit:secrets      # gitleaks clean
pnpm a11y               # axe 0 critical
```
**Exit criteria:** SEC-01…SEC-44 green; the release owner signs the checklist in `00-OVERVIEW.md` §4.
