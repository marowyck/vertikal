import { createHmac, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';

const SECRET = process.env.VERTIKAL_WEBHOOK_SECRET;

function isFromVertikal(rawBody, header) {
  const [, time, signature] = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(header ?? '') ?? [];
  if (!time || Math.abs(Date.now() / 1000 - Number(time)) > 300) return false;
  const expected = createHmac('sha256', SECRET).update(`${time}.${rawBody}`).digest();
  return timingSafeEqual(expected, Buffer.from(signature, 'hex'));
}

createServer(async (request, response) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const rawBody = Buffer.concat(chunks).toString();
  if (!isFromVertikal(rawBody, request.headers['vertikal-signature'])) return response.writeHead(401).end();
  response.writeHead(204).end();
  const { event, data } = JSON.parse(rawBody);
  console.log(event, data.id);
}).listen(process.env.PORT ?? 8080);
