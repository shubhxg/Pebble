// Copies the pdf.js worker into /public so it is served as a static file.
import { copyFileSync, mkdirSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
const require = createRequire(import.meta.url);
try {
  const pkg = dirname(require.resolve("pdfjs-dist/package.json"));
  const src = join(pkg, "build", "pdf.worker.min.mjs");
  if (!existsSync("public")) mkdirSync("public");
  copyFileSync(src, join("public", "pdf.worker.min.mjs"));
  console.log("Copied pdf.js worker to public/");
} catch (e) {
  console.warn("Could not copy pdf.js worker:", e.message);
}
