-- Videos asked for together, from a spreadsheet.
CREATE TABLE batches (
  id uuid PRIMARY KEY,
  client_id uuid NOT NULL REFERENCES clients (id),
  name text NOT NULL,
  total integer NOT NULL CHECK (total > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX batches_of_client ON batches (client_id, created_at DESC);

ALTER TABLE videos
  ADD COLUMN batch_id uuid REFERENCES batches (id) ON DELETE SET NULL,
  -- Row of the spreadsheet, from zero.
  ADD COLUMN batch_position integer;
CREATE UNIQUE INDEX videos_of_batch ON videos (batch_id, batch_position) WHERE batch_id IS NOT NULL;
