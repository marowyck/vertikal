export type Rgb = readonly [number, number, number];

export function parseHex(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export const css = ([r, g, b]: Rgb, alpha = 1) => `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${alpha})`;

export const mix = (a: Rgb, b: Rgb, amount: number): Rgb => [
  a[0] + (b[0] - a[0]) * amount,
  a[1] + (b[1] - a[1]) * amount,
  a[2] + (b[2] - a[2]) * amount,
];

export function luminance(color: Rgb): number {
  const [r, g, b] = color.map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: Rgb, b: Rgb): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

export const WHITE: Rgb = [255, 255, 255];

/** White or `dark`, whichever reads better on `background`. */
export const readableOn = (background: Rgb, dark: Rgb): Rgb =>
  contrast(background, WHITE) >= Math.min(4, contrast(background, dark)) ? WHITE : dark;

/** Moves `color` towards white until it stands out from `background`. */
export function liftUntilVisible(color: Rgb, background: Rgb, minimum = 4.5): Rgb {
  for (let amount = 0; amount < 1; amount += 0.05) {
    const candidate = mix(color, WHITE, amount);
    if (contrast(candidate, background) >= minimum) return candidate;
  }
  return WHITE;
}
