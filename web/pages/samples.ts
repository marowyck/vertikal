/** The request behind each sample video, shortened to what fits beside it. `scene` links a line to its moment. */
export interface CodeLine {
  html: string;
  scene?: number;
}

const requests = {
  en: { title: 'Contemporary home with garden and open deck', city: 'Austin', price: '1285000', phone: '+1 512 555 0142' },
  'pt-br': { title: 'Casa contemporânea com jardim e deck integrado', city: 'São Paulo', price: '2450000', phone: '(11) 95555-0142' },
  es: { title: 'Casa contemporánea con jardín y terraza', city: 'Barcelona', price: '1450000', phone: '+34 600 555 142' },
};

const key = (name: string) => `<span class="k">"${name}"</span>: `;
const text = (value: string) => `<span class="s">"${value}"</span>`;

export function requestLines(video: keyof typeof requests, color: string): CodeLine[] {
  const r = requests[video];
  return [
    { html: '{' },
    { html: `  ${key('template')}${text('property-spotlight')},` },
    { html: `  ${key('data')}{` },
    { html: `    ${key('title')}${text(r.title)},`, scene: 0 },
    { html: `    ${key('city')}${text(r.city)},`, scene: 0 },
    { html: `    ${key('photos')}[${text('https://…')}, …],`, scene: 1 },
    { html: `    ${key('bedrooms')}4,`, scene: 2 },
    { html: `    ${key('area')}312,`, scene: 2 },
    { html: `    ${key('price')}${r.price},`, scene: 3 },
    { html: `    ${key('agent')}{`, scene: 4 },
    { html: `      ${key('name')}${text('Helena Duarte')},`, scene: 4 },
    { html: `      ${key('phone')}${text(r.phone)}`, scene: 4 },
    { html: '    },', scene: 4 },
    { html: `    ${key('primaryColor')}<span class="s" data-color-value>"${color}"</span>` },
    { html: '  }' },
    { html: '}' },
  ];
}

export const snippets = {
  curl: `# 1. Create
curl https://YOUR_HOST/v1/videos \\
  -H "Authorization: Bearer $VERTIKAL_KEY" \\
  -H "Idempotency-Key: listing-4821" \\
  -H "Content-Type: application/json" \\
  -d @listing.json
# {"id":"0c2f…","status":"queued", …}

# 2 and 3. Follow, then open "url" when "status" is "ready"
curl https://YOUR_HOST/v1/videos/0c2f… \\
  -H "Authorization: Bearer $VERTIKAL_KEY"`,
  'Node.js': `const headers = {
  Authorization: \`Bearer \${process.env.VERTIKAL_KEY}\`,
  "Content-Type": "application/json",
};

const created = await fetch(\`\${host}/v1/videos\`, {
  method: "POST",
  headers: { ...headers, "Idempotency-Key": "listing-4821" },
  body: JSON.stringify({ template: "property-spotlight", data }),
}).then((r) => r.json());

let video;
do {
  await new Promise((r) => setTimeout(r, 2000));
  video = await fetch(\`\${host}/v1/videos/\${created.id}\`, { headers })
    .then((r) => r.json());
} while (video.status === "queued" || video.status === "rendering");

console.log(video.url ?? video.error);`,
  Python: `import os, time, requests

api = requests.Session()
api.headers["Authorization"] = f"Bearer {os.environ['VERTIKAL_KEY']}"

created = api.post(
    f"{host}/v1/videos",
    json={"template": "property-spotlight", "data": data},
    headers={"Idempotency-Key": "listing-4821"},
).json()

while True:
    time.sleep(2)
    video = api.get(f"{host}/v1/videos/{created['id']}").json()
    if video["status"] in ("ready", "failed"):
        break

print(video["url"] or video["error"])`,
};
