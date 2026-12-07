"use client";
import { useDeferredValue, useMemo, useState, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { Group, PrimaryButton, Privacy, SecondaryButton, Seg, Summary, Toggle } from "@/components/ui";
import { Workbench, useWorkbench } from "@/components/tool/Workbench";
import { formatBytes } from "@/lib/format";
import { copyText, downloadBlob } from "@/lib/download";
import { addRecent } from "@/lib/store";
import { toast } from "@/lib/toast";

const SAMPLE = `{"name":"Pebble","version":"2.4.0","offline":true,"tools":16,"categories":["images","pdf","developer","utilities"],"limits":{"maxFileMB":200,"batch":50},"author":null}`;

type Result = { ok: true; out: string; values: number; depth: number } | { ok: false; message: string; line?: number; col?: number };

const sortKeys = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(sortKeys) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, sortKeys((v as Record<string, unknown>)[k])])) : v;

function stats(v: unknown, d = 1): { values: number; depth: number } {
  if (v && typeof v === "object") {
    let values = 0;
    let depth = d;
    for (const x of Object.values(v as object)) {
      const s = stats(x, d + 1);
      values += 1 + s.values;
      depth = Math.max(depth, s.depth);
    }
    return { values, depth };
  }
  return { values: 0, depth: d - 1 };
}

function lineCol(src: string, pos: number): [number, number] {
  const before = src.slice(0, pos).split("\n");
  return [before.length, before[before.length - 1].length + 1];
}

/** Finds where JSON first breaks, for browsers whose error messages don't say. */
function findErrorPos(s: string): number {
  let i = 0;
  const ws = () => {
    while (i < s.length && " \t\n\r".includes(s[i])) i++;
  };
  const fail = (): never => {
    throw i;
  };
  const str = () => {
    i++;
    while (i < s.length && s[i] !== '"') {
      if (s[i] === "\\") i++;
      else if (s.charCodeAt(i) < 32) fail();
      i++;
    }
    if (i >= s.length) fail();
    i++;
  };
  const val = (): void => {
    ws();
    const c = s[i];
    if (c === "{") {
      i++;
      ws();
      if (s[i] === "}") return void i++;
      for (;;) {
        ws();
        if (s[i] !== '"') fail();
        str();
        ws();
        if (s[i] !== ":") fail();
        i++;
        val();
        ws();
        if (s[i] === ",") i++;
        else if (s[i] === "}") return void i++;
        else fail();
      }
    }
    if (c === "[") {
      i++;
      ws();
      if (s[i] === "]") return void i++;
      for (;;) {
        val();
        ws();
        if (s[i] === ",") i++;
        else if (s[i] === "]") return void i++;
        else fail();
      }
    }
    if (c === '"') return str();
    const m = /^(-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?|true|false|null)/.exec(s.slice(i, i + 400));
    if (!m) fail();
    i += m![0].length;
  };
  try {
    val();
    ws();
    return i < s.length ? i : -1;
  } catch (pos) {
    return pos as number;
  }
}

function format(src: string, view: string, indent: string, sort: boolean): Result {
  try {
    let v = JSON.parse(src);
    if (sort) v = sortKeys(v);
    const ind = view === "minified" ? 0 : indent === "tab" ? "\t" : Number(indent);
    const s = stats(v);
    return { ok: true, out: JSON.stringify(v, null, ind), ...s };
  } catch (e) {
    const msg = String((e as Error).message);
    let line: number | undefined;
    let col: number | undefined;
    const lc = msg.match(/line (\d+) column (\d+)/i);
    const pos = msg.match(/position (\d+)/i);
    if (lc) [line, col] = [Number(lc[1]), Number(lc[2])];
    else if (pos) [line, col] = lineCol(src, Number(pos[1]));
    else {
      const at = findErrorPos(src);
      if (at >= 0) [line, col] = lineCol(src, at);
    }
    const clean = msg
      .replace(/^JSON\.parse: /, "")
      .replace(/ in JSON at position \d+.*$/, "")
      .replace(/ at line \d+ column \d+ of the JSON data$/, "")
      .replace(/^JSON Parse error: /, "")
      .replace(/, "[\s\S]*" is not valid JSON$/, "")
      .replace(/^(Unexpected token '.'), \.\.\.[\s\S]*$/, "$1");
    return { ok: false, message: clean.charAt(0).toUpperCase() + clean.slice(1), line, col };
  }
}

/** Light syntax colouring. Skipped for very large output to keep typing smooth. */
function highlight(json: string): ReactNode {
  if (json.length > 200_000) return json;
  const parts: ReactNode[] = [];
  const re = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false)\b|\bnull\b|-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(json))) {
    if (m.index > last) parts.push(json.slice(last, m.index));
    if (m[1]) {
      parts.push(
        <span key={k++} className={m[2] ? "k" : "s"}>
          {m[1]}
        </span>,
      );
      if (m[2]) parts.push(m[2]);
    } else if (m[3]) parts.push(<span key={k++} className="b">{m[0]}</span>);
    else if (m[0] === "null") parts.push(<span key={k++} className="z">null</span>);
    else parts.push(<span key={k++} className="n">{m[0]}</span>);
    last = re.lastIndex;
  }
  parts.push(json.slice(last));
  return parts;
}

export default function JsonFormatter() {
  const [src, setSrc] = useState(SAMPLE);
  const [name, setName] = useState("formatted.json");
  const [view, setView] = useState<"pretty" | "minified">("pretty");
  const [indent, setIndent] = useState("2");
  const [sort, setSort] = useState(false);
  const deferred = useDeferredValue(src);
  const r = useMemo(() => (deferred.trim() ? format(deferred, view, indent, sort) : null), [deferred, view, indent, sort]);
  const out = r?.ok ? r.out : "";

  const errorLine = r && !r.ok && r.line ? deferred.split("\n")[r.line - 1] : undefined;

  return (
    <Workbench
      accept=".json,application/json,text/plain,.txt"
      multiple={false}
      kindLabel="JSON files"
      onFiles={async (files) => {
        const f = files[0];
        if (f.size > 50 * 1024 * 1024) return toast("That file is over 50 MB. Try a smaller file.", "error");
        setSrc(await f.text());
        setName(f.name.replace(/(\.json)?$/i, ".json"));
        addRecent([f.name], "json-formatter");
      }}
      onReset={() => {
        setView("pretty");
        setIndent("2");
        setSort(false);
      }}
      work={
        <>
          <div className="tx">
            <div className="pane">
              <div className="ph2">
                Input
                <span className="sp" />
                <button className="btn sm ghost" onClick={() => setSrc(SAMPLE)}>
                  Sample
                </button>
                <OpenBtn />
                <button className="btn sm ghost" onClick={() => setSrc("")} disabled={!src}>
                  Clear
                </button>
              </div>
              <textarea className="ta" value={src} onChange={(e) => setSrc(e.target.value)} spellCheck={false} aria-label="JSON input" placeholder="Paste JSON here" />
            </div>
            <div className="pane">
              <div className="ph2">
                Output
                <span className="sp" />
                <button className="btn sm ghost" disabled={!out} onClick={() => copyText(out, "Output copied")}>
                  <Icon name="copy" />
                  Copy
                </button>
              </div>
              {!r ? (
                <div className="err soft">Paste JSON on the left to see it formatted here.</div>
              ) : r.ok ? (
                <pre className="code" tabIndex={0} aria-label="Formatted JSON">
                  {highlight(out)}
                </pre>
              ) : (
                <div className="err" role="alert">
                  <b>Can’t read this JSON{r.line ? ` (line ${r.line}, column ${r.col})` : ""}.</b>
                  <br />
                  {r.message}. Check for a missing comma, quote or bracket.
                  {errorLine != null && (
                    <pre style={{ margin: "10px 0 0", font: "500 12.5px/1.6 var(--mono)", whiteSpace: "pre", overflow: "auto", color: "var(--ink2)" }}>
                      {errorLine.slice(Math.max(0, (r.col ?? 1) - 40), (r.col ?? 1) + 40)}
                      {"\n"}
                      {" ".repeat(Math.min(39, (r.col ?? 1) - 1))}^
                    </pre>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="stat">
            {!r ? (
              <span className="pill n">Waiting for input</span>
            ) : r.ok ? (
              <>
                <span className="pill">
                  <Icon name="tick-circle" />
                  Valid JSON
                </span>
                <span>{r.values.toLocaleString()} values</span>
                <span>{r.depth} levels deep</span>
                <span>
                  {formatBytes(new Blob([deferred]).size)} → {formatBytes(new Blob([out]).size)}
                </span>
              </>
            ) : (
              <span className="pill w">
                <Icon name="danger" />
                Invalid JSON
              </span>
            )}
          </div>
        </>
      }
      settings={
        <>
          <Group label="Output">
            <Seg label="Output" options={[{ value: "pretty", label: "Pretty" }, { value: "minified", label: "Minified" }]} value={view} onChange={setView} />
          </Group>
          {view === "pretty" && (
            <Group label="Indent">
              <Seg label="Indent" options={[{ value: "2", label: "2 spaces" }, { value: "4", label: "4 spaces" }, { value: "tab", label: "Tab" }]} value={indent} onChange={setIndent} />
            </Group>
          )}
          <div className="grp">
            <Toggle label="Sort keys A to Z" hint="Makes objects easier to compare." checked={sort} onChange={setSort} />
          </div>
        </>
      }
      action={
        <>
          <Summary rows={[["Status", r ? (r.ok ? "Valid" : "Fix the error first") : "No input"]]} />
          <PrimaryButton icon="copy" onClick={() => copyText(out, "Output copied")} disabled={!out}>
            Copy output
          </PrimaryButton>
          <SecondaryButton icon="document-download" disabled={!out} onClick={() => downloadBlob(new Blob([out], { type: "application/json" }), name)}>
            Download .json
          </SecondaryButton>
          <Privacy text="Runs in your browser" />
        </>
      }
    />
  );
}

function OpenBtn() {
  const { pick } = useWorkbench();
  return (
    <button className="btn sm ghost" onClick={pick}>
      <Icon name="folder-open" />
      Open
    </button>
  );
}
