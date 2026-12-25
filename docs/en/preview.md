# Preview

See every scene as a picture before you make the video. A preview answers in the same request, does not use your month and stores nothing.

![Scene 1](../../web/assets/docs/en/job-opening-45-1.webp) ![Scene 2](../../web/assets/docs/en/job-opening-45-2.webp) ![Scene 3](../../web/assets/docs/en/job-opening-45-3.webp) ![Scene 4](../../web/assets/docs/en/job-opening-45-4.webp)

```bash
curl -X POST http://localhost:3400/v1/previews \
  -H "Authorization: Bearer $VERTIKAL_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "template": "job-opening",
    "format": "4:5",
    "data": {
      "role": "Pastry chef",
      "company": "Rosa Bakery",
      "location": "Lisbon",
      "workModel": "onsite",
      "callToAction": "Send your CV",
      "contact": "jobs@rosa.example",
      "primaryColor": "#2B4C7E",
      "locale": "en"
    }
  }'
```

```json
{
  "template": "job-opening",
  "format": "4:5",
  "test": true,
  "durationSeconds": 8.47,
  "images": [
    { "scene": "role", "second": 2.13, "image": "data:image/jpeg;base64,..." }
  ]
}
```

- `images` has one picture per scene, 540 pixels wide. `image` goes straight into the `src` of an `<img>`.
- `second` is the moment of the video the picture shows.
- `durationSeconds` is how long the video would be.

The body is the same as in `POST /v1/videos`, without `webhookUrl`. Fields and files are checked the same way, so a preview also tells you whether the request is right.

## When to use it

- To show your user the result while they are still filling in a form.
- To check texts of unusual length before a large batch.

Each key can ask for 20 previews a minute, unless the installation sets another number. If no worker answers in time, you get `503` with the code `preview_unavailable`: try again in a moment.
