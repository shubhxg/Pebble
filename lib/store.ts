"use client";
import { useSyncExternalStore } from "react";

/**
 * Tiny persisted stores for per-browser conveniences (favorites, recent files, tabs, theme).
 * Only names and times are kept. File contents are never stored.
 */
function createStore<T>(key: string, initial: T) {
  let value: T = initial;
  let loaded = false;
  const listeners = new Set<() => void>();

  const load = () => {
    if (loaded || typeof window === "undefined") return;
    loaded = true;
    try {
      const raw = localStorage.getItem(key);
      if (raw != null) value = JSON.parse(raw) as T;
    } catch {
      /* storage blocked or corrupt: keep defaults */
    }
  };

  const set = (next: T | ((prev: T) => T)) => {
    load();
    value = typeof next === "function" ? (next as (p: T) => T)(value) : next;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* ignore */
    }
    listeners.forEach((l) => l());
  };

  const subscribe = (l: () => void) => {
    listeners.add(l);
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) {
        loaded = false;
        load();
        l();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(l);
      window.removeEventListener("storage", onStorage);
    };
  };

  const get = () => {
    load();
    return value;
  };

  const use = () => useSyncExternalStore(subscribe, get, () => initial);
  return { get, set, use };
}

/* Favorites */
export const favorites = createStore<string[]>("pebble-favorites", []);
export const toggleFavorite = (slug: string) =>
  favorites.set((f) => (f.includes(slug) ? f.filter((s) => s !== slug) : [...f, slug]));

/* Recent files */
export type RecentFile = { name: string; tool: string; at: number };
export const recentFiles = createStore<RecentFile[]>("pebble-recent", []);
export function addRecent(names: string[], tool: string) {
  const now = Date.now();
  recentFiles.set((r) => {
    const fresh = names.map((name) => ({ name, tool, at: now }));
    const rest = r.filter((x) => !names.includes(x.name));
    return [...fresh, ...rest].slice(0, 30);
  });
}

/* Open tabs in the top bar (recently used tools) */
export const tabs = createStore<string[]>("pebble-tabs", []);
export const openTab = (slug: string) => tabs.set((t) => (t.includes(slug) ? t : [slug, ...t].slice(0, 4)));
export const closeTab = (slug: string) => tabs.set((t) => t.filter((s) => s !== slug));

/* Home view (grid or list) */
export const viewPref = createStore<"grid" | "list">("pebble-view", "grid");

/** True while the page shows the dark theme. Follows the data-theme attribute. */
export function useIsDark(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mo = new MutationObserver(cb);
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      return () => mo.disconnect();
    },
    () => document.documentElement.dataset.theme === "dark",
    () => false,
  );
}

/* Theme */
export type ThemePref = "system" | "light" | "dark";
export const themePref = createStore<ThemePref>("pebble-theme", "system");

export function resolvedTheme(pref: ThemePref): "light" | "dark" {
  if (pref === "system")
    return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  return pref;
}

export function applyTheme(pref: ThemePref) {
  themePref.set(pref);
  document.documentElement.dataset.theme = resolvedTheme(pref);
}

export function timeAgo(t: number): string {
  const s = Math.max(1, Math.round((Date.now() - t) / 1000));
  if (s < 60) return "now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d`;
  return `${Math.round(d / 7)}w`;
}
