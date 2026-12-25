export const DOCS_LOCALES = [
  { id: 'en', tag: 'en', name: 'English', path: '/docs/', home: '/' },
  { id: 'pt-br', tag: 'pt-BR', name: 'Português', path: '/pt-br/docs/', home: '/pt-br/' },
] as const;

export type DocsLocale = (typeof DOCS_LOCALES)[number];

const en = {
  site: 'Vertikal docs',
  groups: { start: 'Start', guides: 'Guides', templates: 'Templates', operate: 'Run it yourself' },
  reference: 'API reference',
  playground: 'Playground', language: 'Language', skip: 'Skip to content', menu: 'All pages', onThisPage: 'On this page',
  search: 'Search the docs', noResults: 'Nothing found. Try another word.', results: 'Search results',
  copy: 'Copy', copied: 'Copied', previous: 'Previous', next: 'Next', enter: 'Sign in',
  home: {
    menu: 'Overview', title: 'Guide', description: 'How to make videos with Vertikal: on the screen, through the API or on your own server.',
    paths: {
      panel: { title: 'Without code', text: 'Fill in a form or send a spreadsheet in the panel.' },
      quickstart: { title: 'With the API', text: 'Send JSON from your program and get an MP4 back.' },
      install: { title: 'On your server', text: 'Install it with Docker and look after your own clients.' },
    },
    templates: 'What you can make', pages: 'Everything in this guide',
    referenceNote: 'Every address, field and answer of the API, with a form to try each one.',
  },
  templates: { title: 'Templates', description: 'Each template is a kind of video, with its own fields, rhythm and scenes. All of them work in the three formats.' },
  template: {
    scenes: 'Scenes', scenesNote: 'Real frames, made with the example below.', fields: 'Fields', example: 'Example',
    exampleNote: 'A complete request. Change the texts and send it.', required: 'required', optional: 'optional',
    text: 'text', number: 'number', integer: 'whole number', list: 'list', object: 'object', url: 'URL', date: 'date', color: 'colour',
    upTo: 'up to {max} characters', items: '{min} to {max} items', range: '{min} to {max}', options: 'One of', default: 'Default',
    data: 'These go inside `data`.', scene: 'Scene {n}', sample: 'Sample video of this template', tryIt: 'Try it in the playground', format: 'Format',
  },
};

const ptBr: typeof en = {
  site: 'Guia do Vertikal',
  groups: { start: 'Começar', guides: 'Guias', templates: 'Templates', operate: 'Rodar por conta própria' },
  reference: 'Referência da API',
  playground: 'Playground', language: 'Idioma', skip: 'Ir para o conteúdo', menu: 'Todas as páginas', onThisPage: 'Nesta página',
  search: 'Buscar no guia', noResults: 'Nada encontrado. Tente outra palavra.', results: 'Resultados da busca',
  copy: 'Copiar', copied: 'Copiado', previous: 'Anterior', next: 'Próxima', enter: 'Entrar',
  home: {
    menu: 'Visão geral', title: 'Guia', description: 'Como fazer vídeos com o Vertikal: pela tela, pela API ou no seu próprio servidor.',
    paths: {
      panel: { title: 'Sem programar', text: 'Preencha um formulário ou envie uma planilha no painel.' },
      quickstart: { title: 'Com a API', text: 'Envie um JSON do seu programa e receba um MP4.' },
      install: { title: 'No seu servidor', text: 'Instale com Docker e cuide dos seus próprios clientes.' },
    },
    templates: 'O que dá para fazer', pages: 'Tudo o que há neste guia',
    referenceNote: 'Cada endereço, campo e resposta da API, em inglês, com um formulário para testar.',
  },
  templates: { title: 'Templates', description: 'Cada template é um tipo de vídeo, com campos, ritmo e cenas próprios. Todos funcionam nos três formatos.' },
  template: {
    scenes: 'Cenas', scenesNote: 'Quadros reais, gerados com o exemplo abaixo.', fields: 'Campos', example: 'Exemplo',
    exampleNote: 'Um pedido completo. Troque os textos e envie.', required: 'obrigatório', optional: 'opcional',
    text: 'texto', number: 'número', integer: 'número inteiro', list: 'lista', object: 'objeto', url: 'URL', date: 'data', color: 'cor',
    upTo: 'até {max} caracteres', items: 'de {min} a {max} itens', range: 'de {min} a {max}', options: 'Um destes', default: 'Padrão',
    data: 'Todos vão dentro de `data`.', scene: 'Cena {n}', sample: 'Vídeo de exemplo deste template', tryIt: 'Testar no playground', format: 'Formato',
  },
};

export const docsTexts: Record<DocsLocale['id'], typeof en> = { en, 'pt-br': ptBr };
export type DocsTexts = typeof en;
