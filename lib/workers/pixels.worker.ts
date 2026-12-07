/// <reference lib="webworker" />
import { adjust, enhance, type AdjustOpts, type EnhanceOpts } from "../pixels";

type Msg = { id: number; op: "enhance" | "adjust"; width: number; height: number; buffer: ArrayBuffer; opts: EnhanceOpts | AdjustOpts };

self.onmessage = (e: MessageEvent<Msg>) => {
  const { id, op, width, height, buffer, opts } = e.data;
  try {
    const d = new Uint8ClampedArray(buffer);
    if (op === "enhance") enhance(d, width, height, opts as EnhanceOpts);
    else adjust(d, opts as AdjustOpts);
    (self as unknown as Worker).postMessage({ id, buffer: d.buffer }, [d.buffer]);
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, error: String(err) });
  }
};
