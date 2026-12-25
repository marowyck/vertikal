/** What the operator of the server set, shown where the pages leave room for it. */
export interface SiteConfig {
  contactEmail: string | null;
  demoKey: string | null;
  /** Null until every detail is set: a contract with gaps is a draft. */
  legal: { name: string; id: string; address: string; jurisdiction: string; email: string; retention: number } | null;
}

export const siteConfig: Promise<SiteConfig> = fetch('/site-config.json').then((response) => response.json() as Promise<SiteConfig>);

/** A failed request leaves the page as it was written: without contact, and with the notice of draft. */
export function fillSite(): void {
  siteConfig.then(({ contactEmail, legal }) => {
    if (contactEmail) {
      for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-contact]')) {
        link.href = `mailto:${contactEmail}${link.dataset.subject ? `?subject=${encodeURIComponent(link.dataset.subject)}` : ''}`;
        link.closest<HTMLElement>('[hidden]')!.hidden = false;
      }
    }
    if (!legal) return;
    for (const place of document.querySelectorAll<HTMLElement>('[data-legal]')) place.textContent = String(legal[place.dataset.legal as keyof typeof legal]);
    document.querySelector('.unsigned')?.remove();
  }, () => {});
}
