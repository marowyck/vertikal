/** Gives the API reference, drawn by Swagger UI, the header of the rest of the site. */
export {};
// Loaded as a plain script: the braces keep its names out of the way of Swagger UI.
{
  const portuguese = document.referrer ? new URL(document.referrer).pathname.startsWith('/pt-br/') : navigator.language.startsWith('pt');
  const home = portuguese ? '/pt-br/' : '/';
  document.documentElement.classList.add('dark-mode');
  const header = document.createElement('header');
  header.className = 'bar';
  const link = (text: string, href: string, name = '') => {
    const a = document.createElement('a');
    Object.assign(a, { textContent: text, href, className: name });
    return a;
  };
  const nav = document.createElement('nav');
  nav.append(link('Guide', `${home}docs/`), link('Playground', `${home}playground/`, 'to-play'), link('OpenAPI file', '/docs/api/json', 'to-docs'));
  header.append(link('Vertikal', home, 'wordmark'), nav);
  document.body.prepend(header);
}
