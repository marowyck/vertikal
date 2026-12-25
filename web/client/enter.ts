/** Asking for a link, and using it. */
import { closeLanguageMenu, rememberLanguage } from './languages.ts';
import { call, failureOf, language, type Me, reasonFor, texts } from './panel/api.ts';
import { fill } from './form.ts';
import { fillSite } from './site-config.ts';

const { enter: m } = texts.panel;
const ask = document.querySelector<HTMLFormElement>('#ask')!;
const confirm = document.querySelector<HTMLFormElement>('#confirm')!;
const sent = document.querySelector<HTMLElement>('#sent')!;
const problem = document.querySelector<HTMLElement>('#problem')!;
const email = ask.querySelector('input')!;
closeLanguageMenu();
fillSite();

const show = (part: HTMLElement) => {
  for (const other of [ask, confirm, sent]) other.hidden = other !== part;
  problem.textContent = '';
};
/** To the address that asked for the sign-in, when it belongs to this person's panel. */
const go = (kind: Me['kind']) => {
  const base = kind === 'admin' ? texts.admin : texts.app;
  const wanted = localStorage.getItem('vertikal-return') ?? '';
  localStorage.removeItem('vertikal-return');
  rememberLanguage(language);
  location.replace(wanted.startsWith(`${base}/`) ? wanted : base);
};

// The token is only in the address, after the "#". It leaves the history as soon as it is read.
const token = location.hash.slice(1);
// The link opened in a tab that was already here, which changes the address without loading the page.
addEventListener('hashchange', () => { if (location.hash) location.reload(); });
if (token) {
  history.replaceState(null, '', location.pathname);
  show(confirm);
} else {
  show(ask);
  // Someone who is already in has nothing to do here.
  fetch('/app/api/me').then(async (response) => { if (response.ok) go(((await response.json()) as Me).kind); }, () => {});
}

async function run(form: HTMLFormElement, work: () => Promise<void>): Promise<void> {
  const button = form.querySelector('button')!;
  button.disabled = true;
  problem.textContent = '';
  try {
    await work();
  } catch (error) {
    const { code } = failureOf(error);
    if (code === 'link_invalid') show(ask);
    problem.textContent = code === 'link_invalid' ? m.expired : code === 'validation_failed' ? texts.panel.errors.invalid_email : reasonFor(code);
  } finally {
    button.disabled = false;
  }
}
// Some mail programs open every link to look for danger. Only a click uses it up.
confirm.addEventListener('submit', (event) => {
  event.preventDefault();
  void run(confirm, async () => go((await call<{ kind: Me['kind'] }>('POST', '/enter', { body: { token } })).kind));
});
ask.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!email.value.trim() || !email.checkValidity()) {
    problem.textContent = texts.panel.errors.invalid_email;
    email.focus();
    return;
  }
  void run(ask, async () => {
    await call('POST', '/login', { body: { email: email.value.trim(), language } });
    sent.querySelector('p')!.textContent = fill(m.sent, { email: email.value.trim() });
    show(sent);
    sent.querySelector('h1')!.focus();
  });
});
document.querySelector('#again')!.addEventListener('click', () => {
  show(ask);
  email.select();
});
