BEGIN;
CREATE SCHEMA IF NOT EXISTS anl_authority;
CREATE TABLE IF NOT EXISTS anl_authority.snapshots (
  namespace text PRIMARY KEY CHECK (namespace ~ '^[a-z0-9_-]{1,48}$'),
  generation bigint NOT NULL CHECK (generation >= 1 AND generation <= 9007199254740991),
  key_pin text NOT NULL CHECK (key_pin ~ '^[0-9a-f]{64}$'),
  digest text NOT NULL CHECK (digest ~ '^[0-9a-f]{64}$'),
  envelope bytea NOT NULL CHECK (octet_length(envelope) BETWEEN 40 AND 8388648),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
REVOKE ALL ON SCHEMA anl_authority FROM PUBLIC;
REVOKE ALL ON TABLE anl_authority.snapshots FROM PUBLIC;
COMMIT;
