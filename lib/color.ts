/** Colour maths for the palette generator: OKLCH harmonies, sRGB hex, WCAG contrast. */

export type Oklch = { l: number; c: number; h: number };
type RGB = [number, number, number];

const toLin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGam = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

export function hexToRgb(hex: string): RGB | null {
  const m = hex.trim().replace(/^#/, "").match(/^([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return null;
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;
}

export const rgbToHex = (rgb: RGB) => "#" + rgb.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0")).join("").toUpperCase();

export function rgbToOklch([r, g, b]: RGB): Oklch {
  const [R, G, B] = [toLin(r), toLin(g), toLin(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const c = Math.hypot(a, bb);
  return { l: L, c, h: c < 1e-4 ? 0 : ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360 };
}

/** Linear (unclamped) sRGB for an OKLCH colour. */
function oklchToLinear({ l: L, c, h }: Oklch): RGB {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}

const inGamut = (rgb: RGB) => rgb.every((v) => v >= -1e-4 && v <= 1 + 1e-4);

/** OKLCH to sRGB hex, lowering chroma until the colour can be shown (keeps hue and lightness). */
export function oklchToHex(o: Oklch): string {
  const L = Math.min(1, Math.max(0, o.l));
  let lo = 0;
  let hi = Math.max(0, o.c);
  if (inGamut(oklchToLinear({ l: L, c: hi, h: o.h }))) lo = hi;
  else
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut(oklchToLinear({ l: L, c: mid, h: o.h }))) lo = mid;
      else hi = mid;
    }
  return rgbToHex(oklchToLinear({ l: L, c: lo, h: o.h }).map(toGam) as RGB);
}

export const hexToOklch = (hex: string) => {
  const rgb = hexToRgb(hex);
  return rgb ? rgbToOklch(rgb) : null;
};

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex)!.map(toLin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** The more readable of near-black and white on this background. */
export function textOn(bg: string): { color: string; ratio: number } {
  const dark = "#111114";
  const cd = contrast(bg, dark);
  const cw = contrast(bg, "#FFFFFF");
  const best = cw >= cd ? { color: "#FFFFFF", ratio: cw } : { color: dark, ratio: cd };
  if (best.ratio >= 4.5) return best;
  // Mid-tones: white or pure black always reaches at least 4.58:1.
  const cb = contrast(bg, "#000000");
  return cb >= cw ? { color: "#000000", ratio: cb } : { color: "#FFFFFF", ratio: cw };
}

export const HARMONIES = ["analogous", "complementary", "triadic", "split", "monochrome"] as const;
export type Harmony = (typeof HARMONIES)[number];

const clampL = (l: number) => Math.min(0.95, Math.max(0.28, l));
const wrap = (h: number) => ((h % 360) + 360) % 360;

/**
 * A palette of `n` colours around `base`. `jitter` (0..1 numbers) nudges lightness so
 * repeated generations with the same base still vary a little.
 */
export function harmony(base: Oklch, kind: Harmony, n: number, jitter: number[] = []): string[] {
  const j = (i: number) => ((jitter[i] ?? 0.5) - 0.5) * 0.08;
  const { l, c, h } = base;
  const out: Oklch[] = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    if (kind === "analogous") out.push({ l: clampL(l + (t - 0.5) * 0.24 + j(i)), c, h: wrap(h + (t - 0.5) * 80) });
    else if (kind === "monochrome") {
      const L = 0.93 - t * 0.6;
      out.push({ l: clampL(L + j(i) * 0.5), c: c * (0.35 + 0.65 * (1 - Math.abs(L - 0.6) / 0.4)), h });
    } else if (kind === "complementary") {
      const half = Math.ceil(n / 2);
      const side = i < half ? 0 : 1;
      const k = side ? i - half : i;
      const m = side ? n - half : half;
      const step = m === 1 ? 0 : k / (m - 1) - 0.5;
      out.push({ l: clampL(l + step * 0.36 + j(i)), c: side ? c * 0.9 : c, h: wrap(h + side * 180) });
    } else {
      const hues = kind === "triadic" ? [0, 120, 240] : [0, 150, 210];
      const round = Math.floor(i / 3);
      out.push({ l: clampL(l + (round ? (round % 2 ? 0.2 : -0.16) : 0) + j(i)), c: c * (round ? 0.75 : 1), h: wrap(h + hues[i % 3]) });
    }
  }
  return out.map(oklchToHex);
}

/** A pleasant random base colour: mid lightness, moderate chroma, any hue. */
export const randomBase = (r: () => number = Math.random): Oklch => ({ l: 0.58 + r() * 0.17, c: 0.09 + r() * 0.08, h: r() * 360 });

export function formatRgb(hex: string) {
  const rgb = hexToRgb(hex)!;
  return `rgb(${rgb.map((v) => Math.round(v * 255)).join(", ")})`;
}

export function formatHsl(hex: string) {
  const [r, g, b] = hexToRgb(hex)!;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return `hsl(${Math.round(((h * 60) + 360) % 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
}

export type Export = "css" | "scss" | "tailwind" | "json";
export function exportPalette(colors: string[], f: Export): string {
  if (f === "css") return `:root {\n${colors.map((c, i) => `  --color-${i + 1}: ${c};`).join("\n")}\n}\n`;
  if (f === "scss") return colors.map((c, i) => `$color-${i + 1}: ${c};`).join("\n") + "\n";
  if (f === "tailwind") return `// tailwind.config.js → theme.extend.colors\npalette: {\n${colors.map((c, i) => `  ${(i + 1) * 100}: "${c}",`).join("\n")}\n},\n`;
  return JSON.stringify(colors, null, 2) + "\n";
}
