import type { IconName } from "./icon-names";

export type CategoryId = "images" | "pdf" | "developer" | "utilities";

export const CATEGORIES: Record<CategoryId, { name: string; icon: IconName; color: string }> = {
  images: { name: "Images", icon: "gallery", color: "var(--c-images)" },
  pdf: { name: "PDF", icon: "document-text", color: "var(--c-pdf)" },
  developer: { name: "Developer", icon: "code", color: "var(--c-dev)" },
  utilities: { name: "Utilities", icon: "magicpen", color: "var(--c-util)" },
};

export const CATEGORY_ORDER: CategoryId[] = ["images", "pdf", "developer", "utilities"];

export type Tool = {
  slug: string;
  name: string;
  category: CategoryId;
  icon: IconName;
  /** One line shown on cards and under the page title. */
  description: string;
  tags: string[];
  /** One fact shown at the bottom of each card. */
  meta: string;
  /** Search engine title and description. */
  seoTitle: string;
  seoDescription: string;
  /** Extra words people might search for. */
  keywords: string[];
  how: [string, string][];
};

export const TOOLS: Tool[] = [
  {
    slug: "photo-editor",
    name: "Photo Editor",
    category: "images",
    icon: "crop",
    description: "Crop, rotate and adjust light and colour.",
    tags: ["Edit", "Crop"],
    meta: "JPG, PNG, WebP, HEIC",
    seoTitle: "Free online photo editor",
    seoDescription: "Crop, rotate, flip and adjust exposure, contrast and colour of your photos. Free, private, and runs in your browser.",
    keywords: ["crop", "rotate", "brightness", "contrast", "flip", "edit image"],
    how: [
      ["Open a photo", "Drop it in or choose it from your device."],
      ["Edit", "Crop, rotate and adjust light and colour. Undo anytime."],
      ["Save", "Download as JPG, PNG or WebP."],
    ],
  },
  {
    slug: "pdf-editor",
    name: "PDF Editor",
    category: "pdf",
    icon: "edit2",
    description: "Add text, highlights and your signature.",
    tags: ["Edit", "Sign"],
    meta: "Saves as a new PDF",
    seoTitle: "Edit and sign PDF online",
    seoDescription: "Add text, highlights, drawings and your signature to any PDF. Free and private: your file never leaves your device.",
    keywords: ["sign pdf", "annotate", "fill pdf", "highlight", "signature", "add text"],
    how: [
      ["Open a PDF", "Drop it in or choose it from your device."],
      ["Add your changes", "Place text, highlights, drawings or a signature."],
      ["Save", "Download a new PDF with your changes."],
    ],
  },
  {
    slug: "json-formatter",
    name: "JSON Formatter",
    category: "developer",
    icon: "code",
    description: "Format, validate and minify JSON.",
    tags: ["Format", "Validate"],
    meta: "Handles large files",
    seoTitle: "JSON formatter and validator",
    seoDescription: "Beautify, validate and minify JSON instantly. Errors point to the exact line. Runs locally in your browser.",
    keywords: ["json beautify", "json validator", "minify json", "pretty print"],
    how: [
      ["Paste JSON", "Or open a .json file."],
      ["Read the result", "Errors point to the exact line and column."],
      ["Copy or save", "Use the formatted or minified output anywhere."],
    ],
  },
  {
    slug: "password-generator",
    name: "Password Generator",
    category: "utilities",
    icon: "key",
    description: "Strong random passwords, made on your device.",
    tags: ["Security"],
    meta: "Never stored or sent",
    seoTitle: "Strong password generator",
    seoDescription: "Generate strong, random passwords with your browser's secure random generator. Nothing is stored or sent.",
    keywords: ["random password", "secure password", "passphrase"],
    how: [
      ["Set the length", "Longer is stronger. 16 or more is a good start."],
      ["Choose characters", "Turn on symbols for the strongest result."],
      ["Copy", "Paste it into your password manager."],
    ],
  },
  {
    slug: "pdf-compressor",
    name: "PDF Compressor",
    category: "pdf",
    icon: "maximize1",
    description: "Make PDFs small enough to send.",
    tags: ["Compress", "PDF"],
    meta: "Three compression levels",
    seoTitle: "Compress PDF online",
    seoDescription: "Reduce PDF file size for email and uploads. Choose your quality level. Free, and your files never leave your device.",
    keywords: ["reduce pdf size", "shrink pdf", "compress pdf"],
    how: [
      ["Add PDFs", "Drop them in or choose them from your device."],
      ["Pick a level", "Light keeps everything; Strong makes the smallest file."],
      ["Download", "Save one file or all of them at once."],
    ],
  },
  {
    slug: "diff-checker",
    name: "Diff Checker",
    category: "developer",
    icon: "document-copy",
    description: "Compare two texts and see what changed.",
    tags: ["Compare", "Text"],
    meta: "Line and word level",
    seoTitle: "Diff checker: compare two texts",
    seoDescription: "Compare two texts or files side by side. See added, removed and changed lines with word-level highlights. Private, runs in your browser.",
    keywords: ["diff checker", "text compare", "compare two files", "diff online", "find differences"],
    how: [
      ["Add both versions", "Paste the original and the changed text, or drop two files."],
      ["See what changed", "Removed lines are red, added lines are green, and changed words are highlighted."],
      ["Copy the diff", "Copy or download it as a standard .diff file."],
    ],
  },
  {
    slug: "regex-tester",
    name: "Regex Tester",
    category: "developer",
    icon: "hashtag",
    description: "Test patterns with live highlights.",
    tags: ["Test", "Debug"],
    meta: "JavaScript flavour",
    seoTitle: "Regex tester",
    seoDescription: "Test JavaScript regular expressions with live match highlighting, capture groups and replace preview.",
    keywords: ["regular expression", "regexp", "regex online", "pattern"],
    how: [
      ["Write a pattern", "Type it between the slashes and pick your flags."],
      ["Add test text", "Matches highlight as you type."],
      ["Check the groups", "Every match and capture group is listed."],
    ],
  },
  {
    slug: "jwt-decoder",
    name: "JWT Decoder",
    category: "developer",
    icon: "key",
    description: "Decode tokens and check their signature.",
    tags: ["Decode", "Verify"],
    meta: "Tokens never leave your device",
    seoTitle: "JWT decoder and verifier",
    seoDescription: "Decode JSON Web Tokens to read the header, payload and claims, see when they expire, and verify HS, RS, PS, ES and EdDSA signatures. Private, runs in your browser.",
    keywords: ["jwt decoder", "decode jwt", "jwt verify", "json web token", "jwt parser"],
    how: [
      ["Paste a token", "The header, payload and claims appear right away."],
      ["Check the dates", "See when it was issued and when it expires, in your time zone."],
      ["Verify it", "Add the secret or public key to check the signature."],
    ],
  },
  {
    slug: "image-compressor",
    name: "Image Compressor",
    category: "images",
    icon: "maximize1",
    description: "Shrink photos without visible loss.",
    tags: ["Compress", "Batch"],
    meta: "JPG, PNG, WebP, HEIC",
    seoTitle: "Compress images online",
    seoDescription: "Reduce image file size without visible quality loss. Batch compress JPG, PNG, WebP and HEIC privately in your browser.",
    keywords: ["reduce image size", "compress jpg", "compress png", "optimize photo"],
    how: [
      ["Add your images", "Drop them in or choose them. Add as many as you like."],
      ["Pick the quality", "Results update live as you change settings."],
      ["Download", "Save one image or all of them as a ZIP."],
    ],
  },
  {
    slug: "pdf-page-reorder",
    name: "PDF Page Reorder",
    category: "pdf",
    icon: "sort",
    description: "Reorder, rotate or remove pages.",
    tags: ["Reorder", "Pages"],
    meta: "Drag and drop pages",
    seoTitle: "Reorder PDF pages",
    seoDescription: "Drag PDF pages into a new order, rotate or delete them, and save a new file. Free and private.",
    keywords: ["rearrange pdf", "rotate pdf pages", "delete pdf pages", "organize pdf"],
    how: [
      ["Open a PDF", "Every page appears as a card."],
      ["Arrange", "Drag pages, rotate them or remove the ones you don't need."],
      ["Save", "Download the new PDF."],
    ],
  },
  {
    slug: "color-palette-generator",
    name: "Color Palette Generator",
    category: "utilities",
    icon: "brush",
    description: "Make colour palettes that work together.",
    tags: ["Design", "Colour"],
    meta: "Readable text on every colour",
    seoTitle: "Color palette generator",
    seoDescription: "Generate harmonious colour palettes from any base colour. Lock the ones you like, check text contrast, and export CSS, SCSS, Tailwind, JSON or PNG.",
    keywords: ["color palette generator", "colour palette", "color scheme", "palette from color", "tailwind colors"],
    how: [
      ["Pick a style", "Choose a harmony and a base colour, or press Space for a random palette."],
      ["Lock your favourites", "Locked colours stay while you generate the rest."],
      ["Export", "Copy CSS, SCSS, Tailwind or JSON, or download a PNG."],
    ],
  },
  {
    slug: "image-converter",
    name: "Image Converter",
    category: "images",
    icon: "arrow-swap-horizontal",
    description: "Switch image formats in one batch.",
    tags: ["Convert", "Batch"],
    meta: "JPG, PNG, WebP and HEIC",
    seoTitle: "Convert images to JPG, PNG or WebP",
    seoDescription: "Convert HEIC, PNG, JPG, WebP, GIF and more to JPG, PNG or WebP in one batch. Private and free.",
    keywords: ["heic to jpg", "png to jpg", "webp to png", "jpg to webp"],
    how: [
      ["Add your images", "HEIC from iPhone works too."],
      ["Choose a format", "JPG for photos, PNG for transparency, WebP for the web."],
      ["Download", "Save one image or all of them as a ZIP."],
    ],
  },
  {
    slug: "png-to-webp",
    name: "PNG to WebP",
    category: "images",
    icon: "refresh2",
    description: "Turn PNGs into much smaller WebP files.",
    tags: ["Convert", "Web"],
    meta: "Keeps transparency",
    seoTitle: "Convert PNG to WebP",
    seoDescription: "Convert PNG images to WebP in one batch. Smaller files, transparency kept, nothing uploaded. Free and private.",
    keywords: ["png to webp", "convert png to webp", "png webp converter", "compress png for web"],
    how: [
      ["Add your PNGs", "One image or a whole folder of them."],
      ["Pick a quality", "Lower makes smaller files. 85% looks the same to most eyes."],
      ["Download", "Save one WebP or all of them as a ZIP."],
    ],
  },
  {
    slug: "images-to-pdf",
    name: "Images to PDF",
    category: "images",
    icon: "document-upload",
    description: "Turn photos into a single PDF.",
    tags: ["Images", "PDF"],
    meta: "One image per page",
    seoTitle: "Convert images to PDF",
    seoDescription: "Combine JPG, PNG, WebP and HEIC images into one PDF, one image per page. Choose page size and margins.",
    keywords: ["jpg to pdf", "photos to pdf", "png to pdf", "scan to pdf"],
    how: [
      ["Add images", "Receipts, scans or photos, in any order."],
      ["Arrange", "Drag them into order and choose page size and margins."],
      ["Create PDF", "Download one PDF with an image on each page."],
    ],
  },
  {
    slug: "mock-data-generator",
    name: "Mock Data Generator",
    category: "developer",
    icon: "category",
    description: "Realistic fake data for tests and demos.",
    tags: ["Generate", "Test data"],
    meta: "JSON, CSV, SQL, NDJSON",
    seoTitle: "Mock data generator",
    seoDescription: "Generate realistic fake data with names, emails, addresses, dates and more. Up to 10,000 rows as JSON, CSV, SQL inserts or NDJSON. Free and private.",
    keywords: ["mock data generator", "fake data", "test data generator", "dummy data", "sample json", "fake csv"],
    how: [
      ["Choose your fields", "Start from a template, or add fields and pick a type for each."],
      ["Set rows and format", "Up to 10,000 rows as JSON, CSV, SQL or NDJSON."],
      ["Download", "Copy it or save the file. Shuffle for a new set."],
    ],
  },
  {
    slug: "split-pdf",
    name: "Split PDF",
    category: "pdf",
    icon: "scissor",
    description: "Pull out pages or split by range.",
    tags: ["Split", "Extract"],
    meta: "Ranges or every page",
    seoTitle: "Split PDF online",
    seoDescription: "Split a PDF into several files or extract the pages you need. Click to split or type page ranges.",
    keywords: ["extract pdf pages", "separate pdf", "split pdf pages"],
    how: [
      ["Open a PDF", "Every page appears as a card."],
      ["Choose where to split", "Click between pages, or type ranges like 1-3, 5."],
      ["Download", "Get each part as its own PDF, in one ZIP."],
    ],
  },
  {
    slug: "image-optimizer",
    name: "Image Optimizer",
    category: "images",
    icon: "magic-star",
    description: "Improve light, colour and sharpness in one click.",
    tags: ["Quality", "Enhance"],
    meta: "Auto, portrait or document",
    seoTitle: "Enhance photo quality online",
    seoDescription: "Automatically improve brightness, colour and sharpness of your photos and scans. Private and free.",
    keywords: ["enhance photo", "improve image quality", "sharpen image", "auto fix"],
    how: [
      ["Add your images", "Photos, portraits or scanned documents."],
      ["Pick a style", "Fine-tune sharpness and noise if you like."],
      ["Download", "Compare before and after, then save."],
    ],
  },
  {
    slug: "merge-pdf",
    name: "Merge PDF",
    category: "pdf",
    icon: "document-copy",
    description: "Combine PDFs and set their order.",
    tags: ["Merge", "Reorder"],
    meta: "As many files as you like",
    seoTitle: "Merge PDF files",
    seoDescription: "Combine several PDF files into one and arrange their order by dragging. Free and private.",
    keywords: ["combine pdf", "join pdf", "merge pdf files"],
    how: [
      ["Add PDFs", "Drop them in or choose them from your device."],
      ["Set the order", "Drag the files into the order you want."],
      ["Merge", "Download one combined PDF."],
    ],
  },
  {
    slug: "unlock-pdf",
    name: "Unlock PDF",
    category: "pdf",
    icon: "unlock",
    description: "Remove a password you already know.",
    tags: ["Security", "Password"],
    meta: "Password stays on device",
    seoTitle: "Remove PDF password",
    seoDescription: "Remove the password and restrictions from a PDF when you know the password. Everything happens on your device.",
    keywords: ["unlock pdf", "decrypt pdf", "remove pdf restrictions"],
    how: [
      ["Add the PDF", "Locked files are detected automatically."],
      ["Enter the password", "The one you use to open the file."],
      ["Download", "Save a copy that opens without a password."],
    ],
  },
  {
    slug: "lorem-ipsum-generator",
    name: "Lorem Ipsum Generator",
    category: "utilities",
    icon: "text",
    description: "Placeholder text for designs and layouts.",
    tags: ["Text", "Design"],
    meta: "Plain text or HTML",
    seoTitle: "Lorem ipsum generator",
    seoDescription: "Generate lorem ipsum placeholder text by paragraphs, sentences, words or list items. Copy as plain text or HTML. Free, fast and private.",
    keywords: ["lorem ipsum generator", "placeholder text", "dummy text", "filler text", "lorem ipsum html"],
    how: [
      ["Choose what you need", "Paragraphs, sentences, words or a list."],
      ["Set the amount", "Exact counts, with short, medium or long paragraphs."],
      ["Copy it", "As plain text or with HTML tags."],
    ],
  },
  {
    slug: "qr-code-generator",
    name: "QR Code Generator",
    category: "utilities",
    icon: "scan-barcode",
    description: "QR codes for links, text and Wi-Fi.",
    tags: ["QR code", "Generate"],
    meta: "PNG and SVG export",
    seoTitle: "Free QR code generator",
    seoDescription: "Create QR codes for links, text, Wi-Fi, email and phone numbers. Download as PNG or SVG. No sign-up.",
    keywords: ["qr code maker", "wifi qr code", "qr generator"],
    how: [
      ["Add your content", "A link, text, Wi-Fi details, email or phone number."],
      ["Style it", "Pick colours and how much damage it can survive."],
      ["Download", "PNG for print and sharing, SVG for design."],
    ],
  },
  {
    slug: "image-resizer",
    name: "Image Resizer",
    category: "images",
    icon: "maximize4",
    description: "Resize by pixels or percentage.",
    tags: ["Resize", "Batch"],
    meta: "Keeps aspect ratio",
    seoTitle: "Resize images online",
    seoDescription: "Resize photos by percentage, exact pixels or longest side, in batches. High quality and private.",
    keywords: ["resize photo", "change image size", "scale image", "reduce dimensions"],
    how: [
      ["Add your images", "Resize one or a whole batch."],
      ["Set the size", "Percentage, exact pixels or longest side."],
      ["Download", "Save one image or all of them as a ZIP."],
    ],
  },
];

export const toolBySlug = (slug: string) => TOOLS.find((t) => t.slug === slug);

export function relatedTools(slug: string, n = 4): Tool[] {
  const t = toolBySlug(slug);
  if (!t) return [];
  const same = TOOLS.filter((x) => x.category === t.category && x.slug !== slug);
  const rest = TOOLS.filter((x) => x.category !== t.category);
  return [...same, ...rest].slice(0, n);
}

/** Which tools can open a given file. */
export function toolsForFile(file: File): string[] {
  const n = file.name.toLowerCase();
  if (file.type === "application/pdf" || n.endsWith(".pdf"))
    return ["pdf-editor", "pdf-compressor", "merge-pdf", "split-pdf", "pdf-page-reorder", "unlock-pdf"];
  if (file.type.startsWith("image/") || /\.(heic|heif|jpe?g|png|webp|gif|bmp|avif|svg)$/.test(n))
    return [
      ...(file.type === "image/png" || n.endsWith(".png") ? ["png-to-webp"] : []),
      "image-compressor", "photo-editor", "image-converter", "image-resizer", "image-optimizer", "images-to-pdf",
    ];
  if (file.type === "application/json" || n.endsWith(".json")) return ["json-formatter", "diff-checker"];
  if (file.type.startsWith("text/") || /\.(txt|md|csv|log|ya?ml|xml|ini)$/.test(n)) return ["diff-checker"];
  return [];
}
