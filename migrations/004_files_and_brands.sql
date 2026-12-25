CREATE TABLE files (
  id uuid PRIMARY KEY,
  client_id uuid NOT NULL REFERENCES clients (id),
  name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('image', 'audio')),
  content_type text NOT NULL,
  bytes integer NOT NULL,
  width integer,
  height integer,
  storage_key text NOT NULL,
  -- Drawn later, by the worker. Stays null for sounds and for pictures that cannot be opened.
  thumbnail_key text,
  thumbnail_tried_at timestamptz,
  created_at timestamptz NOT NULL
);
CREATE INDEX files_of_client ON files (client_id, created_at DESC, id DESC);
CREATE INDEX files_without_thumbnail ON files (created_at) WHERE kind = 'image' AND thumbnail_tried_at IS NULL;

CREATE TABLE brands (
  id uuid PRIMARY KEY,
  client_id uuid NOT NULL REFERENCES clients (id),
  is_default boolean NOT NULL DEFAULT false,
  -- Name, logo, colour, contact, language and so on, as sent by the client.
  details jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX brands_of_client ON brands (client_id, created_at);
CREATE UNIQUE INDEX brands_default ON brands (client_id) WHERE is_default;
