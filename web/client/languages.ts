/** Menus are <details>; this makes one close like a menu. */
export function closeLanguageMenu(menu = document.querySelector<HTMLDetailsElement>('.languages')!): void {
  document.addEventListener('click', (event) => { if (!menu.contains(event.target as Node)) menu.open = false; });
  menu.addEventListener('keydown', ({ key }) => {
    if (key !== 'Escape') return;
    menu.open = false;
    menu.querySelector('summary')!.focus();
  });
}

/** The addresses of the panels have no language in them. The server reads this to know which page to send. */
export function rememberLanguage(tag: string): void {
  document.cookie = `language=${tag}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
}
