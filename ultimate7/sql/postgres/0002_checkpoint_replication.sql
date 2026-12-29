-- Verified checkpoint replica, NOT primary authority. A deployment owner must
-- independently configure TLS, roles, backups, and HA.
BEGIN;
CREATE SCHEMA IF NOT EXISTS anl_replica;
CREATE TABLE IF NOT EXISTS anl_replica.checkpoints (
 tenant text NOT NULL CHECK (tenant ~ '^[0-9a-f]{32}$'),
 revision bigint NOT NULL CHECK (revision >= 0),
 head text NOT NULL CHECK (head ~ '^[0-9a-f]{64}$'),
 key_pin text NOT NULL CHECK (key_pin ~ '^[0-9a-f]{64}$'),
 bundle_text text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY (tenant, revision), UNIQUE (tenant, head)
);
CREATE OR REPLACE FUNCTION anl_replica.immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'immutable checkpoint'; END $$;
DROP TRIGGER IF EXISTS immutable_checkpoint ON anl_replica.checkpoints;
CREATE TRIGGER immutable_checkpoint BEFORE UPDATE OR DELETE ON anl_replica.checkpoints
 FOR EACH ROW EXECUTE FUNCTION anl_replica.immutable();
CREATE TABLE IF NOT EXISTS anl_replica.schema_versions(version integer PRIMARY KEY);
INSERT INTO anl_replica.schema_versions VALUES (2) ON CONFLICT DO NOTHING;
COMMIT;
