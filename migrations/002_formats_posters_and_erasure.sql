ALTER TABLE videos
  ADD COLUMN ratio text NOT NULL DEFAULT '9:16' CHECK (ratio IN ('9:16', '4:5', '1:1')),
  ADD COLUMN poster_key text,
  -- Files and submitted data are gone; the record stays, for the client's history and the monthly count.
  ADD COLUMN erased_at timestamptz,
  -- Removed by the client, who no longer sees it.
  ADD COLUMN deleted_at timestamptz;

CREATE INDEX videos_of_client ON videos (client_id, created_at DESC, id DESC) WHERE deleted_at IS NULL;
CREATE INDEX videos_to_erase ON videos (finished_at) WHERE erased_at IS NULL;
CREATE INDEX videos_with_leftover_files ON videos (erased_at)
  WHERE erased_at IS NOT NULL AND (output_key IS NOT NULL OR poster_key IS NOT NULL);
