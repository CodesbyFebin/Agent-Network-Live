# AgentNetwork.live — Ultimate 7.0 MAX
**Proof over Promises.** Local release candidate, not a production-qualified platform.

## Open and run

1. Offline: open `standalone/AgentNetwork-Live-Ultimate-7.0-MAX-Standalone.html` in a modern browser. Browser-local records and built-ins do not require a server. The old 6.0 file remains in the deliverable for recovery.
2. Build from source: Python 3, then `npm run build:standalone`.
3. Local authenticated mode: install Node.js 24 (no npm runtime dependencies).
   ```sh
   node server/cli.mjs init data/workspace.sqlite
   node server/cli.mjs serve data/workspace.sqlite 8787
   ```
   Record the initial tenant, key pin and head independently and securely retain the one-time bearer token. Open http://127.0.0.1:8787 and select the Rust/control-plane view to explicitly connect with the bearer. The active server is Node/SQLite, not Rust. Default initial grants expire after 24h; use a fresh grant when needed.
4. CLI: set `ANL_TOKEN` privately, then `node server/cli.mjs status data/workspace.sqlite`. Use `command` with JSON stdin, e.g. `{"id":"unique-id","expectedRevision":0,"command":{"type":"tool.call","tool":"sha256","pin":"<approved digest from status>","input":"abc"}}`. Use `bundle` to export proof, and `verify bundle.json <key-pin> <tenant> <expected-head>` to independently verify it. Do not store secrets in the repo.
5. MCP: configure your client to spawn `node server/cli.mjs mcp data/workspace.sqlite` with `ANL_TOKEN` from its secure environment. It exposes only real bounded hash and arithmetic operations, not a network scanner or arbitrary command runner.

## Test
```sh
npm run build:standalone
npm run test:standalone
npm test
cd rust && cargo test --all-targets
```
The last command requires a Rust toolchain and dependencies; the crate is not wired into the server. For browser smoke run `npm install --no-save playwright`, `npx playwright install chromium firefox webkit`, then `node tests/browser.mjs`. These hosted gates are not locally confirmed.

## Scope and boundaries
The 6.0 UI design, boot images, boot script and CSS are byte-identical. 65 routes and all original browser modules are retained. The authenticated local server adds a separate authority, not an automatic sync of a browser-local workspace. The local fallback remains owner-editable. Signed receipts and pinned checkpoint verification are real; an externally retained current pin/head is required for independent trust and rollback detection. SQLite is local, not HA PostgreSQL; the signing key is a private file, not HSM. Queued payloads are local plaintext until completion/cancellation (do not send secrets); exported bundles contain digests and results, not raw queued inputs. Process isolation, actual external connector runs, production deploy, native signed distributions, external key custody, enterprise SSO, mobile app and parity with all old rules are not qualified. Existing lab/reference features are still explicitly labeled when simulated. No claim of live third-party attack or production operation.
