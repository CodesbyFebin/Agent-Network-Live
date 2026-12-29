-- AgentNetwork.live — Ultimate 7.0 MAX · phase R3: PostgreSQL 16 schema
--
-- Mirrors the SQLite authority (rust/src/store.rs: tenants, receipts, tokens,
-- job_inputs, idem) table for table, and adds the production tables the
-- blueprint §4.1 names: workspaces, records, audit_events, jobs, workers,
-- checkpoints, webhooks.
--
-- Apply with:  psql "$DATABASE_URL" -f sql/postgres/0001_init.sql
--
-- STATUS: schema only. The Rust gateway still runs on SQLite (phase R3 is
-- partial); nothing in the gateway reads or writes these tables yet.

BEGIN;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version     integer PRIMARY KEY,
  applied_at  timestamptz NOT NULL DEFAULT now()
);

-- One workspace == one tenant in the SQLite authority. `state` keeps the JSON
-- workspace document exactly as the authority holds it today (records,
-- settings, collections), so the two stores can be compared byte for byte.
CREATE TABLE IF NOT EXISTS workspaces (
  id          text PRIMARY KEY,
  revision    bigint NOT NULL DEFAULT 0,
  head        text NOT NULL,                 -- hash of the latest receipt
  state       jsonb NOT NULL,                -- the workspace document
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- The 50 collections, one row per record (blueprint §4.1). Kept alongside
-- `workspaces.state` so the migration can be verified: export → import → digest.
CREATE TABLE IF NOT EXISTS records (
  workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  collection   text NOT NULL,
  id           text NOT NULL,
  revision     bigint NOT NULL DEFAULT 0,
  created      timestamptz NOT NULL DEFAULT now(),
  data         jsonb NOT NULL,
  PRIMARY KEY (workspace_id, collection, id)
);
CREATE INDEX IF NOT EXISTS records_collection_idx ON records (workspace_id, collection);

-- Append-only receipt ledger. `body` is the canonical JSON that was hashed;
-- `hash` = SHA-256(body); `signature` is the Ed25519 signature (hex) or '' for
-- an unsigned v1 receipt.
CREATE TABLE IF NOT EXISTS receipts (
  tenant      text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  seq         bigint NOT NULL,
  body        text NOT NULL,
  hash        text NOT NULL,
  signature   text NOT NULL DEFAULT '',
  ts          timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant, seq),
  UNIQUE (tenant, hash)
);
CREATE INDEX IF NOT EXISTS receipts_hash_idx ON receipts (tenant, hash);

-- The ledger is append-only: an UPDATE or DELETE is refused by the database.
CREATE OR REPLACE FUNCTION receipts_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'receipts are append-only';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS receipts_no_update ON receipts;
CREATE TRIGGER receipts_no_update
  BEFORE UPDATE OR DELETE ON receipts
  FOR EACH ROW EXECUTE FUNCTION receipts_append_only();

-- Bearer tokens: only the SHA-256 of the token is stored (never the token).
CREATE TABLE IF NOT EXISTS tokens (
  hash        text PRIMARY KEY,
  tenant      text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  actor       text NOT NULL,
  role        text NOT NULL DEFAULT 'operator',
  status      text NOT NULL DEFAULT 'active',
  expires     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant, actor)
);

-- Queued job inputs, encrypted with XChaCha20-Poly1305 (bound to tenant + job).
CREATE TABLE IF NOT EXISTS job_inputs (
  tenant      text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  id          text NOT NULL,
  input       text NOT NULL,                 -- ciphertext (base64)
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant, id)
);

-- Idempotency: the response stored for an (actor, operation, request) triple.
CREATE TABLE IF NOT EXISTS idem (
  tenant      text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  actor       text NOT NULL,
  op          text NOT NULL,
  request     text NOT NULL,
  response    text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant, actor, op, request)
);

-- Durable jobs with a lease (epoch fencing): a worker holds (epoch, expires).
CREATE TABLE IF NOT EXISTS jobs (
  tenant      text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  id          text NOT NULL,
  owner       text NOT NULL,
  tool        text NOT NULL,
  pin         text NOT NULL,
  input_digest text NOT NULL,
  status      text NOT NULL DEFAULT 'queued',   -- queued | running | done | failed | cancelled
  epoch       bigint NOT NULL DEFAULT 0,
  expires     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant, id)
);
CREATE INDEX IF NOT EXISTS jobs_status_idx ON jobs (tenant, status);

CREATE TABLE IF NOT EXISTS workers (
  id          text PRIMARY KEY,
  host        text NOT NULL,
  pid         integer,
  last_seen   timestamptz NOT NULL DEFAULT now(),
  status      text NOT NULL DEFAULT 'idle'
);

-- A signed checkpoint: {workspace, count, head} + signature.
CREATE TABLE IF NOT EXISTS checkpoints (
  id          bigserial PRIMARY KEY,
  tenant      text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  count       bigint NOT NULL,
  head        text NOT NULL,
  signature   text NOT NULL DEFAULT '',
  key_id      text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant, count)
);

-- Every denial, key event, approval, admission and worker event.
CREATE TABLE IF NOT EXISTS audit_events (
  id          bigserial PRIMARY KEY,
  tenant      text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  actor       text,
  kind        text NOT NULL,                 -- denial | key | approval | admission | worker | ...
  detail      jsonb NOT NULL DEFAULT '{}'::jsonb,
  at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_events_tenant_idx ON audit_events (tenant, at DESC);

CREATE TABLE IF NOT EXISTS webhooks (
  id          text PRIMARY KEY,
  tenant      text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  url         text NOT NULL,
  secret_hash text NOT NULL,
  events      text[] NOT NULL DEFAULT '{}',
  enabled     boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);

INSERT INTO schema_migrations (version) VALUES (1) ON CONFLICT (version) DO NOTHING;

COMMIT;
