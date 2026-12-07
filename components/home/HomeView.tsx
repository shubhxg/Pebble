"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Icon } from "@/components/Icon";
import { CATEGORIES, CATEGORY_ORDER, TOOLS, type CategoryId } from "@/lib/tools";
import { site } from "@/site.config";
import { toast } from "@/lib/toast";
import { viewPref } from "@/lib/store";
import { ToolCard } from "./ToolCard";

type Tab = "all" | CategoryId;

function QuerySync({ onTab }: { onTab: (t: Tab) => void }) {
  const sp = useSearchParams();
  const c = sp.get("c");
  useEffect(() => {
    if (c && c in CATEGORIES) onTab(c as CategoryId);
    else if (!c) onTab("all");
  }, [c, onTab]);
  return null;
}

export function HomeView() {
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");
  const [over, setOver] = useState(false);

  const view = viewPref.use();
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return TOOLS.filter((t) => (tab === "all" || t.category === tab) && (!s || `${t.name} ${t.description} ${t.tags.join(" ")} ${t.keywords.join(" ")}`.toLowerCase().includes(s)));
  }, [tab, q]);

  const setV = (v: "grid" | "list") => viewPref.set(v);

  const route = (files: File[]) => window.dispatchEvent(new CustomEvent("pebble:route-files", { detail: files }));

  return (
    <>
      <Suspense fallback={null}>
        <QuerySync onTab={setTab} />
      </Suspense>
      <div className="page-top">
        <div>
          <h1 className="page-title">Home</h1>
          <p className="page-sub">Hand-picked tools for everyday files. Free, no sign-up, and nothing ever gets uploaded.</p>
        </div>
        <div className="top-tools">
          <label className="search">
            <Icon name="search-normal1" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tools" aria-label="Search tools" type="search" />
          </label>
          <div className="vt" role="group" aria-label="View">
            <button aria-pressed={view === "grid"} onClick={() => setV("grid")} aria-label="Grid view">
              <Icon name="category" />
            </button>
            <button aria-pressed={view === "list"} onClick={() => setV("list")} aria-label="List view">
              <Icon name="row-vertical" />
            </button>
          </div>
        </div>
      </div>

      <section
        className={over ? "drop over" : "drop"}
        aria-label="Add a file"
        onDragEnter={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          route(Array.from(e.dataTransfer.files));
        }}
      >
        <div className="zone">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="girl art-light" src="/illustrations/drop-light.webp" alt="" width={340} height={208} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="girl art-dark" src="/illustrations/drop-dark.webp" alt="" width={340} height={208} loading="lazy" />
          <div className="zone-text">
            <h2>
              <span className="hide-touch">Drop any file here</span>
              <span className="show-touch">Add a file</span>
            </h2>
            <p>We detect the type and open the right tool for PDFs, images and JSON.</p>
          </div>
          <div className="zone-btns">
            <button className="btn pri" onClick={() => window.dispatchEvent(new Event("pebble:open"))}>
              <Icon name="folder-open" />
              Choose file
            </button>
            <button
              className="btn hide-touch"
              onClick={async () => {
                try {
                  const items = await navigator.clipboard.read();
                  const files: File[] = [];
                  for (const it of items)
                    for (const type of it.types)
                      if (type.startsWith("image/")) {
                        const b = await it.getType(type);
                        files.push(new File([b], `pasted-image.${type.split("/")[1]}`, { type }));
                      }
                  if (files.length) route(files);
                  else throw new Error("empty");
                } catch {
                  toast("Nothing to paste. Copy an image first, or press ⌘V.");
                }
              }}
            >
              <Icon name="clipboard-text" />
              Paste
              <kbd>⌘V</kbd>
            </button>
          </div>
        </div>
        <div className="loc">
          <i />
          Processed on this device. Nothing is uploaded.
        </div>
      </section>

      <div className="th">
        <div className="seg" role="tablist" aria-label="Tool categories">
          {(["all", ...CATEGORY_ORDER] as Tab[]).map((k) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
              <Icon name={k === "all" ? "category" : CATEGORIES[k].icon} />
              {k === "all" ? "All tools" : CATEGORIES[k].name}
            </button>
          ))}
        </div>
        <span className="count">
          {list.length} {list.length === 1 ? "tool" : "tools"}
        </span>
      </div>

      <div className={view === "list" ? "grid list" : "grid"}>
        {list.map((t, i) => (
          <ToolCard key={t.slug} tool={t} eager={i < 4} />
        ))}
        {list.length === 0 && (
          <div className="none">
            <b>No tools match “{q}”</b>
            Try a shorter word, like “pdf” or “image”.
            <br />
            <button className="btn" onClick={() => setQ("")}>
              Clear search
            </button>
          </div>
        )}
      </div>

      <footer className="foot">
        <span>Pebble runs entirely in your browser. Your files never leave this device.</span>
        {site.sponsorUrl && (
          <span className="show-mobile">
            Want to sponsor Pebble? <a href={site.sponsorUrl}>Get in touch</a>
          </span>
        )}
      </footer>
    </>
  );
}
