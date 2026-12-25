# Webhooks

Put a `webhookUrl` in the request and Vertikal calls you when the video is ready or fails. You do not need to keep asking.

```json
{
  "template": "story",
  "webhookUrl": "https://example.com/hooks/vertikal",
  "data": {
    "slides": [{ "title": "First" }, { "title": "Second" }, { "title": "Third" }],
    "primaryColor": "#C8553D"
  }
}
```

The address must be public and use `https`. Redirects are not followed.

## What arrives

A `POST` with this body:

```json
{
  "id": "b0c9d7f2-3f0e-4c8e-8a53-6d8b8f6c1c55",
  "event": "video.ready",
  "createdAt": "2027-03-10T12:00:11.000Z",
  "data": {
    "id": "5f0c1c0e-7a43-4a55-9d0f-0f6f4a3c9a11",
    "template": "story",
    "format": "9:16",
    "status": "ready",
    "test": false,
    "error": null
  }
}
```

`event` is `video.ready` or `video.failed`. The message has no download link: ask for the video with `GET /v1/videos/:id` when you need it, and the link will be fresh.

## Check the signature

Anyone can send a `POST` to your address. The `Vertikal-Signature` header proves who sent it:

```http
Vertikal-Signature: t=1804680011,v1=5257a869e7ec...
```

`v1` is the HMAC-SHA256 of `t`, a full stop and the body exactly as it arrived, made with the webhook secret you received together with your client id. Calculate it over the raw body, before any JSON parsing, and refuse messages more than five minutes old.

### Node

```js file=examples/webhook.mjs
```

### Python

```python file=examples/webhook.py
```

### PHP

```php file=examples/webhook.php
```

With the [JavaScript library](javascript), `verifyWebhook` does all of this.

## Answer quickly

Any `2xx` within 10 seconds counts as received. Leave slow work, such as downloading the video, for after the answer.

If your server does not answer, there are seven more attempts, after 30 seconds, 2 minutes, 10 minutes, 1 hour, 3 hours, 8 hours and 24 hours. The same message can arrive twice: keep the `id` and ignore repeats.
