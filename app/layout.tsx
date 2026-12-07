import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource/source-serif-4/600.css";
import "@fontsource-variable/jetbrains-mono";
import "@/styles/base.css";
import "@/styles/shell.css";
import "@/styles/home.css";
import "@/styles/tool.css";
import "@/styles/editor.css";
import { AppShell } from "@/components/shell/AppShell";
import { site } from "@/site.config";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: "Pebble: everyday file tools in your browser", template: "%s · Pebble" },
  description: site.description,
  applicationName: "Pebble",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/apple-touch-icon.png" },
  openGraph: { type: "website", siteName: "Pebble", title: "Pebble: everyday file tools in your browser", description: site.description, images: ["/og.png"] },
  twitter: { card: "summary_large_image" },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f4f2" },
    { media: "(prefers-color-scheme: dark)", color: "#0e0f11" },
  ],
};

// Sets the theme before the first paint so there is no flash.
const themeScript = `(function(){try{var t=localStorage.getItem('pebble-theme');t=t?JSON.parse(t):'system';var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'dark':'light'}catch(e){document.documentElement.dataset.theme='light'}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <link rel="preload" href="/icons.svg" as="image" type="image/svg+xml" />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
