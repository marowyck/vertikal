# Your first video

Send a request with your text, photos and colour. A few seconds later you have an MP4 for Reels, TikTok, Shorts or the feed.

This page takes you from nothing to a finished video. You need the address of a running Vertikal and an API key. If you do not have them, [install it on your computer](install) first.

The examples use `http://localhost:3400`, the address of a local installation.

```bash
export VERTIKAL_KEY=vk_test_...
```

## 1. Ask for the video

```bash
curl -X POST http://localhost:3400/v1/videos \
  -H "Authorization: Bearer $VERTIKAL_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "template": "product-offer",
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

> On Windows, `curl` may damage accents typed on the command line. Save the JSON in a file and send it with `-d @request.json`.

The answer comes at once, with status `202`. The video is now in the queue.

```json
{
  "id": "5f0c1c0e-7a43-4a55-9d0f-0f6f4a3c9a11",
  "template": "product-offer",
  "format": "9:16",
  "status": "queued",
  "test": true,
  "createdAt": "2027-03-10T12:00:00.000Z"
}
```

## 2. Ask if it is ready

Use the `id` you received.

```bash
curl http://localhost:3400/v1/videos/VIDEO_ID -H "Authorization: Bearer $VERTIKAL_KEY"
```

`status` goes from `queued` to `rendering`, with `progress` from 0 to 100, and ends as `ready` or `failed`. Asking every two seconds is enough. To be told instead of asking, use a [webhook](webhooks).

## 3. Download it

When the video is ready, the answer has two links:

- `url`: the MP4.
- `posterUrl`: a JPEG cover the same size as the video.

[![The video this request makes](../../web/assets/media/en-product-offer.webp)](../../web/assets/media/en-product-offer.mp4)

Both stop working at `urlExpiresAt`, one hour later by default. Ask again and you get fresh ones, or save the files on your side.

## Where to go next

- Pick a [template](templates): property, product, event, job or any subject.
- Choose the [format](formats) for the place where you will post.
- [See the scenes](preview) before making the video.
- Make [a hundred at once](batch) from a spreadsheet.
- Use the [JavaScript library](javascript) instead of writing the calls.
- Look up every field in the [interactive reference](api).
