# Vertikal

Send JSON with text, photos and a colour. Get a vertical MP4 (1080x1920, 30 fps, H.264) ready for Reels, TikTok and Shorts.

Videos are drawn by code, frame by frame. There is no AI model and no AI service, and the same JSON always gives the same video.

[Leia em português](README.pt-BR.md)

## Run it

You need Docker and nothing else.

```bash
git clone https://github.com/marowyck/vertikal.git && cd vertikal
cp .env.example .env
```

Fill in `.env`: two passwords and `ENCRYPTION_KEY` (create it with `openssl rand -base64 32`). Then:

```bash
docker compose up -d --build

# A client and a test key. Secrets are printed once and cannot be recovered.
docker compose run --rm api node src/entrypoints/admin-cli.ts client:create --name "Acme"
docker compose run --rm api node src/entrypoints/admin-cli.ts key:create --client CLIENT_ID --mode test --monthly-limit 100 --rpm 60
```

| Address | What it is |
|---|---|
| http://localhost:3400 | Site, in seven languages |
| http://localhost:3400/playground | Fill in the fields, make a video and watch it. Also in seven languages, e.g. `/pt-br/playground` |
| http://localhost:3400/docs | OpenAPI documentation |
| http://localhost:9401 | Storage console (MinIO) |

## Use the API

```bash
export VERTIKAL_KEY=vk_test_...
```

**Create a video.** The answer is immediate: `202` with the id.

```bash
curl -X POST http://localhost:3400/v1/videos \
  -H "Authorization: Bearer $VERTIKAL_KEY" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: listing-4821" \
  -d '{
    "template": "property-spotlight",
    "webhookUrl": "https://example.com/hooks/vertikal",
    "data": {
      "title": "Casa contemporânea com jardim",
      "neighborhood": "Alto da Boa Vista",
      "city": "São Paulo",
      "price": 450000,
      "bedrooms": 4, "bathrooms": 3, "parkingSpots": 2, "area": 312,
      "photos": [
        "https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=1800&fm=jpg",
        "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1800&fm=jpg",
        "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?w=1800&fm=jpg"
      ],
      "primaryColor": "#D9482B",
      "agent": { "name": "Helena Duarte", "phone": "(11) 95555-0142" }
    }
  }'
```

`webhookUrl`, `logoUrl`, `musicUrl`, `coverPhotoIndex`, `locale` (`pt-BR`, `en`, `es`) and `currency` are optional.

**Follow it.** `status` is `queued`, `rendering`, `ready` or `failed`.

```bash
curl http://localhost:3400/v1/videos/VIDEO_ID -H "Authorization: Bearer $VERTIKAL_KEY"
```

```json
{
  "id": "0c2f…", "template": "property-spotlight", "status": "ready", "progress": 100, "test": true, "error": null,
  "url": "http://localhost:9400/…", "urlExpiresAt": "2026-12-25T13:00:00.000Z",
  "createdAt": "2026-12-25T12:00:00.000Z", "finishedAt": "2026-12-25T12:00:11.000Z"
}
```

`url` is temporary (one hour by default). Ask again for a fresh one.

**Create up to 100 at once.** All or nothing: one invalid item and no video is created.

```bash
curl -X POST http://localhost:3400/v1/videos/batch \
  -H "Authorization: Bearer $VERTIKAL_KEY" -H "Content-Type: application/json" \
  -d '{ "videos": [ { "template": "property-spotlight", "data": { … } }, … ] }'
```

**List templates**, with their fields as JSON Schema. Needs no key.

```bash
curl http://localhost:3400/v1/templates
```

### Errors

```json
{ "error": { "code": "validation_failed", "message": "Some fields are invalid",
             "fields": [{ "path": "data.photos.0", "message": "Address is not allowed" }] } }
```

| Status | Code | Meaning |
|---|---|---|
| 401 | `unauthorized` | Missing, wrong or revoked key |
| 402 | `monthly_limit_reached` | The request would exceed the month. Nothing was created |
| 404 | `not_found` | No such video for this client |
| 409 | `idempotency_conflict` | The key was already used with another request |
| 422 | `validation_failed` | See `fields` |
| 429 | `rate_limited` | Wait for the seconds in `Retry-After` |

A video that fails carries its own `error.code`: `media_blocked`, `media_unavailable`, `media_invalid`, `render_timeout` or `render_failed`. It is given back to the monthly limit.

### Webhooks

When a video is ready or fails, `webhookUrl` receives:

```json
{ "id": "delivery id", "event": "video.ready", "createdAt": "…",
  "data": { "id": "video id", "template": "property-spotlight", "status": "ready", "test": false, "error": null } }
```

Check the `Vertikal-Signature: t=<unix time>,v1=<hmac>` header with the secret printed by `client:create`, over the raw body:

```js
import { createHmac, timingSafeEqual } from 'node:crypto';

function isFromVertikal(rawBody, header, secret) {
  const [, time, signature] = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(header) ?? [];
  if (!time || Math.abs(Date.now() / 1000 - time) > 300) return false;
  const expected = createHmac('sha256', secret).update(`${time}.${rawBody}`).digest();
  return timingSafeEqual(expected, Buffer.from(signature, 'hex'));
}
```

Any `2xx` within 10 seconds counts as received. Otherwise there are seven more attempts, after 30 s, 2 min, 10 min, 1 h, 3 h, 8 h and 24 h. The same delivery may arrive twice: use its `id` to ignore repeats.

## Add a template

Create a folder in `templates/`. API, worker, documentation and playground find it on the next start.

```
templates/my-template/
  index.ts       id, name, size, schema, media and scenes
  schema.ts      Zod schema of the fields
  example.json   a request that works (checked at start)
  scenes/        one function per scene: draw(ctx, frame)
  examples.ts    optional: what changes in the example for each language of the playground
  translations.ts   optional: field names and hints for the playground in other languages
```

A scene must depend only on its data and the frame number: no clock, no randomness. Try it without API or queue:

```bash
docker build --target dev -f docker/Dockerfile -t vertikal-dev .
sh docker/dev.sh "node src/entrypoints/render-cli.ts --template my-template --out out/video.mp4"
sh docker/dev.sh "node src/entrypoints/render-cli.ts --template my-template --out out/frame --frames 0,60,120"
```

## How it is built

A modular monolith with DDD layers. API and worker are separate processes over the same modules.

```
src/modules/
  catalog/         finds the templates
  videos/          the Video aggregate, creation, batch, idempotency, processing
  rendering/       frames, FFmpeg, time limit, drawing kit
  media/           download and inspection of client files
  access/          clients, keys, monthly and per-minute limits
  notifications/   signed webhooks and retries
src/shared/        configuration, database, errors, encryption
src/entrypoints/   API, worker and command lines
web/               site and playground
```

`domain` imports no framework or infrastructure, and a module only reaches another through its `index.ts`. A test enforces both.

### Security

- API keys have 256 random bits and only their SHA-256 is stored. Webhook secrets are encrypted with AES-256-GCM.
- Client URLs: private, loopback, link-local and other special addresses are refused, in IPv4 and IPv6. The address is checked when the socket connects, so changing DNS answers does not help, and again on every redirect. Webhooks need https and follow no redirect.
- Files: type read from the bytes, dimensions read before decoding, limits of size, resolution and time. SVG is not accepted.
- FFmpeg runs without a shell, receives no client text, and reads audio only from a local file with a fixed format.
- Each video is rendered in its own process, without credentials in its environment. It is killed at the time limit and its folder is always deleted.
- Containers run without root, with a read-only file system.

Before going public: put a reverse proxy with HTTPS in front, set `PUBLIC_URL`, `S3_PUBLIC_ENDPOINT` and `TRUSTED_PROXIES`, and use strong passwords. As one more layer, block access from the worker to your internal network at the firewall.

## Tests

```bash
npm install
npm test            # everything, with real Postgres, Redis, MinIO and FFmpeg, in containers
npm run test:unit   # only the quick ones, on your machine
npm run typecheck
```

One test needs the internet: it uses the public name `localtest.me`, which points to 127.0.0.1.

## Performance

**9.8 seconds on average per video**, from request to file stored, including downloading the photos. Measured on 24 December 2026 over 10 videos in a row (fastest 9.5 s, slowest 10.2 s) with the sample request, one worker, Docker Desktop on Windows with 6 cores and 8 GB, and other containers running.

`node scripts/benchmark.mjs http://localhost:3400 key.txt 10` repeats the measurement. To go faster, start more workers on other machines, or raise `RENDER_CONCURRENCY` when there are cores to spare.

## Limits of this version

- Text in videos accepts most languages written in Latin letters. Emoji and other alphabets are refused with a clear message.
- Files are sent by URL only, there is no upload.
- Finished videos are kept until you delete them. An expiry rule in the bucket is enough to change that.
- There is no sign-up, billing or admin panel. Clients and keys are managed by command line.
- Areas covered by the interface of the apps are approximate, since none of them publishes exact numbers.

## Credits

Fonts: Bricolage Grotesque, Figtree, Big Shoulders Display, Instrument Sans and JetBrains Mono (SIL Open Font License). Icons: Lucide (ISC). Sample photos: Unsplash (Unsplash License). The agency and the agent in the samples are fictional.
