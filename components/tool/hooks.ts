"use client";
import { useEffect, useRef, useState, type DragEvent } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { renderThumb } from "@/lib/pdf";

/** Drag-and-drop reordering for card grids. Arrow buttons cover touch screens. */
export function useReorder(move: (from: number, to: number) => void) {
  const from = useRef<number | null>(null);
  const [target, setTarget] = useState<number | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const props = (i: number) => ({
    draggable: true,
    onDragStart: (e: DragEvent) => {
      from.current = i;
      setDragging(i);
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/x-pebble", String(i));
    },
    onDragEnd: () => {
      from.current = null;
      setDragging(null);
      setTarget(null);
    },
    onDragOver: (e: DragEvent) => {
      if (from.current == null) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      setTarget(i);
    },
    onDrop: (e: DragEvent) => {
      if (from.current == null) return;
      e.preventDefault();
      e.stopPropagation();
      const f = from.current;
      from.current = null;
      setDragging(null);
      setTarget(null);
      if (f !== i) move(f, i);
    },
  });
  return { props, target, dragging };
}

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = list.slice();
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
}

/** Renders page thumbnails one after another so the page stays responsive. */
export function usePdfThumbs(doc: PDFDocumentProxy | null, width = 220) {
  const [thumbs, setThumbs] = useState<Record<number, string>>({});
  useEffect(() => {
    if (!doc) return;
    let alive = true;
    const urls: string[] = [];
    (async () => {
      const batch: Record<number, string> = {};
      for (let p = 1; p <= doc.numPages && alive; p++) {
        try {
          const u = await renderThumb(doc, p, width);
          if (!alive) {
            URL.revokeObjectURL(u);
            break;
          }
          urls.push(u);
          batch[p] = u;
          if (p <= 8 || p % 6 === 0 || p === doc.numPages) {
            const snap = { ...batch };
            setThumbs((t) => ({ ...t, ...snap }));
          }
        } catch {
          /* skip a page that fails to render */
        }
      }
    })();
    return () => {
      alive = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
      setThumbs({});
    };
  }, [doc, width]);
  return thumbs;
}
