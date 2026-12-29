# R6 · Workers and AION

**Ships:** `crates/anl-workers`, `crates/anl-aion`.
**Flag:** `workers.isolated`.
**Depends on:** R4.
**Ultimate 7.0 MAX** · phase prompt in the 10-file set (`00-OVERVIEW.md` + `R0`…`R9`).
Companion: `blueprint/AgentNetwork-Live-Ultimate-7.0-MAX-BLUEPRINT-BUILD-PROMPT.md` (§7 phases, §11 prompts).

## Guardrails (every phase)

- **Preserve the surface** — interface (AEV6), boot sequence, catalog, navigation (21 sections / 61 tabs), 63 views, 174 action ids, 50 collections, receipt chain, the suites (8/8 · 14/14 · 4/4) and the fixtures. The UI must not change.
- **Fail closed** — deny on any missing/expired/revoked/drifted condition; every write appends a receipt.
- **Honest status** — a slice not yet live keeps its `NOT CONNECTED` / `SIMULATED` label.
- **Flag + parity** — the production path is switched on only after the parity gate is green; flipping the flag back restores the previous path with no data loss.
- **Definition of Done** — the phase's tests green, parity zero divergence, receipts verify, rollback works, labels updated.


## Goal

Run jobs in isolated workers with hard limits, and give AION a real orchestrator: swarms, leads, members, capability requirements, scheduling.

## Worker sandbox

| OS | Mechanism |
|---|---|
| Linux | cgroup v2 (`cpu.max`, `memory.max`) + Landlock + seccomp filter + network namespace (egress proxy only) |
| Windows | Job Object limits + AppContainer / low integrity + egress proxy |
| macOS | `sandbox-exec` profile + rlimit |

Limits: wall-clock 60 s default, 1 CPU core, 512 MB memory, output ≤ 1 MB. Egress only through the allowlisting proxy. A worker never receives a credential — the kernel performs the privileged step.

## Tasks

1. `anl-workers`: spawn, limits, kill on breach, capture exit code / duration / output digest, receipts `worker.spawned`, `worker.terminated`, `worker.limit_hit`.
2. `anl-aion`: swarms (lead, objective, required caps, members), job queue, scheduling, retry.
3. `job.queued` / `job.started` / `job.finished` / `job.failed` receipts.
4. Tests: sandbox spawn; limit hit recorded; egress outside the allowlist denied; a job cannot read the workspace key.

## Acceptance

```
cargo test -p anl-workers -p anl-aion
anl jobs submit --kind scan --input '{"task":"…"}'
anl jobs status <id>
```

**Done when:** a job runs in a sandbox, a limit breach is recorded as `worker.limit_hit`, and egress is denied outside the allowlist.
