/** Line and word diffs (Myers), shared by the Diff Checker. Pure functions, no DOM. */

export type Op = { t: "eq" | "del" | "add"; a: number; b: number; n: number };

/**
 * Myers' O((N+M)·D) diff over two arrays of comparable keys.
 * Returns runs of equal, deleted (from a) and added (from b) items, in order.
 * If the inputs differ in more than `maxD` places, the middle is reported as one replace,
 * so a huge unrelated paste can't freeze the page.
 */
export function myers(a: readonly string[], b: readonly string[], maxD = 2000): Op[] {
  // Common prefix and suffix are cheap to strip and usually most of the text.
  let pre = 0;
  while (pre < a.length && pre < b.length && a[pre] === b[pre]) pre++;
  let suf = 0;
  while (suf < a.length - pre && suf < b.length - pre && a[a.length - 1 - suf] === b[b.length - 1 - suf]) suf++;
  const A = a.slice(pre, a.length - suf);
  const B = b.slice(pre, b.length - suf);
  const N = A.length;
  const M = B.length;
  const mid: Op[] = [];

  if (N === 0 || M === 0) {
    if (N) mid.push({ t: "del", a: pre, b: pre, n: N });
    if (M) mid.push({ t: "add", a: pre + N, b: pre, n: M });
  } else {
    const max = N + M;
    const off = max + 1;
    const v = new Int32Array(2 * max + 3);
    // Only the band k = -d..d matters at step d, so each snapshot stays small.
    const trace: Int32Array[] = [];
    let found = false;
    const limit = Math.min(max, maxD);
    for (let d = 0; d <= limit && !found; d++) {
      trace.push(v.slice(off - d - 1, off + d + 2));
      for (let k = -d; k <= d; k += 2) {
        let x = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? v[off + k + 1] : v[off + k - 1] + 1;
        let y = x - k;
        while (x < N && y < M && A[x] === B[y]) {
          x++;
          y++;
        }
        v[off + k] = x;
        if (x >= N && y >= M) {
          found = true;
          break;
        }
      }
    }
    if (!found) {
      mid.push({ t: "del", a: pre, b: pre, n: N }, { t: "add", a: pre + N, b: pre, n: M });
    } else {
      // Walk the trace backwards to recover the edit script.
      const steps: ("eq" | "del" | "add")[] = [];
      let x = N;
      let y = M;
      for (let d = trace.length - 1; d >= 0; d--) {
        const tv = trace[d];
        const k = x - y;
        const at = (kk: number) => tv[kk + d + 1];
        const prevK = k === -d || (k !== d && at(k - 1) < at(k + 1)) ? k + 1 : k - 1;
        const px = at(prevK);
        const py = px - prevK;
        while (x > px && y > py) {
          steps.push("eq");
          x--;
          y--;
        }
        if (d > 0) steps.push(x === px ? "add" : "del");
        x = px;
        y = py;
      }
      steps.reverse();
      let ia = pre;
      let ib = pre;
      for (const s of steps) {
        const last = mid[mid.length - 1];
        if (last && last.t === s) last.n++;
        else mid.push({ t: s, a: ia, b: ib, n: 1 });
        if (s !== "add") ia++;
        if (s !== "del") ib++;
      }
    }
  }
  const out: Op[] = [];
  if (pre) out.push({ t: "eq", a: 0, b: 0, n: pre });
  out.push(...mid);
  if (suf) out.push({ t: "eq", a: a.length - suf, b: b.length - suf, n: suf });
  return out;
}

export const splitLines = (s: string): string[] => {
  if (s === "") return [];
  const lines = s.split(/\r\n|\r|\n/);
  if (lines.length > 1 && lines[lines.length - 1] === "") lines.pop();
  return lines;
};

export type Opts = { ignoreWs: boolean; ignoreCase: boolean };
export const keyOf = (s: string, o: Opts) => {
  let k = o.ignoreWs ? s.replace(/\s+/g, " ").trim() : s;
  if (o.ignoreCase) k = k.toLowerCase();
  return k;
};

/** One display row. Unified rows use only one side; split rows pair a removed line with an added one. */
export type Row =
  | { kind: "eq"; l: number; r: number }
  | { kind: "chg"; l: number | null; r: number | null }
  | { kind: "gap"; id: number; from: number; count: number };

/** Pairs each run of removed lines with the added lines right after it, for side-by-side view. */
export function rowsOf(ops: Op[]): Row[] {
  const rows: Row[] = [];
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    if (op.t === "eq") {
      for (let j = 0; j < op.n; j++) rows.push({ kind: "eq", l: op.a + j, r: op.b + j });
    } else if (op.t === "del") {
      const next = ops[i + 1]?.t === "add" ? ops[++i] : null;
      const n = Math.max(op.n, next?.n ?? 0);
      for (let j = 0; j < n; j++) rows.push({ kind: "chg", l: j < op.n ? op.a + j : null, r: next && j < next.n ? next.b + j : null });
    } else {
      for (let j = 0; j < op.n; j++) rows.push({ kind: "chg", l: null, r: op.b + j });
    }
  }
  return rows;
}

/** Folds long runs of unchanged rows into gaps, keeping `ctx` lines around each change. */
export function fold(rows: Row[], ctx: number, open: ReadonlySet<number>): Row[] {
  const out: Row[] = [];
  let i = 0;
  while (i < rows.length) {
    if (rows[i].kind !== "eq") {
      out.push(rows[i++]);
      continue;
    }
    let j = i;
    while (j < rows.length && rows[j].kind === "eq") j++;
    const head = i === 0 ? 0 : ctx;
    const tail = j === rows.length ? 0 : ctx;
    const hidden = j - i - head - tail;
    const first = rows[i] as Extract<Row, { kind: "eq" }>;
    if (hidden > 1 && !open.has(first.l)) {
      out.push(...rows.slice(i, i + head));
      out.push({ kind: "gap", id: first.l, from: first.l + head, count: hidden });
      out.push(...rows.slice(j - tail, j));
    } else out.push(...rows.slice(i, j));
    i = j;
  }
  return out;
}

/** Splits a line into words, spaces and punctuation, for highlighting what changed inside it. */
export const tokens = (s: string) => s.match(/\w+|\s+|[^\w\s]/g) ?? [];

/** Marks which tokens of `a` and `b` differ. Long lines skip word detail. */
export function wordDiff(a: string, b: string, o: Opts): { a: [string, boolean][]; b: [string, boolean][] } | null {
  if (a.length + b.length > 4000) return null;
  const ta = tokens(a);
  const tb = tokens(b);
  const ops = myers(ta.map((t) => keyOf(t, o)), tb.map((t) => keyOf(t, o)), 400);
  const ra: [string, boolean][] = [];
  const rb: [string, boolean][] = [];
  for (const op of ops) {
    if (op.t !== "add") for (let j = 0; j < op.n; j++) ra.push([ta[op.a + j], op.t === "del"]);
    if (op.t !== "del") for (let j = 0; j < op.n; j++) rb.push([tb[op.b + j], op.t === "add"]);
  }
  return { a: ra, b: rb };
}

/** Standard unified diff text (like `diff -u`), with 3 lines of context. */
export function unified(a: string[], b: string[], ops: Op[], names = ["original", "changed"], ctx = 3): string {
  const out = [`--- ${names[0]}`, `+++ ${names[1]}`];
  type L = { c: " " | "-" | "+"; s: string; a: number; b: number };
  const lines: L[] = [];
  for (const op of ops)
    for (let j = 0; j < op.n; j++) {
      if (op.t === "eq") lines.push({ c: " ", s: a[op.a + j], a: op.a + j, b: op.b + j });
      else if (op.t === "del") lines.push({ c: "-", s: a[op.a + j], a: op.a + j, b: op.b });
      else lines.push({ c: "+", s: b[op.b + j], a: op.a, b: op.b + j });
    }
  let i = 0;
  while (i < lines.length) {
    while (i < lines.length && lines[i].c === " ") i++;
    if (i >= lines.length) break;
    const start = Math.max(0, i - ctx);
    let end = i;
    // Extend the hunk while the next change is within 2·ctx unchanged lines.
    for (;;) {
      while (end < lines.length && lines[end].c !== " ") end++;
      let k = end;
      while (k < lines.length && lines[k].c === " " && k - end < 2 * ctx) k++;
      if (k < lines.length && lines[k].c !== " " && k - end <= 2 * ctx) end = k;
      else break;
    }
    const stop = Math.min(lines.length, end + ctx);
    const h = lines.slice(start, stop);
    const aLen = h.filter((l) => l.c !== "+").length;
    const bLen = h.filter((l) => l.c !== "-").length;
    const aStart = aLen ? h.find((l) => l.c !== "+")!.a + 1 : h[0].a;
    const bStart = bLen ? h.find((l) => l.c !== "-")!.b + 1 : h[0].b;
    out.push(`@@ -${aStart},${aLen} +${bStart},${bLen} @@`);
    for (const l of h) out.push(l.c + l.s);
    i = stop;
  }
  return out.join("\n") + "\n";
}
