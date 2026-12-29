# @agentnetwork/kernel — TypeScript skeleton

The isomorphic domain kernel for **AgentNetwork.live — Live v2 Unified**. Zero runtime dependencies; the same source runs in the browser, Node, Tauri, the Android WebView and the CLI.

**Status:** compiles under `strict` TypeScript 5.4 and passes 15/15 tests — including **qualification 8/8**, **gate cases 14/14**, **validation 4/4** and the **reference run** (ALLOW + DENY + chain verify).

## Run it

```bash
npm install            # typescript + @types/node (dev only)
npm run typecheck
npm run build
npm test               # tsc, then node --test dist/test/
```

## Files

| File | Exports |
|---|---|
| `src/types.ts` | `COLLECTIONS` (50), `Collection`, `Receipt`, `State`, `Query`, `Decision`, `ExecutionResult`, `SuiteCheck`, `GateCase`, `Checkpoint` |
| `src/canonical.ts` | `canonical(value)` — sorted-key deterministic JSON, throws on unsupported types |
| `src/sha256.ts` | `sha256HexPure(input)` — pure-JS SHA-256, verified against the empty and `"abc"` vectors |
| `src/digest.ts` | `hash`, `digest`, `validHex`, `dateOK`, `validStr`, `now`, `id`, `copy`, `num` |
| `src/receipt.ts` | `receipt(s, type, data)`, `verifyLedger(list, workspace, pin?)`, `checkpointOf(s)`, `GENESIS_PREV` |
| `src/state.ts` | `SCHEMAS`, `fresh()`, `put()`, `record()`, `reqRecord()`, `validateState(s)`, `tx(s, fn)` |
| `src/math.ts` | `safeMath(source)` — bounded arithmetic, no `eval` |
| `src/security.ts` | `screenContext(text)`, `evaluateChainRule(rule, effects)` |
| `src/policy.ts` | `policy(s, q)`, `execute(s, q)`, `sanitized(q)` |
| `src/fixtures.ts` | `seed()`, `makeTool()`, `VERSION` — the reference workspace |
| `src/suites.ts` | `qualificationSuite(s)`, `gateCases()`, `validationChecks(s)`, `referenceRun(s)`, `retainRun()` |
| `src/index.ts` | re-exports everything |
| `test/kernel.test.ts` | 15 tests over the above |

## Quick use

```ts
import { seed, qualificationSuite, gateCases, validationChecks, referenceRun,
         policy, execute, receipt, verifyLedger, put } from '@agentnetwork/kernel';

const s = seed();
qualificationSuite(s).filter(c => !c.pass);     // [] → 8/8
gateCases().filter(c => !c.pass);               // [] → 14/14
validationChecks(s).filter(c => !c.ok);         // [] → 4/4
referenceRun(s).success;                        // true

const cap = s.caps.find(c => c.scope === 'hash')!;
const q = { agent: cap.agent, tool: cap.tool, cap: cap.id, input: 'abc' };
policy(s, q).ok;                                // true
execute(s, q).output === (await import('@agentnetwork/kernel')).hash('abc'); // true
verifyLedger(s.receipts, s.workspace).ok;       // true
```

## Deliberate limits (keep them honest)

- `policy` implements the 14 checks of blueprint §2.4; the ChainReact check reads the last two replay captures — extend it when the effect log is wired to the API.
- `validateState` checks the schemas of §5 plus the invariants listed in blueprint §2.3; per-record rules that the standalone adds inline (e.g. `bounties.scope` allowlist) belong in the API validators.
- `id()` uses WebCrypto when present and falls back to `Math.random` only where WebCrypto is absent (never on a server).
- No storage, no network, no DOM — those live in the shells and the API.

CI: `.github/workflows/kernel.yml` runs `npm ci`, `npm run typecheck` and `npm test` on every change in this folder.
