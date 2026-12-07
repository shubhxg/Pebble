/** Pure pixel operations. They run in a Web Worker when possible, so the page stays responsive. */

export type EnhanceOpts = { mode: "auto" | "portrait" | "document"; sharpen: number; denoise: number; light: boolean };
export type AdjustOpts = { exposure: number; contrast: number; saturation: number; warmth: number; shadows: number };

const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

function percentile(hist: Uint32Array, total: number, p: number): number {
  const target = total * p;
  let acc = 0;
  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (acc >= target) return i;
  }
  return 255;
}

/** Separable 3×3 box blur on RGB channels. */
function boxBlur(src: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray {
  const tmp = new Uint8ClampedArray(src.length);
  const out = new Uint8ClampedArray(src.length);
  for (let y = 0; y < h; y++) {
    const row = y * w * 4;
    for (let x = 0; x < w; x++) {
      const i = row + x * 4;
      const l = row + Math.max(0, x - 1) * 4;
      const r = row + Math.min(w - 1, x + 1) * 4;
      tmp[i] = (src[l] + src[i] + src[r]) / 3;
      tmp[i + 1] = (src[l + 1] + src[i + 1] + src[r + 1]) / 3;
      tmp[i + 2] = (src[l + 2] + src[i + 2] + src[r + 2]) / 3;
      tmp[i + 3] = src[i + 3];
    }
  }
  const stride = w * 4;
  for (let y = 0; y < h; y++) {
    const up = Math.max(0, y - 1) * stride;
    const dn = Math.min(h - 1, y + 1) * stride;
    const row = y * stride;
    for (let x = 0; x < stride; x += 4) {
      out[row + x] = (tmp[up + x] + tmp[row + x] + tmp[dn + x]) / 3;
      out[row + x + 1] = (tmp[up + x + 1] + tmp[row + x + 1] + tmp[dn + x + 1]) / 3;
      out[row + x + 2] = (tmp[up + x + 2] + tmp[row + x + 2] + tmp[dn + x + 2]) / 3;
      out[row + x + 3] = tmp[row + x + 3];
    }
  }
  return out;
}

/** One-click enhancement: auto levels, gentle lighting fix, vibrance, noise reduction and sharpening. */
export function enhance(d: Uint8ClampedArray, w: number, h: number, o: EnhanceOpts) {
  const n = w * h;
  const hr = new Uint32Array(256);
  const hg = new Uint32Array(256);
  const hb = new Uint32Array(256);
  let lumSum = 0;
  const step = n > 4_000_000 ? 4 : 1;
  let count = 0;
  for (let i = 0; i < d.length; i += 4 * step) {
    hr[d[i]]++;
    hg[d[i + 1]]++;
    hb[d[i + 2]]++;
    lumSum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    count++;
  }
  const clip = o.mode === "document" ? 0.02 : 0.005;
  const strength = o.mode === "document" ? 1 : 0.7;
  const luts = [hr, hg, hb].map((hist) => {
    const lo = percentile(hist, count, clip);
    const hi = Math.max(lo + 1, percentile(hist, count, 1 - clip));
    const scale = Math.min(255 / (hi - lo), o.mode === "document" ? 3 : 1.8);
    const lut = new Uint8ClampedArray(256);
    for (let v = 0; v < 256; v++) lut[v] = clamp(v + ((v - lo) * scale - v) * strength);
    return lut;
  });
  // Lift shadows when the picture is dark overall.
  const mean = lumSum / count / 255;
  const gamma = o.light && mean < 0.45 ? Math.max(0.72, Math.log(0.5) / Math.log(Math.max(0.05, mean))) : 1;
  const glut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) glut[v] = clamp(255 * Math.pow(v / 255, gamma));

  const vib = o.mode === "auto" ? 0.28 : o.mode === "portrait" ? 0.12 : -0.15;
  for (let i = 0; i < d.length; i += 4) {
    let r = glut[luts[0][d[i]]];
    let g = glut[luts[1][d[i + 1]]];
    let b = glut[luts[2][d[i + 2]]];
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const sat = mx === 0 ? 0 : (mx - mn) / mx;
    const k = vib >= 0 ? vib * (1 - sat) : vib;
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    r = l + (r - l) * (1 + k);
    g = l + (g - l) * (1 + k);
    b = l + (b - l) * (1 + k);
    d[i] = clamp(r);
    d[i + 1] = clamp(g);
    d[i + 2] = clamp(b);
  }

  if (o.denoise > 0 || o.sharpen > 0) {
    const blur = boxBlur(d, w, h);
    const dn = (o.denoise / 100) * 0.7;
    const sh = (o.sharpen / 100) * (o.mode === "portrait" ? 0.9 : 1.4);
    for (let i = 0; i < d.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        const v = d[i + c];
        const bl = blur[i + c];
        const diff = v - bl;
        // Smooth only flat areas, so edges stay crisp.
        const flat = Math.abs(diff) < 10 ? dn : dn * 0.2;
        const smoothed = v - diff * flat;
        d[i + c] = clamp(smoothed + diff * sh);
      }
    }
  }
}

/** Photo editor adjustments. Every value runs from −100 to 100. */
export function adjust(d: Uint8ClampedArray, o: AdjustOpts) {
  const ex = Math.pow(2, o.exposure / 100);
  const ct = 1 + o.contrast / 100;
  const sat = 1 + o.saturation / 100;
  const warm = o.warmth * 0.3;
  const sh = o.shadows / 100;
  const lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) {
    let x = v / 255;
    x = x * ex;
    // Lifts (or deepens) the darker tones while leaving black and white in place.
    if (sh) x = x + sh * 0.9 * x * (1 - Math.min(1, x)) * (1 - Math.min(1, x));
    x = (x - 0.5) * ct + 0.5;
    lut[v] = clamp(x * 255);
  }
  const plain = sat === 1 && warm === 0;
  for (let i = 0; i < d.length; i += 4) {
    let r = lut[d[i]];
    let g = lut[d[i + 1]];
    let b = lut[d[i + 2]];
    if (!plain) {
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = l + (r - l) * sat + warm;
      g = l + (g - l) * sat + warm * 0.15;
      b = l + (b - l) * sat - warm;
    }
    d[i] = clamp(r);
    d[i + 1] = clamp(g);
    d[i + 2] = clamp(b);
  }
}
