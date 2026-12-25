/** Behaviour shared by the pages made to be read: the menu, and the list of sections beside the text. */
export function reading(): void {
  // --- On a phone the list of pages starts closed ---
  const menu = document.querySelector<HTMLDetailsElement>('.menu')!;
  const narrow = matchMedia('(max-width: 900px)');
  const fold = () => { menu.open = !narrow.matches; };
  narrow.addEventListener('change', fold);
  fold();
  menu.addEventListener('click', ({ target }) => { if (narrow.matches && (target as Element).closest('a')) menu.open = false; });
  menu.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
  if (narrow.matches || !location.hash) scrollTo(0, location.hash ? scrollY : 0);

  // --- The section being read, in the list beside the page ---
  const entries = [...document.querySelectorAll<HTMLAnchorElement>('.toc a')];
  const targets = entries.map((entry) => document.getElementById(entry.hash.slice(1))!);
  const mark = () => {
    const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
    const index = atEnd ? targets.length - 1 : targets.findLastIndex((target) => target.getBoundingClientRect().top < 140);
    entries.forEach((entry, i) => entry.classList.toggle('on', i === Math.max(0, index)));
  };
  if (entries.length) {
    addEventListener('scroll', mark, { passive: true });
    mark();
  }
}
