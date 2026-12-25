/** The request behind each sample video, shortened to what fits beside it. */
import type { TemplateDefinition } from '../../src/modules/catalog/index.ts';
import { exampleOf } from '../docs/template-page.ts';
import { type ShowcaseId, type ShowcaseLanguage, TAGS } from '../showcase.ts';
import { esc } from './html.ts';

export interface CodeLine {
  html: string;
  /** Scene that the line describes. */
  scene?: string;
}

/** Which fields appear, and in which scene each one is seen. */
const SHOWN: Record<ShowcaseId, [field: string, scene?: string][]> = {
  'product-offer': [['productName', 'product'], ['headline', 'product'], ['photos', 'product'], ['benefits', 'benefits'], ['price', 'price'], ['originalPrice', 'price'], ['callToAction', 'closing'], ['contact', 'closing'], ['primaryColor']],
  'property-spotlight': [['title', 'opening'], ['city', 'opening'], ['photos', 'tour'], ['bedrooms', 'features'], ['area', 'features'], ['price', 'price'], ['agent', 'contact'], ['primaryColor']],
  'event-invite': [['date', 'date'], ['endDate', 'date'], ['title', 'title'], ['venue', 'title'], ['photos', 'title'], ['lineup', 'lineup'], ['callToAction', 'closing'], ['contact', 'closing'], ['primaryColor']],
  'job-opening': [['role', 'role'], ['company', 'role'], ['location', 'terms'], ['workModel', 'terms'], ['salary', 'salary'], ['requirements', 'requirements'], ['benefits', 'benefits'], ['contact', 'apply'], ['primaryColor']],
  story: [['slides'], ['callToAction', 'closing'], ['contact', 'closing'], ['primaryColor']],
};

const key = (name: string) => `<span class="k">"${esc(name)}"</span>: `;

function short(value: unknown): string {
  if (typeof value === 'string') return `<span class="s">"${/^https?:/.test(value) ? 'https://…' : esc(value)}"</span>`;
  if (Array.isArray(value)) return `[${short(value[0])}${value.length > 1 ? ', …' : ''}]`;
  if (typeof value === 'object' && value) return `{ ${Object.entries(value).slice(0, 2).map(([name, child]) => key(name) + short(child)).join(', ')}${Object.keys(value).length > 2 ? ', …' : ''} }`;
  return `<span class="s">${String(value)}</span>`;
}

export function requestLines(template: TemplateDefinition, language: ShowcaseLanguage): CodeLine[] {
  const data = exampleOf(template, TAGS[language]);
  const shown = SHOWN[template.id as ShowcaseId].filter(([field]) => data[field] !== undefined);
  return [
    { html: '{' },
    { html: `  ${key('template')}${short(template.id)},` },
    { html: `  ${key('data')}{` },
    ...shown.flatMap(([field, scene], index): CodeLine[] => {
      const comma = index < shown.length - 1 ? ',' : '';
      if (field === 'slides') {
        const slides = data.slides as { title: string }[];
        return [
          { html: `    ${key('slides')}[` },
          ...slides.map(({ title }, i) => ({ html: `      { ${key('title')}${short(title)}, … }${i < slides.length - 1 ? ',' : ''}`, scene: `slide-${i + 1}` })),
          { html: `    ]${comma}` },
        ];
      }
      return [{ html: `    ${key(field)}${short(data[field])}${comma}`, ...(scene ? { scene } : {}) }];
    }),
    { html: '  }' },
    { html: '}' },
  ];
}

export const snippets = {
  JavaScript: { language: 'js', code: `import { Vertikal } from 'vertikal';

const vertikal = new Vertikal({ apiKey, baseUrl });
const request = { template: 'product-offer', format: '4:5', data };

// 1. One picture per scene
const { images } = await vertikal.preview(request);

// 2. The video
const { id } = await vertikal.videos.create(request, {
  idempotencyKey: 'offer-4821',
});

// 3. Wait here, or let a webhook tell you
const video = await vertikal.videos.waitUntilReady(id);
console.log(video.url, video.posterUrl);` },
  curl: { language: 'bash', code: `# 1. One picture per scene
curl https://YOUR_HOST/v1/previews \\
  -H "Authorization: Bearer $VERTIKAL_KEY" \\
  -H "Content-Type: application/json" \\
  -d @offer.json

# 2. The video
curl https://YOUR_HOST/v1/videos \\
  -H "Authorization: Bearer $VERTIKAL_KEY" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: offer-4821" \\
  -d @offer.json

# 3. "url" and "posterUrl" appear when "status" is "ready"
curl https://YOUR_HOST/v1/videos/VIDEO_ID \\
  -H "Authorization: Bearer $VERTIKAL_KEY"` },
  Python: { language: 'python', code: `import os, time, requests

api = requests.Session()
api.headers["Authorization"] = f"Bearer {os.environ['VERTIKAL_KEY']}"
offer = {"template": "product-offer", "format": "4:5", "data": data}

# 1. One picture per scene
images = api.post(f"{host}/v1/previews", json=offer).json()["images"]

# 2. The video
created = api.post(f"{host}/v1/videos", json=offer,
                   headers={"Idempotency-Key": "offer-4821"}).json()

# 3. Wait here, or let a webhook tell you
while True:
    time.sleep(2)
    video = api.get(f"{host}/v1/videos/{created['id']}").json()
    if video["status"] in ("ready", "failed"):
        break
print(video["url"] or video["error"])` },
};
