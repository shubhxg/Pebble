"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Icon } from "@/components/Icon";
import { Group, Note, PrimaryButton, Privacy, Summary, TextField } from "@/components/ui";
import { EmptyState, PDF_ACCEPT, WorkHead, Workbench, useWorkbench } from "@/components/tool/Workbench";
import { moveItem, usePdfThumbs, useReorder } from "@/components/tool/hooks";
import { friendlyPdfError, getPdfLib, lockState, openForEdit, openForView, readBytes, savePdf } from "@/lib/pdf";
import { baseName, ensureExt, formatBytes, plural } from "@/lib/format";
import { downloadBlob } from "@/lib/download";
import { addRecent } from "@/lib/store";
import { toast } from "@/lib/toast";

type P = { orig: number; rot: number };

export default function PdfPageReorder() {
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pages, setPages] = useState<P[]>([]);
  const [history, setHistory] = useState<P[][]>([]);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const thumbs = usePdfThumbs(doc, 220);

  useEffect(() => () => void doc?.destroy(), [doc]);

  const add = useCallback(async (files: File[]) => {
    const f = files[0];
    setError(null);
    setDoc(null);
    setPages([]);
    setHistory([]);
    setName(`${baseName(f.name)}-reordered.pdf`);
    addRecent([f.name], "pdf-page-reorder");
    try {
      const bytes = await readBytes(f);
      setFile({ name: f.name, size: f.size, bytes });
      if ((await lockState(bytes)) === "password") return setError("locked");
      const d = await openForView(bytes);
      setDoc(d);
      setPages(Array.from({ length: d.numPages }, (_, i) => ({ orig: i + 1, rot: 0 })));
    } catch (e) {
      setFile({ name: f.name, size: f.size, bytes: new Uint8Array() });
      setError(friendlyPdfError(e));
    }
  }, []);

  const change = (next: P[]) => {
    setHistory((h) => [...h.slice(-50), pages]);
    setPages(next);
  };
  const move = (a: number, b: number) => change(moveItem(pages, a, b));
  const { props, target, dragging } = useReorder(move);
  const moved = pages.filter((p, i) => p.orig !== i + 1).length;
  const rotated = pages.filter((p) => p.rot % 360 !== 0).length;
  const removed = doc ? doc.numPages - pages.length : 0;
  const changed = moved + rotated + removed > 0;

  const save = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const { PDFDocument, degrees } = await getPdfLib();
      const src = await openForEdit(file.bytes);
      const out = await PDFDocument.create();
      const copied = await out.copyPages(
        src,
        pages.map((p) => p.orig - 1),
      );
      copied.forEach((pg, i) => {
        const r = pages[i].rot % 360;
        if (r) pg.setRotation(degrees((pg.getRotation().angle + r) % 360));
        out.addPage(pg);
      });
      downloadBlob(await savePdf(out), ensureExt(name || "reordered", "pdf"));
      toast("PDF saved");
    } catch (e) {
      toast(friendlyPdfError(e), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Workbench
      accept={PDF_ACCEPT}
      multiple={false}
      kindLabel="PDF files"
      onFiles={add}
      onReset={() => doc && change(Array.from({ length: doc.numPages }, (_, i) => ({ orig: i + 1, rot: 0 })))}
      work={
        !file ? (
          <EmptyState art="pdf-page-reorder" title="Drop a PDF here" formats="PDF" />
        ) : (
          <>
            <WorkHead title={file.name} meta={doc ? `${plural(pages.length, "page")} · ${formatBytes(file.size)}` : formatBytes(file.size)}>
              <button className="btn sm ghost" disabled={!history.length} onClick={() => {
                setPages(history[history.length - 1]);
                setHistory((h) => h.slice(0, -1));
              }}>
                <Icon name="arrow-rotate-left" />
                Undo
              </button>
              <ChooseAnother />
            </WorkHead>
            {error === "locked" ? (
              <Note kind="bad" icon="lock1">
                This PDF is password protected. Unlock it first with{" "}
                <Link href="/unlock-pdf" style={{ textDecoration: "underline" }}>
                  Unlock PDF
                </Link>
                .
              </Note>
            ) : error ? (
              <Note kind="bad">{error}</Note>
            ) : !doc ? (
              <div className="empty" style={{ cursor: "default" }}>
                <span className="spin" />
                <p>Reading pages…</p>
              </div>
            ) : (
              <>
                <div className="pgrid">
                  {pages.map((p, i) => (
                    <div key={`${p.orig}-${i}`} className={`pc${target === i ? " target" : ""}${dragging === i ? " dragging" : ""}`} {...props(i)}>
                      <span className="no">{i + 1}</span>
                      <div className="tools">
                        <button onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Move page ${i + 1} earlier`}>
                          <Icon name="arrow-left2" />
                        </button>
                        <button onClick={() => move(i, i + 1)} disabled={i === pages.length - 1} aria-label={`Move page ${i + 1} later`}>
                          <Icon name="arrow-right2" />
                        </button>
                        <button onClick={() => change(pages.map((x, k) => (k === i ? { ...x, rot: x.rot + 90 } : x)))} aria-label={`Rotate page ${i + 1}`}>
                          <Icon name="rotate-right" />
                        </button>
                        <button onClick={() => (pages.length > 1 ? change(pages.filter((_, k) => k !== i)) : toast("A PDF needs at least one page", "error"))} aria-label={`Delete page ${i + 1}`}>
                          <Icon name="trash" />
                        </button>
                      </div>
                      <div className="sheet">
                        {thumbs[p.orig] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={thumbs[p.orig]} alt={`Page ${p.orig}`} draggable={false} style={{ transform: `rotate(${p.rot}deg)${p.rot % 180 ? " scale(0.75)" : ""}` }} />
                        ) : (
                          <span className="ph" />
                        )}
                      </div>
                      <div className="cap">
                        Page {i + 1}
                        <small>{p.orig !== i + 1 ? `Was page ${p.orig}` : p.rot % 360 ? "Rotated" : " "}</small>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="tip">
                  <Icon name="info-circle" />
                  Drag pages to reorder. Hover a page to rotate or delete it.
                </div>
              </>
            )}
          </>
        )
      }
      settings={
        <>
          <Group label="Quick order">
            <div className="btns">
              <button className="btn sm" disabled={pages.length < 2} onClick={() => change([...pages].reverse())}>
                Reverse
              </button>
              <button className="btn sm" disabled={pages.length < 2} onClick={() => change([...pages].sort((a, b) => a.orig - b.orig))}>
                Original order
              </button>
            </div>
          </Group>
          <Group label="Rotate all">
            <div className="btns">
              <button className="btn sm" disabled={!pages.length} onClick={() => change(pages.map((p) => ({ ...p, rot: p.rot + 270 })))}>
                <Icon name="rotate-left" />
                Left
              </button>
              <button className="btn sm" disabled={!pages.length} onClick={() => change(pages.map((p) => ({ ...p, rot: p.rot + 90 })))}>
                <Icon name="rotate-right" />
                Right
              </button>
            </div>
          </Group>
          <TextField label="File name" value={name} onChange={setName} />
        </>
      }
      action={
        <>
          <Summary
            rows={[
              ["Pages", String(pages.length)],
              ["Changes", changed ? [moved && `${moved} moved`, rotated && `${rotated} rotated`, removed && `${removed} removed`].filter(Boolean).join(", ") : "None yet"],
            ]}
          />
          <PrimaryButton onClick={save} busy={busy} disabled={!doc || !pages.length}>
            Save PDF
          </PrimaryButton>
          <Privacy />
        </>
      }
    />
  );
}

function ChooseAnother() {
  const { pick } = useWorkbench();
  return (
    <button className="btn sm" onClick={pick}>
      <Icon name="folder-open" />
      Choose another
    </button>
  );
}
