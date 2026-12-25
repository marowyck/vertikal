# Limits

Two limits apply to every request: how many videos fit in the month and how many requests fit in a minute.

- **Videos per month.** Set for each client, one for live videos and one for tests, and shared by all its keys and people. A key may have a lower limit of its own. The count starts again on the first day of the month, UTC. Videos that fail or are cancelled go back to it. Previews do not use it.
- **Requests per minute.** Set for each key. Every request counts, including the ones that ask if a video is ready.

## See what is left

```bash
curl http://localhost:3400/v1/usage -H "Authorization: Bearer $VERTIKAL_KEY"
```

```json
{
  "month": "2027-03",
  "used": 240,
  "limit": 1000,
  "remaining": 760,
  "resetsAt": "2027-04-01T00:00:00.000Z",
  "requestsPerMinute": 60,
  "test": false
}
```

## Other limits

| What | Limit |
| --- | --- |
| Videos in a batch | 100 |
| Previews per minute, per key | 20 |
| Length of a video | 60 seconds |
| Photo or logo | 15 MB, 50 megapixels |
| Music | 20 MB |
| Files kept by a client | 500 MB |
| Brands of a client | 20 |
| Time a video stays available | 30 days |
| Time a download link works | 1 hour |

Each installation can change them, except the size of a batch, the length of a video and the number of brands. The length of each text is on the page of its [template](templates).

## Text

Videos accept languages written in Latin letters, with accents. Emoji and other alphabets are refused with a clear message, instead of leaving empty boxes in the video.
