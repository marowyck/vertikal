# vertikal

JavaScript and TypeScript client for the [Vertikal API](https://github.com/marowyck/vertikal): send JSON, get an MP4.
No dependencies. Needs Node 20 or newer, and works in Bun, Deno and edge runtimes. Not for browsers: the API key must stay on your server.

```js
import { Vertikal } from 'vertikal';

const vertikal = new Vertikal({ apiKey: process.env.VERTIKAL_API_KEY, baseUrl: 'http://localhost:3400' });

const { id } = await vertikal.videos.create({
  template: 'product-offer',
  data: {
    productName: 'Double smash with fries',
    price: 12.5,
    originalPrice: 17,
    photos: ['https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=1800&fm=jpg'],
    callToAction: 'Order now',
    contact: 'brasa.example',
    primaryColor: '#F2A413',
    locale: 'en',
    currency: 'USD',
  },
});
const video = await vertikal.videos.waitUntilReady(id);
console.log(video.url);
```

| Call | Does |
| --- | --- |
| `videos.create(request, { idempotencyKey })` | Queues a video |
| `videos.createBatch(requests)` | Queues up to 100, all or nothing |
| `videos.waitUntilReady(id, { onProgress })` | Resolves when it can be downloaded |
| `videos.get(id)`, `videos.list(filters)`, `videos.listAll(filters)` | Reads one, a page or all |
| `videos.delete(id)` | Removes files and data for good |
| `files.upload(bytes, { name })` | Keeps a photo, logo or music. Put its `reference` where an address goes |
| `files.get(id)`, `files.list(filters)`, `files.delete(id)` | Reads one or a page of files, or removes one |
| `brands.create(brand)`, `.list()`, `.replace(id, brand)`, `.delete(id)` | Keeps logo, colour and contact. Then send `brand: id` with each video |
| `preview(request)` | One picture per scene, without using your month |
| `usage()` | What is left of the month |
| `verifyWebhook(body, signature, secret)` | Checks a webhook and returns the event |

Network problems, `429` and `5xx` from proxies are tried again. Videos always carry an `Idempotency-Key`, so a retry never makes a second one. Uploads and new brands are only repeated after a `429`.
Refusals throw `VertikalError`, with `code`, `status` and the invalid `fields`.
