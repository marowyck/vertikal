import { contrast, liftUntilVisible, mix, parseHex, readableOn, type Rgb, WHITE } from './color.ts';

const BLACK: Rgb = [12, 12, 13];

/** Every colour of a video, derived from the client's one so that text is always readable. */
export interface Theme {
  primary: Rgb;
  onPrimary: Rgb;
  /** Near-black tinted with the client's colour. */
  ink: Rgb;
  /** The client's colour, lightened when needed to be readable over `ink`. */
  accent: Rgb;
  /** Fill of a button over `ink`: the client's colour unless it would vanish. */
  button: Rgb;
  onButton: Rgb;
  /** Fill of a button over `primary`: near-black, or the text colour when that would vanish. */
  solid: Rgb;
  onSolid: Rgb;
}

export function createTheme(primaryColor: string): Theme {
  const primary = parseHex(primaryColor);
  const ink = mix(BLACK, primary, 0.07);
  const accent = liftUntilVisible(primary, ink);
  const button = contrast(primary, ink) < 1.8 ? accent : primary;
  const onPrimary = readableOn(primary, BLACK);
  const [solid, onSolid] = contrast(primary, ink) < 1.8 ? [onPrimary, primary] : [ink, WHITE];
  return { primary, onPrimary, solid, onSolid, ink, accent, button, onButton: readableOn(button, BLACK) };
}
