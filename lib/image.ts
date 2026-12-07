"use client";

export type OutMime = "image/jpeg" | "image/png" | "image/webp";

export const isHeic = (f: File) => /image\/hei[cf]/i.test(f.type) || /\.(heic|heif)$/i.test(f.name);

const isIOS = () =>
  typeof navigator !== "undefined" && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

/** Largest canvas area that is safe in this browser (iOS Safari is limited to about 16.7 MP). */
export const maxPixels = () => (isIOS() ? 16_000_000 : 120_000_000);

/** Returns a blob every browser can decode. HEIC is converted to JPEG unless the browser reads it natively. */
export async function toReadableBlob(file: File): Promise<Blob> {
  if (!isHeic(file)) return file;
  try {
    const b = await createImageBitmap(file);
    b.close();
    return file;
  } catch {
    /* not natively supported: convert */
  }
  const heic2any = (await import("heic2any")).default;
  const out = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.95 });
  return Array.isArray(out) ? out[0] : out;
}

function loadImg(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      res(img);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      rej(new Error("decode"));
    };
    img.src = url;
  });
}

/** Decodes an image, respecting its EXIF orientation. */
export async function decodeBlob(blob: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(blob, { imageOrientation: "from-image" });
  } catch {
    const img = await loadImg(blob);
    const w = img.naturalWidth || 1024;
    const h = img.naturalHeight || 1024;
    return await createImageBitmap(img, 0, 0, w, h);
  }
}

export type Canvas = HTMLCanvasElement | OffscreenCanvas;
export type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function makeCanvas(w: number, h: number): Canvas {
  const W = Math.max(1, Math.round(w));
  const H = Math.max(1, Math.round(h));
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(W, H);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  return c;
}

export function ctx2d(c: Canvas, opts?: CanvasRenderingContext2DSettings): Ctx2D {
  const x = c.getContext("2d", opts) as Ctx2D | null;
  if (!x) throw new Error("Your browser couldn't create an image canvas.");
  x.imageSmoothingEnabled = true;
  x.imageSmoothingQuality = "high";
  return x;
}

export async function canvasToBlob(c: Canvas, type: OutMime, quality?: number): Promise<Blob> {
  if ("convertToBlob" in c) return await c.convertToBlob({ type, quality });
  return await new Promise<Blob>((res, rej) => (c as HTMLCanvasElement).toBlob((b) => (b ? res(b) : rej(new Error("encode"))), type, quality));
}

/**
 * Draws a source at a new size. When shrinking a lot it halves the size step by step,
 * which keeps photos sharp and free of jagged edges.
 */
export function resample(src: CanvasImageSource, sw: number, sh: number, w: number, h: number): Canvas {
  w = Math.max(1, Math.round(w));
  h = Math.max(1, Math.round(h));
  let cur: CanvasImageSource = src;
  let cw = sw;
  let ch = sh;
  while (cw / 2 >= w * 1.05 && ch / 2 >= h * 1.05) {
    const nw = Math.round(cw / 2);
    const nh = Math.round(ch / 2);
    const c = makeCanvas(nw, nh);
    ctx2d(c).drawImage(cur, 0, 0, nw, nh);
    cur = c;
    cw = nw;
    ch = nh;
  }
  const out = makeCanvas(w, h);
  ctx2d(out).drawImage(cur, 0, 0, w, h);
  return out;
}

/** Scales a size down so it fits the browser's canvas limit. */
export function fitPixels(w: number, h: number, limit = maxPixels()): [number, number, boolean] {
  if (w * h <= limit) return [w, h, false];
  const k = Math.sqrt(limit / (w * h));
  return [Math.floor(w * k), Math.floor(h * k), true];
}

export async function encode(src: CanvasImageSource, sw: number, sh: number, w: number, h: number, mime: OutMime, quality: number, background?: string): Promise<Blob> {
  const c = w === sw && h === sh ? (() => {
    const c = makeCanvas(w, h);
    ctx2d(c).drawImage(src, 0, 0);
    return c;
  })() : resample(src, sw, sh, w, h);
  if (mime === "image/jpeg" || background) {
    // JPEG has no transparency: paint a background under the image.
    const flat = makeCanvas(c.width, c.height);
    const x = ctx2d(flat);
    x.fillStyle = background || "#ffffff";
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(c, 0, 0);
    return canvasToBlob(flat, mime, quality);
  }
  return canvasToBlob(c, mime, quality);
}

export const extFor = (mime: string) => (mime === "image/jpeg" ? "jpg" : mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "img");

export const labelFor = (mime: string) => (mime === "image/jpeg" ? "JPG" : mime === "image/png" ? "PNG" : mime === "image/webp" ? "WEBP" : "IMG");

/** The source format as a short label, from the file type or name. */
export function sourceLabel(f: File): string {
  if (isHeic(f)) return "HEIC";
  const t = f.type.split("/")[1] || f.name.split(".").pop() || "img";
  return (t === "jpeg" ? "JPG" : t === "svg+xml" ? "SVG" : t).toUpperCase();
}

/** Which output type keeps the look of the source when "Original" is chosen. */
export function sameMime(f: File): OutMime {
  if (f.type === "image/png" || f.type === "image/gif" || f.type === "image/svg+xml" || f.type === "image/bmp") return "image/png";
  if (f.type === "image/webp") return "image/webp";
  return "image/jpeg";
}

let webpOk: boolean | null = null;
/** Safari before 17 cannot write WebP; detect it once. */
export async function canEncodeWebp(): Promise<boolean> {
  if (webpOk != null) return webpOk;
  try {
    const c = makeCanvas(2, 2);
    ctx2d(c).fillRect(0, 0, 1, 1);
    const b = await canvasToBlob(c, "image/webp", 0.8);
    webpOk = b.type === "image/webp";
  } catch {
    webpOk = false;
  }
  return webpOk;
}

/** Reads pixels from a source at a given size. */
export function readPixels(src: CanvasImageSource, w: number, h: number): ImageData {
  const c = makeCanvas(w, h);
  const x = ctx2d(c, { willReadFrequently: true });
  x.drawImage(src, 0, 0, w, h);
  return x.getImageData(0, 0, w, h);
}

export function pixelsToCanvas(data: ImageData): Canvas {
  const c = makeCanvas(data.width, data.height);
  ctx2d(c).putImageData(data, 0, 0);
  return c;
}
