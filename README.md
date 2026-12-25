# Vertikal

Send JSON with text, photos and a colour. Get an MP4 ready for Reels, TikTok, Shorts and the feed.

Videos are drawn by code, frame by frame. There is no AI model and no AI service, and the same request always gives the same video.

[Leia em português](README.pt-BR.md)

| Template | Made for |
| --- | --- |
| `property-spotlight` | Real estate |
| `product-offer` | Shops and restaurants |
| `event-invite` | Events, courses and shows |
| `job-opening` | Companies that are hiring |
| `story` | Any subject, in three to eight slides |

Each one comes in 9:16, 4:5 and 1:1, with labels in Portuguese, English, Spanish, French, German and Italian.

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
| --- | --- |
| http://localhost:3400 | Site, in seven languages |
| http://localhost:3400/playground | Fill in the fields, preview the scenes and make a video |
| http://localhost:3400/docs | Guide, in English and Portuguese |
| http://localhost:3400/docs/api | Interactive reference |

The guide is also readable here: [first video](docs/en/index.md), [formats](docs/en/formats.md), [preview](docs/en/preview.md), [from a spreadsheet to videos](docs/en/batch.md), [webhooks](docs/en/webhooks.md), [JavaScript library](docs/en/javascript.md), [settings](docs/en/configuration.md), [production](docs/en/production.md), [security](docs/en/security.md) and [creating a template](docs/en/new-template.md).

## How it is built

TypeScript on Node 24, Fastify, Zod, Canvas, FFmpeg, PostgreSQL, Redis with BullMQ, and S3-compatible storage. A modular monolith with DDD layers, in which API and worker are separate processes over the same modules.

```
src/modules/
  catalog/         finds the templates and defines the formats
  videos/          the Video aggregate: creation, batch, preview, listing, deletion, retention
  rendering/       frames, FFmpeg, time limit, drawing kit
  media/           download and inspection of client files
  access/          clients, keys, monthly and per-minute limits
  notifications/   signed webhooks and retries
src/shared/        configuration, database, errors, encryption
src/entrypoints/   API, worker and command lines
templates/         one folder per kind of video
sdk/               JavaScript library
web/               site, playground and guide
docs/              text of the guide
examples/          code shown in the guide
```

`domain` imports no framework or infrastructure, and a module only reaches another through its `index.ts`. A test enforces both.

## Work on it

```bash
npm install
npm test               # everything, with real Postgres, Redis, MinIO and FFmpeg, in containers
npm run test:unit      # only the quick ones, on your machine
npm run typecheck
npm run build:sdk      # after changing the fields of a template
node scripts/docs-stills.ts   # after changing how a template looks: pictures of the guide
```

One test needs the internet: it uses the public name `localtest.me`, which points to 127.0.0.1.

## Performance

Average time from request to file stored, including the download of the photos:

| Template | 9:16 | 4:5 | 1:1 |
|---|---|---|---|
| `event-invite` | 7.2 s | | |
| `job-opening` | 7.9 s | | |
| `product-offer` | 8.7 s | 6.2 s | 5.1 s |
| `property-spotlight` | 10.4 s | | |
| `story` | 14.9 s | | |

A preview took 0.9 s on average, and 1.5 s at most. Measured on 25 December 2026 with the example of each template, 3 videos of each kind in a row, one worker, on a 6-core desktop.

`node scripts/benchmark.ts http://localhost:3400 key.txt 3` repeats the measurement.

## Limits of this version

- Text in videos accepts most languages written in Latin letters. Emoji and other alphabets are refused with a clear message.
- Files are sent by URL only, there is no upload.
- There is no sign-up, billing or admin panel. Clients and keys are managed by command line.
- Areas covered by the interface of the apps are approximate, since none of them publishes exact numbers.

## Credits

Fonts: Bricolage Grotesque, Figtree, Archivo, Anton, Familjen Grotesk, Young Serif, Big Shoulders Display, Instrument Sans and JetBrains Mono (SIL Open Font License). Icons: Lucide (ISC). Sample photos: Unsplash (Unsplash License). Companies and people in the samples are fictional.
