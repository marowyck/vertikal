# Settings

All settings are environment variables, read from `.env`. The API and the worker refuse to start if one is invalid, and say which. After a change, run `docker compose up -d`.

## Required

| Variable | What it is |
| --- | --- |
| `POSTGRES_PASSWORD` | Database password |
| `MINIO_USER`, `MINIO_PASSWORD` | Storage user and password |
| `ENCRYPTION_KEY` | 32 bytes in base64. Encrypts the webhook secrets: if you lose it, every client needs a new one |

## Addresses

| Variable | Default | What it is |
| --- | --- | --- |
| `PUBLIC_URL` | `http://localhost:3400` | Address of the site, used in links and in the reference |
| `S3_PUBLIC_ENDPOINT` | `http://localhost:9400` | Address of the storage as seen by whoever opens a download link |
| `S3_REGION`, `S3_BUCKET` | `us-east-1`, `vertikal-videos` | Where the videos go |
| `API_PORT` | `3400` | Port on your machine |
| `TRUSTED_PROXIES` | `0` | How many reverse proxies are in front of the API |

## Videos

| Variable | Default | What it is |
| --- | --- | --- |
| `VIDEO_RETENTION_DAYS` | `30` | Days until the files and data of a finished video are deleted. `0` keeps them for ever |
| `DOWNLOAD_URL_TTL_SECONDS` | `3600` | How long a download link works |
| `RENDER_CONCURRENCY` | `1` | Videos made at once by each worker. Each uses two to four cores |
| `RENDER_TIMEOUT_SECONDS` | `180` | Longest time for a video |

## Previews

| Variable | Default | What it is |
| --- | --- | --- |
| `PREVIEWS_PER_MINUTE` | `20` | For each key |
| `PREVIEW_CONCURRENCY` | `2` | Previews drawn at once by each worker |
| `PREVIEW_TIMEOUT_SECONDS` | `25` | Longest wait for an answer |

## Files from clients

| Variable | Default |
| --- | --- |
| `DOWNLOAD_TIMEOUT_SECONDS` | `20` |
| `MAX_IMAGE_MB` | `15` |
| `MAX_AUDIO_MB` | `20` |
| `MAX_IMAGE_MEGAPIXELS` | `50` |
| `FILES_MB_PER_CLIENT` | `500` |

## E-mail

The panel sends its sign-in links and invitations by e-mail. Without it, everything else works, and links come from the [command line](clients).

| Variable | What it is |
| --- | --- |
| `SMTP_URL` | Any provider: `smtps://user:password@smtp.example.com:465` |
| `MAIL_FROM` | The sender, such as `Vertikal <videos@example.com>`. Required with `SMTP_URL` |

To see the messages on your machine without sending any, run `docker compose --profile mail up -d` and open `http://localhost:3425`. Set `SMTP_URL=smtp://mailpit:1025`.

## Site

| Variable | What it is |
| --- | --- |
| `CONTACT_EMAIL` | Receives the requests for access. Empty hides the button |
| `PUBLIC_DEMO_KEY` | A **test** key offered to every visitor of the playground. Give it a small monthly limit |

The pages in `/legal/` stay marked as a draft until `CONTACT_EMAIL` and all of these are set. They also stay a draft when `VIDEO_RETENTION_DAYS` is `0`, because their text promises deletion. Have a lawyer review the files in `legal/` before publishing.

| Variable | What it is |
| --- | --- |
| `LEGAL_NAME` | Company that operates the service |
| `LEGAL_ID` | Its registration number |
| `LEGAL_ADDRESS` | Its address |
| `LEGAL_JURISDICTION` | City and country whose law and courts apply |

## Development

`ALLOW_INTERNAL_HOSTS` takes `host:port` pairs that may be internal, such as `host.docker.internal:8080` to receive webhooks on your machine. It switches off a protection, so it is refused when `NODE_ENV` is `production`.
