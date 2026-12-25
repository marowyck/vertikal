/** Font families shipped in assets/fonts. `{size}` is replaced by the pixel size. */
export const DISPLAY = '{size}px "Vertikal Display"';
export const TEXT = '{size}px "Vertikal Text"';
export const TEXT_BOLD = '{size}px "Vertikal Text Bold"';
/** Wide and heavy, for prices. */
export const WIDE = '{size}px "Vertikal Wide"';
/** Condensed, for posters. */
export const POSTER = '{size}px "Vertikal Poster"';
/** The second family covers the two letters the first one lacks. */
export const GROTESK = '{size}px "Vertikal Grotesk", "Vertikal Display"';
export const SERIF = '{size}px "Vertikal Serif"';

export const font = (family: string, size: number) => family.replace('{size}', String(size));
