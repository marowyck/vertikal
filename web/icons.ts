/** Drawn on a 20 by 20 grid, in the colour of the text. Always next to a name, or in a button that has one. */
const PATHS = {
  videos: '<rect x="2.5" y="4" width="15" height="12" rx="2"/><path d="m8.5 7.5 4 2.5-4 2.5z"/>',
  create: '<path d="M10 4v12M4 10h12"/>',
  sheet: '<rect x="2.5" y="3.5" width="15" height="13" rx="2"/><path d="M2.5 8h15M2.5 12.2h15M8 8v8.5"/>',
  files: '<rect x="2.5" y="3.5" width="15" height="13" rx="2"/><circle cx="7" cy="8" r="1.4"/><path d="m3 14.5 4-3.5 2.7 2.2 3.3-3.4 4.2 4"/>',
  brands: '<path d="M10.8 2.8h5.4a1 1 0 0 1 1 1v5.4L9.6 16.8a1.4 1.4 0 0 1-2 0l-4.4-4.4a1.4 1.4 0 0 1 0-2z"/><circle cx="13.6" cy="6.4" r="1.1"/>',
  usage: '<path d="M4 16.5V11M10 16.5v-13M16 16.5V8"/>',
  account: '<circle cx="10" cy="7" r="3.2"/><path d="M3.8 16.8c.8-3 3.2-4.6 6.2-4.6s5.4 1.6 6.2 4.6"/>',
  clients: '<circle cx="7.4" cy="7.4" r="2.8"/><path d="M2.4 16.2c.6-2.7 2.6-4 5-4s4.4 1.3 5 4M13 4.900a2.7 2.7 0 0 1 0 5.100M14.8 12.600c1.5.6 2.4 1.8 2.8 3.6"/>',
  history: '<path d="M3 10a7 7 0 1 0 2.1-5M3 3.500v3.300h3.300M10 6.300V10l2.6 1.7"/>',
  menu: '<path d="M3 5.500h14M3 10h14M3 14.500h14"/>',
  more: '<path d="m6.5 8 3.5-3.500L13.5 8M6.5 12l3.5 3.5 3.5-3.5"/>',
  back: '<path d="M16 10H4.500M9 5l-5 5 5 5"/>',
  leave: '<path d="M8 3.500H5a1.5 1.5 0 0 0-1.5 1.500v10A1.5 1.5 0 0 0 5 16.500h3M12.5 6.5 16 10l-3.5 3.500M16 10H8"/>',
  upload: '<path d="M10 13V3.800M6 7.500l4-4 4 4M3.5 13v2A1.5 1.5 0 0 0 5 16.500h10a1.5 1.5 0 0 0 1.5-1.500v-2"/>',
  download: '<path d="M10 3.8V13M6 9.300l4 4 4-4M3.5 13v2A1.5 1.5 0 0 0 5 16.500h10a1.5 1.5 0 0 0 1.5-1.500v-2"/>',
} as const;
export type IconName = keyof typeof PATHS;

export const iconSvg = (name: IconName) =>
  `<svg class="icon" viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;
