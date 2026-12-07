"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Group, PrimaryButton, Privacy, SecondaryButton, Summary, Toggle } from "@/components/ui";
import { Workbench } from "@/components/tool/Workbench";
import { runRegex, type RegexResult } from "@/lib/run-regex";
import { copyText } from "@/lib/download";

const FLAGS = [
  { f: "g", label: "Find all matches", hint: "g · global" },
  { f: "i", label: "Ignore case", hint: "i · A matches a" },
  { f: "m", label: "Multiline", hint: "m · ^ and $ match each line" },
  { f: "s", label: "Dot matches new lines", hint: "s · dotAll" },
  { f: "u", label: "Unicode", hint: "u · full Unicode support" },
] as const;

const CHEATS: [string, string][] = [
  ["\\d", "Digit"],
  ["\\w", "Word character"],
  ["\\s", "Space"],
  [".", "Any character"],
  ["[abc]", "One of a, b or c"],
  ["(…)", "Group"],
  ["a|b", "a or b"],
  ["+", "One or more"],
  ["*", "Zero or more"],
  ["?", "Optional"],
  ["{2,4}", "2 to 4 times"],
  ["^ $", "Start and end"],
];

const SAMPLE_TEXT = `Call 555-0142 before noon or 555-0199 after 6 pm.
Front desk: 555-0100
Email support@pebble.app or sales@pebble.app.
Short numbers like 555-01 don't count.`;

export default function RegexTester() {
  const [pattern, setPattern] = useState("\\b\\d{3}-\\d{4}\\b");
  const [flags, setFlags] = useState("gm");
  const [text, setText] = useState(SAMPLE_TEXT);
  const [replaceOn, setReplaceOn] = useState(false);
  const [replace, setReplace] = useState("[$&]");
  const [res, setRes] = useState<RegexResult | null>(null);

  const syntax = useMemo(() => {
    try {
      new RegExp(pattern, flags);
      return null;
    } catch (e) {
      return String((e as Error).message).replace(/^Invalid regular expression: /, "");
    }
  }, [pattern, flags]);

  useEffect(() => {
    if (syntax) return;
    let alive = true;
    const t = setTimeout(async () => {
      const r = await runRegex(pattern, flags, text, replaceOn ? replace : null);
      if (alive && !r.cancelled) setRes(r);
    }, 120);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [pattern, flags, text, replace, replaceOn, syntax]);

  const toggleFlag = (f: string) => setFlags((s) => (s.includes(f) ? s.replace(f, "") : [...(s + f)].sort((a, b) => "gimsuy".indexOf(a) - "gimsuy".indexOf(b)).join("")));
  const matches = useMemo(() => (!syntax && res && !res.error && !res.timeout ? res.matches : []), [syntax, res]);

  const highlighted = useMemo(() => {
    const out: ReactNode[] = [];
    let last = 0;
    matches.forEach((m, k) => {
      if (!m.text) return;
      out.push(text.slice(last, m.index));
      out.push(<mark key={k}>{m.text}</mark>);
      last = m.index + m.text.length;
    });
    out.push(text.slice(last));
    return out;
  }, [matches, text]);

  const literal = `/${pattern}/${flags}`;

  return (
    <Workbench
      onReset={() => {
        setFlags("gm");
        setReplaceOn(false);
      }}
      work={
        <>
          <label className={syntax || res?.timeout ? "rxr bad" : "rxr"}>
            <span>/</span>
            <input value={pattern} onChange={(e) => setPattern(e.target.value)} spellCheck={false} autoComplete="off" aria-label="Pattern" />
            <span>/</span>
            <span className="fl">{flags}</span>
          </label>
          {replaceOn && (
            <label className="rxr rxr2">
              <span style={{ fontFamily: "var(--sans)", fontSize: 13, marginRight: 6 }}>Replace</span>
              <input value={replace} onChange={(e) => setReplace(e.target.value)} spellCheck={false} aria-label="Replace with" style={{ color: "var(--ink)" }} />
            </label>
          )}
          {syntax && (
            <div className="err" role="alert">
              <b>This pattern has an error.</b> {syntax}
            </div>
          )}
          {res?.timeout && !syntax && (
            <div className="err" role="alert">
              <b>This pattern took too long.</b> It may repeat in too many ways (catastrophic backtracking). Try making nested repeats like (a+)+ more specific.
            </div>
          )}
          <div className="rxt">
            <div className="pane">
              <div className="ph2">Test text</div>
              <textarea className="ta" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} aria-label="Test text" style={{ fontSize: 13.5, lineHeight: 1.8 }} />
            </div>
            <div className="pane">
              <div className="ph2">
                {replaceOn ? "Result" : "Matches"}
                <span className="sp" />
                <span className={matches.length ? "pill" : "pill n"}>
                  {matches.length}
                  {res?.capped ? "+" : ""} {matches.length === 1 ? "match" : "matches"}
                </span>
              </div>
              {replaceOn && res?.replaced != null ? <pre className="hlv">{res.replaced}</pre> : <pre className="hlv">{highlighted}</pre>}
              {matches.length > 0 && (
                <ol className="ml" aria-label="Match list">
                  {matches.slice(0, 200).map((m, i) => (
                    <li key={i}>
                      <span>{i + 1}</span>
                      <code>{m.text || "(empty)"}</code>
                      <small>at {m.index}</small>
                      {(m.groups.length > 0 || m.named) && (
                        <div className="grps">
                          {m.named
                            ? Object.entries(m.named).map(([k, v]) => (
                                <span key={k}>
                                  {k}: <code>{v ?? "—"}</code>
                                </span>
                              ))
                            : m.groups.map((g, j) => (
                                <span key={j}>
                                  ${j + 1}: <code>{g ?? "—"}</code>
                                </span>
                              ))}
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </>
      }
      settings={
        <>
          <div className="grp">
            {FLAGS.map((x) => (
              <Toggle key={x.f} label={x.label} hint={x.hint} checked={flags.includes(x.f)} onChange={() => toggleFlag(x.f)} />
            ))}
          </div>
          <div className="grp">
            <Toggle label="Replace" hint="Preview a replacement. Use $1 for groups, $& for the match." checked={replaceOn} onChange={setReplaceOn} />
          </div>
          <Group label="Quick reference" hint="Tap one to add it to your pattern.">
            <div className="btns">
              {CHEATS.map(([tok, label]) => (
                <button key={tok} className="btn sm" title={label} aria-label={`Add ${label}`} onClick={() => setPattern((p) => p + (tok === "(…)" ? "()" : tok === "^ $" ? "^$" : tok))} style={{ fontFamily: "var(--mono)" }}>
                  {tok}
                </button>
              ))}
            </div>
          </Group>
        </>
      }
      action={
        <>
          <Summary rows={[["Matches", syntax ? "Fix the pattern" : String(matches.length)]]} />
          <PrimaryButton icon="copy" onClick={() => copyText(literal, "Pattern copied")} disabled={!!syntax || !pattern}>
            Copy pattern
          </PrimaryButton>
          <SecondaryButton icon="code" disabled={!!syntax || !pattern} onClick={() => copyText(`new RegExp(${JSON.stringify(pattern)}, ${JSON.stringify(flags)})`, "Code copied")}>
            Copy as JavaScript
          </SecondaryButton>
          <Privacy text="Runs in your browser" />
        </>
      }
    />
  );
}

