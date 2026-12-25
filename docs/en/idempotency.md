# Safe retries

The connection dropped before the answer came. Was the video made? Send an `Idempotency-Key` and you do not need to know: repeat the request as many times as you like and only one video is made.

```bash
curl -X POST http://localhost:3400/v1/videos \
  -H "Authorization: Bearer $VERTIKAL_KEY" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: order-4821" \
  -d '{
    "template": "story",
    "data": {
      "slides": [{ "title": "First" }, { "title": "Second" }, { "title": "Third" }],
      "primaryColor": "#C8553D"
    }
  }'
```

Repeating it returns the first answer, with the same `id`.

## Rules

- The key is any text you choose, such as the number of the order.
- It is remembered for 24 hours, and belongs to your client.
- The same key with a different request is refused with `409` and the code `idempotency_conflict`. It usually means two orders got the same number.
- It works for batches too: one key for the whole batch.

## What to retry

Repeat after a connection problem, a `429` or a `5xx`. After a `429`, wait the number of seconds in `Retry-After`. Any other `4xx` will fail again until the request changes.

The [JavaScript library](javascript) does this for you.
