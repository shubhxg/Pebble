"use client";
import { useEffect, useState } from "react";
import { Group, Note, Range, Seg } from "@/components/ui";
import { ImageBatch, type BatchConfig } from "@/components/tool/ImageBatch";
import { canEncodeWebp, encode, extFor, fitPixels, labelFor, type OutMime } from "@/lib/image";
import { formatBytes } from "@/lib/format";

type O = { to: OutMime; quality: number; bg: "#ffffff" | "#000000" };

function WebpWarning() {
  const [ok, setOk] = useState(true);
  useEffect(() => {
    canEncodeWebp().then(setOk);
  }, []);
  return ok ? null : <Note>Your browser can’t save WebP, so these will be saved as JPG. Update Safari or use Chrome, Edge or Firefox for WebP.</Note>;
}

const cfg: BatchConfig<O> = {
  slug: "image-converter",
  defaults: { to: "image/jpeg", quality: 90, bg: "#ffffff" },
  suffix: "",
  zipName: "converted-images.zip",
  button: "Download all",
  async process(bmp, _item, o) {
    let mime = o.to;
    if (mime === "image/webp" && !(await canEncodeWebp())) mime = "image/jpeg";
    const [w, h] = fitPixels(bmp.width, bmp.height);
    const blob = await encode(bmp, bmp.width, bmp.height, w, h, mime, o.quality / 100, mime === "image/jpeg" ? o.bg : undefined);
    return { blob, w, h, ext: extFor(blob.type || mime) };
  },
  result: (i) => (
    <>
      <span className="pill n">
        {i.label} → {labelFor(i.out!.blob.type)}
      </span>
      {formatBytes(i.out!.blob.size)}
    </>
  ),
  labels: (i) => [
    <>
      <span>{i.label}</span>
      {formatBytes(i.size)}
    </>,
    <>
      <span>{labelFor(i.out?.blob.type ?? "")}</span>
      {formatBytes(i.out?.blob.size)}
    </>,
  ],
  summary: (items, o) => [
    ["Converted", `${items.length} → ${labelFor(o.to)}`],
    ["Total size", `${formatBytes(items.reduce((s, i) => s + i.size, 0))} → ${formatBytes(items.reduce((s, i) => s + (i.out?.blob.size ?? 0), 0))}`],
  ],
  settings: (o, set) => (
    <>
      <Group label="Convert to" hint={o.to === "image/jpeg" ? "Best for photos. Works everywhere." : o.to === "image/png" ? "Lossless, keeps transparency. Larger files." : "Small files for the web. Keeps transparency."}>
        <Seg label="Convert to" options={[{ value: "image/jpeg", label: "JPG" }, { value: "image/png", label: "PNG" }, { value: "image/webp", label: "WebP" }]} value={o.to} onChange={(to) => set({ to })} />
      </Group>
      {o.to !== "image/png" && <Range label="Quality" value={o.quality} min={10} max={100} unit="%" marks={["Smaller file", "Better quality"]} onChange={(quality) => set({ quality })} />}
      {o.to === "image/jpeg" && (
        <Group label="Transparent areas" hint="JPG can’t be transparent, so these areas get a solid colour.">
          <Seg label="Transparent areas" options={[{ value: "#ffffff", label: "White" }, { value: "#000000", label: "Black" }]} value={o.bg} onChange={(bg) => set({ bg })} />
        </Group>
      )}
      {o.to === "image/webp" && <WebpWarning />}
    </>
  ),
};

export default function ImageConverter() {
  return <ImageBatch cfg={cfg} />;
}
