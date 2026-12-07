"use client";
import { adjust, enhance, type AdjustOpts, type EnhanceOpts } from "./pixels";

let worker: Worker | null = null;
let failed = false;
let seq = 0;
const waiting = new Map<number, { res: (b: ArrayBuffer) => void; rej: (e: Error) => void }>();

function getWorker(): Worker | null {
  if (failed || typeof Worker === "undefined") return null;
  if (worker) return worker;
  try {
    worker = new Worker(new URL("./workers/pixels.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<{ id: number; buffer?: ArrayBuffer; error?: string }>) => {
      const w = waiting.get(e.data.id);
      if (!w) return;
      waiting.delete(e.data.id);
      if (e.data.buffer) w.res(e.data.buffer);
      else w.rej(new Error(e.data.error || "Processing failed"));
    };
    worker.onerror = () => {
      failed = true;
      worker = null;
      waiting.forEach((w) => w.rej(new Error("worker")));
      waiting.clear();
    };
    return worker;
  } catch {
    failed = true;
    return null;
  }
}

/** Runs a pixel operation in a background worker, or on the page if workers aren't available. */
export async function runPixels(op: "enhance" | "adjust", img: ImageData, opts: EnhanceOpts | AdjustOpts): Promise<ImageData> {
  const w = getWorker();
  if (w) {
    try {
      const id = ++seq;
      const copy = img.data.slice().buffer;
      const buf = await new Promise<ArrayBuffer>((res, rej) => {
        waiting.set(id, { res, rej });
        w.postMessage({ id, op, width: img.width, height: img.height, buffer: copy, opts }, [copy]);
      });
      return new ImageData(new Uint8ClampedArray(buf), img.width, img.height);
    } catch {
      /* fall back to the main thread below */
    }
  }
  const d = new Uint8ClampedArray(img.data);
  if (op === "enhance") enhance(d, img.width, img.height, opts as EnhanceOpts);
  else adjust(d, opts as AdjustOpts);
  return new ImageData(d, img.width, img.height);
}
