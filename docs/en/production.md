# Go to production

The same `compose.yml` works on a server. Before opening it to the internet:

1. **Put a reverse proxy with HTTPS in front**, for the API and for the storage. Compose opens their ports only on the machine itself.
2. **Set the addresses.** `PUBLIC_URL` is the address of the API, `S3_PUBLIC_ENDPOINT` is that of the storage, and `TRUSTED_PROXIES` is the number of proxies.
3. **Use strong passwords** and keep `ENCRYPTION_KEY` in a safe place outside the server.
4. **Block the internal network at the firewall.** The worker already refuses internal addresses. A rule that stops it from reaching them is one more layer.
5. **Choose how long to keep videos** with `VIDEO_RETENTION_DAYS`. The data sent by clients may contain names and phone numbers.
6. **Set up e-mail**, with [`SMTP_URL` and `MAIL_FROM`](configuration), so that people can sign in to the panel.

## Use another storage

Any S3-compatible service works, such as AWS S3, Cloudflare R2 or Backblaze B2. Change `S3_ENDPOINT`, `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY` in `compose.yml` and remove the `minio` service. Keep the bucket private: downloads use signed links.

## Make more videos at once

Making videos uses the processor. API and worker are separate, so grow only the worker:

- More cores in the machine: raise `RENDER_CONCURRENCY`, counting two to four cores for each video.
- More machines: run other workers with the same database, queue and storage.

Batches wait in the queue without holding back previews, which have a queue of their own.

## Watch it

- `GET /health` answers `200` when the API reaches the database and the queue, and `503` when it does not.
- Logs are JSON, one line per event. Keys never appear in them.
- If a worker stops in the middle of a video, another one picks it up.

## Back up

Back up the PostgreSQL database and `ENCRYPTION_KEY`. Redis only holds the queue, which is rebuilt from the database. Videos can be made again as long as their data has not expired.
