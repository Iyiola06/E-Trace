-- E-TRACE schema + Supabase lockdown. Idempotent. Paste the WHOLE file into Supabase > SQL Editor > Run.
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  role          TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ledger (
  id         TEXT PRIMARY KEY,
  version    INTEGER NOT NULL,
  doc        JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by TEXT
);

-- Authoritative, append-only audit chain. Triggers below forbid UPDATE/DELETE.
CREATE TABLE IF NOT EXISTS audit_chain (
  seq           INTEGER PRIMARY KEY,
  entry_id      TEXT NOT NULL,
  entry_hash    TEXT NOT NULL,
  previous_hash TEXT NOT NULL,
  entry         JSONB NOT NULL,
  recorded_by   TEXT,
  recorded_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key      TEXT PRIMARY KEY,
  count    INTEGER NOT NULL,
  reset_at TIMESTAMPTZ NOT NULL
);

-- Write-once evidence blobs, addressed by SHA-256 computed server-side.
CREATE TABLE IF NOT EXISTS evidence_blobs (
  sha256      TEXT PRIMARY KEY,
  mime_type   TEXT NOT NULL,
  byte_length INTEGER NOT NULL,
  bytes       BYTEA NOT NULL,
  uploaded_by TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION etrace_forbid_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'E-TRACE: % on % is forbidden (append-only / write-once)', TG_OP, TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'audit_chain_immutable') THEN
    CREATE TRIGGER audit_chain_immutable BEFORE UPDATE OR DELETE ON audit_chain
      FOR EACH ROW EXECUTE FUNCTION etrace_forbid_mutation();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'evidence_blobs_immutable') THEN
    CREATE TRIGGER evidence_blobs_immutable BEFORE UPDATE OR DELETE ON evidence_blobs
      FOR EACH ROW EXECUTE FUNCTION etrace_forbid_mutation();
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- SUPABASE ONLY: lock the tables away from Supabase's public Data API.
-- Without this, anyone holding your project's public "anon" key could read
-- these tables over the REST API (including password hashes and evidence).
-- E-TRACE connects directly as the database owner, which is unaffected.
-- ---------------------------------------------------------------------------
ALTER TABLE users          ENABLE ROW LEVEL SECURITY;
ALTER TABLE ledger         ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_chain    ENABLE ROW LEVEL SECURITY;
ALTER TABLE rate_limits    ENABLE ROW LEVEL SECURITY;
ALTER TABLE evidence_blobs ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON users, ledger, audit_chain, rate_limits, evidence_blobs FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON users, ledger, audit_chain, rate_limits, evidence_blobs FROM authenticated;
  END IF;
END $$;
