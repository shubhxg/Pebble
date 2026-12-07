"use client";
import { useEffect } from "react";
import { openTab } from "@/lib/store";

export function TabTracker({ slug }: { slug: string }) {
  useEffect(() => {
    openTab(slug);
  }, [slug]);
  return null;
}
