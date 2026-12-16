"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { Note, PrimaryButton, Privacy, Summary } from "@/components/ui";
import { decodeBlob, sourceLabel, toReadableBlob } from "@/lib/image";
import { baseName, formatBytes, plural, uid } from "@/lib/format";
import { downloadBlob, downloadMany } from "@/lib/download";
import { addRecent } from "@/lib/store";
import { toast } from "@/lib/toast";
import { EmptyState, IMAGE_ACCEPT, WorkHead, Workbench, useWorkbench } from "./Workbench";

export type ImgOut = { blob: Blob; url: string; w: number; h: number; name: string; kept?: boolean; note?: string };
export type ImgItem = {
  id: string;
  file: File;
  name: string;
  size: number;
  label: string;
  status: "decoding" | "ready" | "working" | "done" | "error";
  error?: string;
  src?: Blob;
  url?: string;
  w?: number;
  h?: number;
  out?: ImgOut;
  key?: string;
};

export type ProcessResult = { blob: Blob; w: number; h: number; ext: string; kept?: boolean; note?: string };

export type BatchConfig<O> = {
  slug: string;
  defaults: O;
  settings: (o: O, set: (p: Partial<O>) => void, items: ImgItem[]) => ReactNode;
  process: (bitmap: ImageBitmap, item: ImgItem, o: O) => Promise<ProcessResult>;
  suffix: string;
  result: (item: ImgItem, o: O) => ReactNode;
  labels: (item: ImgItem, o: O) => [ReactNode, ReactNode];
  summary: (items: ImgItem[], o: O) => [string, ReactNode][];
  zipName: string;
  button: string;
  /** Which files this tool takes. Defaults to every image. */
  accept?: string;
  /** Formats named on the empty drop area. */
  formats?: string;
};

const tick = () => new Promise((r) => setTimeout(r, 0));

export function ImageBatch<O>({ cfg }: { cfg: BatchConfig<O> }) {
  const [items, setItemsState] = useState<ImgItem[]>([]);
  const [o, setO] = useState<O>(cfg.defaults);
  const [sel, setSel] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const itemsRef = useRef<ImgItem[]>([]);
  const optsRef = useRef(o);
  const keyRef = useRef(JSON.stringify(o));
  const running = useRef(false);
  const key = JSON.stringify(o);

  const setItems = useCallback((fn: (xs: ImgItem[]) => ImgItem[]) => {
    itemsRef.current = fn(itemsRef.current);
    setItemsState(itemsRef.current);
  }, []);

  const patch = useCallback(
    (id: string, p: Partial<ImgItem>) => {
      let found = false;
      setItems((xs) =>
        xs.map((i) => {
          if (i.id !== id) return i;
          found = true;
          if (p.out && i.out && i.out.url !== p.out.url) URL.revokeObjectURL(i.out.url);
          return { ...i, ...p };
        }),
      );
      if (!found && p.out) URL.revokeObjectURL(p.out.url);
    },
    [setItems],
  );

  /** Works through every image whose result is out of date. Only one runner is active at a time. */
  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    try {
      for (;;) {
        const k = keyRef.current;
        const opts = optsRef.current;
        const it = itemsRef.current.find((i) => i.src && i.status !== "error" && i.status !== "decoding" && i.key !== k);
        if (!it) break;
        patch(it.id, { status: "working" });
        try {
          const bmp = await decodeBlob(it.src!);
          const r = await cfg.process(bmp, it, opts);
          bmp.close();
          const name = r.kept ? it.name : `${baseName(it.name)}${cfg.suffix}.${r.ext}`;
          patch(it.id, { status: "done", key: k, out: { blob: r.blob, url: URL.createObjectURL(r.blob), w: r.w, h: r.h, name, kept: r.kept, note: r.note } });
        } catch (e) {
          console.error(e);
          patch(it.id, { status: "error", error: "Couldn't process this image. Try a smaller size or another format." });
        }
        await tick();
      }
    } finally {
      running.current = false;
    }
  }, [cfg, patch]);

  useEffect(() => {
    optsRef.current = o;
    keyRef.current = key;
    const t = setTimeout(run, 220);
    return () => clearTimeout(t);
  }, [o, key, run]);

  useEffect(
    () => () => {
      itemsRef.current.forEach((i) => {
        if (i.url) URL.revokeObjectURL(i.url);
        if (i.out) URL.revokeObjectURL(i.out.url);
      });
    },
    [],
  );

  const add = useCallback(
    async (files: File[]) => {
      const fresh: ImgItem[] = files.map((f) => ({ id: uid(), file: f, name: f.name, size: f.size, label: sourceLabel(f), status: "decoding" }));
      setItems((xs) => [...xs, ...fresh]);
      setSel((s) => s ?? fresh[0]?.id ?? null);
      addRecent(
        files.map((f) => f.name),
        cfg.slug,
      );
      for (const it of fresh) {
        try {
          const src = await toReadableBlob(it.file);
          const bmp = await decodeBlob(src);
          const w = bmp.width;
          const h = bmp.height;
          bmp.close();
          patch(it.id, { status: "ready", src, url: URL.createObjectURL(src), w, h });
          run();
        } catch {
          patch(it.id, { status: "error", error: "Couldn't read this image. It may be damaged or in a format your browser can't open." });
        }
      }
    },
    [cfg.slug, patch, run, setItems],
  );

  const remove = (id: string) => {
    const it = itemsRef.current.find((i) => i.id === id);
    if (it?.url) URL.revokeObjectURL(it.url);
    if (it?.out) URL.revokeObjectURL(it.out.url);
    setItems((xs) => xs.filter((i) => i.id !== id));
    if (sel === id) setSel(itemsRef.current[0]?.id ?? null);
  };

  const clear = () => {
    itemsRef.current.forEach((i) => {
      if (i.url) URL.revokeObjectURL(i.url);
      if (i.out) URL.revokeObjectURL(i.out.url);
    });
    setItems(() => []);
    setSel(null);
  };

  const done = items.filter((i) => i.status === "done" && i.key === key && i.out);
  const pending = items.some((i) => i.status === "decoding" || i.status === "working" || (i.status !== "error" && i.key !== key));
  const current = items.find((i) => i.id === sel) ?? items[0];
  const set = (p: Partial<O>) => setO((x) => ({ ...x, ...p }));

  const saveAll = async () => {
    setSaving(true);
    try {
      await downloadMany(
        done.map((i) => ({ name: i.out!.name, blob: i.out!.blob })),
        cfg.zipName,
      );
    } catch {
      toast("Couldn't create the download. Try fewer files at once.", "error");
    } finally {
      setSaving(false);
    }
  };

  const errors = items.filter((i) => i.status === "error").length;

  return (
    <Workbench
      accept={cfg.accept ?? IMAGE_ACCEPT}
      kindLabel="images"
      onFiles={add}
      onReset={() => setO(cfg.defaults)}
      work={
        items.length === 0 ? (
          <EmptyState art={cfg.slug} title="Drop images here" formats={cfg.formats ?? "JPG, PNG, WebP, HEIC, GIF"} />
        ) : (
          <>
            <WorkHead title={plural(items.length, "image")} meta={formatBytes(items.reduce((a, i) => a + i.size, 0))}>
              <AddButton />
              <button className="btn sm ghost" onClick={clear}>
                Clear
              </button>
            </WorkHead>
            {current && <Compare item={current} cfg={cfg} o={o} />}
            <div className="rows" role="list">
              {items.map((i) => (
                <div
                  key={i.id}
                  role="listitem"
                  className="row"
                  aria-current={i.id === current?.id}
                  tabIndex={0}
                  onClick={() => setSel(i.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSel(i.id);
                    }
                  }}
                >
                  <div className="thumb">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {i.url ? <img src={i.url} alt="" loading="lazy" /> : <span className="spin" style={{ color: "var(--faint)" }} />}
                  </div>
                  <div>
                    <div className="nm">{i.name}</div>
                    {i.status === "error" ? (
                      <div className="mt bad">{i.error}</div>
                    ) : (
                      <div className="mt">
                        {formatBytes(i.size)}
                        {i.w ? ` · ${i.w} × ${i.h}` : ""}
                        {i.label === "HEIC" ? " · HEIC" : ""}
                      </div>
                    )}
                  </div>
                  <div className="res">{i.status === "error" ? <span className="pill b">Failed</span> : i.status === "done" && i.key === key ? cfg.result(i, o) : <span className="busy" aria-label="Processing" />}</div>
                  <div className="ra">
                    <button
                      className="ibtn"
                      disabled={!(i.status === "done" && i.out)}
                      aria-label={`Download ${i.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (i.out) downloadBlob(i.out.blob, i.out.name);
                      }}
                    >
                      <Icon name="document-download" />
                    </button>
                    <button
                      className="ibtn"
                      aria-label={`Remove ${i.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        remove(i.id);
                      }}
                    >
                      <Icon name="trash" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )
      }
      settings={cfg.settings(o, set, items)}
      action={
        <>
          {items.length > 0 && done.length > 0 && <Summary rows={cfg.summary(done, o)} />}
          {items.length === 0 && <Summary rows={[["Images", "None yet"]]} />}
          {errors > 0 && <Note kind="bad">{plural(errors, "image")} couldn’t be processed.</Note>}
          <PrimaryButton onClick={saveAll} disabled={!done.length || pending} busy={saving || (items.length > 0 && pending)}>
            {items.length > 0 && pending ? "Processing…" : done.length > 1 ? `${cfg.button} (ZIP)` : cfg.button}
          </PrimaryButton>
          <Privacy />
        </>
      }
    />
  );
}

function AddButton() {
  const { pick } = useWorkbench();
  return (
    <button className="btn sm" onClick={pick}>
      <Icon name="add" />
      Add images
    </button>
  );
}

function Compare<O>({ item, cfg, o }: { item: ImgItem; cfg: BatchConfig<O>; o: O }) {
  const [x, setX] = useState(50);
  const ready = item.status === "done" && item.out;
  const [l, r] = cfg.labels(item, o);
  return (
    <div className="cmp" style={{ ["--x" as string]: `${x}%` }}>
      <div className="ly">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {item.url && <img src={item.url} alt={`${item.name} before`} />}
      </div>
      {ready && (
        <div className="ly af">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={item.out!.url} alt={`${item.name} after`} />
        </div>
      )}
      <span className="tl l">{l}</span>
      <span className="tl r">{ready ? r : "Working…"}</span>
      <div className="hd">
        <span>
          <Icon name="arrow-swap-horizontal" />
        </span>
      </div>
      <input type="range" min={0} max={100} value={x} onChange={(e) => setX(Number(e.target.value))} aria-label="Drag to compare before and after" />
    </div>
  );
}
