/** Moves between views without loading the page again. Every view has an address of its own. */
export function go(address: string, { replace = false } = {}): void {
  history[replace ? 'replaceState' : 'pushState'](null, '', address);
  // Synchronous: the view that leaves has left when this returns.
  dispatchEvent(new PopStateEvent('popstate'));
}

/** Draws the same view again. */
export const reload = () => go(location.pathname + location.search, { replace: true });
