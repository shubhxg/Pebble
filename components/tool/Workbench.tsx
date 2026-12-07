"use client";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { takePending } from "@/lib/handoff";
import { toast } from "@/lib/toast";

export const IMAGE_ACCEPT = "image/*,.heic,.heif";
export const PDF_ACCEPT = "application/pdf,.pdf";

export function matchesAccept(file: File, accept: string): boolean {
  const name = file.name.toLowerCase();
  const type = (file.type || "").toLowerCase();
  return accept.split(",").some((raw) => {
    const a = raw.trim().toLowerCase();
    if (!a) return false;
    if (a.startsWith(".")) return name.endsWith(a);
    if (a.endsWith("/*")) return type.startsWith(a.slice(0, -1));
    return type === a;
  });
}

const Ctx = createContext<{ pick: () => void }>({ pick: () => {} });
export const useWorkbench = () => useContext(Ctx);

type Props = {
  accept?: string;
  multiple?: boolean;
  onFiles?: (files: File[]) => void;
  work: ReactNode;
  settings?: ReactNode;
  action?: ReactNode;
  onReset?: () => void;
  kindLabel?: string;
};

/** The shared tool layout: a workspace on the left and settings with one main action on the right. */
export function Workbench({ accept = "", multiple = true, onFiles, work, settings, action, onReset, kindLabel = "files" }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const cb = useRef(onFiles);
  useEffect(() => {
    cb.current = onFiles;
  });

  useEffect(() => {
    if (!accept) return;
    const deliver = (files: File[]) => {
      const ok = files.filter((f) => matchesAccept(f, accept));
      if (!ok.length) {
        if (files.length) toast(`This tool works with ${kindLabel}.`, "error");
        return;
      }
      if (ok.length < files.length) toast(`Skipped ${files.length - ok.length} file${files.length - ok.length > 1 ? "s" : ""} this tool can't open`);
      cb.current?.(multiple ? ok : ok.slice(0, 1));
    };
    const pending = takePending();
    if (pending.length) deliver(pending);
    const onEvt = (e: Event) => deliver((e as CustomEvent<File[]>).detail);
    window.addEventListener("pebble:files", onEvt);
    return () => window.removeEventListener("pebble:files", onEvt);
  }, [accept, multiple, kindLabel]);

  const isFileDrag = (e: React.DragEvent) => Array.from(e.dataTransfer.types).includes("Files");

  return (
    <Ctx.Provider value={{ pick: () => input.current?.click() }}>
      <div className="layout">
        <section
          className={over ? "panel work over" : "panel work"}
          aria-label="Workspace"
          onDragEnter={(e) => {
            if (!accept || !isFileDrag(e)) return;
            e.preventDefault();
            setOver(true);
          }}
          onDragOver={(e) => {
            if (!accept || !isFileDrag(e)) return;
            e.preventDefault();
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false);
          }}
          onDrop={(e) => {
            if (!accept || !e.dataTransfer.files.length) return;
            e.preventDefault();
            setOver(false);
            window.dispatchEvent(new CustomEvent("pebble:files", { detail: Array.from(e.dataTransfer.files) }));
          }}
        >
          {work}
        </section>
        {settings !== undefined && (
          <aside className="panel opts" aria-label="Settings">
            <div className="oh">
              <Icon name="setting2" />
              Settings
              {onReset && (
                <button type="button" onClick={onReset}>
                  Reset
                </button>
              )}
            </div>
            {settings}
            {action && <div className="act">{action}</div>}
          </aside>
        )}
      </div>
      {accept && (
        <input
          ref={input}
          type="file"
          hidden
          accept={accept}
          multiple={multiple}
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            e.target.value = "";
            if (files.length) window.dispatchEvent(new CustomEvent("pebble:files", { detail: files }));
          }}
        />
      )}
    </Ctx.Provider>
  );
}

export function EmptyState({ art, title, text, formats }: { art: string; title: string; text?: string; formats: string }) {
  const { pick } = useWorkbench();
  return (
    <div
      className="empty"
      role="button"
      tabIndex={0}
      onClick={pick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          pick();
        }
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/illustrations/${art}.webp`} alt="" width={150} height={110} />
      <h3>{title}</h3>
      <p>{text ?? "Or choose from your device."}</p>
      <span className="btn pri">
        <Icon name="folder-open" />
        Choose {formats.includes("PDF") && !formats.includes(",") ? "a PDF" : "files"}
      </span>
      <small>{formats}. Processed on this device.</small>
    </div>
  );
}

export function WorkHead({ title, meta, children }: { title: ReactNode; meta?: ReactNode; children?: ReactNode }) {
  const { pick } = useWorkbench();
  return (
    <div className="wh">
      <h2>{title}</h2>
      {meta && <small>{meta}</small>}
      <span className="sp" />
      {children ?? (
        <button className="btn sm" onClick={pick}>
          <Icon name="add" />
          Add files
        </button>
      )}
    </div>
  );
}
