/** Tabs with the keyboard behaviour people expect: arrows move, only the current one is in the tab order. */
export function tabs(list: HTMLElement): void {
  const all = [...list.querySelectorAll<HTMLButtonElement>('[role=tab]')];
  const select = (tab: HTMLButtonElement) => {
    for (const other of all) {
      const active = other === tab;
      other.setAttribute('aria-selected', String(active));
      other.tabIndex = active ? 0 : -1;
      document.getElementById(other.getAttribute('aria-controls')!)!.hidden = !active;
    }
  };
  all.forEach((tab, index) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', ({ key }) => {
      const step = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      const next = all[(index + step + all.length) % all.length]!;
      select(next);
      next.focus();
    });
  });
}

export function copyFrom(button: HTMLButtonElement, text: () => string): void {
  const label = button.textContent;
  button.addEventListener('click', async () => {
    await navigator.clipboard.writeText(text());
    button.textContent = button.dataset.copied!;
    setTimeout(() => (button.textContent = label), 1600);
  });
}
