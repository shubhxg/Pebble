# Pebble

Hand-picked tools for everyday files. Free, no sign-up, and nothing ever gets uploaded: every tool runs entirely in the visitor's browser.

Built with Next.js 16 (static export), React 19 and TypeScript. There is no server, database or API to run.

<img width="1458" height="882" alt="pebblescreenshot" src="https://github.com/user-attachments/assets/7c792b9f-b14f-47e6-8b99-cff025b65cdf" />



## The tools

| Category | Tool | How it works |
|---|---|---|
| Images | Photo Editor | Crop with aspect presets, rotate, flip, exposure, contrast, shadows, saturation, warmth. Undo/redo. Exports at full resolution. |
| Images | Image Compressor | Live re-compression as you change the preset, format (Original, WebP, JPG) and max size. Keeps the original if it can't be made smaller. |
| Images | Image Converter | JPG, PNG and WebP output from JPG, PNG, WebP, GIF, BMP, AVIF and iPhone HEIC. |
| Images | PNG to WebP | Batch PNG to WebP at best quality. Keeps transparency and shows how much each file shrank. |
| Images | Image Resizer | By percent, exact pixels (fit or stretch) or longest side, with high-quality step-down resampling. |
| Images | Image Optimizer | Auto levels, lighting fix, vibrance, noise reduction and sharpening, run in a Web Worker. |
| Images | Images to PDF | A4, Letter or fit-to-image pages, orientation, margins and drag-to-reorder. |
| PDF | PDF Editor | Text, highlights, freehand drawing and a drawn signature, placed correctly even on rotated pages. |
| PDF | PDF Compressor | Light (lossless), Recommended and Strong levels, plus a black-and-white option. Never returns a bigger file. |
| PDF | Merge PDF | Drag to order, sort A to Z, reverse. Opens print- or copy-restricted files. |
| PDF | Split PDF | Click between pages to split, split every page, or type ranges like `1-3, 8-end`. Results come as a ZIP. |
| PDF | PDF Page Reorder | Drag pages, rotate or delete them. Undo. |
| PDF | Unlock PDF | Real decryption (RC4, AES-128, AES-256) with the password you know. Removes print and copy restrictions. |
| Developer | JWT Decoder | Header, payload and claims with readable dates and expiry status. Verifies HS, RS, PS, ES and EdDSA signatures with Web Crypto. Tokens never leave the device. |
| Developer | JSON Formatter | Pretty or minified output, indent options and key sorting. Errors show the exact line and column. |
| Developer | Mock Data Generator | 24 field types with consistent people per row (name, email, username), templates, up to 10,000 rows as JSON, CSV, SQL inserts or NDJSON. Repeatable with a seed; uses reserved example domains, 555-01xx phones and test IPs. |
| Developer | Regex Tester | Live highlights, capture and named groups, replace preview. Runs in a worker with a time limit so a runaway pattern can't freeze the page. |
| Developer | Diff Checker | Side-by-side or unified view with word-level highlights, ignore spaces or case, and collapsed unchanged lines. Copy or download a standard `.diff`. |
| Utilities | Password Generator | Unbiased secure randomness and character sets, with strength and crack-time estimates. |
| Utilities | Lorem Ipsum Generator | Exact counts of paragraphs, sentences, words or list items, three paragraph lengths, optional classic opening, plain text or HTML. |
| Utilities | QR Code Generator | Link, text, Wi-Fi, email or phone. Colours, damage tolerance, PNG (512 to 2048 px) and SVG export. |
| Utilities | Color Palette Generator | Analogous, complementary, triadic, split and monochrome palettes built in OKLCH. Lock, edit and copy colours, readable text on every swatch, and CSS, SCSS, Tailwind, JSON or PNG export. |

## Run it locally

You need Node.js 20 or newer.

```bash
npm install        # also copies the pdf.js worker into /public
npm run dev        # http://localhost:3000
```

To build and preview the production site:

```bash
npm run build      # outputs the static site to /out
npm start          # serves /out
```

## Deploy to Netlify

1. Push this folder to a GitHub repository.
2. In Netlify, choose **Add new site → Import an existing project** and pick the repository.
3. Netlify reads `netlify.toml`, so the settings fill in automatically: build command `npm run build`, publish directory `out`, Node 22.
4. Deploy.

Then set your real address in **Site configuration → Environment variables** and redeploy:

| Variable | What it does | Example |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Used for the sitemap, canonical links and social previews. | `https://pebble.app` |
| `NEXT_PUBLIC_SPONSOR_URL` | Shows "Want to sponsor Pebble? Get in touch" and links it here. Leave it unset to hide the line. | `mailto:you@example.com` |

You can also change both defaults in `site.config.ts`.

Any static host works (Vercel, Cloudflare Pages, GitHub Pages, S3): upload the `out` folder.

## Project structure

```
app/                 Routes. One folder per tool, plus Home, Favorites, Recent and Settings.
components/shell/    Sidebar, top bar with tabs, mobile drawer, ⌘K search, "Open with" dialog.
components/home/     Home dashboard, tool cards, Favorites, Recent and Settings pages.
components/tool/     Shared tool template (workspace + settings + action), batch image engine, hooks.
components/ui.tsx    Controls: segmented buttons, toggles, sliders, fields, buttons.
tools/               One file per tool.
lib/                 Tool list, image and PDF engines, workers, storage, downloads.
styles/              Design tokens (light and dark) and component styles.
public/              Illustrations, icon sprite, app icons, social image.
```

To add a tool: add an entry to `lib/tools.ts`, create `tools/<slug>.tsx`, add `app/<slug>/page.tsx` (copy any existing one), and add an illustration at `public/illustrations/<slug>.webp`.

## Performance and privacy

- Every page is pre-rendered static HTML. About 186 KB of gzipped JavaScript loads up front, most of it React and Next.js.
- Heavy libraries load only when a tool needs them: pdf.js, pdf-lib, the ZIP writer and the HEIC decoder. The HEIC decoder loads only for iPhone photos in browsers that can't read them natively.
- Pixel work and regex matching run in Web Workers, so the page stays responsive.
- Fonts are self-hosted (no Google requests). The theme is applied before first paint, so there's no flash.
- Favorites, recent file names, open tabs and the theme are kept in `localStorage`. File contents are never stored or sent anywhere.

## Good to know

- **PDF Compressor:** Recommended and Strong turn pages into images. Text stays readable but can't be selected or searched. Light keeps everything. If compressing doesn't help, the original is kept.
- **PDF Editor:** adds content on top of pages. It doesn't change text that's already in the PDF. Added text is stored as an image so every language and emoji looks right.
- **iPhone and iPad:** Safari limits images to about 16 megapixels, so larger photos are scaled down to fit when processed there.
- **WebP:** Safari before version 17 can't write WebP, so those images are saved as JPG automatically.
- **Animated GIFs:** only the first frame is kept.

## Credits

Icons: [Iconsax](https://iconsax.io) (MIT). PDF rendering: [pdf.js](https://mozilla.github.io/pdf.js/) (Apache-2.0). PDF editing and decryption: [@cantoo/pdf-lib](https://github.com/cantoo-scribe/pdf-lib) (MIT). HEIC: [heic2any](https://github.com/alexcorvi/heic2any) (MIT). QR codes: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT). ZIP: [fflate](https://github.com/101arrowz/fflate) (MIT). Fonts: Inter, Source Serif 4 and JetBrains Mono (SIL Open Font License).
