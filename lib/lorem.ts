/** Placeholder text for the Lorem Ipsum Generator. Seeded so the first render is stable. */

const WORDS = (
  "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua " +
  "enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in " +
  "reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui " +
  "officia deserunt mollit anim id est laborum curabitur pretium tincidunt lacus nulla gravida orci a odio nullam varius turpis " +
  "egestas pellentesque habitant morbi tristique senectus netus malesuada fames ac integer nec massa vitae justo aliquet porta " +
  "maecenas feugiat mauris vel sapien faucibus lobortis donec fermentum sagittis augue praesent ornare viverra suscipit nunc " +
  "ultricies posuere cubilia curae aenean imperdiet etiam ultrices nisl sodales accumsan vivamus elementum semper eleifend " +
  "tellus phasellus viverra quam mattis rhoncus vestibulum ante primis faucibus orci luctus scelerisque purus lectus mi"
).split(" ");

export const CLASSIC = "Lorem ipsum dolor sit amet, consectetur adipiscing elit.";
const CLASSIC_WORDS = CLASSIC.replace(/[.,]/g, "").split(" ");

export type Unit = "paragraphs" | "sentences" | "words" | "list";
export type Length = "short" | "medium" | "long";
export const LIMITS: Record<Unit, number> = { paragraphs: 50, sentences: 500, words: 5000, list: 100 };

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Returns the blocks (paragraphs or list items) of plain text. */
export function lorem(unit: Unit, count: number, opts: { classic: boolean; length: Length; seed: number }): string[] {
  const r = rng(opts.seed);
  const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
  let prev = "";
  const word = () => {
    let w = WORDS[Math.floor(r() * WORDS.length)];
    if (w === prev) w = WORDS[(WORDS.indexOf(w) + 1) % WORDS.length];
    prev = w;
    return w;
  };
  const words = (n: number) => Array.from({ length: n }, word);
  const sentence = (n = int(6, 15)) => {
    const ws = words(n);
    // An occasional comma in longer sentences reads more naturally.
    if (n > 8 && r() < 0.6) ws[int(3, n - 4)] += ",";
    return cap(ws.join(" ")) + ".";
  };
  const n = Math.max(1, Math.min(LIMITS[unit], Math.floor(count)));

  if (unit === "words") {
    const ws = opts.classic ? [...CLASSIC_WORDS.slice(0, n), ...words(Math.max(0, n - CLASSIC_WORDS.length))] : words(n);
    return [cap(ws.join(" ")) + "."];
  }
  if (unit === "sentences") {
    const s = Array.from({ length: n }, (_, i) => (i === 0 && opts.classic ? CLASSIC : sentence()));
    return [s.join(" ")];
  }
  if (unit === "list") return Array.from({ length: n }, (_, i) => (i === 0 && opts.classic ? "Lorem ipsum dolor sit amet" : cap(words(int(2, 7)).join(" "))));
  const [lo, hi] = opts.length === "short" ? [2, 3] : opts.length === "medium" ? [4, 6] : [7, 10];
  return Array.from({ length: n }, (_, i) => {
    const s = Array.from({ length: int(lo, hi) }, sentence);
    if (i === 0 && opts.classic) s[0] = CLASSIC;
    return s.join(" ");
  });
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function render(blocks: string[], unit: Unit, html: boolean): string {
  if (unit === "list") return html ? `<ul>\n${blocks.map((b) => `  <li>${esc(b)}</li>`).join("\n")}\n</ul>\n` : blocks.map((b) => `• ${b}`).join("\n") + "\n";
  return html ? blocks.map((b) => `<p>${esc(b)}</p>`).join("\n\n") + "\n" : blocks.join("\n\n") + "\n";
}

export const countWords = (blocks: string[]) => blocks.reduce((s, b) => s + (b.trim() ? b.trim().split(/\s+/).length : 0), 0);
