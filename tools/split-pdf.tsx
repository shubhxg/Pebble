"use client";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Icon } from "@/components/Icon";
import { Group, Note, PrimaryButton, Privacy, Seg, Summary, TextField, Toggle } from "@/components/ui";
import { EmptyState, PDF_ACCEPT, WorkHead, Workbench, useWorkbench } from "@/components/tool/Workbench";
import { usePdfThumbs } from "@/components/tool/hooks";
import { friendlyPdfError, getPdfLib, lockState, openForEdit, openForView, readBytes, savePdf } from "@/lib/pdf";
import { baseName, formatBytes, plural } from "@/lib/format";
import { downloadMany } from "@/lib/download";
import { addRecent } from "@/lib/store";
import { toast } from "@/lib/toast";

type Mode = "custom" | "every" | "ranges";
const COLORS = ["#8B7CF6", "#3FB67A", "#F29B4B", "#E86A8A", "#4F9BEB", "#C9A227"];

/** Parses "1-3, 5, 8-10" into page ranges (1-based, inclusive). */
export function parseRanges(text: string, n: number): { ranges: [number, number][]; error?: string } {
  const ranges: [number, number][] = [];
  const parts = text.split(/[,;]+/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return { ranges, error: "Type the pages you want, like 1-3, 5." };
  for (const p of parts) {
    const m = p.match(/^(\d+)\s*(?:-|–|to)\s*(\d+|end)$|^(\d+)$/i);
    if (!m) return { ranges, error: `“${p}” isn’t a page or range.` };
    const a = Number(m[1] ?? m[3]);
    const b = m[2] ? (m[2].toLowerCase() === "end" ? n : Number(m[2])) : a;
    if (a < 1 || b < 1 || a > n || b > n) return { ranges, error: `This PDF has ${n} pages, so “${p}” is out of range.` };
    ranges.push(a <= b ? [a, b] : [b, a]);
  }
  return { ranges };
}

export default function SplitPdf() {
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("custom");
  const [cuts, setCuts] = useState<Set<number>>(new Set());
  const [rangeText, setRangeText] = useState("1-2");
  const [oneFile, setOneFile] = useState(false);
  const [busy, setBusy] = useState(false);
  const thumbs = usePdfThumbs(doc, 200);
  const n = doc?.numPages ?? 0;

  useEffect(() => () => void doc?.destroy(), [doc]);

  const add = useCallback(async (files: File[]) => {
    const f = files[0];
    setError(null);
    setDoc(null);
    setCuts(new Set());
    addRecent([f.name], "split-pdf");
    try {
      const bytes = await readBytes(f);
      if ((await lockState(bytes)) === "password") {
        setFile({ name: f.name, size: f.size, bytes });
        setError("locked");
        return;
      }
      const d = await openForView(bytes);
      setFile({ name: f.name, size: f.size, bytes });
      setDoc(d);
      if (d.numPages > 1) setCuts(new Set([Math.ceil(d.numPages / 2)]));
      setRangeText(d.numPages > 1 ? `1-${Math.min(2, d.numPages)}` : "1");
    } catch (e) {
      setFile({ name: f.name, size: f.size, bytes: new Uint8Array() });
      setError(friendlyPdfError(e));
    }
  }, []);

  const parsed = useMemo(() => (mode === "ranges" ? parseRanges(rangeText, n) : { ranges: [] as [number, number][] }), [mode, rangeText, n]);

  const groups: [number, number][] = useMemo(() => {
    if (!n) return [];
    if (mode === "every") return Array.from({ length: n }, (_, i) => [i + 1, i + 1]);
    if (mode === "ranges") return parsed.error ? [] : parsed.ranges;
    const g: [number, number][] = [];
    let a = 1;
    for (let i = 1; i <= n; i++)
      if (cuts.has(i) || i === n) {
        g.push([a, i]);
        a = i + 1;
      }
    return g;
  }, [n, mode, cuts, parsed]);

  const groupOf = (p: number) => groups.findIndex(([a, b]) => p >= a && p <= b);
  const outputs = mode === "ranges" && oneFile ? (groups.length ? 1 : 0) : groups.length;

  const split = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const { PDFDocument } = await getPdfLib();
      const src = await openForEdit(file.bytes);
      const base = baseName(file.name);
      const files: { name: string; blob: Blob }[] = [];
      const make = async (idx: number[], label: string) => {
        const out = await PDFDocument.create();
        (await out.copyPages(src, idx)).forEach((p) => out.addPage(p));
        files.push({ name: `${base}-${label}.pdf`, blob: await savePdf(out) });
      };
      if (mode === "ranges" && oneFile) {
        const idx = groups.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, k) => a - 1 + k));
        await make(idx, "extracted");
      } else {
        for (const [a, b] of groups) await make(Array.from({ length: b - a + 1 }, (_, k) => a - 1 + k), a === b ? `page-${a}` : `pages-${a}-${b}`);
      }
      await downloadMany(files, `${base}-split.zip`);
      toast(files.length > 1 ? `Saved ${files.length} PDFs as a ZIP` : "PDF saved");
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
      onReset={() => {
        setMode("custom");
        setOneFile(false);
        setCuts(n > 1 ? new Set([Math.ceil(n / 2)]) : new Set());
      }}
      work={
        !file ? (
          <EmptyState art="split-pdf" title="Drop a PDF here" formats="PDF" />
        ) : (
          <>
            <WorkHead title={file.name} meta={n ? `${plural(n, "page")} · ${formatBytes(file.size)}` : formatBytes(file.size)}>
              <ChooseAnother />
            </WorkHead>
            {error === "locked" ? (
              <Note kind="bad" icon="lock1">
                This PDF is password protected. Unlock it first with{" "}
                <Link href="/unlock-pdf" style={{ textDecoration: "underline" }}>
                  Unlock PDF
                </Link>
                , then split the unlocked copy.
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
                <div className="split-grid">
                  {Array.from({ length: n }, (_, i) => {
                    const p = i + 1;
                    const g = groupOf(p);
                    return (
                      <Fragment key={p}>
                        <div className="pc" data-g={g >= 0 ? g : undefined} style={{ ["--g" as string]: g >= 0 ? COLORS[g % COLORS.length] : undefined, opacity: g < 0 ? 0.4 : 1 }}>
                          <div className="sheet">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {thumbs[p] ? <img src={thumbs[p]} alt={`Page ${p}`} /> : <span className="ph" />}
                          </div>
                          <div className="cap">
                            Page {p}
                            <small>{g >= 0 ? (mode === "ranges" && oneFile ? "Included" : `File ${g + 1}`) : "Not included"}</small>
                          </div>
                        </div>
                        {p < n && mode === "custom" && (
                          <button
                            className="cut"
                            aria-pressed={cuts.has(p)}
                            aria-label={`${cuts.has(p) ? "Remove split" : "Split"} after page ${p}`}
                            onClick={() =>
                              setCuts((c) => {
                                const next = new Set(c);
                                if (next.has(p)) next.delete(p);
                                else next.add(p);
                                return next;
                              })
                            }
                          >
                            <Icon name="scissor" />
                          </button>
                        )}
                        {p < n && mode !== "custom" && <span style={{ width: 18 }} />}
                      </Fragment>
                    );
                  })}
                </div>
                <div className="tip">
                  <Icon name="info-circle" />
                  {mode === "custom" ? "Click the scissors between two pages to split there. Colours show which file each page goes to." : mode === "every" ? "Every page becomes its own PDF." : "Pages in your ranges are kept. Faded pages are left out."}
                </div>
              </>
            )}
          </>
        )
      }
      settings={
        <>
          <Group label="Split">
            <Seg label="Split mode" options={[{ value: "custom", label: "Custom" }, { value: "every", label: "Every page" }, { value: "ranges", label: "Ranges" }]} value={mode} onChange={setMode} />
          </Group>
          {mode === "custom" && (
            <Group label="Quick splits">
              <div className="btns">
                <button className="btn sm" disabled={n < 2} onClick={() => setCuts(new Set([Math.ceil(n / 2)]))}>
                  In half
                </button>
                <button className="btn sm" disabled={n < 3} onClick={() => setCuts(new Set(Array.from({ length: Math.floor((n - 1) / 2) }, (_, i) => (i + 1) * 2)))}>
                  Every 2 pages
                </button>
                <button className="btn sm" disabled={!cuts.size} onClick={() => setCuts(new Set())}>
                  Clear
                </button>
              </div>
            </Group>
          )}
          {mode === "ranges" && (
            <>
              <TextField label="Pages" value={rangeText} onChange={setRangeText} mono placeholder="1-3, 5, 8-end" bad={!!parsed.error && !!n} hint={parsed.error && n ? parsed.error : "Use commas between ranges. “end” means the last page."} />
              <div className="grp">
                <Toggle label="Save as one PDF" hint="Puts all chosen pages in a single file." checked={oneFile} onChange={setOneFile} />
              </div>
            </>
          )}
        </>
      }
      action={
        <>
          <Summary rows={[["Result", n ? plural(outputs, "PDF file") : "No file yet"]]} />
          <PrimaryButton icon="scissor" onClick={split} busy={busy} disabled={!doc || !outputs || (outputs === 1 && mode === "custom")}>
            {outputs > 1 ? `Split into ${outputs} files` : mode === "custom" && doc ? "Choose where to split" : "Save PDF"}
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
      Choose another PDF
    </button>
  );
}
