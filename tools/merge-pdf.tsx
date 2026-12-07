"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { Group, Note, PrimaryButton, Privacy, Summary, TextField } from "@/components/ui";
import { EmptyState, PDF_ACCEPT, WorkHead, Workbench, useWorkbench } from "@/components/tool/Workbench";
import { moveItem, useReorder } from "@/components/tool/hooks";
import { friendlyPdfError, getPdfLib, lockState, openForEdit, openForView, readBytes, renderThumb, savePdf } from "@/lib/pdf";
import { ensureExt, formatBytes, plural, uid } from "@/lib/format";
import { downloadBlob } from "@/lib/download";
import { addRecent } from "@/lib/store";
import { toast } from "@/lib/toast";

type Item = { id: string; name: string; size: number; bytes?: Uint8Array; pages?: number; thumb?: string; state: "loading" | "ready" | "locked" | "error"; error?: string };

export default function MergePdf() {
  const [items, setItems] = useState<Item[]>([]);
  const [name, setName] = useState("merged.pdf");
  const [busy, setBusy] = useState(false);
  const thumbs = useRef<string[]>([]);

  useEffect(() => () => thumbs.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const patch = (id: string, p: Partial<Item>) => setItems((xs) => xs.map((i) => (i.id === id ? { ...i, ...p } : i)));

  const add = useCallback(async (files: File[]) => {
    const fresh: Item[] = files.map((f) => ({ id: uid(), name: f.name, size: f.size, state: "loading" }));
    setItems((xs) => [...xs, ...fresh]);
    addRecent(
      files.map((f) => f.name),
      "merge-pdf",
    );
    for (let k = 0; k < files.length; k++) {
      const it = fresh[k];
      try {
        const bytes = await readBytes(files[k]);
        const lock = await lockState(bytes);
        if (lock === "password") {
          patch(it.id, { state: "locked", bytes });
          continue;
        }
        const doc = await openForView(bytes);
        const thumb = await renderThumb(doc, 1, 260);
        thumbs.current.push(thumb);
        patch(it.id, { state: "ready", bytes, pages: doc.numPages, thumb });
        await doc.destroy();
      } catch (e) {
        patch(it.id, { state: "error", error: friendlyPdfError(e) });
      }
    }
  }, []);

  const move = (a: number, b: number) => setItems((xs) => moveItem(xs, a, b));
  const { props, target, dragging } = useReorder(move);
  const ready = items.filter((i) => i.state === "ready");
  const blocked = items.some((i) => i.state === "locked" || i.state === "error");
  const loading = items.some((i) => i.state === "loading");
  const pages = ready.reduce((s, i) => s + (i.pages || 0), 0);

  const merge = async () => {
    setBusy(true);
    try {
      const { PDFDocument } = await getPdfLib();
      const out = await PDFDocument.create();
      for (const it of ready) {
        const src = await openForEdit(it.bytes!);
        const copied = await out.copyPages(src, src.getPageIndices());
        copied.forEach((p) => out.addPage(p));
      }
      out.setProducer("Pebble");
      out.setCreator("Pebble");
      downloadBlob(await savePdf(out), ensureExt(name || "merged", "pdf"));
      toast("Merged PDF saved");
    } catch (e) {
      toast(friendlyPdfError(e), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Workbench
      accept={PDF_ACCEPT}
      kindLabel="PDF files"
      onFiles={add}
      onReset={() => setName("merged.pdf")}
      work={
        items.length === 0 ? (
          <EmptyState art="merge-pdf" title="Drop PDF files here" text="Add two or more files to combine them." formats="PDF" />
        ) : (
          <>
            <WorkHead title={plural(items.length, "file")} meta={`${pages} pages`}>
              <button className="btn sm ghost" onClick={() => setItems([])}>
                Clear
              </button>
            </WorkHead>
            <div className="pgrid">
              {items.map((it, i) => (
                <div key={it.id} className={`pc stack${target === i ? " target" : ""}${dragging === i ? " dragging" : ""}`} {...props(i)}>
                  <span className="no">{i + 1}</span>
                  <div className="tools">
                    <button onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Move ${it.name} earlier`}>
                      <Icon name="arrow-left2" />
                    </button>
                    <button onClick={() => move(i, i + 1)} disabled={i === items.length - 1} aria-label={`Move ${it.name} later`}>
                      <Icon name="arrow-right2" />
                    </button>
                    <button onClick={() => setItems((xs) => xs.filter((x) => x.id !== it.id))} aria-label={`Remove ${it.name}`}>
                      <Icon name="trash" />
                    </button>
                  </div>
                  <div className="sheet">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {it.thumb ? <img src={it.thumb} alt="" draggable={false} /> : it.state === "loading" ? <span className="spin" style={{ color: "var(--faint)" }} /> : <Icon name={it.state === "locked" ? "lock1" : "danger"} className="i" />}
                  </div>
                  <div className="cap">
                    {it.name}
                    {it.state === "locked" ? <small className="bad">Password protected</small> : it.state === "error" ? <small className="bad">{it.error}</small> : <small>{it.pages ? plural(it.pages, "page") : "Reading…"} · {formatBytes(it.size)}</small>}
                  </div>
                </div>
              ))}
              <AddCard />
            </div>
            <div className="tip">
              <Icon name="info-circle" />
              Drag files to change the order, or use the arrows.
            </div>
          </>
        )
      }
      settings={
        <>
          <TextField label="File name" value={name} onChange={setName} hint="Saved as a PDF in your downloads." />
          <Group label="Quick order">
            <div className="btns">
              <button className="btn sm" disabled={items.length < 2} onClick={() => setItems((xs) => [...xs].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })))}>
                Sort A to Z
              </button>
              <button className="btn sm" disabled={items.length < 2} onClick={() => setItems((xs) => [...xs].reverse())}>
                Reverse
              </button>
            </div>
          </Group>
          {items.some((i) => i.state === "locked") && (
            <Note kind="bad" icon="lock1">
              Some files are password protected. Remove them, or unlock them first with <Link href="/unlock-pdf" style={{ textDecoration: "underline" }}>Unlock PDF</Link>.
            </Note>
          )}
        </>
      }
      action={
        <>
          <Summary
            rows={[
              ["Files", String(ready.length)],
              ["Pages", String(pages)],
            ]}
          />
          <PrimaryButton icon="document-copy" onClick={merge} busy={busy || loading} disabled={ready.length < 2 || blocked}>
            {ready.length < 2 && !loading ? "Add at least 2 files" : "Merge PDF"}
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
      Add files
    </button>
  );
}
