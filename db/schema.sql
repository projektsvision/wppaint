-- Run once in a dedicated PostgreSQL database before enabling online intake.
BEGIN;
CREATE TABLE IF NOT EXISTS wp_leads (
 id uuid PRIMARY KEY,
 created timestamptz NOT NULL DEFAULT now(),
 status text NOT NULL DEFAULT 'new',
 submission_key uuid NOT NULL UNIQUE,
 payload jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS wp_photos (
 id uuid PRIMARY KEY,
 expires timestamptz,
 lead uuid REFERENCES wp_leads(id) ON DELETE CASCADE,
 image bytea NOT NULL,
 CHECK ((lead IS NULL) <> (expires IS NULL))
);
CREATE INDEX IF NOT EXISTS wp_expiry ON wp_photos(expires) WHERE lead IS NULL;
CREATE TABLE IF NOT EXISTS wp_outbox (
 lead uuid PRIMARY KEY REFERENCES wp_leads(id) ON DELETE CASCADE,
 attempts integer NOT NULL DEFAULT 0,
 delivered timestamptz,
 next_attempt timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON wp_leads, wp_photos, wp_outbox FROM PUBLIC;
COMMIT;
