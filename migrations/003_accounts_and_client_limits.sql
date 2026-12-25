-- The month is limited per client. A key may have a limit of its own, inside that one.
ALTER TABLE clients
  -- Null: this client only has the limits of its keys, as before.
  ADD COLUMN live_limit integer CHECK (live_limit >= 0),
  ADD COLUMN test_limit integer CHECK (test_limit >= 0),
  ADD COLUMN suspended_at timestamptz;

ALTER TABLE api_keys
  ALTER COLUMN monthly_limit DROP NOT NULL,
  ADD COLUMN name text,
  -- Used by the panel itself, which has no secret. Never listed.
  ADD COLUMN internal boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX api_keys_internal ON api_keys (client_id, mode) WHERE internal;

CREATE TABLE client_usage (
  client_id uuid NOT NULL REFERENCES clients (id),
  mode text NOT NULL CHECK (mode IN ('live', 'test')),
  period date NOT NULL,
  used integer NOT NULL CHECK (used >= 0),
  PRIMARY KEY (client_id, mode, period)
);

-- Clients that already exist get what their active keys add up to, and nobody loses videos.
UPDATE clients c SET
  live_limit = (SELECT CASE WHEN count(*) > 0 THEN least(sum(k.monthly_limit::bigint), 2147483647) END FROM api_keys k WHERE k.client_id = c.id AND k.mode = 'live' AND k.revoked_at IS NULL),
  test_limit = (SELECT CASE WHEN count(*) > 0 THEN least(sum(k.monthly_limit::bigint), 2147483647) END FROM api_keys k WHERE k.client_id = c.id AND k.mode = 'test' AND k.revoked_at IS NULL);
-- Only active keys count: what a revoked key used was never part of the limits summed above.
INSERT INTO client_usage (client_id, mode, period, used)
  SELECT k.client_id, k.mode, u.period, sum(u.used)
    FROM usage_periods u JOIN api_keys k ON k.id = u.api_key_id
   WHERE k.revoked_at IS NULL GROUP BY 1, 2, 3;

CREATE TABLE members (
  id uuid PRIMARY KEY,
  client_id uuid NOT NULL REFERENCES clients (id),
  -- Lower case. One person belongs to one client.
  email text NOT NULL UNIQUE,
  role text NOT NULL CHECK (role IN ('owner', 'member')),
  language text NOT NULL,
  invited_at timestamptz NOT NULL DEFAULT now(),
  joined_at timestamptz
);
CREATE INDEX members_of_client ON members (client_id);

CREATE TABLE admins (
  id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE,
  language text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE login_links (
  token_hash char(64) PRIMARY KEY,
  member_id uuid REFERENCES members (id) ON DELETE CASCADE,
  admin_id uuid REFERENCES admins (id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  CHECK (num_nonnulls(member_id, admin_id) = 1)
);

CREATE TABLE sessions (
  id uuid PRIMARY KEY,
  token_hash char(64) NOT NULL UNIQUE,
  member_id uuid REFERENCES members (id) ON DELETE CASCADE,
  admin_id uuid REFERENCES admins (id) ON DELETE CASCADE,
  device text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(member_id, admin_id) = 1)
);
CREATE INDEX sessions_of_member ON sessions (member_id);
CREATE INDEX sessions_of_admin ON sessions (admin_id);
