# JavaScript library

For Node and other servers, with types for every field of every template and no dependencies. Do not use it in a browser: the key would be public.

## Install

The library is in the `sdk` folder of the repository and is not on npm yet. Build a package and install it in your project:

```sh
npm install
npm run build:sdk
npm pack ./sdk
cd ../your-project && npm install ../vertikal/vertikal-1.1.0.tgz
```

## Make a video

```js
import { Vertikal } from 'vertikal';

const vertikal = new Vertikal({ apiKey: process.env.VERTIKAL_KEY, baseUrl: 'http://localhost:3400' });

const { id } = await vertikal.videos.create({
  template: 'event-invite',
  format: '4:5',
  data: {
    title: 'Sourdough for beginners',
    date: '2027-05-15',
    venue: 'Rosa Bakery',
    photos: ['https://images.unsplash.com/photo-1509440159596-0249088772ff?w=1800&fm=jpg'],
    callToAction: 'Save your seat',
    contact: 'rosa.example',
    primaryColor: '#2B4C7E',
    locale: 'en',
  },
});

const video = await vertikal.videos.waitUntilReady(id, {
  onProgress: ({ progress }) => console.log(`${progress}%`),
});
console.log(video.url);
```

`waitUntilReady` waits up to ten minutes. It throws `VideoFailedError` if the video fails and `WaitTimeoutError` if time runs out.

## Everything it does

```js
await vertikal.preview({ template, data });              // one picture per scene
await vertikal.videos.createBatch(requests);             // up to 100
await vertikal.videos.get(id);
await vertikal.videos.list({ status: 'ready' });         // one page
await vertikal.videos.delete(id);
await vertikal.usage();

const { reference } = await vertikal.files.upload(bytes, { name: 'logo.png' });  // photo, logo or music
const brand = await vertikal.brands.create({ name: 'Brasa', logoUrl: reference });  // saved brand

for await (const video of vertikal.videos.listAll()) {   // all pages
  console.log(video.id, video.status);
}
```

## Errors and retries

Connection problems, `429` and `502` to `504` are tried again up to three times, waiting as long as the API asks. Creations always carry an `Idempotency-Key`, so a retry never makes a second video. To be safe across restarts of your program too, choose the key yourself:

```js
await vertikal.videos.create(request, { idempotencyKey: `order-${order.id}` });
```

A refusal throws `VertikalError`:

```js
import { VertikalError } from 'vertikal';

try {
  await vertikal.videos.create(request);
} catch (error) {
  if (error instanceof VertikalError && error.code === 'validation_failed') console.log(error.fields);
  else throw error;
}
```

## Webhooks

`verifyWebhook` checks the signature and the date, and returns the message. Give it the body as text, before any JSON parsing.

```js
import { verifyWebhook } from 'vertikal';

export async function POST(request) {
  const event = await verifyWebhook(
    await request.text(), request.headers.get('vertikal-signature'), process.env.VERTIKAL_WEBHOOK_SECRET,
  );
  console.log(event.event, event.data.id);
  return new Response(null, { status: 204 });
}
```
