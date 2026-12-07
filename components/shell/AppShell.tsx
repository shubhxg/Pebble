"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { CATEGORIES, CATEGORY_ORDER, TOOLS, toolBySlug, toolsForFile } from "@/lib/tools";
import { applyTheme, closeTab, recentFiles, resolvedTheme, tabs, themePref, timeAgo, useIsDark } from "@/lib/store";
import { setPending } from "@/lib/handoff";
import { onToast, toast } from "@/lib/toast";
import { site } from "@/site.config";
import { CommandPalette } from "./CommandPalette";
import { OpenWith } from "./OpenWith";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const slug = pathname.replace(/^\/|\/$/g, "");
  const current = toolBySlug(slug);
  const [drawer, setDrawer] = useState(false);
  const [palette, setPalette] = useState(false);
  const [openWith, setOpenWith] = useState<File[] | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Close the drawer whenever the page changes.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setDrawer(false);
  }

  /** Sends files to the current tool, straight to the only matching tool, or asks which tool to use. */
  const handleFiles = useCallback(
    (files: File[]) => {
      if (!files.length) return;
      const options = toolsForFile(files[0]);
      if (current && options.includes(current.slug)) {
        window.dispatchEvent(new CustomEvent<File[]>("pebble:files", { detail: files }));
        return;
      }
      if (!options.length) {
        toast(`Pebble can't open ${files[0].name.split(".").pop()?.toUpperCase() || "this"} files yet`, "error");
        return;
      }
      if (options.length === 1) {
        setPending(files);
        router.push(`/${options[0]}`);
        return;
      }
      setOpenWith(files);
    },
    [current, router],
  );

  useEffect(() => {
    const onOpen = () => fileRef.current?.click();
    const onFiles = (e: Event) => handleFiles((e as CustomEvent<File[]>).detail);
    window.addEventListener("pebble:open", onOpen);
    window.addEventListener("pebble:route-files", onFiles);
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      } else if (mod && e.key.toLowerCase() === "o") {
        e.preventDefault();
        fileRef.current?.click();
      } else if (e.key === "Escape") {
        setDrawer(false);
      }
    };
    const onPaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files || []);
      const t = e.target as HTMLElement | null;
      if (!files.length || t?.closest("textarea, input")) return;
      e.preventDefault();
      handleFiles(files);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("pebble:open", onOpen);
      window.removeEventListener("pebble:route-files", onFiles);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("paste", onPaste);
    };
  }, [handleFiles]);

  // Follow the system theme when the person hasn't picked one.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => {
      if (themePref.get() === "system") document.documentElement.dataset.theme = resolvedTheme("system");
    };
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  return (
    <div className="app">
      <Sidebar open={drawer} onClose={() => setDrawer(false)} onSearch={() => setPalette(true)} onOpenFile={() => fileRef.current?.click()} pathname={pathname} />
      {drawer && <div className="scrim" onClick={() => setDrawer(false)} aria-hidden="true" />}
      <main className="main" id="main">
        <TopBar currentSlug={current?.slug} />
        <header className="mhead">
          <button className="rb" onClick={() => setDrawer(true)} aria-label="Open menu" aria-expanded={drawer}>
            <Icon name="sidebar-left" />
          </button>
          <Link href="/" className="brand" aria-label="Pebble home">
            <span className="logo">
              <Image src="/icon.svg" width={28} height={28} alt="" />
            </span>
            Pebble
          </Link>
          <span style={{ flex: 1 }} />
          <button className="rb" onClick={() => setPalette(true)} aria-label="Search tools">
            <Icon name="search-normal1" />
          </button>
          <button className="rb pri" onClick={() => fileRef.current?.click()} aria-label="Open file">
            <Icon name="document-upload" />
          </button>
        </header>
        <div className="content">{children}</div>
      </main>
      <input
        ref={fileRef}
        type="file"
        multiple
        hidden
        accept="image/*,.heic,.heif,application/pdf,.pdf,application/json,.json"
        onChange={(e) => {
          const f = Array.from(e.target.files || []);
          e.target.value = "";
          handleFiles(f);
        }}
      />
      {palette && <CommandPalette onClose={() => setPalette(false)} />}
      {openWith && (
        <OpenWith
          files={openWith}
          onClose={() => setOpenWith(null)}
          onPick={(s) => {
            setPending(openWith);
            setOpenWith(null);
            router.push(`/${s}`);
          }}
        />
      )}
      <Toaster />
    </div>
  );
}

function Sidebar({ open, onClose, onSearch, onOpenFile, pathname }: { open: boolean; onClose: () => void; onSearch: () => void; onOpenFile: () => void; pathname: string }) {
  const recents = recentFiles.use();
  const dark = useIsDark();
  const [showTools, setShowTools] = useState(true);
  const [showRecent, setShowRecent] = useState(true);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (open) ref.current?.querySelector<HTMLElement>(".side-x")?.focus();
  }, [open]);
  const is = (p: string) => (pathname === p || pathname === p + "/" ? "page" : undefined);

  return (
    <aside ref={ref} className={open ? "side open" : "side"} aria-label="Sidebar">
      <div className="brand">
        <span className="logo">
          <Image src="/icon.svg" width={28} height={28} alt="" />
        </span>
        Pebble
        <button className="side-x" onClick={onClose} aria-label="Close menu">
          <Icon name="add" className="i" />
        </button>
      </div>
      <button className="sfind" onClick={onSearch}>
        <Icon name="search-normal1" />
        <span>Search tools</span>
        <kbd>⌘K</kbd>
      </button>
      <button className="open-file" onClick={onOpenFile}>
        <Icon name="document-upload" />
        Open file
        <kbd>⌘O</kbd>
      </button>
      <div className="side-scroll">
        <nav className="nav" aria-label="Main">
          <Link href="/" aria-current={is("/")}>
            <Icon name="home2" />
            Home
          </Link>
          <Link href="/recent" aria-current={is("/recent")}>
            <Icon name="clock" />
            Recent
            {recents.length > 0 && <span className="badge">{Math.min(recents.length, 99)}</span>}
          </Link>
          <Link href="/favorites" aria-current={is("/favorites")}>
            <Icon name="star1" />
            Favorites
          </Link>
        </nav>
        <button className="gh" aria-expanded={showTools} onClick={() => setShowTools(!showTools)}>
          Tools
          <Icon name="arrow-down2" />
        </button>
        {showTools && (
          <nav className="nav" aria-label="Tool categories">
            {CATEGORY_ORDER.map((c) => (
              <Link key={c} href={`/?c=${c}`} onClick={onClose}>
                <Icon name={CATEGORIES[c].icon} />
                {CATEGORIES[c].name}
                <span className="count">{TOOLS.filter((t) => t.category === c).length}</span>
              </Link>
            ))}
          </nav>
        )}
        <button className="gh" aria-expanded={showRecent} onClick={() => setShowRecent(!showRecent)}>
          Recent files
          <Icon name="arrow-down2" />
        </button>
        {showRecent && (
          <nav className="nav rec" aria-label="Recent files">
            {recents.length === 0 && <p className="side-empty">Files you work on show up here.</p>}
            {recents.slice(0, 5).map((r) => {
              const t = toolBySlug(r.tool);
              const cat = t ? CATEGORIES[t.category] : CATEGORIES.pdf;
              return (
                <Link key={r.name + r.at} href={`/${r.tool}`} title={`${r.name} · ${t?.name ?? ""}`}>
                  <span className="rf-ic" style={{ ["--c" as string]: cat.color }}>
                    <Icon name={cat.icon} />
                  </span>
                  <span className="nm">{r.name}</span>
                  <span className="count" suppressHydrationWarning>
                    {timeAgo(r.at)}
                  </span>
                </Link>
              );
            })}
          </nav>
        )}
      </div>
      <div className="side-foot">
        <nav className="nav">
          <Link href="/settings" aria-current={is("/settings")}>
            <Icon name="setting2" />
            Settings
          </Link>
        </nav>
        <button className="theme-sw" role="switch" aria-checked={!dark} aria-label="Light mode" title={dark ? "Switch to light mode" : "Switch to dark mode"} onClick={() => applyTheme(dark ? "light" : "dark")}>
          <Icon name={dark ? "moon" : "sun1"} />
          <span className="sw" />
        </button>
      </div>
    </aside>
  );
}

function TopBar({ currentSlug }: { currentSlug?: string }) {
  const open = tabs.use();
  const router = useRouter();
  const list = currentSlug && !open.includes(currentSlug) ? [currentSlug, ...open] : open;
  return (
    <div className="bar">
      <span className="pl navbtns">
        <button onClick={() => router.back()} aria-label="Back">
          <Icon name="arrow-left2" />
        </button>
        <button onClick={() => router.forward()} aria-label="Forward">
          <Icon name="arrow-right2" />
        </button>
      </span>
      <nav className="tabs" aria-label="Open tools">
        <Link href="/" className={`pl tab home${!currentSlug ? " on" : ""}`}>
          <Icon name="home2" />
          Home
        </Link>
        {list.slice(0, 4).map((s) => {
          const t = toolBySlug(s);
          if (!t) return null;
          return (
            <span key={s} className={`pl tab${s === currentSlug ? " on" : ""}`}>
              <Link href={`/${s}`} aria-current={s === currentSlug ? "page" : undefined}>
                <Icon name={t.icon} />
                <span>{t.name}</span>
              </Link>
              <button
                className="x"
                aria-label={`Close ${t.name}`}
                onClick={() => {
                  closeTab(s);
                  if (s === currentSlug) router.push("/");
                }}
              >
                <Icon name="add" />
              </button>
            </span>
          );
        })}
      </nav>
      <span className="sp" />
      {site.sponsorUrl && (
        <span className="spon">
          Want to sponsor Pebble? <a href={site.sponsorUrl}>Get in touch</a>
        </span>
      )}
    </div>
  );
}

function Toaster() {
  const [items, setItems] = useState<{ id: number; msg: string; kind: string }[]>([]);
  useEffect(() => {
    let n = 0;
    return onToast((msg, kind) => {
      const id = ++n;
      setItems((x) => [...x.slice(-2), { id, msg, kind }]);
      setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 2800);
    });
  }, []);
  return (
    <div className="toaster" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>
          {t.msg}
        </div>
      ))}
    </div>
  );
}
