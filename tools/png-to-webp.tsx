"use client";
import { useEffect, useState } from "react";
import { Note, Range } from "@/components/ui";
import { ImageBatch, type BatchConfig } from "@/components/tool/ImageBatch";
import { canEncodeWebp, encode, fitPixels } from "@/lib/image";
import { formatBytes } from "@/lib/format";

type O = { quality: number };

const saved = (before: number, after: number) => (before > 0 ? Math.round((1 - after / before) * 100) : 0);

function NoWebp() {
  const [ok, setOk] = useState(true);
  useEffect(() => {
    canEncodeWebp().then(setOk);
  }, []);
  return ok ? null : <Note>Your browser can’t save WebP. Update Safari, or use Chrome, Edge or Firefox.</Note>;
}

const cfg: BatchConfig<O> = {
  slug: "png-to-webp",
  defaults: { quality: 85 },
  suffix: "",
  zipName: "webp-images.zip",
  button: "Download all",
  accept: "image/png,.png",
  formats: "PNG",
  async process(bmp, _item, o) {
    if (!(await canEncodeWebp())) throw new Error("WebP is not supported in this browser");
    const [w, h] = fitPixels(bmp.width, bmp.height);
    const blob = await encode(bmp, bmp.width, bmp.height, w, h, "image/webp", o.quality / 100);
    return { blob, w, h, ext: "webp" };
  },
  result: (i) => {
    const pct = saved(i.size, i.out!.blob.size);
    return (
      <>
        <span className="pill n">{pct > 0 ? `${pct}% smaller` : "PNG → WebP"}</span>
        {formatBytes(i.out!.blob.size)}
      </>
    );
  },
  labels: (i) => [
    <>
      <span>PNG</span>
      {formatBytes(i.size)}
    </>,
    <>
      <span>WebP</span>
      {formatBytes(i.out?.blob.size)}
    </>,
  ],
  summary: (items) => {
    const before = items.reduce((s, i) => s + i.size, 0);
    const after = items.reduce((s, i) => s + (i.out?.blob.size ?? 0), 0);
    return [
      ["Converted", `${items.length} PNG → WebP`],
      ["Total size", `${formatBytes(before)} → ${formatBytes(after)}`],
      ["Saved", !after ? "–" : saved(before, after) > 0 ? `${saved(before, after)}%` : "No saving"],
    ];
  },
  settings: (o, set) => (
    <>
      <Range label="Quality" value={o.quality} min={10} max={100} unit="%" marks={["Smaller file", "Better quality"]} onChange={(quality) => set({ quality })} />
      <Note kind="ok" icon="tick-circle">Transparent areas stay transparent.</Note>
      <NoWebp />
    </>
  ),
};

export default function PngToWebp() {
  return <ImageBatch cfg={cfg} />;
}
