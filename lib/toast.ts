"use client";
type Listener = (msg: string, kind: "info" | "error") => void;
const listeners = new Set<Listener>();
export function toast(msg: string, kind: "info" | "error" = "info") {
  listeners.forEach((l) => l(msg, kind));
}
export function onToast(l: Listener) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
