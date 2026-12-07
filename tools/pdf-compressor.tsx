"use client";
import Link from "next/link";
import { useCallback, useState } from "react";
import { Icon } from "@/components/Icon";
import { Group, Note, PrimaryButton, Privacy, SecondaryButton, Seg, Summary, Toggle } from "@/components/ui";
import { EmptyState, PDF_ACCEPT, WorkHead, Workbench, useWorkbench } from "@/components/tool/Workbench";
import { friendlyPdfError, getPdfLib, lockState, openForEdit, openForView, readBytes, renderPageCanvas, savePdf } from "@/lib/pdf";
import { baseName, formatBytes, plural, uid } from "@/lib/format";
import { downloadBlob, downloadMany } from "@/lib/download";
import { addRecent } from "@/lib/store";
import { toast } from "@/lib/toast";

type Level = "light" | "recommended" | "strong";
type Item = { id: string; name: string; size: number; bytes?: Uint8Array; pages?: number; state: "loading" | "ready" | "working" | "done" | "locked" | "error"; error?: string; out?: Blob; kept?: boolean; method?: string; progress?: number; key?: string };

const LEVELS: Record<Level, { dpi: number; q: number; hint: string }> = {
  light: { dpi: 0, q: 0, hint: "Removes waste without touching content. Text stays selectable. Smaller savings." },
  recommended: { dpi: 144, q: 0.72, hint: "Good quality on screen and in print. Turns pages into images, so text can’t be selected." },
  strong: { dpi: 100, q: 0.5, hint: "Smallest file for email and uploads. Pages become images and may look softer." },
};

async function rasterize(bytes: Uint8Array, level: Level, gray: boolean, onPage: (p: number, n: number) => void): Promise<Blob> {
  const { PDFDocument } = await getPdfLib();
  const view = await openForView(bytes);
  const out = await PDFDocument.create();
  const { dpi, q } = LEVELS[level];
  try {
    for (let p = 1; p <= view.numPages; p++) {
      const page = await view.getPage(p);
      const vp = page.getViewport({ scale: 1 });
      const canvas = await renderPageCanvas(view, p, Math.round((vp.width * dpi) / 72));
      if (gray) {
        const ctx = canvas.getContext("2d")!;
        ctx.globalCompositeOperation = "saturation";
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      const jpg = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", q));
      canvas.width = canvas.height = 0;
      const img = await out.embedJpg(new Uint8Array(await jpg.arrayBuffer()));
      const pg = out.addPage([vp.width, vp.height]);
      pg.drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
      onPage(p, view.numPages);
    }
  } finally {
    await view.destroy();
  }
  return savePdf(out);
}

export default function PdfCompressor() {
  const [items, setItems] = useState<Item[]>([]);
  const [level, setLevel] = useState<Level>("recommended");
  const [gray, setGray] = useState(false);
  const [busy, setBusy] = useState(false);
  const key = `${level}-${gray}`;

  const patch = (id: string, p: Partial<Item>) => setItems((xs) => xs.map((i) => (i.id === id ? { ...i, ...p } : i)));

  const add = useCallback(async (files: File[]) => {
    const fresh: Item[] = files.map((f) => ({ id: uid(), name: f.name, size: f.size, state: "loading" }));
    setItems((xs) => [...xs, ...fresh]);
    addRecent(
      files.map((f) => f.name),
      "pdf-compressor",
    );
    for (let k = 0; k < files.length; k++) {
      try {
        const bytes = await readBytes(files[k]);
        if ((await lockState(bytes)) === "password") {
          patch(fresh[k].id, { state: "locked" });
          continue;
        }
        const d = await openForView(bytes);
        patch(fresh[k].id, { bytes, pages: d.numPages, state: "ready" });
        await d.destroy();
      } catch (e) {
        patch(fresh[k].id, { state: "error", error: friendlyPdfError(e) });
      }
    }
  }, []);

  const todo = items.filter((i) => i.bytes && (i.state === "ready" || (i.state === "done" && i.key !== key)));
  const done = items.filter((i) => i.state === "done" && i.key === key && i.out);

  const compress = async () => {
    setBusy(true);
    for (const it of todo) {
      patch(it.id, { state: "working", progress: 0 });
      try {
        // Lossless pass first: it never hurts quality.
        const light = await savePdf(await openForEdit(it.bytes!));
        let best: Blob = light;
        let method = "Lossless";
        if (level !== "light") {
          const r = await rasterize(it.bytes!, level, gray, (p, n) => patch(it.id, { progress: p / n }));
          if (r.size < best.size) {
            best = r;
            method = "Images";
          }
        }
        const kept = best.size >= it.size;
        patch(it.id, { state: "done", key, out: kept ? new Blob([it.bytes! as BlobPart], { type: "application/pdf" }) : best, kept, method });
      } catch (e) {
        patch(it.id, { state: "error", error: friendlyPdfError(e) });
      }
    }
    setBusy(false);
  };

  const totalIn = done.reduce((s, i) => s + i.size, 0);
  const totalOut = done.reduce((s, i) => s + (i.out?.size ?? 0), 0);

  return (
    <Workbench
      accept={PDF_ACCEPT}
      kindLabel="PDF files"
      onFiles={add}
      onReset={() => {
        setLevel("recommended");
        setGray(false);
      }}
      work={
        items.length === 0 ? (
          <EmptyState art="pdf-compressor" title="Drop PDF files here" formats="PDF" />
        ) : (
          <>
            <WorkHead title={plural(items.length, "file")} meta={formatBytes(items.reduce((s, i) => s + i.size, 0))}>
              <AddBtn />
              <button className="btn sm ghost" onClick={() => setItems([])}>
                Clear
              </button>
            </WorkHead>
            <div className="rows">
              {items.map((i) => {
                const pct = i.out ? Math.round(100 - (i.out.size / i.size) * 100) : 0;
                return (
                  <div className="row" key={i.id} style={{ cursor: "default" }}>
                    <div className="thumb doc">
                      <Icon name={i.state === "locked" ? "lock1" : "document-text"} />
                    </div>
                    <div>
                      <div className="nm">{i.name}</div>
                      <div className={i.state === "error" || i.state === "locked" ? "mt bad" : "mt"}>
                        {i.state === "locked" ? (
                          <>
                            Password protected. <Link href="/unlock-pdf" style={{ textDecoration: "underline" }}>Unlock it first</Link>.
                          </>
                        ) : i.state === "error" ? (
                          i.error
                        ) : (
                          `${formatBytes(i.size)}${i.pages ? ` · ${plural(i.pages, "page")}` : ""}`
                        )}
                      </div>
                      {i.state === "working" && (
                        <div className="progress" aria-label="Progress">
                          <i style={{ width: `${Math.round((i.progress ?? 0) * 100)}%` }} />
                        </div>
                      )}
                    </div>
                    <div className="res">
                      {i.state === "done" && i.key === key && i.out ? (
                        i.kept ? (
                          <span className="pill n">Already small</span>
                        ) : (
                          <>
                            {formatBytes(i.out.size)}
                            <span className="pill">−{pct}%</span>
                          </>
                        )
                      ) : i.state === "working" ? (
                        <span className="busy" />
                      ) : i.state === "loading" ? (
                        <span className="busy" />
                      ) : null}
                    </div>
                    <div className="ra">
                      <button className="ibtn" disabled={!(i.state === "done" && i.key === key && i.out)} aria-label={`Download ${i.name}`} onClick={() => i.out && downloadBlob(i.out, `${baseName(i.name)}-compressed.pdf`)}>
                        <Icon name="document-download" />
                      </button>
                      <button className="ibtn" aria-label={`Remove ${i.name}`} onClick={() => setItems((xs) => xs.filter((x) => x.id !== i.id))}>
                        <Icon name="trash" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )
      }
      settings={
        <>
          <Group label="Compression" hint={LEVELS[level].hint}>
            <Seg label="Compression" options={[{ value: "light", label: "Light" }, { value: "recommended", label: "Recommended" }, { value: "strong", label: "Strong" }]} value={level} onChange={setLevel} />
          </Group>
          {level !== "light" && (
            <div className="grp">
              <Toggle label="Black and white" hint="Even smaller. Good for text documents." checked={gray} onChange={setGray} />
            </div>
          )}
          <Note icon="info-circle">If a file can’t get smaller, Pebble keeps your original instead of making it worse.</Note>
        </>
      }
      action={
        <>
          {done.length > 0 && (
            <Summary
              rows={[
                ["Total", `${formatBytes(totalIn)} → ${formatBytes(totalOut)}`],
                ["You save", `${formatBytes(Math.max(0, totalIn - totalOut))} (${Math.max(0, Math.round(100 - (totalOut / totalIn) * 100))}%)`],
              ]}
            />
          )}
          {todo.length > 0 || !done.length ? (
            <PrimaryButton icon="maximize1" onClick={compress} busy={busy} disabled={!todo.length}>
              {todo.length ? `Compress ${plural(todo.length, "PDF")}` : "Add a PDF to start"}
            </PrimaryButton>
          ) : (
            <PrimaryButton
              onClick={() =>
                downloadMany(
                  done.map((i) => ({ name: `${baseName(i.name)}-compressed.pdf`, blob: i.out! })),
                  "compressed-pdfs.zip",
                )
              }
            >
              {done.length > 1 ? "Download all (ZIP)" : "Download PDF"}
            </PrimaryButton>
          )}
          {todo.length > 0 && done.length > 0 && (
            <SecondaryButton
              onClick={() =>
                downloadMany(
                  done.map((i) => ({ name: `${baseName(i.name)}-compressed.pdf`, blob: i.out! })),
                  "compressed-pdfs.zip",
                )
              }
            >
              Download finished files
            </SecondaryButton>
          )}
          <Privacy />
        </>
      }
    />
  );
}

function AddBtn() {
  const { pick } = useWorkbench();
  return (
    <button className="btn sm" onClick={pick}>
      <Icon name="add" />
      Add files
    </button>
  );
}
