import { closeLanguageMenu } from './languages.ts';
import { reading } from './reading.ts';
import { fillSite } from './site-config.ts';
import { tabs } from './tabs.ts';

const $ = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;
closeLanguageMenu();
reading();
fillSite();
const ratios = document.querySelector<HTMLElement>('.ratios');
if (ratios) tabs(ratios);

// --- Copy buttons ---
const copied = $<HTMLElement>('main').dataset.copied!;
for (const button of document.querySelectorAll<HTMLButtonElement>('.copy')) {
  const label = button.textContent;
  button.hidden = false;
  button.addEventListener('click', async () => {
    await navigator.clipboard.writeText(button.closest('figure')!.querySelector('code')!.textContent!);
    button.textContent = copied;
    setTimeout(() => (button.textContent = label), 1600);
  });
}

// --- Search ---
interface Entry { page: string; heading: string; href: string; text: string }
const input = $<HTMLInputElement>('.search input');
const results = $<HTMLElement>('#results');
const fold1 = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
let index: Promise<(Entry & { search: [string, string] })[]> | undefined;
const load = () => (index ??= fetch(input.dataset.index!).then((r) => r.json()).then((list: Entry[]) =>
  list.map((entry) => ({ ...entry, search: [fold1(`${entry.page} ${entry.heading}`), fold1(entry.text)] as [string, string] }))));
input.addEventListener('focus', () => void load().catch(() => { index = undefined; }));

let active = -1;
function choose(next: number): void {
  const options = [...results.querySelectorAll('a')];
  active = options.length ? (next + options.length) % options.length : -1;
  options.forEach((option, i) => option.setAttribute('aria-selected', String(i === active)));
  if (active < 0) return input.removeAttribute('aria-activedescendant');
  input.setAttribute('aria-activedescendant', options[active]!.id);
  options[active]!.scrollIntoView({ block: 'nearest' });
}
function close(): void {
  results.hidden = true;
  input.setAttribute('aria-expanded', 'false');
}
async function search(): Promise<void> {
  const words = fold1(input.value).split(/\s+/).filter(Boolean);
  if (words.length === 0) return close();
  const list = await load();
  const found = list
    .map((entry) => ({ entry, score: words.reduce((sum, word) => sum + (entry.search[0].includes(word) ? 10 : entry.search[1].includes(word) ? 1 : -1000), 0) }))
    .filter(({ score }) => score > 0).sort((a, b) => b.score - a.score).slice(0, 8);
  results.replaceChildren(...found.map(({ entry }, i) => {
    const link = document.createElement('a');
    link.href = entry.href;
    link.id = `result-${i}`;
    link.tabIndex = -1;
    link.setAttribute('role', 'option');
    const title = document.createElement('strong');
    title.textContent = entry.heading ? `${entry.page} › ${entry.heading}` : entry.page;
    const at = Math.max(0, fold1(entry.text).indexOf(words[0]!) - 30);
    const text = document.createElement('span');
    text.textContent = (at ? '…' : '') + entry.text.slice(at, at + 110);
    link.append(title, text);
    return link;
  }));
  if (!found.length) results.textContent = results.dataset.empty!;
  results.hidden = false;
  input.setAttribute('aria-expanded', 'true');
  choose(0);
}
input.addEventListener('input', () => void search());
input.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    choose(active + (event.key === 'ArrowDown' ? 1 : -1));
  } else if (event.key === 'Enter') results.querySelectorAll('a')[active]?.click();
  else if (event.key === 'Escape') close();
});
document.addEventListener('click', ({ target }) => { if (!$('.search').contains(target as Node)) close(); });
results.addEventListener('click', close);
document.addEventListener('keydown', (event) => {
  if (event.key !== '/' || event.ctrlKey || event.metaKey || (event.target as Element).matches('input, textarea, select')) return;
  event.preventDefault();
  input.focus();
});
