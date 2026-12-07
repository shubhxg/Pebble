"use client";
import { toast } from "./toast";

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Downloads one file directly, or several files as a ZIP. */
export async function downloadMany(files: { name: string; blob: Blob }[], zipName: string) {
  if (!files.length) return;
  if (files.length === 1) {
    downloadBlob(files[0].blob, files[0].name);
    return;
  }
  const { zip } = await import("fflate");
  const used = new Set<string>();
  const entries: Record<string, [Uint8Array, { level: 0 }]> = {};
  for (const f of files) {
    let n = f.name;
    let k = 2;
    while (used.has(n)) {
      const dot = f.name.lastIndexOf(".");
      n = dot > 0 ? `${f.name.slice(0, dot)} (${k++})${f.name.slice(dot)}` : `${f.name} (${k++})`;
    }
    used.add(n);
    // Images and PDFs are already compressed, so store them without recompressing (much faster).
    entries[n] = [new Uint8Array(await f.blob.arrayBuffer()), { level: 0 }];
  }
  const data = await new Promise<Uint8Array>((res, rej) => zip(entries, (err, out) => (err ? rej(err) : res(out))));
  downloadBlob(new Blob([data as BlobPart], { type: "application/zip" }), zipName);
}

export async function copyText(text: string, done = "Copied") {
  try {
    await navigator.clipboard.writeText(text);
    toast(done);
  } catch {
    toast("Couldn't copy. Select the text and copy it manually.", "error");
  }
}
