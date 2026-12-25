# Photos and music

Send an address or a file. Any field that takes an address also takes a file you sent before.

## Send a file

```bash
curl -X POST "http://localhost:3400/v1/files?name=burger.jpg" \
  -H "Authorization: Bearer $VERTIKAL_KEY" \
  -H "Content-Type: application/octet-stream" \
  --data-binary @burger.jpg
```

The answer has a `reference`, such as `vertikal:file/5f0c1c0e-7a43-4a55-9d0f-0f6f4a3c9a11`. Put it where an address would go. The file is checked when it arrives, so a wrong one is refused at once.

`GET /v1/files` lists them, with `kind`, `limit` and `cursor`. `DELETE /v1/files/:id` deletes one, or answers `409` while a brand or a video in the queue needs it. Files stay until you delete them, and each client has 500 MB.

## Save a brand

`POST /v1/brands` keeps what repeats in every video: `name`, `logoUrl`, `primaryColor`, `contact`, `phone`, `locale`, `currency` and `musicUrl`. Then send `"brand": "BRAND_ID"` next to `template`. The brand fills in only what the request leaves out, and later changes to it do not affect videos already requested. Up to 20 per client.

## Photos and logos

- JPEG, PNG or WebP. SVG and GIF are not accepted.
- Up to 15 MB and 50 megapixels each.
- Any shape. Photos fill the screen without stretching, and the camera moves slowly over what is cropped.
- 1080 pixels or more on the shorter side looks best. Smaller ones are enlarged.
- A logo with a transparent background gets a backdrop that contrasts with it.

## Music

- MP3, M4A, WAV or OGG, up to 20 MB.
- A short track repeats, and the sound fades out at the end.
- Use only music you have the rights to. Without `musicUrl` the video is silent, and you can add a trending sound in the app when you post.

## Addresses

Vertikal downloads them while it makes the video, so they must be public at that moment.

- `http` or `https`, on the default port, without a user name or password.
- Only public addresses. `localhost` and private networks are refused, including through a redirect.
- Each file has 20 seconds to download.

Addresses that expire are fine if they last longer than the queue. An hour is comfortable.

## When a file cannot be used

The video ends as `failed`, with the reason in `error`, and does not count towards your month.

| Code | Meaning |
| --- | --- |
| `media_unavailable` | The address did not answer, or answered with an error |
| `media_invalid` | Not one of the accepted types, damaged or too large |
| `media_blocked` | The address leads to a private network |

These limits are the defaults. Each installation can [change them](configuration).
