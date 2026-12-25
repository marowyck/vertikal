/** What the panel of clients and that of administrators share: who is here, the menu, and which view the address asks for. */
import { closeLanguageMenu, rememberLanguage } from '../languages.ts';
import { call, failureOf, type Me, reasonFor, texts } from './api.ts';
import { matchPath } from './match-path.ts';
import { go, reload } from './router.ts';
import { attempt, button, element, emptyState, type View } from './ui.ts';

const byId = (id: string) => document.getElementById(id)!;

/** On a small screen the menu comes over the page. */
function openMenu(open: boolean): void {
  const panel = document.querySelector<HTMLElement>('.panel')!;
  if (panel.classList.contains('menu-open') === open) return;
  panel.classList.toggle('menu-open', open);
  document.querySelector('main')!.inert = open;
  byId('menu').setAttribute('aria-expanded', String(open));
  if (open) document.querySelector<HTMLElement>('.side nav a')!.focus();
  else byId('menu').focus();
}

/** Who is signed in. Someone who belongs in the other panel is sent there. */
export async function enter(kind: Me['kind']): Promise<Me> {
  closeLanguageMenu(document.querySelector<HTMLDetailsElement>('.me')!);
  for (const choice of document.querySelectorAll<HTMLButtonElement>('[data-language]')) choice.addEventListener('click', () => {
    rememberLanguage(choice.dataset.language!);
    location.reload();
  });
  byId('menu').addEventListener('click', () => openMenu(true));
  byId('menu-close').addEventListener('click', () => openMenu(false));
  addEventListener('keydown', ({ key }) => { if (key === 'Escape') openMenu(false); });
  byId('sign-out').addEventListener('click', ({ currentTarget }) => void attempt(currentTarget as HTMLButtonElement, async () => {
    await call('POST', '/logout');
    sessionStorage.clear();
    location.replace(texts.enter);
  }));
  const me = await call<Me>('GET', '/me');
  if (me.kind !== kind) {
    location.replace(me.kind === 'admin' ? texts.admin : texts.app);
    // The page is leaving. Nothing else should run.
    await new Promise(() => {});
  }
  byId('client').textContent = me.client ?? 'Vertikal';
  byId('email').textContent = me.email;
  byId('initial').textContent = me.email.slice(0, 1).toUpperCase();
  return me;
}

export interface Route {
  /** After the base, such as `clients/:id`. The first one that matches is used. */
  path: string;
  view: View;
  /** The item of the menu it belongs to. */
  item: string;
  title: string;
}

/** The first route opens when the address names none. */
export function openViews(base: string, routes: Route[], onOpen: () => void = () => {}): void {
  const main = document.querySelector('main')!;
  let leaving = new AbortController();
  let first = true;

  async function open(): Promise<void> {
    leaving.abort();
    leaving = new AbortController();
    const { signal } = leaving;
    const path = location.pathname.slice(base.length).replace(/^\/|\/$/g, '');
    const parameters = new URLSearchParams(location.search);
    const route = routes.find((each) => {
      const values = matchPath(each.path, path);
      for (const [name, value] of Object.entries(values ?? {})) parameters.set(name, value);
      return values;
    });
    if (!route) return go(`${base}/${routes[0]!.path}`, { replace: true });
    for (const link of document.querySelectorAll<HTMLAnchorElement>('.side a:not(.wordmark)')) {
      if (link.pathname === `${base}/${route.item}`) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    openMenu(false);
    for (const dialog of document.querySelectorAll('dialog')) dialog.close();
    byId('toast').hidden = true;
    const root = element('div', { className: 'view' });
    root.dataset.view = route.path.split('/')[0]!;
    main.replaceChildren(root);
    window.scrollTo(0, 0);
    document.title = `${route.title} | Vertikal`;
    onOpen();
    const work = Promise.resolve(route.view(root, parameters, signal));
    // Where a new page would start being read. Not on the first one, where the browser does it.
    if (!first) root.querySelector('h1')?.focus();
    first = false;
    try {
      await work;
    } catch (error) {
      if (signal.aborted) return;
      root.append(emptyState(reasonFor(failureOf(error).code), '', button(texts.panel.common.retry, reload, 'button quiet')));
    }
  }
  addEventListener('popstate', () => void open());
  document.addEventListener('click', (event) => {
    const link = (event.target as Element).closest?.('a');
    if (!link || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || link.target || link.origin !== location.origin) return;
    // Links inside the page, and downloads, which are answered by the server.
    if (!link.pathname.startsWith(`${base}/`) || link.pathname.startsWith('/app/api/') || (link.hash && link.pathname === location.pathname)) return;
    event.preventDefault();
    go(link.pathname + link.search);
  });
  void open();
}
