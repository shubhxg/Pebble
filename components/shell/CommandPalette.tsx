"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { CATEGORIES, TOOLS } from "@/lib/tools";

export function CommandPalette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return TOOLS;
    return TOOLS.map((t) => {
      const hay = `${t.name} ${t.description} ${t.tags.join(" ")} ${t.keywords.join(" ")} ${CATEGORIES[t.category].name}`.toLowerCase();
      const score = t.name.toLowerCase().startsWith(s) ? 3 : t.name.toLowerCase().includes(s) ? 2 : hay.includes(s) ? 1 : 0;
      return { t, score };
    })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.t);
  }, [q]);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    return () => prev?.focus?.();
  }, []);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [sel]);

  const go = (slug: string) => {
    onClose();
    router.push(`/${slug}`);
  };

  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Search tools">
        <div className="pal-in">
          <Icon name="search-normal1" />
          <input
            autoFocus
            value={q}
            placeholder="Search tools, like “compress” or “pdf”"
            aria-label="Search tools"
            aria-controls="pal-list"
            aria-activedescendant={results[sel] ? `pal-${results[sel].slug}` : undefined}
            onChange={(e) => {
              setQ(e.target.value);
              setSel(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSel((s) => Math.min(results.length - 1, s + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSel((s) => Math.max(0, s - 1));
              } else if (e.key === "Enter" && results[sel]) {
                go(results[sel].slug);
              } else if (e.key === "Escape") {
                onClose();
              }
            }}
          />
          <kbd>Esc</kbd>
        </div>
        {results.length === 0 ? (
          <p className="pal-empty">No tools match “{q}”. Try a shorter word.</p>
        ) : (
          <ul className="pal-list" id="pal-list" role="listbox" ref={listRef}>
            {results.map((t, i) => (
              <li key={t.slug} id={`pal-${t.slug}`} role="option" aria-selected={i === sel} className="pal-item" onMouseEnter={() => setSel(i)} onClick={() => go(t.slug)}>
                <span className="chip-ic" style={{ ["--c" as string]: CATEGORIES[t.category].color }}>
                  <Icon name={t.icon} />
                </span>
                <span>
                  <b>{t.name}</b>
                  <small>{t.description}</small>
                </span>
                <Icon name="arrow-right2" className="i go" />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
