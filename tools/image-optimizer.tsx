"use client";
import { Group, Range, Seg, Toggle } from "@/components/ui";
import { ImageBatch, type BatchConfig } from "@/components/tool/ImageBatch";
import { canEncodeWebp, encode, extFor, fitPixels, maxPixels, pixelsToCanvas, readPixels, sameMime } from "@/lib/image";
import { runPixels } from "@/lib/run-pixels";
import type { EnhanceOpts } from "@/lib/pixels";

type O = EnhanceOpts;

const cfg: BatchConfig<O> = {
  slug: "image-optimizer",
  defaults: { mode: "auto", sharpen: 40, denoise: 25, light: true },
  suffix: "-enhanced",
  zipName: "enhanced-images.zip",
  button: "Download all",
  async process(bmp, item, o) {
    // Enhancing very large photos is slow; 24 MP keeps it quick with no visible difference.
    const [w, h, capped] = fitPixels(bmp.width, bmp.height, Math.min(24_000_000, maxPixels()));
    const px = readPixels(bmp, w, h);
    const outPx = await runPixels("enhance", px, o);
    const c = pixelsToCanvas(outPx);
    let mime = sameMime(item.file);
    if (mime === "image/webp" && !(await canEncodeWebp())) mime = "image/jpeg";
    const blob = await encode(c, w, h, w, h, mime, 0.92);
    return { blob, w, h, ext: extFor(blob.type || mime), note: capped ? "Reduced to 24 MP for speed" : undefined };
  },
  result: () => <span className="pill">Enhanced</span>,
  labels: () => ["Before", "After"],
  summary: (items) => [["Enhanced", `${items.length} image${items.length === 1 ? "" : "s"}`]],
  settings: (o, set) => (
    <>
      <Group label="Photo type" hint={o.mode === "document" ? "Brightens paper, deepens text and removes colour casts." : o.mode === "portrait" ? "Gentle colour and softer sharpening for skin." : "Balanced fixes for most photos."}>
        <Seg label="Photo type" options={[{ value: "auto", label: "Auto" }, { value: "portrait", label: "Portrait" }, { value: "document", label: "Document" }]} value={o.mode} onChange={(mode) => set({ mode })} />
      </Group>
      <Range label="Sharpen" value={o.sharpen} min={0} max={100} unit="%" marks={["None", "Strong"]} onChange={(sharpen) => set({ sharpen })} />
      <Range label="Reduce noise" value={o.denoise} min={0} max={100} unit="%" marks={["None", "Strong"]} onChange={(denoise) => set({ denoise })} />
      <div className="grp">
        <Toggle label="Fix lighting" hint="Lifts dark photos and balances colour." checked={o.light} onChange={(light) => set({ light })} />
      </div>
    </>
  ),
};

export default function ImageOptimizer() {
  return <ImageBatch cfg={cfg} />;
}
