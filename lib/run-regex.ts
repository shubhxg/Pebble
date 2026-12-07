"use client";
import type { RegexMatch } from "./workers/regex.worker";

export type { RegexMatch };
export type RegexResult = { matches: RegexMatch[]; replaced: string | null; capped?: boolean; error?: string; timeout?: boolean; cancelled?: boolean };

let worker: Worker | null = null;
let pending: { timer: ReturnType<typeof setTimeout>; resolve: (r: RegexResult) => void } | null = null;
let seq = 0;

/**
 * Runs a regular expression in a worker with a time limit, so a runaway pattern
 * (catastrophic backtracking) can't freeze the page. A newer request cancels an older one.
 */
export function runRegex(pattern: string, flags: string, text: string, replace: string | null, timeoutMs = 1500): Promise<RegexResult> {
  return new Promise((resolve) => {
    if (typeof Worker === "undefined") {
      resolve({ matches: [], replaced: null, error: "Your browser doesn’t support background workers." });
      return;
    }
    if (pending) {
      clearTimeout(pending.timer);
      pending.resolve({ matches: [], replaced: null, cancelled: true });
      pending = null;
      worker?.terminate();
      worker = null;
    }
    if (!worker) worker = new Worker(new URL("./workers/regex.worker.ts", import.meta.url), { type: "module" });
    const w = worker;
    const id = ++seq;
    const timer = setTimeout(() => {
      pending = null;
      w.terminate();
      if (worker === w) worker = null;
      resolve({ matches: [], replaced: null, timeout: true });
    }, timeoutMs);
    pending = { timer, resolve };
    w.onmessage = (e: MessageEvent<{ id: number } & RegexResult>) => {
      if (e.data.id !== id) return;
      clearTimeout(timer);
      pending = null;
      resolve(e.data);
    };
    w.postMessage({ id, pattern, flags, text, replace });
  });
}
