export const esc = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export interface Head {
  lang: string;
  title: string;
  description: string;
  version: string;
  script?: string;
  styles: string[];
  extra?: string;
  /** Template whose colour lights the page. */
  light?: string;
}

/** The guide exists in English and Portuguese. */
export const docsPath = (tag: string) => (tag === 'pt-BR' ? '/pt-br/docs/' : '/docs/');
/** So do the legal texts. */
export const legalPath = (tag: string) => (tag === 'pt-BR' ? '/pt-br/legal/' : '/legal/');

export const page = (head: Head, body: string) => `<!doctype html>
<html lang="${head.lang}"${head.light ? ` data-light="${head.light}"` : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(head.title)}</title>
<meta name="description" content="${esc(head.description)}">
<meta name="theme-color" content="#08090b">
<link rel="icon" href="/assets/icon.png" type="image/png">
<link rel="preload" href="/assets/fonts/display-latin.woff2" as="font" type="font/woff2" crossorigin>
${head.styles.map((name) => `<link rel="stylesheet" href="/assets/${name}.css?v=${head.version}">`).join('\n')}
${head.extra ?? ''}
${head.script ? `<script type="module" src="/assets/${head.script}.js?v=${head.version}"></script>` : ''}
</head>
<body>
${body}
</body>
</html>
`;
