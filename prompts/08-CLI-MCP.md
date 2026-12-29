# 08 · CLI + MCP SERVER — `anl`

**Platform:** CLI (Node 20 / Bun, Linux · macOS · Windows) and MCP server (STDIO + Streamable HTTP)
**Builds:** `packages/cli` (`anl`) and `apps/mcp`.
**Acceptance:** every endpoint in blueprint §6.2 reachable; exit codes correct; MCP tools pass the same policy tests.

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

## 1. Commands

```
anl status                                  chain height, verify result, workspace, version
anl records list <collection> [--json]     table or JSON
anl records get <collection> <id>
anl records add <collection> --json '<value>'
anl kernel evaluate --agent <id> --tool <id> --cap <id> --input <text> [--context …] [--skill …] [--approval …] [--require-key]
anl kernel execute  (same flags)            → ALLOW/DENY + output + receipt
anl task check <id> | anl task seal <id>
anl qualification run | anl validation run | anl gates run | anl reference run
anl hunt run --hunter spectre
anl receipts verify [--pin checkpoint.json] | anl receipts export
anl export workspace > w.json | anl import workspace.json
anl sync push | anl sync pull
anl mcp serve [--stdio | --http 8787]
```

- `--json` on every command; default output is a compact table.
- Exit codes: `0` ok · `1` usage · `2` policy deny · `3` verification failure · `4` network/auth.
- Config: `ANL_API_URL`, `ANL_API_KEY` (or `~/.config/anl/config.json` with 0600), `ANL_WORKSPACE`.
- Offline mode: without an API URL the CLI runs the kernel against a local SQLite file (`~/.local/share/anl/workspace.db`) — the same 50 tables.
- Shell completion (bash/zsh/fish/pwsh); Windows: `.cmd` shim + PowerShell completion.

## 2. MCP server

Tools (JSON Schema inputs, same policy evaluation as REST):

| Tool | Kind | Notes |
|---|---|---|
| `kernel.evaluate` | read | returns `{ok, checks, operation}` — never executes |
| `kernel.execute` | write | executes through policy, writes a receipt |
| `records.list` / `records.get` | read | paginated |
| `records.create` / `records.update` | write | validated, receipted |
| `receipts.verify` | read | optional pin |
| `tasks.check` / `tasks.seal` | write | seal requires a passing verification digest |
| `qualification.run` | write | returns 8 checks + digest |
| `hunt.run` | write | lab fixtures only, files a bounty |
| `catalog.list` | read | 60 entries |
| `search.query` | read | full-text |
| `export.workspace` | read | redacts key material |

- Transports: **STDIO** (`anl mcp serve --stdio`) and **Streamable HTTP** (`/mcp`), with `initialize`, `tools/list`, `tools/call`.
- Every tool declares `inputSchema`, `outputSchema`, and `annotations.readOnlyHint`.
- A tool call that the kernel denies returns `isError: true` with the denial reasons — never a silent success.
- Auth on HTTP: `Authorization: Bearer anl_live_…`; STDIO inherits the local config.

## 3. Tests

- Unit: argument parsing, exit codes, `--json` shapes.
- Integration: spin the API (or the local SQLite mode) → run every command → assert output.
- MCP: `initialize` → `tools/list` (13 tools) → `tools/call` for each → a denied call returns `isError:true` with reasons.
- Snapshot: `anl status --json` on the seed workspace matches the expected shape.

## 4. Acceptance commands

```
pnpm --filter cli build && anl status --json | jq .ok
anl qualification run --json | jq .passed          # 8
anl gates run --json | jq .passed                  # 14
anl mcp serve --stdio < fixtures/initialize.json
```
