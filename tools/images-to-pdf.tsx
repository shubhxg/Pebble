"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { Group, PrimaryButton, Privacy, Range, Seg, Summary, TextField } from "@/components/ui";
import { EmptyState, IMAGE_ACCEPT, WorkHead, Workbench, useWorkbench } from "@/components/tool/Workbench";
import { moveItem, useReorder } from "@/components/tool/hooks";
import { decodeBlob, encode, fitPixels, toReadableBlob } from "@/lib/image";
import { getPdfLib, savePdf } from "@/lib/pdf";
import { ensureExt, plural, uid } from "@/lib/format";
import { downloadBlob } from "@/lib/download";
import { addRecent } from "@/lib/store";
import { toast } from "@/lib/toast";

type Item = { id: string; name: string; src?: Blob; url?: string; w?: number; h?: number; alpha?: boolean; state: "loading" | "ready" | "error" };
type Size = "fit" | "a4" | "letter";
type Orient = "auto" | "portrait" | "landscape";
type Margin = "none" | "small" | "large";

const SIZES: Record<Exclude<Size, "fit">, [number, number]> = { a4: [595.28, 841.89], letter: [612, 792] };
const MARGINS: Record<Margin, number> = { none: 0, small: 24, large: 54 };

export default function ImagesToPdf() {
  const [items, setItems] = useState<Item[]>([]);
  const [size, setSize] = useState<Size>("a4");
  const [orient, setOrient] = useState<Orient>("auto");
  const [margin, setMargin] = useState<Margin>("small");
  const [quality, setQuality] = useState(90);
  const [name, setName] = useState("images.pdf");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const add = useCallback(async (files: File[]) => {
    const fresh: Item[] = files.map((f) => ({ id: uid(), name: f.name, state: "loading" }));
    setItems((xs) => [...xs, ...fresh]);
    addRecent(
      files.map((f) => f.name),
      "images-to-pdf",
    );
    for (let k = 0; k < files.length; k++) {
      try {
        const src = await toReadableBlob(files[k]);
        const bmp = await decodeBlob(src);
        const url = URL.createObjectURL(src);
        urls.current.push(url);
        const alpha = files[k].type === "image/png" || files[k].type === "image/webp" || files[k].type === "image/gif";
        setItems((xs) => xs.map((i) => (i.id === fresh[k].id ? { ...i, src, url, w: bmp.width, h: bmp.height, alpha, state: "ready" } : i)));
        bmp.close();
      } catch {
        setItems((xs) => xs.map((i) => (i.id === fresh[k].id ? { ...i, state: "error" } : i)));
      }
    }
  }, []);

  const move = (a: number, b: number) => setItems((xs) => moveItem(xs, a, b));
  const { props, target, dragging } = useReorder(move);
  const ready = items.filter((i) => i.state === "ready");

  const pageFor = (w: number, h: number): [number, number] => {
    if (size === "fit") return [w * 0.75, h * 0.75];
    const [a, b] = SIZES[size];
    const land = orient === "landscape" || (orient === "auto" && w > h);
    return land ? [b, a] : [a, b];
  };

  const create = async () => {
    setBusy(true);
    setProgress(0);
    try {
      const { PDFDocument } = await getPdfLib();
      const pdf = await PDFDocument.create();
      pdf.setProducer("Pebble");
      for (let k = 0; k < ready.length; k++) {
        const it = ready[k];
        const bmp = await decodeBlob(it.src!);
        // Large photos are capped at about 12 MP: plenty for print, and keeps the PDF light.
        const [w, h] = fitPixels(bmp.width, bmp.height, 12_000_000);
        const png = it.alpha;
        const blob = await encode(bmp, bmp.width, bmp.height, w, h, png ? "image/png" : "image/jpeg", quality / 100);
        bmp.close();
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const img = png ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
        const [pw, ph] = pageFor(w, h);
        const m = size === "fit" ? 0 : MARGINS[margin];
        const page = pdf.addPage([pw, ph]);
        const k2 = Math.min((pw - 2 * m) / w, (ph - 2 * m) / h);
        const dw = w * k2;
        const dh = h * k2;
        page.drawImage(img, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh });
        setProgress((k + 1) / ready.length);
      }
      downloadBlob(await savePdf(pdf), ensureExt(name || "images", "pdf"));
      toast("PDF created");
    } catch (e) {
      console.error(e);
      toast("Couldn’t create the PDF. Try fewer or smaller images.", "error");
    } finally {
      setBusy(false);
    }
  };

  const previewRatio = (it: Item) => {
    const [pw, ph] = pageFor(it.w || 3, it.h || 4);
    return `${pw} / ${ph}`;
  };
  const pad = (it: Item) => {
    const [pw] = pageFor(it.w || 3, it.h || 4);
    return size === "fit" ? "0%" : `${(MARGINS[margin] / pw) * 100}%`;
  };

  return (
    <Workbench
      accept={IMAGE_ACCEPT}
      kindLabel="images"
      onFiles={add}
      onReset={() => {
        setSize("a4");
        setOrient("auto");
        setMargin("small");
        setQuality(90);
      }}
      work={
        items.length === 0 ? (
          <EmptyState art="images-to-pdf" title="Drop images here" text="Receipts, scans or photos. Each image becomes a page." formats="JPG, PNG, WebP, HEIC" />
        ) : (
          <>
            <WorkHead title={plural(items.length, "image")} meta={size === "fit" ? "Pages fit each image" : `${size === "a4" ? "A4" : "Letter"} pages`}>
              <button className="btn sm ghost" onClick={() => setItems([])}>
                Clear
              </button>
            </WorkHead>
            <div className="pgrid">
              {items.map((it, i) => (
                <div key={it.id} className={`pc${target === i ? " target" : ""}${dragging === i ? " dragging" : ""}`} {...props(i)}>
                  <span className="no">{i + 1}</span>
                  <div className="tools">
                    <button onClick={() => move(i, i - 1)} disabled={i === 0} aria-label="Move earlier">
                      <Icon name="arrow-left2" />
                    </button>
                    <button onClick={() => move(i, i + 1)} disabled={i === items.length - 1} aria-label="Move later">
                      <Icon name="arrow-right2" />
                    </button>
                    <button onClick={() => setItems((xs) => xs.filter((x) => x.id !== it.id))} aria-label={`Remove ${it.name}`}>
                      <Icon name="trash" />
                    </button>
                  </div>
                  <div className="sheet" style={{ aspectRatio: previewRatio(it), padding: pad(it) }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {it.url ? <img src={it.url} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "contain" }} /> : it.state === "error" ? <Icon name="danger" /> : <span className="spin" style={{ color: "var(--faint)" }} />}
                  </div>
                  <div className="cap">
                    Page {i + 1}
                    <small className={it.state === "error" ? "bad" : undefined}>{it.state === "error" ? "Can’t read this image" : it.name}</small>
                  </div>
                </div>
              ))}
              <AddCard />
            </div>
            <div className="tip">
              <Icon name="info-circle" />
              Drag images to set the page order.
            </div>
          </>
        )
      }
      settings={
        <>
          <Group label="Page size">
            <Seg label="Page size" options={[{ value: "a4", label: "A4" }, { value: "letter", label: "Letter" }, { value: "fit", label: "Fit image" }]} value={size} onChange={setSize} />
          </Group>
          {size !== "fit" && (
            <>
              <Group label="Orientation">
                <Seg label="Orientation" options={[{ value: "auto", label: "Auto" }, { value: "portrait", label: "Portrait" }, { value: "landscape", label: "Landscape" }]} value={orient} onChange={setOrient} />
              </Group>
              <Group label="Margin">
                <Seg label="Margin" options={[{ value: "none", label: "None" }, { value: "small", label: "Small" }, { value: "large", label: "Large" }]} value={margin} onChange={setMargin} />
              </Group>
            </>
          )}
          <Range label="Image quality" value={quality} min={40} max={100} unit="%" marks={["Smaller PDF", "Sharper"]} onChange={setQuality} />
          <TextField label="File name" value={name} onChange={setName} />
        </>
      }
      action={
        <>
          <Summary rows={[["Pages", String(ready.length)]]} />
          {busy && (
            <div className="progress" style={{ marginBottom: 10 }}>
              <i style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          )}
          <PrimaryButton icon="document-upload" onClick={create} busy={busy || items.some((i) => i.state === "loading")} disabled={!ready.length}>
            Create PDF
          </PrimaryButton>
          <Privacy />
        </>
      }
    />
  );
}

function AddCard() {
  const { pick } = useWorkbench();
  return (
    <button className="addc" onClick={pick}>
      <Icon name="add" />
      Add images
    </button>
  );
}
