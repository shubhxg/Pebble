"use client";
import { useEffect } from "react";
import { Icon } from "@/components/Icon";
import { CATEGORIES, toolBySlug, toolsForFile } from "@/lib/tools";
import { plural } from "@/lib/format";

export function OpenWith({ files, onClose, onPick }: { files: File[]; onClose: () => void; onPick: (slug: string) => void }) {
  const options = toolsForFile(files[0]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const title = files.length === 1 ? files[0].name : plural(files.length, "file");
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="ow-title">
        <div className="modal-h">
          <h2 id="ow-title">What do you want to do?</h2>
          <p>{title}</p>
        </div>
        <div className="ow-list">
          {options.map((s, i) => {
            const t = toolBySlug(s)!;
            return (
              <button key={s} className="ow-item" autoFocus={i === 0} onClick={() => onPick(s)}>
                <span className="chip-ic" style={{ ["--c" as string]: CATEGORIES[t.category].color }}>
                  <Icon name={t.icon} />
                </span>
                {t.name}
              </button>
            );
          })}
        </div>
        <div className="modal-foot">
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
