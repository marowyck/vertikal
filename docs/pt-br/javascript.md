# Biblioteca JavaScript

Para Node e outros servidores, com tipos para cada campo de cada template e nenhuma dependência. Não use no navegador: a chave ficaria pública.

## Instale

A biblioteca está na pasta `sdk` do repositório e ainda não está no npm. Gere um pacote e instale no seu projeto:

```sh
npm install
npm run build:sdk
npm pack ./sdk
cd ../seu-projeto && npm install ../vertikal/vertikal-1.1.0.tgz
```

## Gere um vídeo

```js
import { Vertikal } from 'vertikal';

const vertikal = new Vertikal({ apiKey: process.env.VERTIKAL_KEY, baseUrl: 'http://localhost:3400' });

const { id } = await vertikal.videos.create({
  template: 'event-invite',
  format: '4:5',
  data: {
    title: 'Pão de fermentação natural para iniciantes',
    date: '2027-05-15',
    venue: 'Padaria Rosa',
    photos: ['https://images.unsplash.com/photo-1509440159596-0249088772ff?w=1800&fm=jpg'],
    callToAction: 'Garanta sua vaga',
    contact: 'rosa.example',
    primaryColor: '#2B4C7E',
  },
});

const video = await vertikal.videos.waitUntilReady(id, {
  onProgress: ({ progress }) => console.log(`${progress}%`),
});
console.log(video.url);
```

`waitUntilReady` espera até dez minutos. Lança `VideoFailedError` se o vídeo falhar e `WaitTimeoutError` se o tempo acabar.

## Tudo o que ela faz

```js
await vertikal.preview({ template, data });              // uma imagem por cena
await vertikal.videos.createBatch(requests);             // até 100
await vertikal.videos.get(id);
await vertikal.videos.list({ status: 'ready' });         // uma página
await vertikal.videos.delete(id);
await vertikal.usage();

const { reference } = await vertikal.files.upload(bytes, { name: 'logo.png' });  // foto, logo ou música
const brand = await vertikal.brands.create({ name: 'Brasa', logoUrl: reference });  // marca salva

for await (const video of vertikal.videos.listAll()) {   // todas as páginas
  console.log(video.id, video.status);
}
```

## Erros e novas tentativas

Problemas de conexão, `429` e de `502` a `504` são tentados de novo até três vezes, esperando o tempo que a API pedir. Toda criação leva um `Idempotency-Key`, então uma nova tentativa nunca gera um segundo vídeo. Para ter a mesma garantia quando o seu programa reinicia, escolha a chave:

```js
await vertikal.videos.create(request, { idempotencyKey: `pedido-${order.id}` });
```

Uma recusa lança `VertikalError`:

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

`verifyWebhook` confere a assinatura e a data e devolve a mensagem. Passe o corpo como texto, antes de interpretar o JSON.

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
