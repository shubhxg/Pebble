"use client";
import { useId } from "react";
import { Group, Range, Seg, Toggle } from "@/components/ui";
import { ImageBatch, type BatchConfig, type ImgItem } from "@/components/tool/ImageBatch";
import { canEncodeWebp, encode, extFor, fitPixels, sameMime, type OutMime } from "@/lib/image";
import { formatBytes } from "@/lib/format";

type O = { mode: "percent" | "pixels" | "longest"; percent: number; width: string; height: string; fit: boolean; longest: string; noUpscale: boolean; format: "original" | OutMime; quality: number };

export function targetSize(w: number, h: number, o: O): [number, number] {
  let tw = w;
  let th = h;
  if (o.mode === "percent") {
    tw = (w * o.percent) / 100;
    th = (h * o.percent) / 100;
  } else if (o.mode === "longest") {
    const L = parseInt(o.longest) || Math.max(w, h);
    const k = L / Math.max(w, h);
    tw = w * k;
    th = h * k;
  } else {
    const W = parseInt(o.width) || 0;
    const H = parseInt(o.height) || 0;
    if (o.fit) {
      const k = Math.min(W ? W / w : Infinity, H ? H / h : Infinity);
      if (isFinite(k)) {
        tw = w * k;
        th = h * k;
      }
    } else {
      tw = W || w;
      th = H || h;
    }
  }
  if (o.noUpscale && (tw > w || th > h)) {
    const k = Math.min(w / tw, h / th);
    tw *= k;
    th *= k;
  }
  return [Math.max(1, Math.round(tw)), Math.max(1, Math.round(th))];
}

const dims = (i: ImgItem, o: O) => (i.w && i.h ? targetSize(i.w, i.h, o) : [0, 0]);

function PixelInputs({ o, set }: { o: O; set: (p: Partial<O>) => void }) {
  const a = useId();
  const b = useId();
  return (
    <div className="grp">
      <div className="lab">Size in pixels</div>
      <div className="inrow">
        <label className="sr" htmlFor={a}>
          Width
        </label>
        <input id={a} className="inp mono" inputMode="numeric" value={o.width} placeholder="Width" onChange={(e) => set({ width: e.target.value.replace(/\D/g, "").slice(0, 5) })} />
        <span className="unit">×</span>
        <label className="sr" htmlFor={b}>
          Height
        </label>
        <input id={b} className="inp mono" inputMode="numeric" value={o.height} placeholder="Height" onChange={(e) => set({ height: e.target.value.replace(/\D/g, "").slice(0, 5) })} />
        <span className="unit">px</span>
      </div>
      <div style={{ marginTop: 12 }}>
        <Toggle label="Keep aspect ratio" hint={o.fit ? "Fits inside this box without stretching." : "Stretches to exactly this size."} checked={o.fit} onChange={(fit) => set({ fit })} />
      </div>
    </div>
  );
}

const cfg: BatchConfig<O> = {
  slug: "image-resizer",
  defaults: { mode: "percent", percent: 50, width: "1920", height: "1080", fit: true, longest: "1920", noUpscale: true, format: "original", quality: 90 },
  suffix: "-resized",
  zipName: "resized-images.zip",
  button: "Download all",
  async process(bmp, item, o) {
    let mime: OutMime = o.format === "original" ? sameMime(item.file) : o.format;
    if (mime === "image/webp" && !(await canEncodeWebp())) mime = "image/jpeg";
    const [tw, th] = targetSize(bmp.width, bmp.height, o);
    const [w, h, capped] = fitPixels(tw, th);
    const blob = await encode(bmp, bmp.width, bmp.height, w, h, mime, o.quality / 100);
    return { blob, w, h, ext: extFor(blob.type || mime), note: capped ? "Reduced to fit your browser’s size limit" : undefined };
  },
  result: (i) => (
    <>
      <span className="pill n">
        {i.out!.w} × {i.out!.h}
      </span>
      {formatBytes(i.out!.blob.size)}
    </>
  ),
  labels: (i, o) => {
    const [w, h] = dims(i, o);
    return [
      <>
        <span>Before</span>
        {i.w} × {i.h}
      </>,
      <>
        <span>After</span>
        {w} × {h}
      </>,
    ];
  },
  summary: (items, o) => [
    ["Images", String(items.length)],
    ["New size", o.mode === "percent" ? `${o.percent}%` : o.mode === "longest" ? `${o.longest || "…"} px longest side` : `${o.width || "auto"} × ${o.height || "auto"} px`],
  ],
  settings: (o, set) => (
    <>
      <Group label="Resize by">
        <Seg label="Resize by" options={[{ value: "percent", label: "Percent" }, { value: "pixels", label: "Pixels" }, { value: "longest", label: "Longest side" }]} value={o.mode} onChange={(mode) => set({ mode })} />
      </Group>
      {o.mode === "percent" && <Range label="Scale" value={o.percent} min={5} max={200} step={5} unit="%" marks={["5%", "200%"]} onChange={(percent) => set({ percent })} />}
      {o.mode === "pixels" && <PixelInputs o={o} set={set} />}
      {o.mode === "longest" && (
        <Group label="Longest side" hint="Common sizes: 1080 for social, 1920 for full HD, 3840 for 4K.">
          <div className="inrow">
            <input className="inp mono" inputMode="numeric" aria-label="Longest side in pixels" value={o.longest} onChange={(e) => set({ longest: e.target.value.replace(/\D/g, "").slice(0, 5) })} />
            <span className="unit">px</span>
          </div>
        </Group>
      )}
      <div className="grp">
        <Toggle label="Never make images bigger" hint="Smaller images stay at their original size." checked={o.noUpscale} onChange={(noUpscale) => set({ noUpscale })} />
      </div>
      <Group label="Save as">
        <Seg label="Save as" options={[{ value: "original", label: "Original" }, { value: "image/jpeg", label: "JPG" }, { value: "image/png", label: "PNG" }, { value: "image/webp", label: "WebP" }]} value={o.format} onChange={(format) => set({ format })} />
      </Group>
    </>
  ),
};

export default function ImageResizer() {
  return <ImageBatch cfg={cfg} />;
}

