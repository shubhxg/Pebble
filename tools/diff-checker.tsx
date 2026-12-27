"use client";
import { Fragment, useDeferredValue, useMemo, useState, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { Group, PrimaryButton, Privacy, SecondaryButton, Seg, Summary, Toggle } from "@/components/ui";
import { Workbench } from "@/components/tool/Workbench";
import { copyText, downloadBlob } from "@/lib/download";
import { fold, keyOf, myers, rowsOf, splitLines, unified, wordDiff, type Opts, type Row } from "@/lib/diff";
import { addRecent } from "@/lib/store";
import { toast } from "@/lib/toast";
import "@/styles/diff-checker.css";

const SAMPLE_A = `Pebble release notes
Version 2.3

- Faster PDF merging
- Image converter supports HEIC
- Fixed a crash when opening large files
- Dark mode follows your system`;

const SAMPLE_B = `Pebble release notes
Version 2.4

- Faster PDF merging and splitting
- Image converter supports HEIC and AVIF
- Dark mode follows your system
- New: Diff Checker`;

type View = "split" | "unified";

function Words({ parts, mark }: { parts: [string, boolean][]; mark: "del" | "add" }) {
  return (
    <>
      {parts.map(([t, changed], i) =>
        changed ? (
          <mark key={i} className={mark}>
            {t}
          </mark>
        ) : (
          <Fragment key={i}>{t}</Fragment>
        ),
      )}
    </>
  );
}

export default function DiffChecker() {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [view, setView] = useState<View>("split");
  const [ignoreWs, setIgnoreWs] = useState(false);
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [collapse, setCollapse] = useState(true);
  const [open, setOpen] = useState<Set<number>>(new Set());

  const da = useDeferredValue(a);
  const db = useDeferredValue(b);
  const o: Opts = useMemo(() => ({ ignoreWs, ignoreCase }), [ignoreWs, ignoreCase]);

  const d = useMemo(() => {
    if (!da && !db) return null;
    const la = splitLines(da);
    const lb = splitLines(db);
    const ops = myers(la.map((s) => keyOf(s, o)), lb.map((s) => keyOf(s, o)));
    const added = ops.filter((x) => x.t === "add").reduce((s, x) => s + x.n, 0);
    const removed = ops.filter((x) => x.t === "del").reduce((s, x) => s + x.n, 0);
    return { la, lb, ops, added, removed, rows: rowsOf(ops), same: added + removed === 0 };
  }, [da, db, o]);

  const shown = useMemo(() => (d ? (collapse ? fold(d.rows, 3, open) : d.rows) : []), [d, collapse, open]);
  const patch = useMemo(() => (d && !d.same ? unified(d.la, d.lb, d.ops) : ""), [d]);

  const load = async (files: File[]) => {
    const texts = await Promise.all(files.slice(0, 2).map((f) => (f.size > 20 * 1024 * 1024 ? Promise.reject(new Error("big")) : f.text()))).catch(() => null);
    if (!texts) return toast("That file is over 20 MB. Try a smaller file.", "error");
    if (texts.length === 2) {
      setA(texts[0]);
      setB(texts[1]);
    } else if (!a) setA(texts[0]);
    else setB(texts[0]);
    setOpen(new Set());
    addRecent(files.slice(0, 2).map((f) => f.name), "diff-checker");
  };

  const line = (side: "l" | "r", i: number | null, pair: number | null): ReactNode => {
    if (i == null || !d) return null;
    const text = side === "l" ? d.la[i] : d.lb[i];
    if (pair == null) return text;
    const w = side === "l" ? wordDiff(text, d.lb[pair], o) : wordDiff(d.la[pair], text, o);
    if (!w) return text;
    return <Words parts={side === "l" ? w.a : w.b} mark={side === "l" ? "del" : "add"} />;
  };

  const gap = (r: Extract<Row, { kind: "gap" }>) => (
    <tr key={`g${r.id}`} className="dgap">
      <td colSpan={view === "split" ? 4 : 3}>
        <button onClick={() => setOpen((s) => new Set(s).add(r.id))}>
          <Icon name="arrow-down2" />
          Show {r.count.toLocaleString()} unchanged lines
        </button>
      </td>
    </tr>
  );

  const body = () => {
    if (view === "split")
      return shown.map((r, i) => {
        if (r.kind === "gap") return gap(r);
        if (r.kind === "eq")
          return (
            <tr key={i}>
              <td className="ln">{r.l + 1}</td>
              <td className="lc">{d!.la[r.l]}</td>
              <td className="ln">{r.r + 1}</td>
              <td className="lc">{d!.lb[r.r]}</td>
            </tr>
          );
        return (
          <tr key={i}>
            <td className={r.l != null ? "ln del" : "ln dnone"}>{r.l != null ? r.l + 1 : ""}</td>
            <td className={r.l != null ? "lc del" : "lc dnone"}>{line("l", r.l, r.r)}</td>
            <td className={r.r != null ? "ln add" : "ln dnone"}>{r.r != null ? r.r + 1 : ""}</td>
            <td className={r.r != null ? "lc add" : "lc dnone"}>{line("r", r.r, r.l)}</td>
          </tr>
        );
      });
    // Unified: removed lines of a block first, then added ones.
    const out: ReactNode[] = [];
    let i = 0;
    while (i < shown.length) {
      const r = shown[i];
      if (r.kind === "gap") {
        out.push(gap(r));
        i++;
      } else if (r.kind === "eq") {
        out.push(
          <tr key={`e${i}`}>
            <td className="ln">{r.l + 1}</td>
            <td className="ln">{r.r + 1}</td>
            <td className="lc">
              <span className="dsg"> </span>
              {d!.la[r.l]}
            </td>
          </tr>,
        );
        i++;
      } else {
        const block: Extract<Row, { kind: "chg" }>[] = [];
        while (i < shown.length && shown[i].kind === "chg") block.push(shown[i++] as Extract<Row, { kind: "chg" }>);
        block.forEach((x, j) => {
          if (x.l != null)
            out.push(
              <tr key={`d${i}-${j}`}>
                <td className="ln del">{x.l + 1}</td>
                <td className="ln del" />
                <td className="lc del">
                  <span className="dsg">−</span>
                  {line("l", x.l, x.r)}
                </td>
              </tr>,
            );
        });
        block.forEach((x, j) => {
          if (x.r != null)
            out.push(
              <tr key={`a${i}-${j}`}>
                <td className="ln add" />
                <td className="ln add">{x.r + 1}</td>
                <td className="lc add">
                  <span className="dsg">+</span>
                  {line("r", x.r, x.l)}
                </td>
              </tr>,
            );
        });
      }
    }
    return out;
  };

  return (
    <Workbench
      accept=".txt,.md,.json,.csv,.js,.ts,.tsx,.jsx,.css,.html,.xml,.yml,.yaml,.py,.java,.go,.rs,.sql,.log,.ini,.env,text/*,application/json"
      multiple
      kindLabel="text files"
      onFiles={load}
      onReset={() => {
        setView("split");
        setIgnoreWs(false);
        setIgnoreCase(false);
        setCollapse(true);
        setOpen(new Set());
      }}
      work={
        <>
          <div className="tx dfin">
            {(
              [
                ["Original", a, setA],
                ["Changed", b, setB],
              ] as const
            ).map(([label, val, set]) => (
              <div className="pane" key={label}>
                <div className="ph2">
                  {label}
                  <span className="sp" />
                  <span className="dcount">{val ? `${splitLines(val).length.toLocaleString()} lines` : ""}</span>
                  <button className="btn sm ghost" onClick={() => set("")} disabled={!val}>
                    Clear
                  </button>
                </div>
                <textarea className="ta" value={val} onChange={(e) => set(e.target.value)} spellCheck={false} aria-label={`${label} text`} placeholder={`Paste the ${label.toLowerCase()} text, or drop a file`} />
              </div>
            ))}
          </div>
          <div className="dres">
            <div className="ph2">
              Differences
              <span className="sp" />
              <button
                className="btn sm ghost"
                onClick={() => {
                  setA(SAMPLE_A);
                  setB(SAMPLE_B);
                  setOpen(new Set());
                }}
              >
                Sample
              </button>
              <button
                className="btn sm ghost"
                disabled={!a && !b}
                onClick={() => {
                  setA(b);
                  setB(a);
                }}
              >
                <Icon name="arrow-swap-horizontal" />
                Swap
              </button>
            </div>
            {!d || (!d.la.length && !d.lb.length) ? (
              <div className="err soft">Paste two versions of a text above, or drop two files, to see what changed.</div>
            ) : d.same ? (
              <div className="dsame">
                <Icon name="tick-circle" />
                <div>
                  <b>No differences</b>
                  <span>{ignoreWs || ignoreCase ? "The texts match with your ignore settings." : "Both texts are exactly the same."}</span>
                </div>
              </div>
            ) : (
              <div className="dwrap">
                <table className={`dtab ${view}`} aria-label="Differences">
                  {view === "split" ? (
                    <colgroup>
                      <col className="cn" />
                      <col />
                      <col className="cn" />
                      <col />
                    </colgroup>
                  ) : (
                    <colgroup>
                      <col className="cn" />
                      <col className="cn" />
                      <col />
                    </colgroup>
                  )}
                  <tbody>{body()}</tbody>
                </table>
              </div>
            )}
          </div>
          <div className="stat">
            {d && !d.same && (d.la.length || d.lb.length) ? (
              <>
                <span className="pill dadd">+{d.added.toLocaleString()} added</span>
                <span className="pill ddel">−{d.removed.toLocaleString()} removed</span>
                <span>
                  {d.la.length.toLocaleString()} → {d.lb.length.toLocaleString()} lines
                </span>
              </>
            ) : d && d.same && (d.la.length || d.lb.length) ? (
              <span className="pill">
                <Icon name="tick-circle" />
                Identical
              </span>
            ) : (
              <span className="pill n">Waiting for input</span>
            )}
          </div>
        </>
      }
      settings={
        <>
          <Group label="View">
            <Seg label="View" options={[{ value: "split", label: "Side by side" }, { value: "unified", label: "Unified" }]} value={view} onChange={setView} />
          </Group>
          <div className="grp">
            <Toggle label="Ignore spaces" hint="Extra spaces, tabs and indents don’t count." checked={ignoreWs} onChange={setIgnoreWs} />
            <Toggle label="Ignore case" hint="“Hello” and “hello” match." checked={ignoreCase} onChange={setIgnoreCase} />
            <Toggle
              label="Hide unchanged lines"
              hint="Shows 3 lines around each change."
              checked={collapse}
              onChange={(v) => {
                setCollapse(v);
                setOpen(new Set());
              }}
            />
          </div>
        </>
      }
      action={
        <>
          <Summary
            rows={[
              ["Added", d && !d.same ? `${d.added.toLocaleString()} lines` : "–"],
              ["Removed", d && !d.same ? `${d.removed.toLocaleString()} lines` : "–"],
            ]}
          />
          <PrimaryButton icon="copy" onClick={() => copyText(patch, "Diff copied")} disabled={!patch}>
            Copy diff
          </PrimaryButton>
          <SecondaryButton icon="document-download" disabled={!patch} onClick={() => downloadBlob(new Blob([patch], { type: "text/x-diff" }), "changes.diff")}>
            Download .diff
          </SecondaryButton>
          <Privacy text="Compared in your browser. Nothing is uploaded." />
        </>
      }
    />
  );
}
