export function formatBytes(b: number | undefined | null): string {
  if (b == null || !isFinite(b)) return "…";
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${Math.max(1, Math.round(b / 1024))} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / 1048576).toFixed(1)} MB`;
  return `${(b / 1073741824).toFixed(2)} GB`;
}

export const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

export function baseName(name: string): string {
  const i = name.lastIndexOf(".");
  return i > 0 ? name.slice(0, i) : name;
}

export function extOf(name: string): string {
  const i = name.lastIndexOf(".");
  return i > 0 ? name.slice(i + 1).toLowerCase() : "";
}

/** Keeps file names safe across operating systems. */
export function safeFileName(name: string, fallback = "file"): string {
  const s = name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-").replace(/\s+/g, " ").trim();
  return s || fallback;
}

export function ensureExt(name: string, ext: string): string {
  const n = safeFileName(name, "file");
  return n.toLowerCase().endsWith("." + ext) ? n : `${n}.${ext}`;
}

let idc = 0;
export const uid = () => `${Date.now().toString(36)}-${(idc++).toString(36)}`;
