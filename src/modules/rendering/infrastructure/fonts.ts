import { GlobalFonts } from '@napi-rs/canvas';
import { fileURLToPath } from 'node:url';

const FONTS = {
  'Vertikal Display': 'BricolageGrotesque-Bold.ttf',
  'Vertikal Text': 'Figtree-Medium.ttf',
  'Vertikal Text Bold': 'Figtree-Bold.ttf',
  'Vertikal Wide': 'ArchivoExpanded-ExtraBold.ttf',
  'Vertikal Poster': 'Anton-Regular.ttf',
  'Vertikal Grotesk': 'FamiljenGrotesk-Bold.ttf',
  'Vertikal Serif': 'YoungSerif-Regular.ttf',
};

/** Fonts ship with the project: system fonts would make the result depend on the machine. */
export function registerFonts(): void {
  for (const [family, file] of Object.entries(FONTS)) {
    const path = fileURLToPath(new URL(`../../../../assets/fonts/${file}`, import.meta.url));
    if (!GlobalFonts.registerFromPath(path, family)) throw new Error(`Could not load font ${file}`);
  }
}
