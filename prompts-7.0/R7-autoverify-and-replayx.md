# R7 · AutoVerify and ReplayX

**Ships:** `crates/anl-autoverify`, `crates/anl-replayx`.
**Flag:** `autoverify.rust`.
**Depends on:** R6.
**Ultimate 7.0 MAX** · phase prompt in the 10-file set (`00-OVERVIEW.md` + `R0`…`R9`).
Companion: `blueprint/AgentNetwork-Live-Ultimate-7.0-MAX-BLUEPRINT-BUILD-PROMPT.md` (§7 phases, §11 prompts).

## Guardrails (every phase)

- **Preserve the surface** — interface (AEV6), boot sequence, catalog, navigation (21 sections / 61 tabs), 63 views, 174 action ids, 50 collections, receipt chain, the suites (8/8 · 14/14 · 4/4) and the fixtures. The UI must not change.
- **Fail closed** — deny on any missing/expired/revoked/drifted condition; every write appends a receipt.
- **Honest status** — a slice not yet live keeps its `NOT CONNECTED` / `SIMULATED` label.
- **Flag + parity** — the production path is switched on only after the parity gate is green; flipping the flag back restores the previous path with no data loss.
- **Definition of Done** — the phase's tests green, parity zero divergence, receipts verify, rollback works, labels updated.


## Goal

Move verification and counterfactual replay into the kernel: the four task checks, the verification digest and the seal gate; deterministic replay from a stored snapshot with branch studies.

## Contract

- Task checks (4): spec length ≥ `settings.minSpec`, repo exists, SHA-256 vector, chain consistent. `score` = pass count / 4; `verificationDigest = digest({spec, repo, settings, checks})`.
- Seal requires a fresh passing verification digest — a stale or failing digest is refused.
- Replay: re-evaluate a captured query from its snapshot under a counterfactual threshold / capability flag; **no effects**, no receipts; a branch study is idempotent by `digest({capture, threshold, delta, capPresent})`.

## Tasks

1. `anl-autoverify`: run the 4 checks, score, digest, seal gate, receipts `task.verified` / `task.sealed`.
2. `anl-replayx`: deterministic replay, branch study, idempotency key.
3. Tests: same verdicts as the TS path; replay changes no state; repeated branch study returns the stored one.

## Acceptance

```
cargo test -p anl-autoverify -p anl-replayx
anl task check <id> && anl task seal <id>
anl replay counterfactual --capture <id> --threshold 90 --delta -10 --cap no
```

**Done when:** verdicts match the reference and replay is provably effect-free.
