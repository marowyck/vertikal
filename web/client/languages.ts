/** The language list is a <details>; this makes it close like a menu. */
export function closeLanguageMenu(): void {
  const languages = document.querySelector<HTMLDetailsElement>('.languages')!;
  document.addEventListener('click', (event) => { if (!languages.contains(event.target as Node)) languages.open = false; });
  languages.addEventListener('keydown', ({ key }) => {
    if (key !== 'Escape') return;
    languages.open = false;
    languages.querySelector('summary')!.focus();
  });
}
