"use client";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { Seg } from "@/components/ui";
import { CATEGORIES, TOOLS, toolBySlug } from "@/lib/tools";
import { applyTheme, favorites, recentFiles, tabs, themePref, timeAgo, type ThemePref } from "@/lib/store";
import { toast } from "@/lib/toast";
import { ToolCard } from "./ToolCard";

export function FavoritesView() {
  const favs = favorites.use();
  const list = TOOLS.filter((t) => favs.includes(t.slug));
  return (
    <>
      <div className="page-top">
        <div>
          <h1 className="page-title">Favorites</h1>
          <p className="page-sub">Tools you starred. They’re saved in this browser only.</p>
        </div>
      </div>
      <div className="grid">
        {list.map((t, i) => (
          <ToolCard key={t.slug} tool={t} eager={i < 4} />
        ))}
        {list.length === 0 && (
          <div className="none">
            <b>No favorites yet</b>
            Tap the star on any tool to keep it here.
            <br />
            <Link className="btn pri" href="/">
              Browse tools
            </Link>
          </div>
        )}
      </div>
    </>
  );
}

export function RecentView() {
  const rec = recentFiles.use();
  return (
    <>
      <div className="page-top">
        <div>
          <h1 className="page-title">Recent</h1>
          <p className="page-sub">Files you worked on. Only names are kept, in this browser. The files themselves are never stored.</p>
        </div>
        {rec.length > 0 && (
          <button
            className="btn"
            onClick={() => {
              recentFiles.set([]);
              toast("Recent files cleared");
            }}
          >
            <Icon name="trash" />
            Clear list
          </button>
        )}
      </div>
      {rec.length === 0 ? (
        <div className="none">
          <b>Nothing here yet</b>
          Files you open in a tool show up here so you can pick up where you left off.
          <br />
          <Link className="btn pri" href="/">
            Open a tool
          </Link>
        </div>
      ) : (
        <div className="list-card">
          {rec.map((r) => {
            const t = toolBySlug(r.tool);
            const c = t ? CATEGORIES[t.category] : CATEGORIES.pdf;
            return (
              <div className="list-row" key={r.name + r.at}>
                <span className="chip-ic" style={{ ["--c" as string]: c.color }}>
                  <Icon name={c.icon} />
                </span>
                <div className="grow">
                  <b>{r.name}</b>
                  <small suppressHydrationWarning>
                    {t?.name} · {timeAgo(r.at)} ago
                  </small>
                </div>
                {t && (
                  <Link className="btn sm" href={`/${t.slug}`}>
                    Open {t.name}
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

export function SettingsView() {
  const pref = themePref.use();
  const favs = favorites.use();
  const rec = recentFiles.use();
  return (
    <>
      <div className="page-top">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-sub">Pebble keeps settings in this browser. There’s no account and nothing to sync.</p>
        </div>
      </div>
      <section className="set-sec">
        <h2>Appearance</h2>
        <div className="list-card">
          <div className="list-row">
            <div className="grow">
              <b>Theme</b>
              <small>System follows your device setting.</small>
            </div>
            <div style={{ width: 260 }}>
              <Seg<ThemePref> label="Theme" value={pref} onChange={applyTheme} options={[{ value: "system", label: "System" }, { value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} />
            </div>
          </div>
        </div>
      </section>
      <section className="set-sec">
        <h2>Privacy</h2>
        <div className="list-card">
          <div className="list-row">
            <div className="grow">
              <b>Remember recent files</b>
              <small>{rec.length ? `${rec.length} file names saved` : "Nothing saved"}</small>
            </div>
            <button
              className="btn sm"
              disabled={!rec.length}
              onClick={() => {
                recentFiles.set([]);
                toast("Recent files cleared");
              }}
            >
              Clear
            </button>
          </div>
          <div className="list-row">
            <div className="grow">
              <b>Favorites</b>
              <small>{favs.length ? `${favs.length} starred` : "None starred"}</small>
            </div>
            <button
              className="btn sm"
              disabled={!favs.length}
              onClick={() => {
                favorites.set([]);
                toast("Favorites cleared");
              }}
            >
              Clear
            </button>
          </div>
          <div className="list-row">
            <div className="grow">
              <b>Open tabs</b>
              <small>Tools shown in the top bar.</small>
            </div>
            <button
              className="btn sm"
              onClick={() => {
                tabs.set([]);
                toast("Tabs closed");
              }}
            >
              Close all
            </button>
          </div>
        </div>
      </section>
      <section className="set-sec">
        <h2>How Pebble handles your files</h2>
        <div className="list-card">
          <div className="list-row">
            <Icon name="shield-tick" />
            <div className="grow">
              <b>Everything runs in your browser</b>
              <small>Files are processed on your device and are never uploaded to a server.</small>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
