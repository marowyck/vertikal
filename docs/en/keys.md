# Keys and watermark

Every request carries an API key, and there are two kinds.

| Key | Starts with | Makes |
| --- | --- | --- |
| Test | `vk_test_` | Complete videos with a watermark |
| Live | `vk_live_` | Videos without a watermark |

Send it in the `Authorization` header:

```http
Authorization: Bearer vk_live_...
```

Only `GET /v1/templates` works without a key.

## Keep the key on your server

Whoever has the key can use your limit. Do not put it in a web page, in an app or in a public repository. If it leaks, revoke it and create another: a revoked key stops working on the next request.

A key is shown once, when it is created. Vertikal keeps only a hash of it, so nobody can tell you what it was.

## What belongs to whom

Videos belong to the client, not to the key. Two keys of the same client see the same videos, and no client sees those of another. They also share the [monthly limit](limits).

## Create and revoke keys

Owners do this in the [panel](panel), under **Account**. Whoever runs the installation can also use the command line.

```sh
docker compose run --rm api node src/entrypoints/admin-cli.ts client:create --name "Acme" --live-limit 1000 --test-limit 100
docker compose run --rm api node src/entrypoints/admin-cli.ts key:create --client CLIENT_ID --mode live --monthly-limit 1000 --rpm 120
docker compose run --rm api node src/entrypoints/admin-cli.ts key:list
docker compose run --rm api node src/entrypoints/admin-cli.ts key:revoke --key KEY_ID
```
