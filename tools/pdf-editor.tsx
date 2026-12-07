"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPE } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Icon } from "@/components/Icon";
import type { IconName } from "@/lib/icon-names";
import { Group, Note, PrimaryButton, Privacy, Range, Summary } from "@/components/ui";
import { EmptyState, PDF_ACCEPT, WorkHead, Workbench, useWorkbench } from "@/components/tool/Workbench";
import { NeedsPassword, friendlyPdfError, getPdfLib, openForEdit, openForView, readBytes, savePdf } from "@/lib/pdf";
import { baseName, uid } from "@/lib/format";
import { downloadBlob } from "@/lib/download";
import { addRecent } from "@/lib/store";
import { toast } from "@/lib/toast";

type Tool = "select" | "text" | "highlight" | "draw" | "sign";
type Pt = [number, number];
type Ann =
  | { id: string; page: number; type: "text"; x: number; y: number; text: string; size: number; color: string }
  | { id: string; page: number; type: "highlight"; x: number; y: number; w: number; h: number; color: string }
  | { id: string; page: number; type: "draw"; points: Pt[]; width: number; color: string }
  | { id: string; page: number; type: "image"; x: number; y: number; w: number; h: number; src: string };
type PageSize = { w: number; h: number };

const INK = ["#1B1C1F", "#1F4FD1", "#C0262D", "#1D7A45"];
const MARK = ["#FFE066", "#9BE7A8", "#FFB3C7", "#9CC9FF"];
const TOOLS: { id: Tool; label: string; icon: IconName; hint: string }[] = [
  { id: "select", label: "Select", icon: "edit", hint: "Click something you added to move it. Press Delete to remove it." },
  { id: "text", label: "Text", icon: "text", hint: "Click anywhere on a page to type." },
  { id: "highlight", label: "Highlight", icon: "brush", hint: "Drag over text to highlight it." },
  { id: "draw", label: "Draw", icon: "brush2", hint: "Draw freehand: circle things, underline, or add notes." },
  { id: "sign", label: "Sign", icon: "edit2", hint: "Click where your signature should go." },
];

const hexToRgb = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

const TEXT_FONT = "Helvetica, Arial, sans-serif";
const LINE = 1.25;

/** Renders a text note to a crisp PNG so any language or emoji survives in the PDF. */
async function textToPng(a: Extract<Ann, { type: "text" }>): Promise<{ bytes: Uint8Array; w: number; h: number }> {
  const k = 4;
  const lines = a.text.split("\n");
  const c = document.createElement("canvas");
  const x = c.getContext("2d")!;
  x.font = `${a.size * k}px ${TEXT_FONT}`;
  const w = Math.max(1, ...lines.map((l) => x.measureText(l).width)) + 4 * k;
  const h = lines.length * a.size * LINE * k + 2 * k;
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  x.font = `${a.size * k}px ${TEXT_FONT}`;
  x.fillStyle = a.color;
  x.textBaseline = "top";
  lines.forEach((l, i) => x.fillText(l, 2 * k, k + i * a.size * LINE * k + a.size * 0.1 * k));
  const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/png"));
  return { bytes: new Uint8Array(await blob.arrayBuffer()), w: w / k, h: h / k };
}

export default function PdfEditor() {
  const [file, setFile] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [sizes, setSizes] = useState<PageSize[]>([]);
  const [needPw, setNeedPw] = useState(false);
  const [password, setPassword] = useState<string | undefined>();
  const [pwInput, setPwInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [anns, setAnns] = useState<Ann[]>([]);
  const [past, setPast] = useState<Ann[][]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [tool, setTool] = useState<Tool>("text");
  const [ink, setInk] = useState(INK[0]);
  const [mark, setMark] = useState(MARK[0]);
  const [textSize, setTextSize] = useState(14);
  const [pen, setPen] = useState(2.5);
  const [signature, setSignature] = useState<{ src: string; ratio: number } | null>(null);
  const [pad, setPad] = useState<{ page: number; x: number; y: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [width, setWidth] = useState(760);
  const pagesRef = useRef<HTMLDivElement>(null);
  const annsRef = useRef(anns);
  useEffect(() => {
    annsRef.current = anns;
  }, [anns]);

  useEffect(() => () => void doc?.destroy(), [doc]);

  useEffect(() => {
    const el = pagesRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(Math.min(900, Math.max(260, el.clientWidth - 28))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [doc]);

  const snapshot = useCallback(() => setPast((p) => [...p.slice(-80), annsRef.current]), []);
  const undo = () => {
    if (!past.length) return;
    setAnns(past[past.length - 1]);
    setPast((p) => p.slice(0, -1));
    setSel(null);
    setEditing(null);
  };

  const open = async (bytes: Uint8Array, pw?: string) => {
    try {
      const d = await openForView(bytes, pw);
      const s: PageSize[] = [];
      for (let i = 1; i <= d.numPages; i++) {
        const vp = (await d.getPage(i)).getViewport({ scale: 1 });
        s.push({ w: vp.width, h: vp.height });
      }
      setSizes(s);
      setDoc(d);
      setNeedPw(false);
      setPassword(pw);
    } catch (e) {
      if (e instanceof NeedsPassword) {
        setNeedPw(true);
        if (e.wrong) toast("That password didn’t work.", "error");
      } else setError(friendlyPdfError(e));
    }
  };

  const add = useCallback(async (files: File[]) => {
    const f = files[0];
    setError(null);
    setDoc(null);
    setAnns([]);
    setPast([]);
    setSel(null);
    setPassword(undefined);
    setPwInput("");
    addRecent([f.name], "pdf-editor");
    const bytes = await readBytes(f);
    setFile({ name: f.name, bytes });
    await open(bytes);
  }, []);

  const update = (id: string, p: Partial<Ann>) => setAnns((xs) => xs.map((a) => (a.id === id ? ({ ...a, ...p } as Ann) : a)));
  const remove = (id: string) => {
    snapshot();
    setAnns((xs) => xs.filter((a) => a.id !== id));
    setSel(null);
    setEditing(null);
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t?.closest("input, textarea, [contenteditable=true]")) return;
      if ((e.key === "Delete" || e.key === "Backspace") && sel) {
        e.preventDefault();
        remove(sel);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undo();
      } else if (e.key === "Escape") {
        setSel(null);
        setEditing(null);
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  const applyColor = (c: string, kind: "ink" | "mark") => {
    if (kind === "ink") setInk(c);
    else setMark(c);
    const a = anns.find((x) => x.id === sel);
    if (a && ((kind === "ink" && (a.type === "text" || a.type === "draw")) || (kind === "mark" && a.type === "highlight"))) {
      snapshot();
      update(a.id, { color: c });
    }
  };

  const placeSignature = (page: number, x: number, y: number, s = signature) => {
    if (!s) return;
    const w = Math.min(170, sizes[page].w * 0.4);
    const h = w / s.ratio;
    const a: Ann = { id: uid(), page, type: "image", x: Math.max(0, x - w / 2), y: Math.max(0, y - h / 2), w, h, src: s.src };
    snapshot();
    setAnns((xs) => [...xs, a]);
    setSel(a.id);
    setTool("select");
  };

  const save = async () => {
    if (!file || !doc) return;
    setBusy(true);
    try {
      const { rgb, degrees, BlendMode, LineCapStyle } = await getPdfLib();
      const out = await openForEdit(file.bytes, password);
      const pages = out.getPages();
      for (const a of anns) {
        const page = pages[a.page];
        const vp = (await doc.getPage(a.page + 1)).getViewport({ scale: 1 });
        const P = (x: number, y: number) => vp.convertToPdfPoint(x, y) as Pt;
        // Map a box in screen space to PDF space, so rotated pages work too.
        const box = (x: number, y: number, w: number, h: number) => {
          const tl = P(x, y);
          const tr = P(x + w, y);
          const bl = P(x, y + h);
          return { x: bl[0], y: bl[1], width: Math.hypot(tr[0] - tl[0], tr[1] - tl[1]), height: Math.hypot(tl[0] - bl[0], tl[1] - bl[1]), rotate: degrees((Math.atan2(tr[1] - tl[1], tr[0] - tl[0]) * 180) / Math.PI) };
        };
        if (a.type === "highlight") {
          page.drawRectangle({ ...box(a.x, a.y, a.w, a.h), color: rgb(...hexToRgb(a.color)), opacity: 0.45, blendMode: BlendMode.Multiply });
        } else if (a.type === "draw") {
          const c = rgb(...hexToRgb(a.color));
          for (let i = 1; i < a.points.length; i++) {
            const s = P(...a.points[i - 1]);
            const e = P(...a.points[i]);
            page.drawLine({ start: { x: s[0], y: s[1] }, end: { x: e[0], y: e[1] }, thickness: a.width, color: c, lineCap: LineCapStyle.Round });
          }
        } else if (a.type === "text") {
          if (!a.text.trim()) continue;
          const t = await textToPng(a);
          const img = await out.embedPng(t.bytes);
          page.drawImage(img, box(a.x, a.y, t.w, t.h));
        } else if (a.type === "image") {
          const img = await out.embedPng(await (await fetch(a.src)).arrayBuffer());
          page.drawImage(img, box(a.x, a.y, a.w, a.h));
        }
      }
      downloadBlob(await savePdf(out), `${baseName(file.name)}-edited.pdf`);
      toast("PDF saved");
    } catch (e) {
      console.error(e);
      toast(friendlyPdfError(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const selected = anns.find((a) => a.id === sel);
  const activeHint = TOOLS.find((t) => t.id === tool)!.hint;

  return (
    <>
    <Workbench
      accept={PDF_ACCEPT}
      multiple={false}
      kindLabel="PDF files"
      onFiles={add}
      work={
        !file ? (
          <EmptyState art="pdf-editor" title="Drop a PDF here" formats="PDF" />
        ) : (
          <>
            <WorkHead title={file.name} meta={doc ? `${doc.numPages} page${doc.numPages > 1 ? "s" : ""}` : undefined}>
              <button className="ibtn" onClick={undo} disabled={!past.length} aria-label="Undo" title="Undo (⌘Z)">
                <Icon name="arrow-rotate-left" />
              </button>
              <ChooseAnother />
            </WorkHead>
            {needPw ? (
              <div className="pw-gate">
                <Icon name="lock1" className="i" />
                <b>This PDF is password protected</b>
                <p className="hint" style={{ margin: 0 }}>
                  Enter the password to open it. It stays on this device.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    open(file.bytes, pwInput);
                  }}
                >
                  <input className="inp" type="password" value={pwInput} onChange={(e) => setPwInput(e.target.value)} aria-label="PDF password" autoFocus placeholder="Password" />
                  <button className="btn pri" type="submit" disabled={!pwInput}>
                    Open
                  </button>
                </form>
              </div>
            ) : error ? (
              <Note kind="bad">{error}</Note>
            ) : !doc ? (
              <div className="empty" style={{ cursor: "default" }}>
                <span className="spin" />
                <p>Opening PDF…</p>
              </div>
            ) : (
              <>
                <div className="pe-toolbar" role="toolbar" aria-label="Editing tools">
                  {TOOLS.map((t) => (
                    <button
                      key={t.id}
                      className="tb"
                      aria-pressed={tool === t.id}
                      onClick={() => {
                        setTool(t.id);
                        setEditing(null);
                        if (t.id === "sign" && !signature) setPad({ page: -1, x: 0, y: 0 });
                      }}
                    >
                      <Icon name={t.icon} />
                      {t.label}
                    </button>
                  ))}
                  <span className="sep" />
                  <button className="tb" disabled={!sel} onClick={() => sel && remove(sel)}>
                    <Icon name="trash" />
                    Delete
                  </button>
                </div>
                <div className="pe-pages" ref={pagesRef}>
                  {sizes.map((s, i) => (
                    <Page
                      key={i}
                      doc={doc}
                      index={i}
                      size={s}
                      width={width}
                      tool={tool}
                      anns={anns.filter((a) => a.page === i)}
                      sel={sel}
                      editing={editing}
                      onSelect={(id) => {
                        setSel(id);
                        if (!id) setEditing(null);
                      }}
                      onEdit={setEditing}
                      onCreate={(a) => {
                        snapshot();
                        setAnns((xs) => [...xs, a]);
                        if (a.type === "text") {
                          setSel(a.id);
                          setEditing(a.id);
                        }
                      }}
                      onUpdate={update}
                      onRemove={(id) => {
                        setAnns((xs) => xs.filter((a) => a.id !== id));
                        setEditing(null);
                      }}
                      onSnapshot={snapshot}
                      onSign={(x, y) => (signature ? placeSignature(i, x, y) : setPad({ page: i, x, y }))}
                      ink={ink}
                      mark={mark}
                      textSize={textSize}
                      pen={pen}
                    />
                  ))}
                </div>
              </>
            )}
          </>
        )
      }
      settings={
        <>
          <Group hint={activeHint}>
            <b style={{ fontSize: 13 }}>{TOOLS.find((t) => t.id === tool)!.label}</b>
          </Group>
          {(tool === "text" || tool === "draw" || selected?.type === "text" || selected?.type === "draw") && (
            <Group label="Colour">
              <div className="colors">
                {INK.map((c) => (
                  <button key={c} style={{ ["--c" as string]: c }} aria-pressed={ink === c} aria-label={`Colour ${c}`} onClick={() => applyColor(c, "ink")} />
                ))}
              </div>
            </Group>
          )}
          {(tool === "highlight" || selected?.type === "highlight") && (
            <Group label="Highlight colour">
              <div className="colors">
                {MARK.map((c) => (
                  <button key={c} style={{ ["--c" as string]: c }} aria-pressed={mark === c} aria-label={`Highlight ${c}`} onClick={() => applyColor(c, "mark")} />
                ))}
              </div>
            </Group>
          )}
          {(tool === "text" || selected?.type === "text") && (
            <Range
              label="Text size"
              value={selected?.type === "text" ? selected.size : textSize}
              min={8}
              max={48}
              unit=" pt"
              onChange={(v) => {
                setTextSize(v);
                if (selected?.type === "text") update(selected.id, { size: v });
              }}
            />
          )}
          {(tool === "draw" || selected?.type === "draw") && (
            <Range
              label="Pen width"
              value={selected?.type === "draw" ? selected.width : pen}
              min={1}
              max={10}
              step={0.5}
              unit=" pt"
              onChange={(v) => {
                setPen(v);
                if (selected?.type === "draw") update(selected.id, { width: v });
              }}
            />
          )}
          {tool === "sign" && (
            <Group label="Your signature">
              {signature && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={signature.src} alt="Your signature" style={{ maxHeight: 60, maxWidth: "100%", background: "#fff", borderRadius: 8, padding: 6, border: "1px solid var(--line)", marginBottom: 10 }} />
              )}
              <button className="btn sm" onClick={() => setPad({ page: -1, x: 0, y: 0 })}>
                <Icon name="edit2" />
                {signature ? "Draw a new signature" : "Draw your signature"}
              </button>
            </Group>
          )}
        </>
      }
      action={
        <>
          <Summary rows={[["Changes", anns.length ? String(anns.length) : "None yet"]]} />
          <PrimaryButton onClick={save} busy={busy} disabled={!doc}>
            Download PDF
          </PrimaryButton>
          <Privacy />
        </>
      }
    />
    {pad && (
      <SignaturePad
        onCancel={() => {
          setPad(null);
          if (!signature) setTool("select");
        }}
        onSave={(sig) => {
          setSignature(sig);
          const at = pad;
          setPad(null);
          if (at.page >= 0) placeSignature(at.page, at.x, at.y, sig);
          else setTool("sign");
        }}
      />
    )}
    </>
  );
}

function ChooseAnother() {
  const { pick } = useWorkbench();
  return (
    <button className="btn sm" onClick={pick}>
      <Icon name="folder-open" />
      Open another
    </button>
  );
}

type PageProps = {
  doc: PDFDocumentProxy;
  index: number;
  size: PageSize;
  width: number;
  tool: Tool;
  anns: Ann[];
  sel: string | null;
  editing: string | null;
  onSelect: (id: string | null) => void;
  onEdit: (id: string | null) => void;
  onCreate: (a: Ann) => void;
  onUpdate: (id: string, p: Partial<Ann>) => void;
  onRemove: (id: string) => void;
  onSnapshot: () => void;
  onSign: (x: number, y: number) => void;
  ink: string;
  mark: string;
  textSize: number;
  pen: number;
};

function Page({ doc, index, size, width, tool, anns, sel, editing, onSelect, onEdit, onCreate, onUpdate, onRemove, onSnapshot, onSign, ink, mark, textSize, pen }: PageProps) {
  const k = width / size.w;
  const h = size.h * k;
  const ref = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(index < 2);
  const [draft, setDraft] = useState<Ann | null>(null);
  const drag = useRef<{ id: string; sx: number; sy: number; orig: Ann; mode: "move" | "resize" } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setVisible(true), { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    let task: { cancel: () => void } | null = null;
    let alive = true;
    (async () => {
      const page = await doc.getPage(index + 1);
      if (!alive) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const vp = page.getViewport({ scale: k * dpr });
      const c = canvasRef.current!;
      c.width = Math.floor(vp.width);
      c.height = Math.floor(vp.height);
      const t = page.render({ canvasContext: c.getContext("2d")!, viewport: vp });
      task = t;
      await t.promise.catch(() => {});
    })();
    return () => {
      alive = false;
      task?.cancel();
    };
  }, [doc, index, k, visible]);

  const at = (e: RPE): Pt => {
    const r = ref.current!.getBoundingClientRect();
    return [(e.clientX - r.left) / k, (e.clientY - r.top) / k];
  };

  const down = (e: RPE<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const [x, y] = at(e);
    if (tool === "select") return onSelect(null);
    if (tool === "text") {
      e.preventDefault();
      if (editing) {
        (document.activeElement as HTMLElement | null)?.blur();
        return;
      }
      onCreate({ id: uid(), page: index, type: "text", x, y: y - textSize * 0.6, text: "", size: textSize, color: ink });
      return;
    }
    if (tool === "sign") return onSign(x, y);
    e.currentTarget.setPointerCapture(e.pointerId);
    if (tool === "highlight") setDraft({ id: uid(), page: index, type: "highlight", x, y, w: 0, h: 0, color: mark });
    if (tool === "draw") setDraft({ id: uid(), page: index, type: "draw", points: [[x, y]], width: pen, color: ink });
  };

  const move = (e: RPE<HTMLDivElement>) => {
    const [x, y] = at(e);
    if (drag.current) {
      const d = drag.current;
      const dx = x - d.sx;
      const dy = y - d.sy;
      const o = d.orig;
      if (d.mode === "move") {
        if (o.type === "draw") onUpdate(o.id, { points: o.points.map(([px, py]) => [px + dx, py + dy] as Pt) });
        else onUpdate(o.id, { x: o.x + dx, y: o.y + dy });
      } else if (o.type === "image") {
        const w = Math.max(20, o.w + dx);
        onUpdate(o.id, { w, h: (w * o.h) / o.w });
      } else if (o.type === "highlight") onUpdate(o.id, { w: Math.max(4, o.w + dx), h: Math.max(4, o.h + dy) });
      return;
    }
    if (!draft) return;
    if (draft.type === "highlight") setDraft({ ...draft, w: x - draft.x, h: y - draft.y });
    else if (draft.type === "draw") {
      const last = draft.points[draft.points.length - 1];
      if (Math.hypot(x - last[0], y - last[1]) > 1.2 / k) setDraft({ ...draft, points: [...draft.points, [x, y]] });
    }
  };

  const up = () => {
    if (drag.current) {
      drag.current = null;
      return;
    }
    if (!draft) return;
    if (draft.type === "highlight") {
      const n = { ...draft, x: Math.min(draft.x, draft.x + draft.w), y: Math.min(draft.y, draft.y + draft.h), w: Math.abs(draft.w), h: Math.abs(draft.h) };
      if (n.w > 3 && n.h > 3) onCreate(n);
    } else if (draft.type === "draw" && draft.points.length > 1) onCreate(draft);
    setDraft(null);
  };

  const startDrag = (a: Ann, mode: "move" | "resize") => (e: RPE<HTMLElement>) => {
    if (editing === a.id) return;
    e.stopPropagation();
    onSelect(a.id);
    if (tool !== "select" && mode === "move" && a.type !== "image") return;
    const [x, y] = at(e);
    onSnapshot();
    drag.current = { id: a.id, sx: x, sy: y, orig: a, mode };
    ref.current!.setPointerCapture(e.pointerId);
  };

  const all = draft ? [...anns, draft] : anns;

  return (
    <div ref={ref} className="pe-page" style={{ width, height: h }}>
      <canvas ref={canvasRef} aria-label={`Page ${index + 1}`} />
      <svg className="pe-svg" viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio="none" aria-hidden="true">
        {all
          .filter((a): a is Extract<Ann, { type: "draw" }> => a.type === "draw")
          .map((a) => (
            <polyline key={a.id} points={a.points.map((p) => p.join(",")).join(" ")} fill="none" stroke={a.color} strokeWidth={a.width} strokeLinecap="round" strokeLinejoin="round" />
          ))}
      </svg>
      <div className={`pe-layer tool-${tool}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {all.map((a) => {
          const isSel = sel === a.id;
          if (a.type === "draw") {
            const xs = a.points.map((p) => p[0]);
            const ys = a.points.map((p) => p[1]);
            const x0 = Math.min(...xs) - a.width;
            const y0 = Math.min(...ys) - a.width;
            return (
              <div key={a.id} className={isSel ? "ann sel" : "ann"} style={{ left: x0 * k, top: y0 * k, width: (Math.max(...xs) - x0 + a.width) * k, height: (Math.max(...ys) - y0 + a.width) * k }} onPointerDown={startDrag(a, "move")}>
                {isSel && <DelBtn onClick={() => onRemove(a.id)} />}
              </div>
            );
          }
          if (a.type === "highlight")
            return (
              <div key={a.id} className={isSel ? "ann hl sel" : "ann hl"} style={{ left: Math.min(a.x, a.x + a.w) * k, top: Math.min(a.y, a.y + a.h) * k, width: Math.abs(a.w) * k, height: Math.abs(a.h) * k, background: a.color, opacity: 0.55 }} onPointerDown={startDrag(a, "move")}>
                {isSel && (
                  <>
                    <DelBtn onClick={() => onRemove(a.id)} />
                    <span className="rs" onPointerDown={startDrag(a, "resize")} />
                  </>
                )}
              </div>
            );
          if (a.type === "image")
            return (
              <div key={a.id} className={isSel ? "ann sel" : "ann"} style={{ left: a.x * k, top: a.y * k, width: a.w * k, height: a.h * k, cursor: "move" }} onPointerDown={startDrag(a, "move")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={a.src} alt="Signature" />
                {isSel && (
                  <>
                    <DelBtn onClick={() => onRemove(a.id)} />
                    <span className="rs" onPointerDown={startDrag(a, "resize")} />
                  </>
                )}
              </div>
            );
          return (
            <TextAnn
              key={a.id}
              a={a}
              k={k}
              sel={isSel}
              editing={editing === a.id}
              onStart={startDrag(a, "move")}
              onEdit={() => onEdit(a.id)}
              onDone={(text) => {
                onEdit(null);
                if (text.trim()) onUpdate(a.id, { text });
                else onRemove(a.id);
              }}
              onRemove={() => onRemove(a.id)}
            />
          );
        })}
      </div>
      <span className="pn">{index + 1}</span>
    </div>
  );
}

function DelBtn({ onClick }: { onClick: () => void }) {
  return (
    <button
      className="del"
      aria-label="Delete"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      <Icon name="trash" />
    </button>
  );
}

function TextAnn({ a, k, sel, editing, onStart, onEdit, onDone, onRemove }: { a: Extract<Ann, { type: "text" }>; k: number; sel: boolean; editing: boolean; onStart: (e: RPE<HTMLElement>) => void; onEdit: () => void; onDone: (t: string) => void; onRemove: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.innerText !== a.text) el.innerText = a.text;
    if (editing) {
      el.focus();
      const r = document.createRange();
      r.selectNodeContents(el);
      r.collapse(false);
      const s = window.getSelection();
      s?.removeAllRanges();
      s?.addRange(r);
    }
  }, [editing, a.text]);
  return (
    <div className={`ann${sel && !editing ? " sel" : ""}`} style={{ left: a.x * k, top: a.y * k }} onPointerDown={editing ? (e) => e.stopPropagation() : onStart} onDoubleClick={onEdit}>
      <div
        ref={ref}
        className="ann-text"
        style={{ fontSize: a.size * k, color: a.color, cursor: editing ? "text" : "move" }}
        contentEditable={editing}
        suppressContentEditableWarning
        role="textbox"
        aria-label="Text on page"
        aria-multiline
        data-placeholder="Type here"
        onBlur={(e) => editing && onDone((e.currentTarget.innerText || "").replace(/\n$/, ""))}
        onKeyDown={(e) => {
          if (e.key === "Escape") (e.currentTarget as HTMLElement).blur();
        }}
      />
      {sel && !editing && <DelBtn onClick={onRemove} />}
    </div>
  );
}

/** Draw a signature with mouse, finger or pen. Saved as a transparent PNG for this session only. */
function SignaturePad({ onCancel, onSave }: { onCancel: () => void; onSave: (s: { src: string; ratio: number }) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [empty, setEmpty] = useState(true);
  const [color, setColor] = useState("#1B1C1F");

  useEffect(() => {
    const c = ref.current!;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = c.clientWidth * dpr;
    c.height = c.clientHeight * dpr;
    const x = c.getContext("2d")!;
    x.scale(dpr, dpr);
    x.lineCap = "round";
    x.lineJoin = "round";
    x.lineWidth = 2.6;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onCancel]);

  const pos = (e: RPE<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };

  const save = () => {
    const c = ref.current!;
    const x = c.getContext("2d")!;
    const { data, width, height } = x.getImageData(0, 0, c.width, c.height);
    let x0 = width, y0 = height, x1 = 0, y1 = 0;
    for (let y = 0; y < height; y++)
      for (let xx = 0; xx < width; xx++)
        if (data[(y * width + xx) * 4 + 3] > 8) {
          if (xx < x0) x0 = xx;
          if (xx > x1) x1 = xx;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
    if (x1 <= x0 || y1 <= y0) return;
    const pad = 6;
    x0 = Math.max(0, x0 - pad);
    y0 = Math.max(0, y0 - pad);
    x1 = Math.min(width, x1 + pad);
    y1 = Math.min(height, y1 + pad);
    const out = document.createElement("canvas");
    out.width = x1 - x0;
    out.height = y1 - y0;
    out.getContext("2d")!.drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
    onSave({ src: out.toDataURL("image/png"), ratio: out.width / out.height });
  };

  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="sig-h">
        <div className="modal-h">
          <h2 id="sig-h">Draw your signature</h2>
          <p>Use your mouse, finger or a pen. It’s kept only until you leave this page.</p>
        </div>
        <div className="sig-wrap">
          <canvas
            ref={ref}
            className="sigpad"
            aria-label="Signature drawing area"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drawing.current = true;
              const x = e.currentTarget.getContext("2d")!;
              x.strokeStyle = color;
              const [px, py] = pos(e);
              x.beginPath();
              x.moveTo(px, py);
              x.lineTo(px + 0.1, py + 0.1);
              x.stroke();
              setEmpty(false);
            }}
            onPointerMove={(e) => {
              if (!drawing.current) return;
              const x = e.currentTarget.getContext("2d")!;
              const [px, py] = pos(e);
              x.lineTo(px, py);
              x.stroke();
            }}
            onPointerUp={() => (drawing.current = false)}
            onPointerCancel={() => (drawing.current = false)}
          />
          <div className="colors" style={{ marginTop: 10 }}>
            {["#1B1C1F", "#1F4FD1"].map((c) => (
              <button key={c} style={{ ["--c" as string]: c }} aria-pressed={color === c} aria-label={c === "#1B1C1F" ? "Black ink" : "Blue ink"} onClick={() => setColor(c)} />
            ))}
          </div>
        </div>
        <div className="modal-foot" style={{ paddingTop: 12 }}>
          <button
            className="btn"
            disabled={empty}
            onClick={() => {
              const c = ref.current!;
              c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
              setEmpty(true);
            }}
          >
            Clear
          </button>
          <span style={{ flex: 1 }} />
          <button className="btn" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn pri" disabled={empty} onClick={save}>
            Use signature
          </button>
        </div>
      </div>
    </div>
  );
}
