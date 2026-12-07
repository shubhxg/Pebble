import type { MetadataRoute } from "next";
import { TOOLS } from "@/lib/tools";
import { site } from "@/site.config";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = site.url.replace(/\/$/, "");
  return [{ url: `${base}/`, priority: 1 }, ...TOOLS.map((t) => ({ url: `${base}/${t.slug}`, priority: 0.8 }))];
}
