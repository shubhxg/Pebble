"use client";
import type { PDFDocument } from "@cantoo/pdf-lib";
import type { PDFDocumentProxy } from "pdfjs-dist";

type Pdfjs = typeof import("pdfjs-dist");
let pdfjsPromise: Promise<Pdfjs> | null = null;

/** Loads pdf.js only when a PDF tool needs it. Its worker is served from /public. */
export function getPdfjs(): Promise<Pdfjs> {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist").then((m) => {
      m.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      return m;
    });
  }
  return pdfjsPromise;
}

export const getPdfLib = () => import("@cantoo/pdf-lib");

export class NeedsPassword extends Error {
  constructor(public wrong = false) {
    super(wrong ? "Wrong password" : "Password required");
  }
}

export const isPdf = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);

export async function readBytes(file: Blob): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}

/** Opens a PDF for rendering. pdf.js takes ownership of the data, so it gets a copy. */
export async function openForView(bytes: Uint8Array, password?: string): Promise<PDFDocumentProxy> {
  const pdfjs = await getPdfjs();
  try {
    return await pdfjs.getDocument({ data: bytes.slice(), password, isEvalSupported: false, enableXfa: false }).promise;
  } catch (e) {
    const err = e as { name?: string; code?: number };
    if (err?.name === "PasswordException") throw new NeedsPassword(err.code === 2);
    throw e;
  }
}

/** Opens a PDF for editing. Encrypted files are decrypted with the password (or an empty one for files that only restrict printing or copying). */
export async function openForEdit(bytes: Uint8Array, password?: string): Promise<PDFDocument> {
  const { PDFDocument } = await getPdfLib();
  try {
    return await PDFDocument.load(bytes, { updateMetadata: false });
  } catch (e) {
    if (!/encrypt/i.test(String((e as Error)?.name) + String((e as Error)?.message))) throw e;
  }
  try {
    return await PDFDocument.load(bytes, { ignoreEncryption: true, password: password ?? "", updateMetadata: false });
  } catch (e) {
    if (/password/i.test(String((e as Error)?.message))) throw new NeedsPassword(!!password);
    throw e;
  }
}

/** Is this PDF encrypted, and does it need a password to open? */
export async function lockState(bytes: Uint8Array): Promise<"none" | "restricted" | "password"> {
  const { PDFDocument } = await getPdfLib();
  try {
    await PDFDocument.load(bytes, { updateMetadata: false });
    return "none";
  } catch (e) {
    if (!/encrypt/i.test(String((e as Error)?.name) + String((e as Error)?.message))) throw e;
  }
  try {
    await PDFDocument.load(bytes, { ignoreEncryption: true, password: "", updateMetadata: false });
    return "restricted";
  } catch {
    return "password";
  }
}

export async function savePdf(doc: PDFDocument): Promise<Blob> {
  const out = await doc.save({ useObjectStreams: true });
  return new Blob([out as BlobPart], { type: "application/pdf" });
}

/** Renders one page to a canvas at a given width (in CSS pixels × device ratio). */
export async function renderPageCanvas(doc: PDFDocumentProxy, pageNumber: number, width: number, extraRotation = 0): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(pageNumber);
  const rotation = (((page.rotate + extraRotation) % 360) + 360) % 360;
  const base = page.getViewport({ scale: 1, rotation });
  const scale = width / base.width;
  const vp = page.getViewport({ scale, rotation });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(vp.width));
  canvas.height = Math.max(1, Math.floor(vp.height));
  const ctx = canvas.getContext("2d", { alpha: false })!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  page.cleanup();
  return canvas;
}

export async function renderThumb(doc: PDFDocumentProxy, pageNumber: number, width = 240): Promise<string> {
  const c = await renderPageCanvas(doc, pageNumber, width);
  const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("thumb"))), "image/jpeg", 0.82));
  c.width = c.height = 0;
  return URL.createObjectURL(blob);
}

export function friendlyPdfError(e: unknown): string {
  if (e instanceof NeedsPassword) return e.wrong ? "That password didn’t work." : "This PDF is password protected. Unlock it first with Unlock PDF.";
  const m = String((e as Error)?.message || e);
  if (/Invalid PDF|No PDF header|bad XRef|Failed to parse/i.test(m)) return "This file doesn’t look like a valid PDF.";
  return "Couldn’t read this PDF. It may be damaged.";
}
