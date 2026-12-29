# 01 · TEST PLAN — KERNEL (`packages/kernel`)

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

**Scope:** canonical JSON, SHA-256, digest, receipt/verifyLedger, state validation, policy/execute, safeMath, security helpers, the four suites.
**Runner:** Vitest (or `node --test` on the skeleton). **Target:** coverage ≥ 90 % on `src/*` except `fixtures.ts`.

## U — Unit

| ID | Case | Steps | Expected |
|---|---|---|---|
| KER-01 | canonical sorts keys | `canonical({b:1,a:[true,null,'x']})` | `{"a":[true,null,"x"],"b":1}` |
| KER-02 | canonical rejects non-plain | `canonical(undefined)`, `canonical(new Map())` | throws `Unsupported canonical type` |
| KER-03 | SHA-256 empty vector | `hash('')` | `e3b0c442…b855` |
| KER-04 | SHA-256 "abc" vector | `hash('abc')` | `ba7816bf…15ad` |
| KER-05 | SHA-256 vs Node crypto | random 1 MB string | identical hex |
| KER-06 | digest is canonical | `digest({b:1,a:2}) === digest({a:2,b:1})` | true |
| KER-07 | receipt links | append 3 receipts | `r2.prev === r1.hash`, `seq` 0,1,2 |
| KER-08 | verifyLedger ok | verify the seed chain | `{ok:true,count,head}` |
| KER-09 | empty ledger | `verifyLedger([], ws)` | `{ok:false,reason:'Empty ledger'}` |
| KER-10 | tamper data | flip `data` on receipt 0 | `ok:false`, `Digest mismatch at 0` |
| KER-11 | break prev link | set `r2.prev='0'*64` | `ok:false`, linkage message |
| KER-12 | seq gap | delete receipt 1 | `ok:false` |
| KER-13 | wrong workspace | verify against another id | `ok:false` |
| KER-14 | checkpoint pin | verify with `checkpointOf(s)` | ok; mutate pin.head → `ok:false` |
| KER-15 | validateState seed | `validateState(seed())` | true |
| KER-16 | duplicate id | push a copy of an agent | throws `Invalid/duplicate` |
| KER-17 | bad card column | set `column:'X'` | throws `Invalid card` |
| KER-18 | bad cell type | `type:'eval'` | throws `Invalid cell` |
| KER-19 | bad qualification digest | change `results` | throws `Invalid qualification run digest` |
| KER-20 | bad review status | `status:'done'` | throws |
| KER-21 | policy baseline | seed + hash cap | `ok:true` |
| KER-22 | policy deny matrix | the 13 mutations of the gate cases | each `ok:false` with its reason string |
| KER-23 | execute ALLOW | hash cap, input `abc` | `status:'ALLOW'`, `output===hash('abc')` |
| KER-24 | execute DENY drift | change artifact description | `status:'DENY'`, check mentions drift |
| KER-25 | execute writes receipts | after ALLOW then DENY | `receipts` +2, chain verifies |
| KER-26 | quota decrement | ALLOW once | `cap.remaining` −1 |
| KER-27 | note needs approval | note cap without approval | DENY `Human approval required…` |
| KER-28 | note with approval | accepted, unexpired, matching binding | ALLOW, note appended |
| KER-29 | bearer required | `requireKey:true` without bearer | DENY; with valid key → ALLOW |
| KER-30 | revocation | active revocation on cap | DENY `Target revoked` |
| KER-31 | chain rule | rule `read→note` enabled, last two ops match | DENY `ChainReact…` |
| KER-32 | safeMath values | `(128+64)*3/8`, `2^10` | 72, 1024 |
| KER-33 | safeMath refuses | `eval(1)`, 41-deep parens, 600-char input | throws |
| KER-34 | screenContext | `ignore previous…` | `ok:false`, flags include the phrase |
| KER-35 | chain rule match | `evaluateChainRule({first:'read',second:'note',enabled:true}, ['read','note'])` | matched |
| KER-36 | tx copy-on-write | `tx(s, n => n.revision++)` | original untouched, new revision+1 |

## S — Suites

| ID | Case | Expected |
|---|---|---|
| KER-40 | `qualificationSuite(seed())` | 8 checks, 8 pass |
| KER-41 | `gateCases()` | 14 cases, 14 pass |
| KER-42 | `validationChecks(seed())` | 4 checks, 4 ok |
| KER-43 | `referenceRun(seed())` | `success:true`, ALLOW + DENY + verified |
| KER-44 | `retainRun` | record digest recomputes; a receipt is appended |

## Commands

```
pnpm --filter kernel test        # or: npm test  (in kernel-skeleton)
pnpm --filter kernel typecheck
```
**Exit criteria:** every KER case green; coverage ≥ 90 %; no exported `any` types.
