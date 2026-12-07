"use client";
import { Group, Note, Range, Seg } from "@/components/ui";
import { ImageBatch, type BatchConfig } from "@/components/tool/ImageBatch";
import { canEncodeWebp, encode, extFor, fitPixels, sameMime, type OutMime } from "@/lib/image";
import { formatBytes } from "@/lib/format";

type O = { preset: "Smallest" | "Balanced" | "Best" | ""; quality: number; format: "original" | "webp" | "jpeg"; maxSide: number };
const PRESETS = { Smallest: 50, Balanced: 75, Best: 90 } as const;

const cfg: BatchConfig<O> = {
  slug: "image-compressor",
  defaults: { preset: "Balanced", quality: 75, format: "original", maxSide: 0 },
  suffix: "-compressed",
  zipName: "compressed-images.zip",
  button: "Download all",
  async process(bmp, item, o) {
    let mime: OutMime = o.format === "original" ? sameMime(item.file) : o.format === "webp" ? "image/webp" : "image/jpeg";
    if (mime === "image/webp" && !(await canEncodeWebp())) mime = "image/jpeg";
    let w = bmp.width;
    let h = bmp.height;
    if (o.maxSide && Math.max(w, h) > o.maxSide) {
      const k = o.maxSide / Math.max(w, h);
      w = Math.round(w * k);
      h = Math.round(h * k);
    }
    const [fw, fh, capped] = fitPixels(w, h);
    const blob = await encode(bmp, bmp.width, bmp.height, fw, fh, mime, o.quality / 100);
    const sameSize = fw === bmp.width && fh === bmp.height;
    const keepable = o.format === "original" && sameSize && item.label !== "HEIC";
    if (keepable && blob.size >= item.size) return { blob: item.file, w: bmp.width, h: bmp.height, ext: "", kept: true };
    return { blob, w: fw, h: fh, ext: extFor(blob.type || mime), note: capped ? "Reduced to fit your browser’s size limit" : undefined };
  },
  result(i) {
    const o = i.out!;
    if (o.kept) return <span className="pill n">Already optimized</span>;
    const pct = Math.round(100 - (o.blob.size / i.size) * 100);
    return (
      <>
        {formatBytes(o.blob.size)}
        <span className={pct > 0 ? "pill" : "pill n"}>{pct > 0 ? `−${pct}%` : `+${-pct}%`}</span>
      </>
    );
  },
  labels: (i) => [
    <>
      <span>Before</span>
      {formatBytes(i.size)}
    </>,
    <>
      <span>After</span>
      {formatBytes(i.out?.blob.size)}
    </>,
  ],
  summary(items) {
    const a = items.reduce((s, i) => s + i.size, 0);
    const b = items.reduce((s, i) => s + (i.out?.blob.size ?? i.size), 0);
    const pct = Math.max(0, Math.round(100 - (b / a) * 100));
    return [
      ["Total", `${formatBytes(a)} → ${formatBytes(b)}`],
      ["You save", <span key="s" style={{ color: "var(--ok)" }}>{`${formatBytes(Math.max(0, a - b))} (${pct}%)`}</span>],
    ];
  },
  settings(o, set, items) {
    const hasPng = items.some((i) => i.file.type === "image/png");
    return (
      <>
        <Group label="Preset">
          <Seg label="Preset" options={["Smallest", "Balanced", "Best"] as const} value={o.preset as "Smallest"} onChange={(p) => set({ preset: p, quality: PRESETS[p] })} />
        </Group>
        <Range label="Quality" value={o.quality} min={10} max={100} unit="%" marks={["Smaller file", "Better quality"]} onChange={(q) => set({ quality: q, preset: (Object.keys(PRESETS) as (keyof typeof PRESETS)[]).find((k) => PRESETS[k] === q) ?? "" })} />
        <Group label="Save as" hint={o.format === "webp" ? "WebP is usually the smallest and works in all modern browsers." : undefined}>
          <Seg label="Save as" options={[{ value: "original", label: "Original" }, { value: "webp", label: "WebP" }, { value: "jpeg", label: "JPG" }]} value={o.format} onChange={(f) => set({ format: f })} />
        </Group>
        <Group label="Limit size" hint="Shrinks the longest side. Big photos get much smaller.">
          <Seg label="Limit size" options={[{ value: "0", label: "Off" }, { value: "3840", label: "4K" }, { value: "2560", label: "2K" }, { value: "1920", label: "1080p" }]} value={String(o.maxSide)} onChange={(v) => set({ maxSide: Number(v) })} />
        </Group>
        {hasPng && o.format === "original" && <Note>PNG keeps every pixel, so quality doesn’t apply. Choose WebP or JPG for much smaller files.</Note>}
      </>
    );
  },
};

export default function ImageCompressor() {
  return <ImageBatch cfg={cfg} />;
}
