# 09 · SECURITY + QUALIFICATION — the cross-cutting gates

**Platform:** all (CI + runtime)
**Builds:** the threat controls, the four suites, the CI gates and the release evidence.
**Acceptance:** every control has a test; CI blocks a merge on any red gate; each release ships a signed qualification checkpoint.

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

## 1. Threat controls (implement + test each)

| ASI | Threat | Control (gate) | Where it lives | Test |
|---|---|---|---|---|
| ASI01 | Agent goal hijack | D1 provenance + D2 policy gate | `contexts.valid`, `screenContext`, `policy` | untrusted text → context quarantined → DENY |
| ASI02 | Tool misuse | D2, D3, D4 | `chainRules` (ChainReact), capability scope, allowlist | sequence rule matches → DENY |
| ASI03 | Identity & privilege abuse | D3 scoped short-lived identity | `caps` expiry / quota / nonce, Revoke-X | expired cap → DENY; revoked → DENY |
| ASI04 | Agentic supply chain | D4 tool hash pinning | `tools.approved` vs `digest(artifact)`, SkillLock | drifted artifact → DENY |
| ASI05 | Unexpected code execution | D5 sandbox + egress allowlist | notebook safe parser (no eval), CSP, egress list | `eval(` in a cell is refused |
| ASI06 | Memory & context poisoning | D1, D7 | quarantine, pack hash, receipts | poisoned pack → flagged |
| ASI07 | Insecure inter-agent comms | D1, D3 | connections require a signed identity | unknown principal → DENY |
| ASI08 | Cascading failures | D5, D6 | approvals for irreversible actions, chain rules | missing approval → DENY |
| ASI09 | Human-agent trust exploitation | D6, D1 | approvals bound to the exact action; receipts show the real action | approval bound to another action → DENY |
| ASI10 | Rogue agents | D6, D3, D7 | trust threshold, suspension, signed receipt per call | suspended agent → DENY |

**Also required:** rate limiting per key; CSRF for cookie sessions; secrets hashed and shown once; export redacts key material; audit log append-only; strict CSP; CI scanners (CodeQL, `npm audit`, gitleaks); no telemetry by default; `allowBackup=false` on Android; cleartext disabled everywhere.

## 2. The four suites (must be runnable from UI, CLI and CI)

| Suite | Checks | Command | Pass rule |
|---|---|---|---|
| Qualification | 8 (blueprint §2.5) | `anl qualification run` | 8/8 |
| Gate cases (G6) | 14 | `anl gates run` | 14/14 expected decisions |
| Validation | 4 (chain, orphans, duplicates, schema) | `anl validation run` | 4/4 |
| Reference workflow | 1 ALLOW + 1 DENY + chain verify | `anl reference run` | `success:true` |

Each run is stored in `qualificationRuns` (`suite`, `results[]`, `digest = digest({suite,results,sourceRevision})`, `sourceRevision`) and appends a receipt (`qualification.suite` / `qualification.g6` / `validation.run`).

## 3. CI gates (block the merge)

1. typecheck + lint clean.
2. unit ≥ 90 % on `packages/kernel`.
3. contract tests green for every endpoint.
4. e2e green on Chromium + WebKit.
5. qualification 8/8 and gate cases 14/14 and validation 4/4.
6. bundle budget (web initial ≤ 250 KB gz).
7. SBOM + SHA-256 checksums attached to the build.
8. gitleaks: no secret in the diff.
9. Android: unit + Maestro green; Desktop: smoke green per OS.
10. a11y: axe 0 critical.

## 4. Release evidence

Every release publishes: changelog, SBOM, `SHA256SUMS`, the qualification run digest, and a **signed checkpoint** `{workspace, count, head}` (Ed25519) — verifiable with `anl receipts verify --pin checkpoint.json`.

## 5. Tests to ship

- One test per ASI control in §1 (10 tests, each asserting DENY and the reason string).
- The 8 qualification checks, 14 gate cases, 4 validation checks as kernel tests.
- A tamper test: mutate a receipt in the DB / IndexedDB / Room → verify fails with the index.
- A secret test: create a key → grep every storage location for `anl_live_` → nothing.
- A CI dry-run: intentionally break a check and confirm the pipeline fails.

## 6. Acceptance commands

```
pnpm test:suites        # 8/8 · 14/14 · 4/4 · reference success
pnpm audit:secrets      # gitleaks clean
pnpm a11y               # axe 0 critical
```
