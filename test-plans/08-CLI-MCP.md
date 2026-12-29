# 08 · TEST PLAN — CLI + MCP (`anl`)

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

**Scope:** `anl` commands (exit codes, `--json`), the local SQLite mode, and the MCP server (STDIO + Streamable HTTP, 13 tools).
**Runner:** Vitest (unit), shell integration on Linux/macOS/Windows, an MCP client harness.

## U — Unit

| ID | Case | Expected |
|---|---|---|
| CLI-01 | argument parsing | flags map to options; unknown flag → exit 1 |
| CLI-02 | exit codes | ok 0 · usage 1 · policy deny 2 · verification failure 3 · network 4 |
| CLI-03 | `--json` shapes | every command emits valid JSON with the documented keys |
| CLI-04 | config precedence | flags > env (`ANL_API_URL`, `ANL_API_KEY`) > `~/.config/anl/config.json` |
| CLI-05 | config file mode | created 0600 |

## I — Integration (against a local API or SQLite mode)

| ID | Case | Steps | Expected |
|---|---|---|---|
| CLI-10 | `anl status` | seed workspace | prints chain height, verify ok, version |
| CLI-11 | `anl records list agents --json` | | 6 agents |
| CLI-12 | `anl records add notes --json '{"text":"x"}'` | | record + receipt seq |
| CLI-13 | `anl kernel evaluate …` (hash cap) | | `ok:true`, operation `hash` |
| CLI-14 | `anl kernel execute …` | | `ALLOW` + output `sha256('abc')` |
| CLI-15 | `anl kernel execute` drifted tool | | exit 2, `DENY` + reason |
| CLI-16 | `anl task check <id>` | | checks + score |
| CLI-17 | `anl task seal <id>` | after a passing check | sealed + receipt; before → exit 3 |
| CLI-18 | `anl qualification run --json` | | `passed: 8` |
| CLI-19 | `anl gates run --json` | | `passed: 14` |
| CLI-20 | `anl validation run --json` | | 4 ok |
| CLI-21 | `anl reference run` | | `success:true` |
| CLI-22 | `anl hunt run --hunter spectre` | | bounty created; receipt |
| CLI-23 | `anl receipts verify --pin checkpoint.json` | | ok; wrong pin → exit 3 |
| CLI-24 | `anl export workspace > w.json` | then `anl import workspace.json` | digest identical |
| CLI-25 | `anl sync push` / `pull` | two devices | converge |
| CLI-26 | offline mode | no API URL | uses `~/.local/share/anl/workspace.db`; commands work |

## MCP

| ID | Case | Steps | Expected |
|---|---|---|---|
| CLI-30 | initialize | MCP client sends `initialize` | protocol version + capabilities |
| CLI-31 | tools/list | | 13 tools, each with `inputSchema` and annotations |
| CLI-32 | tools/call read | `records.list {collection:'agents'}` | 6 agents |
| CLI-33 | tools/call write | `records.create` note | record + receipt |
| CLI-34 | tools/call deny | `kernel.execute` with a drifted tool | `isError:true` with the reasons |
| CLI-35 | STDIO transport | `anl mcp serve --stdio` | works; stdout is protocol only (no logs) |
| CLI-36 | HTTP transport | `/mcp` with bearer | same results; 401 without |
| CLI-37 | unknown tool | `tools/call` on a missing name | JSON-RPC error, no crash |

## Cross-OS

| ID | Case | Expected |
|---|---|---|
| CLI-40 | Linux / macOS / Windows | the same command set runs; path handling correct |
| CLI-41 | completion | bash, zsh, fish, pwsh completion install and complete `anl ` |
| CLI-42 | Windows shim | `anl.cmd` resolves; `--json` output has no ANSI |

## Commands

```
pnpm --filter cli test
anl status --json | jq .ok
anl qualification run --json | jq .passed      # 8
anl gates run --json | jq .passed              # 14
anl mcp serve --stdio < fixtures/initialize.json
```
**Exit criteria:** CLI-01…CLI-42 green on all three OSes; MCP harness green for both transports.
