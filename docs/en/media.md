# Photos and music

You send addresses, not files. Vertikal downloads them while it makes the video, so they must be public at that moment.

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
