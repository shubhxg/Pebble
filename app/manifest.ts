import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Pebble",
    short_name: "Pebble",
    description: "Everyday file tools that run in your browser.",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f4f2",
    theme_color: "#1c1c1e",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
