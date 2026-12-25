-- Who did what, and when. Outlives the client, so it has no foreign key.
CREATE TABLE history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  actor_kind text NOT NULL CHECK (actor_kind IN ('admin', 'member', 'command')),
  -- E-mail. Null for the command line, and for people of an account that was closed.
  actor text,
  client_id uuid,
  client_name text,
  action text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'
);
CREATE INDEX history_of_client ON history (client_id, id DESC);

ALTER TABLE clients
  -- Nobody gets in anymore, and the worker is erasing everything.
  ADD COLUMN closed_at timestamptz,
  -- There is nothing left to erase.
  ADD COLUMN erased_at timestamptz;
