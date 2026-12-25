CREATE TABLE clients (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  webhook_secret_encrypted text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE api_keys (
  id uuid PRIMARY KEY,
  client_id uuid NOT NULL REFERENCES clients (id),
  mode text NOT NULL CHECK (mode IN ('live', 'test')),
  hint text NOT NULL,
  key_hash char(64) NOT NULL UNIQUE,
  monthly_limit integer NOT NULL CHECK (monthly_limit >= 0),
  requests_per_minute integer NOT NULL CHECK (requests_per_minute > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);

CREATE TABLE usage_periods (
  api_key_id uuid NOT NULL REFERENCES api_keys (id),
  period date NOT NULL,
  used integer NOT NULL CHECK (used >= 0),
  PRIMARY KEY (api_key_id, period)
);

CREATE TABLE videos (
  id uuid PRIMARY KEY,
  client_id uuid NOT NULL REFERENCES clients (id),
  api_key_id uuid NOT NULL REFERENCES api_keys (id),
  template_id text NOT NULL,
  data jsonb NOT NULL,
  watermark boolean NOT NULL,
  webhook_url text,
  usage_period date NOT NULL,
  status text NOT NULL CHECK (status IN ('queued', 'rendering', 'ready', 'failed')),
  progress smallint NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  attempts smallint NOT NULL DEFAULT 0,
  output_key text,
  error_code text,
  error_message text,
  created_at timestamptz NOT NULL,
  started_at timestamptz,
  finished_at timestamptz
);
CREATE INDEX videos_unfinished ON videos (created_at) WHERE status IN ('queued', 'rendering');

CREATE TABLE idempotency_keys (
  api_key_id uuid NOT NULL REFERENCES api_keys (id),
  key text NOT NULL,
  fingerprint char(64) NOT NULL,
  response jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (api_key_id, key)
);

CREATE TABLE webhook_deliveries (
  id uuid PRIMARY KEY,
  client_id uuid NOT NULL REFERENCES clients (id),
  video_id uuid NOT NULL REFERENCES videos (id),
  url text NOT NULL,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'delivered', 'failed')),
  attempts smallint NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  delivered_at timestamptz
);
CREATE INDEX webhook_deliveries_pending ON webhook_deliveries (next_attempt_at) WHERE status = 'pending';
