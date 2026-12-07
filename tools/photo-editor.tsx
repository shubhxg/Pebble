"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPE } from "react";
import { Icon } from "@/components/Icon";
import { Group, PrimaryButton, Privacy, Range, Seg, Summary } from "@/components/ui";
import { EmptyState, IMAGE_ACCEPT, WorkHead, Workbench, useWorkbench } from "@/components/tool/Workbench";
import { canEncodeWebp, ctx2d, decodeBlob, encode, extFor, fitPixels, makeCanvas, pixelsToCanvas, readPixels, resample, sameMime, toReadableBlob, type Canvas, type OutMime } from "@/lib/image";
import { adjust, type AdjustOpts } from "@/lib/pixels";
import { runPixels } from "@/lib/run-pixels";
import { baseName } from "@/lib/format";
import { downloadBlob } from "@/lib/download";
import { addRecent } from "@/lib/store";
import { toast } from "@/lib/toast";

type Rect = { x: number; y: number; w: number; h: number };
type Edit = { rot: number; flipH: boolean; flipV: boolean; crop: Rect; aspect: string; adj: AdjustOpts };
const FULL: Rect = { x: 0, y: 0, w: 1, h: 1 };
const ADJ0: AdjustOpts = { exposure: 0, contrast: 0, saturation: 0, warmth: 0, shadows: 0 };
const START: Edit = { rot: 0, flipH: false, flipV: false, crop: FULL, aspect: "free", adj: ADJ0 };
const ASPECTS: { value: string; label: string; r?: number }[] = [
  { value: "free", label: "Free" },
  { value: "original", label: "Original" },
  { value: "1:1", label: "1:1", r: 1 },
  { value: "4:5", label: "4:5", r: 4 / 5 },
  { value: "4:3", label: "4:3", r: 4 / 3 },
  { value: "16:9", label: "16:9", r: 16 / 9 },
];

/** Draws a source rotated (in 90° steps) and flipped. */
function orient(src: CanvasImageSource, sw: number, sh: number, e: Pick<Edit, "rot" | "flipH" | "flipV">): Canvas {
  const r = ((e.rot % 360) + 360) % 360;
  const swap = r === 90 || r === 270;
  const c = makeCanvas(swap ? sh : sw, swap ? sw : sh);
  const x = ctx2d(c);
  x.translate(c.width / 2, c.height / 2);
  x.rotate((r * Math.PI) / 180);
  x.scale(e.flipH ? -1 : 1, e.flipV ? -1 : 1);
  x.drawImage(src, -sw / 2, -sh / 2, sw, sh);
  return c;
}

/** A centred crop with the given pixel ratio. */
function aspectRect(r: number, ow: number, oh: number): Rect {
  const imgR = ow / oh;
  if (r > imgR) {
    const h = imgR / r;
    return { x: 0, y: (1 - h) / 2, w: 1, h };
  }
  const w = r / imgR;
  return { x: (1 - w) / 2, y: 0, w, h: 1 };
}

const isAdjusted = (a: AdjustOpts) => Object.values(a).some((v) => v !== 0);

export default function PhotoEditor() {
  const [src, setSrc] = useState<{ blob: Blob; name: string; file: File; w: number; h: number } | null>(null);
  const [preview, setPreview] = useState<ImageBitmap | null>(null);
  const [edit, setEdit] = useState<Edit>(START);
  const [past, setPast] = useState<Edit[]>([]);
  const [future, setFuture] = useState<Edit[]>([]);
  const [tab, setTab] = useState<"crop" | "adjust">("crop");
  const [format, setFormat] = useState<"original" | OutMime>("original");
  const [quality, setQuality] = useState(92);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const editRef = useRef(edit);
  useEffect(() => {
    editRef.current = edit;
  }, [edit]);

  /** Records a change for undo. Slider moves are merged into one step. */
  const lastCommit = useRef(0);
  const commit = useCallback((next: Edit | ((e: Edit) => Edit), merge = false) => {
    const prev = editRef.current;
    const value = typeof next === "function" ? next(prev) : next;
    const now = Date.now();
    if (!(merge && now - lastCommit.current < 600)) setPast((p) => [...p.slice(-60), prev]);
    lastCommit.current = now;
    setFuture([]);
    setEdit(value);
  }, []);

  const undo = () => {
    if (!past.length) return;
    setFuture((f) => [edit, ...f]);
    setEdit(past[past.length - 1]);
    setPast((p) => p.slice(0, -1));
  };
  const redo = () => {
    if (!future.length) return;
    setPast((p) => [...p, edit]);
    setEdit(future[0]);
    setFuture((f) => f.slice(1));
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z" || (e.target as HTMLElement)?.closest("input, textarea")) return;
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  const add = useCallback(async (files: File[]) => {
    const f = files[0];
    setLoading(true);
    try {
      const blob = await toReadableBlob(f);
      const bmp = await decodeBlob(blob);
      const [pw, ph] = fitPixels(bmp.width, bmp.height, 2_400_000);
      const small = pw === bmp.width ? bmp : await createImageBitmap(resample(bmp, bmp.width, bmp.height, pw, ph));
      setSrc({ blob, name: f.name, file: f, w: bmp.width, h: bmp.height });
      setPreview((old) => {
        old?.close();
        return small;
      });
      if (small !== bmp) bmp.close();
      setEdit(START);
      setPast([]);
      setFuture([]);
      setTab("crop");
      addRecent([f.name], "photo-editor");
    } catch {
      toast("Couldn’t open this image. Try another file.", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  // Oriented preview (rotation and flips), reused while cropping and adjusting.
  const oriented = useMemo(() => (preview ? orient(preview, preview.width, preview.height, edit) : null), [preview, edit.rot, edit.flipH, edit.flipV]); // eslint-disable-line react-hooks/exhaustive-deps

  // Draw the live preview.
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !oriented) return;
    const raf = requestAnimationFrame(() => {
      const ow = oriented.width;
      const oh = oriented.height;
      const r = tab === "crop" ? FULL : edit.crop;
      const sx = Math.round(r.x * ow);
      const sy = Math.round(r.y * oh);
      const sw = Math.max(1, Math.round(r.w * ow));
      const sh = Math.max(1, Math.round(r.h * oh));
      c.width = sw;
      c.height = sh;
      const x = c.getContext("2d", { willReadFrequently: true })!;
      x.drawImage(oriented, sx, sy, sw, sh, 0, 0, sw, sh);
      if (isAdjusted(edit.adj)) {
        const d = x.getImageData(0, 0, sw, sh);
        adjust(d.data, edit.adj);
        x.putImageData(d, 0, 0);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [oriented, edit.crop, edit.adj, tab]);

  const ow = src ? (edit.rot % 180 ? src.h : src.w) : 0;
  const oh = src ? (edit.rot % 180 ? src.w : src.h) : 0;
  const outW = Math.round(edit.crop.w * ow);
  const outH = Math.round(edit.crop.h * oh);

  const setAspect = (a: string) => {
    const r = aspectRatioOf(a, ow, oh);
    commit((e) => ({ ...e, aspect: a, crop: r ? aspectRect(r, ow, oh) : e.crop }));
  };

  const rotate = (d: number) =>
    commit((e) => {
      const rot = (e.rot + d + 360) % 360;
      return { ...e, rot, crop: FULL, aspect: e.aspect === "free" || e.aspect === "original" ? e.aspect : "free" };
    });

  const save = async () => {
    if (!src) return;
    setBusy(true);
    try {
      const bmp = await decodeBlob(src.blob);
      const [fw, fh] = fitPixels(bmp.width, bmp.height);
      const base = fw === bmp.width ? bmp : makeScaled(bmp, fw, fh);
      const o = orient(base, fw, fh, edit);
      bmp.close();
      const sx = Math.round(edit.crop.x * o.width);
      const sy = Math.round(edit.crop.y * o.height);
      const sw = Math.max(1, Math.round(edit.crop.w * o.width));
      const sh = Math.max(1, Math.round(edit.crop.h * o.height));
      const cropped = makeCanvas(sw, sh);
      ctx2d(cropped).drawImage(o, sx, sy, sw, sh, 0, 0, sw, sh);
      let out: Canvas = cropped;
      if (isAdjusted(edit.adj)) out = pixelsToCanvas(await runPixels("adjust", readPixels(cropped, sw, sh), edit.adj));
      let mime: OutMime = format === "original" ? sameMime(src.file) : format;
      if (mime === "image/webp" && !(await canEncodeWebp())) mime = "image/jpeg";
      const blob = await encode(out, sw, sh, sw, sh, mime, quality / 100);
      downloadBlob(blob, `${baseName(src.name)}-edited.${extFor(blob.type || mime)}`);
      toast("Image saved");
    } catch (e) {
      console.error(e);
      toast("Couldn’t save the image. Try a smaller photo.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Workbench
      accept={IMAGE_ACCEPT}
      multiple={false}
      kindLabel="images"
      onFiles={add}
      onReset={() => commit(START)}
      work={
        !src || !preview ? (
          loading ? (
            <div className="empty" style={{ cursor: "default" }}>
              <span className="spin" />
              <p>Opening image…</p>
            </div>
          ) : (
            <EmptyState art="photo-editor" title="Drop a photo here" formats="JPG, PNG, WebP, HEIC" />
          )
        ) : (
          <>
            <WorkHead title={src.name} meta={`${src.w} × ${src.h}`}>
              <button className="ibtn" onClick={undo} disabled={!past.length} aria-label="Undo" title="Undo (⌘Z)">
                <Icon name="arrow-rotate-left" />
              </button>
              <button className="ibtn" onClick={redo} disabled={!future.length} aria-label="Redo" title="Redo (⇧⌘Z)">
                <Icon name="arrow-rotate-right" />
              </button>
              <ChooseAnother />
            </WorkHead>
            <div className="ed-stage">
              <div className="ed-wrap">
                <canvas ref={canvasRef} className="ed-canvas" aria-label="Photo preview" />
                {tab === "crop" && <CropBox crop={edit.crop} ratio={aspectRatioOf(edit.aspect, ow, oh)} pxRatio={ow / oh} onChange={(c) => setEdit((e) => ({ ...e, crop: c }))} onStart={() => {
                      setPast((p) => [...p.slice(-60), editRef.current]);
                      setFuture([]);
                    }} />}
              </div>
            </div>
            <div className="ed-bar">
              <Seg label="Mode" options={[{ value: "crop", label: "Crop & rotate" }, { value: "adjust", label: "Adjust" }]} value={tab} onChange={setTab} />
            </div>
          </>
        )
      }
      settings={
        src ? (
          tab === "crop" ? (
            <>
              <Group label="Aspect ratio">
                <Seg wrap label="Aspect ratio" options={ASPECTS} value={edit.aspect} onChange={setAspect} />
              </Group>
              <Group label="Rotate and flip">
                <div className="btns">
                  <button className="btn sm" onClick={() => rotate(-90)}>
                    <Icon name="rotate-left" />
                    Left
                  </button>
                  <button className="btn sm" onClick={() => rotate(90)}>
                    <Icon name="rotate-right" />
                    Right
                  </button>
                  <button className="btn sm" onClick={() => commit((e) => ({ ...e, flipH: !e.flipH }))}>
                    <Icon name="mirror" />
                    Flip
                  </button>
                  <button className="btn sm" onClick={() => commit((e) => ({ ...e, flipV: !e.flipV }))}>
                    <Icon name="mirror" className="i flip-v" />
                    Flip vertical
                  </button>
                </div>
              </Group>
              <Group label="Crop">
                <button className="btn sm" disabled={edit.crop === FULL} onClick={() => commit((e) => ({ ...e, crop: FULL, aspect: "free" }))}>
                  Reset crop
                </button>
              </Group>
            </>
          ) : (
            <>
              {(
                [
                  ["exposure", "Exposure"],
                  ["contrast", "Contrast"],
                  ["shadows", "Shadows"],
                  ["saturation", "Saturation"],
                  ["warmth", "Warmth"],
                ] as [keyof AdjustOpts, string][]
              ).map(([k, label]) => (
                <Range key={k} label={label} value={edit.adj[k]} min={-100} max={100} format={(v) => (v > 0 ? `+${v}` : String(v))} onChange={(v) => commit((e) => ({ ...e, adj: { ...e.adj, [k]: v } }), true)} />
              ))}
              <Group>
                <button className="btn sm" disabled={!isAdjusted(edit.adj)} onClick={() => commit((e) => ({ ...e, adj: ADJ0 }))}>
                  Reset adjustments
                </button>
              </Group>
            </>
          )
        ) : (
          <Group hint="Open a photo to crop, rotate and adjust it.">
            <span />
          </Group>
        )
      }
      action={
        <>
          <Group label="Save as">
            <Seg label="Save as" options={[{ value: "original", label: "Original" }, { value: "image/jpeg", label: "JPG" }, { value: "image/png", label: "PNG" }, { value: "image/webp", label: "WebP" }]} value={format} onChange={setFormat} />
          </Group>
          {format !== "image/png" && <Range label="Quality" value={quality} min={50} max={100} unit="%" onChange={setQuality} />}
          <Summary rows={[["Output size", src ? `${outW} × ${outH}` : "No photo yet"]]} />
          <PrimaryButton onClick={save} busy={busy} disabled={!src}>
            Download image
          </PrimaryButton>
          <Privacy />
        </>
      }
    />
  );
}

function makeScaled(src: ImageBitmap, w: number, h: number): Canvas {
  const c = makeCanvas(w, h);
  ctx2d(c).drawImage(src, 0, 0, w, h);
  return c;
}

function aspectRatioOf(a: string, ow: number, oh: number): number | undefined {
  if (a === "free") return undefined;
  if (a === "original") return ow / oh;
  return ASPECTS.find((x) => x.value === a)?.r;
}

function ChooseAnother() {
  const { pick } = useWorkbench();
  return (
    <button className="btn sm" onClick={pick}>
      <Icon name="folder-open" />
      Open another
    </button>
  );
}

type Drag = { kind: "move" | "nw" | "ne" | "sw" | "se"; sx: number; sy: number; start: Rect; bw: number; bh: number };

/** Crop rectangle with corner handles. Works with mouse, pen and touch. */
function CropBox({ crop, ratio, pxRatio, onChange, onStart }: { crop: Rect; ratio?: number; pxRatio: number; onChange: (r: Rect, done: boolean) => void; onStart: () => void }) {
  const drag = useRef<Drag | null>(null);
  const last = useRef(crop);
  const MIN = 0.04;

  const down = (e: RPE<HTMLElement>) => {
    const kind = (e.currentTarget as HTMLElement).dataset.kind as Drag["kind"];
    e.preventDefault();
    e.stopPropagation();
    const box = (e.currentTarget.closest(".ed-wrap") as HTMLElement).getBoundingClientRect();
    drag.current = { kind, sx: e.clientX, sy: e.clientY, start: crop, bw: box.width, bh: box.height };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    onStart();
  };

  const moveTo = (e: RPE<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.sx) / d.bw;
    const dy = (e.clientY - d.sy) / d.bh;
    const s = d.start;
    let r: Rect;
    if (d.kind === "move") {
      r = { ...s, x: Math.min(1 - s.w, Math.max(0, s.x + dx)), y: Math.min(1 - s.h, Math.max(0, s.y + dy)) };
    } else {
      const left = d.kind === "nw" || d.kind === "sw";
      const top = d.kind === "nw" || d.kind === "ne";
      let x1 = s.x;
      let y1 = s.y;
      let x2 = s.x + s.w;
      let y2 = s.y + s.h;
      if (left) x1 = Math.min(x2 - MIN, Math.max(0, x1 + dx));
      else x2 = Math.max(x1 + MIN, Math.min(1, x2 + dx));
      if (top) y1 = Math.min(y2 - MIN, Math.max(0, y1 + dy));
      else y2 = Math.max(y1 + MIN, Math.min(1, y2 + dy));
      let w = x2 - x1;
      let h = y2 - y1;
      if (ratio) {
        // Keep the chosen ratio: height follows width (in pixels, not percent).
        const k = ratio / pxRatio;
        h = w / k;
        if (h > (top ? y2 : 1 - y1)) {
          h = top ? y2 : 1 - y1;
          w = h * k;
        }
        if (left) x1 = x2 - w;
        if (top) y1 = y2 - h;
      }
      r = { x: x1, y: y1, w, h };
    }
    last.current = r;
    onChange(r, false);
  };

  const up = () => {
    if (!drag.current) return;
    drag.current = null;
    onChange(last.current, true);
  };

  const pct = (v: number) => `${v * 100}%`;
  return (
    <div className="crop" onPointerMove={moveTo} onPointerUp={up} onPointerCancel={up}>
      <div className="crop-box" style={{ left: pct(crop.x), top: pct(crop.y), width: pct(crop.w), height: pct(crop.h) }} data-kind="move" onPointerDown={down} onPointerMove={moveTo} onPointerUp={up}>
        <i className="grid3" />
        {(["nw", "ne", "sw", "se"] as const).map((k) => (
          <span key={k} className={`hdl ${k}`} data-kind={k} onPointerDown={down} onPointerMove={moveTo} onPointerUp={up} aria-hidden="true" />
        ))}
      </div>
    </div>
  );
}
