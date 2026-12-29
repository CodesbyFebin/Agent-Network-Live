# 01 · KERNEL — the shared isomorphic domain core

**Platform:** shared (browser, Node, Tauri, Android WebView, CLI)
**Builds:** `packages/kernel` — zero-dependency TypeScript, strict mode.
**Acceptance:** 8/8 qualification · 14/14 gate cases · 4/4 validation · tamper tests green.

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

One package, imported by every shell and by the API. No DOM, no network, no storage — pure functions over plain objects.

```
packages/kernel/
  canonical.ts   canonical(value): string
  sha256.ts      sha256HexPure(input): string  (pure JS, no deps)
  digest.ts      digest(value): string   hash(text): string
  receipt.ts     receipt(s, type, data) · verifyLedger(list, workspace, pin?)
  state.ts       fresh() · validateState(s) · C (the 50 collection names)
  policy.ts      policy(s, q) · execute(s, q) · sanitized(q)
  suites.ts      qualificationSuite() · gateCases() · validationChecks(s) · referenceRun()
  security.ts    screenContext(text) · evaluateChainRule(rule, effects) · gateCoverage()
  study.ts       branchStudy(s, capture, threshold, delta, capPresent)
  math.ts        safeMath(source)  (bounded arithmetic: + - * / % ^ and parentheses, depth 40)
  types.ts       the 50 collection types + Query, Decision, Receipt, GateResult
```

## 2. Exact behaviour to port

### 2.1 canonical / sha256 / digest

- `canonical`: `null` → `null`; string/boolean → `JSON.stringify`; finite number → `JSON.stringify`; array → `[` items `]`; plain object → `{` keys **sorted** `:` value `}`.
- `sha256HexPure`: pure-JS SHA-256 over UTF-8; must return `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` for `""` and `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad` for `"abc"`.
- `digest(v) = hash(canonical(v))`. `hash(s) = sha256HexPure(String(s))`.

### 2.2 receipt / verifyLedger

```
receipt(s, type, data):
  prev = s.receipts.at(-1)?.hash || '0'.repeat(64)
  body = { seq: s.receipts.length, prev, workspace: s.workspace, ts: now(), type, data }
  r = { ...body, hash: digest(body), id: id(), created: body.ts }
  s.receipts.push(r); return r

verifyLedger(list, workspace, pin?):
  reject if !Array.isArray(list) || list.length === 0
  for i: r.seq===i · r.workspace===workspace · r.prev===prev · dateOK(r.ts) ·
         validStr(r.type) · validHex(r.hash) · r.created===r.ts · validStr(r.id)
         digest(body) === r.hash  (body = r minus hash,id,created)
  pin: {workspace,count,head} must match exactly
  → { ok:true, count, head } | { ok:false, reason }
```

### 2.3 state and validateState

- `fresh()` → `{schema:1, workspace:id(), revision:0, settings:{trust:70,maxRisk:60,requiredChecks:4,minSpec:20,localOnly:true}, …50 empty collections}`.
- `validateState(s)` must reject: bad schema, missing settings, any collection that is not an array, more than `MAX_RECORDS` (5000), duplicate ids across the workspace, bad `created`, malformed agents/tools/caps/contexts/keys, `cards.column ∉ {Intake,Active,Review,Done}`, `cells.type ∉ {markdown,text,arithmetic,sha256}` or `source > 10000`, `missions.stage ∉ [0,5]`, a `replays.snapshot` missing any of `agents,tools,contracts,caps,contexts,skills,revocations,approvals,keys`, a `qualificationRuns.digest !== digest({suite,results,sourceRevision})`, a `catalogReviews.status ∉ {not-started,in-review,blocked,ready-for-review,retired}`, and any ledger that fails `verifyLedger`.
- Collection field schemas: blueprint §5 (50 rows). Types: `s` string, `b` boolean, `n` finite number, `a` array, `o` object.

### 2.4 policy(s, q) and execute(s, q)

`q = {agent, tool, cap, input, context?, skill?, approval?, bearer?, requireKey?}`

`policy` returns `{ok, operation, checks[]}` and appends one human-readable string per failed rule:

1. agent exists and `status === 'active'`
2. tool exists and `status === 'active'`
3. capability exists and `status === 'active'`
4. contract exists, `status === 'active'`, and binds **exactly** agent + tool + scope === tool.operation
5. capability binds the same agent + tool + scope and `agent.caps` includes the operation
6. capability not expired, `remaining` is a positive integer (quota)
7. tool artifact not drifted: `digest(tool.artifact) === tool.approved === cap.fingerprint`
8. agent trust ≥ `settings.trust`
9. context (if supplied) is `active` and `valid`
10. skill (if supplied) is `locked` and `validated`
11. approval (if supplied) is `accepted` and unexpired — **required for `note`**
12. `requireKey` → a valid bearer key with the right scope
13. no active revocation targets the agent/tool/cap
14. no ChainReact rule matches the recent effect sequence

`execute(s, q)`: if `policy` denies → `{status:'DENY', output:'', checks}` and a `gateway.denied` event + receipt; if allowed → run the operation (`hash` → sha256 of input; `read` → return the context body; `calculate` → `safeMath(input)`; `note` → append a local note), write `gateway.allow`, a replay capture (request + decision + output + checks + policy + snapshot of the 9 collections), and return `{status:'ALLOW', output, checks, receipt}`.

### 2.5 The suites (export as data, not strings)

- `qualificationSuite(s)` → 8 `{name, pass, detail}` — exactly the 8 checks of §2.5 of the blueprint (empty vector, abc vector, empty ledger, incomplete receipt, malformed thresholds `['','12.5','-3','99999','abc','NaN']` all rejected and `'40'` accepted, capability mismatch, tampered receipt, valid receipt).
- `gateCases()` → 14 `{key, gate, name, expected, actual, pass, detail}`; each case seeds a fresh workspace, mutates one thing (table in blueprint §2.5), calls `policy` (or `verifyLedger` for the `receipt` case) and asserts the expected ALLOW/DENY.
- `validationChecks(s)` → 4: receipt chain, orphan references (`caps.agent/tool/contract`, `contracts.agent/tool`, `cards.board`, `missions.agent`, `tasks.repo`, `messages.thread`), duplicate ids, workspace schema.
- `referenceRun(s)` → one ALLOW + one DENY (drifted artifact) + chain verify; `success` true only when all three hold.

### 2.6 Security helpers

- `screenContext(text)` → flags `['ignore previous','system prompt','exfiltrate','private key','grant admin','bypass','send all','override policy']`; `{ok, flags, verdict}`.
- `evaluateChainRule(rule, effects[])` → sequence match → `{matched, detail}` (e.g. `read → hash → note`).
- `gateCoverage(gates)` → per-ASI coverage for ASI01–ASI10 against the 7 gates D1–D7.
- `branchStudy(s, capture, threshold, delta, capPresent)` → recompute a captured decision under a counterfactual threshold/capability; idempotent by `digest({capture,threshold,delta,capPresent})`.
- `safeMath(source)` → bounded arithmetic (`+ - * / % ^`, parentheses, depth ≤ 40, `|x| ≤ 1e100`, length ≤ 512), never `eval`.

## 3. Tests you must ship

- `sha256`: the two vectors + a random 1 MB input compared with Node's `crypto`.
- `receipt/verifyLedger`: build 1 000 receipts → ok; flip one byte → fail with the index; truncate → fail.
- `policy`: one test per deny rule (14) plus the allow path; each asserts the exact check string.
- `suites`: qualification 8/8, gate cases 14/14, validation 4/4 on the seed workspace.
- `validateState`: one failing case per invariant listed in §2.3.
- `branchStudy`: same input twice → same idempotency key, one study.
- `safeMath`: rejects `__proto__`, `eval`, depth 41, and a 10 000-char expression.

## 4. Acceptance commands

```
pnpm --filter kernel test        # 100 % pass, coverage ≥ 90 % on kernel files
pnpm --filter kernel typecheck   # strict, no any in exported types
node -e "import('./packages/kernel').then(k=>console.log(k.qualificationSuite(k.fresh())))"
```

Do not touch UI, storage or network in this package. If a shell needs new behaviour, add it to the kernel with a test and bump the minor version.
