# Limits

Each key has two limits, chosen when it is created.

- **Videos per month.** The count starts again on the first day of the month, UTC. Videos that fail or are cancelled go back to it. Previews do not use it.
- **Requests per minute.** Every request counts, including the ones that ask if a video is ready.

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
| Time a video stays available | 30 days |
| Time a download link works | 1 hour |

Each installation can change them, except the size of a batch and the length of a video. The length of each text is on the page of its [template](templates).

## Text

Videos accept languages written in Latin letters, with accents. Emoji and other alphabets are refused with a clear message, instead of leaving empty boxes in the video.
