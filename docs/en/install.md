# Install

You need Docker and nothing else. Everything runs on your machine: API, worker, database, queue and storage.

```sh
git clone https://github.com/marowyck/vertikal.git && cd vertikal
cp .env.example .env
```

Open `.env` and fill in three values: two passwords and `ENCRYPTION_KEY`, which you create with `openssl rand -base64 32`. Then:

```sh
docker compose up -d --build
```

The first time takes a few minutes. Next, create a client and a test key:

```sh
docker compose run --rm api node src/entrypoints/admin-cli.ts client:create --name "Acme"
docker compose run --rm api node src/entrypoints/admin-cli.ts key:create --client CLIENT_ID --mode test --monthly-limit 100 --rpm 60
```

The webhook secret and the key are printed once and cannot be recovered. Keep them.

## What is running

| Address | What it is |
| --- | --- |
| `http://localhost:3400` | The site, with the playground at `/playground` |
| `http://localhost:3400/docs` | This guide |
| `http://localhost:3400/app` | The [panel](panel) of clients |
| `http://localhost:3400/admin` | The [panel of the operator](clients) |
| `http://localhost:3400/docs/api` | Interactive reference |
| `http://localhost:9401` | Storage console |

Now [make your first video](quickstart).

## Update

```sh
git pull
docker compose up -d --build
```

Changes to the database are applied on start. Videos being made finish before the worker stops.

## Stop

`docker compose down` stops everything and keeps your data. Adding `-v` also deletes the database and the videos.
