<h1 align="center">Vertikal</h1>

<p align="center">
  <strong>An API that turns JSON into finished videos for Reels, TikTok, Shorts and the feed.</strong><br>
  Drawn by code, frame by frame. No AI, and the same request always gives the same video.
</p>

<p align="center">
  <a href="https://github.com/marowyck/vertikal/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/marowyck/vertikal/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="Version 1.2.0" src="https://img.shields.io/badge/version-1.2.0-c93f23">
  <img alt="Node 24" src="https://img.shields.io/badge/node-24-3c873a">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178c6">
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="docs/en/quickstart.md">Guide</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="README.pt-BR.md">Português</a>
</p>

<table>
  <tr>
    <td><img alt="Offer of a burger with 26% off" src="web/assets/media/en-product-offer.webp"></td>
    <td><img alt="Contemporary house for sale" src="web/assets/media/en-property-spotlight.webp"></td>
    <td><img alt="Poster of a music festival" src="web/assets/media/en-event-invite.webp"></td>
    <td><img alt="Opening for a back-end developer" src="web/assets/media/en-job-opening.webp"></td>
    <td><img alt="Tips about coffee" src="web/assets/media/en-story.webp"></td>
  </tr>
  <tr>
    <td><code>product-offer</code><br>Shops and restaurants</td>
    <td><code>property-spotlight</code><br>Real estate</td>
    <td><code>event-invite</code><br>Events and courses</td>
    <td><code>job-opening</code><br>Hiring</td>
    <td><code>story</code><br>Any subject</td>
  </tr>
</table>

## Features

- **Five templates**, each with its own composition, rhythm and transitions.
- **Three formats** from the same request: 9:16, 4:5 and 1:1. The layout is recomposed, not cropped.
- **Six languages inside the video:** Portuguese, English, Spanish, French, German and Italian.
- **Preview** of every scene as a picture, without using the monthly limit.
- **A panel for people who do not code:** forms with their own files and brands, Excel and CSV spreadsheets of up to 500 rows, and everything in one ZIP.
- **Up to 100 videos per request**, with a ready script that reads a spreadsheet.
- **Signed webhooks** with retries, and idempotency keys so that a retry never makes a second video.
- **Files and brands kept per client**, checked when they arrive and used by reference.
- **API keys per client**, live or test, with monthly and per-minute limits.
- **A panel for the operator:** invite clients, set limits, suspend, close accounts and see what was done.
- **Automatic deletion** of files and submitted data after 30 days, or on request.
- **JavaScript library** with types for every field, plus examples in Python and PHP.
- **Site, playground and guide included.** The site and the panels speak seven languages.

## Quick start

You need [Docker](https://docs.docker.com/get-docker/) and nothing else.

**1. Get the code and create the settings**

```bash
git clone https://github.com/marowyck/vertikal.git && cd vertikal
cp .env.example .env
```

Fill in `POSTGRES_PASSWORD`, `MINIO_PASSWORD` and `ENCRYPTION_KEY` in `.env`. Create the last one with `openssl rand -base64 32`.

**2. Start it, and create a client with a test key**

```bash
docker compose up -d --build
docker compose run --rm api node src/entrypoints/admin-cli.ts client:create --name "Acme"
docker compose run --rm api node src/entrypoints/admin-cli.ts key:create --client CLIENT_ID --mode test --monthly-limit 100 --rpm 60
```

Secrets are printed once and cannot be recovered.

**3. Make a video**

```bash
curl http://localhost:3400/v1/videos \
  -H "Authorization: Bearer $VERTIKAL_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "template": "product-offer",
    "format": "9:16",
    "data": {
      "productName": "Double smash with fries",
      "price": 12.5,
      "originalPrice": 17,
      "photos": ["https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=1800&fm=jpg"],
      "callToAction": "Order now",
      "contact": "brasa.example",
      "primaryColor": "#F2A413",
      "locale": "en",
      "currency": "USD"
    }
  }'
```

The answer carries the `id` of the video. Ask for `/v1/videos/ID` until `status` is `ready`, and `url` is your MP4.

| Address | What it is |
| --- | --- |
| http://localhost:3400 | Site |
| http://localhost:3400/playground | Fill in the fields, preview the scenes and make a video |
| http://localhost:3400/app | Panel of the clients |
| http://localhost:3400/admin | Panel of the operator. [Create the first administrator](docs/en/clients.md) |
| http://localhost:3400/docs | Guide, in English and Portuguese |
| http://localhost:3400/docs/api | Interactive API reference |

## API

| Route | What it does |
| --- | --- |
| `GET /v1/templates` | Templates, with their fields as JSON Schema and an example |
| `POST /v1/previews` | One picture per scene |
| `POST /v1/videos` | Create a video |
| `POST /v1/videos/batch` | Create up to 100 |
| `GET /v1/videos` | List, with filters and pages |
| `GET /v1/videos/:id` | Status, progress and links |
| `DELETE /v1/videos/:id` | Delete a finished video or cancel a queued one |
| `POST` `GET /v1/files`, `DELETE /v1/files/:id` | Photos, logos and music |
| `POST` `GET /v1/brands`, `PUT` `DELETE /v1/brands/:id` | What repeats in every video |
| `GET /v1/usage` | What is left of the month |

## Documentation

| Using it | Running it |
| --- | --- |
| [The panel](docs/en/panel.md) | [Manage clients](docs/en/clients.md) |
| [Your first video](docs/en/quickstart.md) | [Install](docs/en/install.md) |
| [Formats](docs/en/formats.md) and [preview](docs/en/preview.md) | [Settings](docs/en/configuration.md) |
| [From a spreadsheet to videos](docs/en/batch.md) | [Production](docs/en/production.md) |
| [Webhooks](docs/en/webhooks.md) and [idempotency](docs/en/idempotency.md) | [Security](docs/en/security.md) |
| [Errors](docs/en/errors.md) and [limits](docs/en/limits.md) | [Create a template](docs/en/new-template.md) |
| [JavaScript library](docs/en/javascript.md) and [files and brands](docs/en/media.md) | |

## Architecture

```mermaid
flowchart LR
  client([Your system]) -->|JSON| api[API]
  api --> postgres[(PostgreSQL)]
  api --> redis[(Redis queue)]
  redis --> worker[Worker]
  worker -->|frames| ffmpeg[Canvas and FFmpeg]
  ffmpeg -->|MP4 and cover| storage[(S3 storage)]
  worker -->|signed webhook| client
  storage -->|link that expires| client
```

TypeScript on Node 24, Fastify, Zod, BullMQ, PostgreSQL and any S3-compatible storage. It is a modular monolith with DDD layers. API and worker are separate processes over the same modules, so rendering grows without touching the API.

<details>
<summary>Folders</summary>

```
src/modules/
  catalog/         finds the templates and defines the formats
  videos/          creation, batch, preview, listing, deletion, retention
  rendering/       frames, FFmpeg, time limit, drawing kit
  media/           download and inspection of client files
  access/          clients, keys, monthly and per-minute limits
  accounts/        people, sign-in links, sessions, roles
  files/           photos, logos and music kept for clients
  brands/          what fills in the fields that repeat
  operations/      clients seen by the operator, closing accounts, history
  notifications/   signed webhooks and retries
src/shared/        configuration, database, errors, encryption
src/entrypoints/   API, worker and command lines
templates/         one folder per kind of video
sdk/               JavaScript library
web/               site, playground, panels and guide
docs/              text of the guide
legal/             terms, privacy and other legal texts
examples/          code shown in the guide
```

</details>

`domain` imports no framework or infrastructure, and a module only reaches another through its `index.ts`. A test enforces both.

## Security

Addresses sent by clients cannot reach internal networks, even through redirects or DNS changes. Files are recognised by their bytes, and each video is made in an isolated process with a time limit. Keys are stored only as hashes, and clients never see each other's videos. The [security page](docs/en/security.md) describes each measure.

## Performance

Average time from request to file stored, including the download of the photos:

| Template | 9:16 | 4:5 | 1:1 |
| --- | --- | --- | --- |
| `event-invite` | 7.2 s | – | – |
| `job-opening` | 7.9 s | – | – |
| `product-offer` | 8.7 s | 6.2 s | 5.1 s |
| `property-spotlight` | 10.4 s | – | – |
| `story` | 14.9 s | – | – |

A preview took 0.9 s on average, and 1.5 s at most. Measured on 25 December 2026 with the example of each template, 3 videos of each kind in a row, one worker, on a 6-core desktop. A dash means it was not measured. To repeat it: `node scripts/benchmark.ts http://localhost:3400 key.txt 3`.

## Development

```bash
npm install
npm test                      # everything, with real services, in containers
npm run test:unit             # only the quick ones, on your machine
npm run typecheck
npm run build:sdk             # after changing the fields of a template
node scripts/docs-stills.ts   # after changing how a template looks: pictures of the guide
```

Every push runs the types, the builds and the complete test suite. One test needs the internet: it uses the public name `localtest.me`, which points to 127.0.0.1.

## Current limits

- Text in videos accepts most languages written in Latin letters. Emoji and other alphabets are refused with a clear message.
- There is no open sign-up or billing: the operator invites each client.
- Signing in needs an e-mail provider (SMTP). Without one, links come from the command line.
- Areas covered by the interface of the apps are approximate, since none of them publishes exact numbers.

## Licence and credits

© 2026 marowyck. All rights reserved. No open source licence has been granted for this code.

The [terms of service](legal/en/terms.md), [privacy policy](legal/en/privacy.md), [acceptable use policy](legal/en/acceptable-use.md) and [data processing agreement](legal/en/data-processing.md) are drafts until the operator is identified in the settings.

Fonts: Bricolage Grotesque, Figtree, Archivo, Anton, Familjen Grotesk, Young Serif, Big Shoulders Display, Instrument Sans and JetBrains Mono (SIL Open Font License). Icons: Lucide (ISC). Sample photos: Unsplash (Unsplash License). Companies and people in the samples are fictional.
