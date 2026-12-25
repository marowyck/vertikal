/** The panel of a client: who is here, and which view the address asks for. */
import { closeLanguageMenu } from './languages.ts';
import { accountView } from './panel/account.ts';
import { call, failureOf, type Me, reasonFor, texts } from './panel/api.ts';
import { brandsView } from './panel/brands.ts';
import { createView } from './panel/create.ts';
import { filesView } from './panel/files.ts';
import { limitUploads } from './panel/media.ts';
import { attempt, button, element, emptyState, type View } from './panel/ui.ts';
import { usageView } from './panel/usage.ts';
import { videosView } from './panel/videos.ts';

const main = document.querySelector('main')!;
closeLanguageMenu();
// The language changes and the view stays.
for (const link of document.querySelectorAll<HTMLAnchorElement>('.languages a')) link.addEventListener('click', () => { link.hash = location.hash; });
document.getElementById('sign-out')!.addEventListener('click', ({ currentTarget }) => void attempt(currentTarget as HTMLButtonElement, async () => {
  await call('POST', '/logout');
  sessionStorage.clear();
  location.replace(texts.enter);
}));

const me = await call<Me>('GET', '/me');
if (me.kind === 'admin') location.replace(texts.admin);
document.getElementById('client')!.textContent = me.client ?? '';
document.getElementById('email')!.textContent = me.email;
limitUploads(me);

const views: Record<string, View> = { videos: videosView, create: createView, files: filesView, brands: brandsView, usage: usageView, account: accountView(me) };
let leaving = new AbortController();
let first = true;

async function open(): Promise<void> {
  leaving.abort();
  leaving = new AbortController();
  const { signal } = leaving;
  const [, name = 'videos', query] = /^#\/(\w+)(?:\?(.*))?$/.exec(location.hash) ?? [];
  const view = Object.hasOwn(views, name) ? name : 'videos';
  delete document.documentElement.dataset.light;
  for (const link of document.querySelectorAll<HTMLAnchorElement>('.side nav a')) {
    if (link.hash === `#/${view}`) {
      link.setAttribute('aria-current', 'page');
      // On a phone the menu is a strip that scrolls.
      link.scrollIntoView({ block: 'nearest', inline: 'center' });
    } else link.removeAttribute('aria-current');
  }
  const root = element('div', { className: `view ${view}` });
  main.replaceChildren(root);
  window.scrollTo(0, 0);
  const title = texts.panel.nav[view as 'videos'];
  document.title = `${title} | Vertikal`;
  const work = Promise.resolve(views[view]!(root, new URLSearchParams(query), signal));
  // Where a new page would start being read. Not on the first one, where the browser does it.
  if (!first) root.querySelector('h1')?.focus();
  first = false;
  try {
    await work;
  } catch (error) {
    if (signal.aborted) return;
    root.append(emptyState(reasonFor(failureOf(error).code), '', button(texts.panel.common.retry, () => void open(), 'button')));
  }
}
addEventListener('hashchange', () => void open());
void open();
