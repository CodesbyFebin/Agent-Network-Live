# R0 · Freeze and golden vectors

**Ships:** `vectors/*.json`, the feature-flag plumbing, the regression suite over the 63 views.
**Flag:** none — this phase changes no behaviour.
**Ultimate 7.0 MAX** · phase prompt in the 10-file set (`00-OVERVIEW.md` + `R0`…`R9`).
Companion: `blueprint/AgentNetwork-Live-Ultimate-7.0-MAX-BLUEPRINT-BUILD-PROMPT.md` (§7 phases, §11 prompts).

## Guardrails (every phase)

- **Preserve the surface** — interface (AEV6), boot sequence, catalog, navigation (21 sections / 61 tabs), 63 views, 174 action ids, 50 collections, receipt chain, the suites (8/8 · 14/14 · 4/4) and the fixtures. The UI must not change.
- **Fail closed** — deny on any missing/expired/revoked/drifted condition; every write appends a receipt.
- **Honest status** — a slice not yet live keeps its `NOT CONNECTED` / `SIMULATED` label.
- **Flag + parity** — the production path is switched on only after the parity gate is green; flipping the flag back restores the previous path with no data loss.
- **Definition of Done** — the phase's tests green, parity zero divergence, receipts verify, rollback works, labels updated.


## Goal

Before any replacement, pin the behaviour of the reference (TypeScript) kernel as machine-checkable fixtures, and put every production slice behind a flag so it can be rolled back.

## Deliverables

```
vectors/
  qualification.json    8 checks: name, pass, detail, on the seed workspace
  gate-cases.json       14 cases: key, gate, name, expected, actual, pass, detail
  validation.json       4 checks: name, ok, detail
  policy-matrix.json    one row per rule: input mutation, ok, checks[]
  receipts.json         chain fixtures incl. tamper, gap, wrong-workspace, pin-mismatch
  branch-study.json     counterfactual inputs → result + idempotency key
  seed.json             the reference workspace snapshot the vectors were produced from
scripts/export-vectors.mjs   regenerates the vectors from kernel-skeleton (deterministic seed)
```

- Flags (env + config + UI settings, default off): `kernel.rust`, `evidence.signed`, `store.postgres`, `gateway.on`, `admission.rust`, `workers.isolated`, `autoverify.rust`, `agentgit.rust`, `bugython.rust`.
- A regression suite that walks all 63 views and asserts each renders with the seed workspace (same as `test-plans/03-WEB-PWA.md` WEB-11).

## Tasks

1. Freeze a deterministic seed workspace (`seed.json`) — same ids every run (seeded RNG for `id()`).
2. Export the six vector files from the TS kernel; commit them.
3. Add the flag resolver (one module, typed, read from env → config → defaults) and wire it to the kernel/store/evidence call sites (no behaviour change while off).
4. Add `scripts/export-vectors.mjs` and a CI check that re-exports and diffs the vectors (they must be stable).

## Acceptance

```
node scripts/export-vectors.mjs && git diff --exit-code vectors/
pnpm test:vectors            # the TS kernel reproduces every vector
pnpm e2e --grep "63 views"   # the view sweep stays green
```

**Done when:** the six vector files are committed, re-exporting gives no diff, the flags exist and default off, the 63-view sweep is green.
