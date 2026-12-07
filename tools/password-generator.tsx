"use client";
import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { Note, PrimaryButton, Privacy, Range, SecondaryButton, Summary, Toggle } from "@/components/ui";
import { Workbench } from "@/components/tool/Workbench";
import { copyText } from "@/lib/download";

const SETS = {
  upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  lower: "abcdefghijklmnopqrstuvwxyz",
  digits: "0123456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.?/~",
} as const;
type SetKey = keyof typeof SETS;
type O = { length: number; upper: boolean; lower: boolean; digits: boolean; symbols: boolean; similar: boolean };
const DEFAULTS: O = { length: 20, upper: true, lower: true, digits: true, symbols: true, similar: true };
const LOOKALIKE = /[0O1lI|]/g;

const activeSets = (o: O) => (Object.keys(SETS) as SetKey[]).filter((k) => o[k]).map((k) => (o.similar ? SETS[k].replace(LOOKALIKE, "") : SETS[k]));

/** Unbiased random index from the browser's secure generator. */
function randInt(max: number): number {
  const lim = Math.floor(0x1_0000_0000 / max) * max;
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    if (buf[0] < lim) return buf[0] % max;
  }
}

function generate(o: O): string {
  const sets = activeSets(o);
  if (!sets.length) return "";
  const pool = sets.join("");
  const chars = Array.from({ length: o.length }, () => pool[randInt(pool.length)]);
  // Guarantee at least one character from every chosen set.
  const slots = Array.from({ length: o.length }, (_, i) => i);
  sets.forEach((s) => {
    if (chars.some((c) => s.includes(c)) || !slots.length) return;
    const pos = slots.splice(randInt(slots.length), 1)[0];
    chars[pos] = s[randInt(s.length)];
  });
  return chars.join("");
}

function crackTime(bits: number): string {
  const seconds = Math.pow(2, bits - 1) / 1e11;
  if (seconds < 1) return "instantly";
  const units: [number, string][] = [
    [60, "seconds"],
    [60, "minutes"],
    [24, "hours"],
    [365, "days"],
    [1000, "years"],
    [1000, "thousand years"],
    [1000, "million years"],
  ];
  let v = seconds;
  for (const [k, name] of units) {
    if (v < k) return `about ${Math.round(v)} ${name}`;
    v /= k;
  }
  return "longer than the age of the universe";
}

export default function PasswordGenerator() {
  const [o, setO] = useState<O>(DEFAULTS);
  const [pw, setPw] = useState("");
  const [hist, setHist] = useState<string[]>([]);
  const [hide, setHide] = useState(false);
  // A random password can't be made on the server, so the first one is created after the page loads.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setPw(generate(DEFAULTS)), []);

  const pool = activeSets(o).join("").length;
  const bits = pool ? Math.round(o.length * Math.log2(pool)) : 0;
  const grade = bits < 45 ? ["Weak", 1, "var(--bad)"] : bits < 65 ? ["Fair", 2, "var(--warn)"] : bits < 90 ? ["Strong", 3, "var(--ok)"] : ["Very strong", 4, "var(--ok)"];
  const set = (p: Partial<O>) => {
    const n = { ...o, ...p };
    setO(n);
    setPw(generate(n));
  };
  const next = () => {
    if (pw) setHist((h) => [pw, ...h.filter((x) => x !== pw)].slice(0, 5));
    setPw(generate(o));
  };
  const colored = useMemo(
    () =>
      [...pw].map((c, i) =>
        /\d/.test(c) ? (
          <span key={i} className="d">
            {c}
          </span>
        ) : /[a-z]/i.test(c) ? (
          c
        ) : (
          <span key={i} className="y">
            {c}
          </span>
        ),
      ),
    [pw],
  );

  return (
    <Workbench
      onReset={() => {
        setO(DEFAULTS);
        setPw(generate(DEFAULTS));
      }}
      work={
        <div className="gen">
          <div className="pwv">
            <output aria-live="polite" aria-label="Generated password">
              {pw ? (hide ? "•".repeat(pw.length) : colored) : pool ? "\u00a0" : "Turn on at least one character type"}
            </output>
            <button className="ibtn" onClick={() => setHide(!hide)} aria-label={hide ? "Show password" : "Hide password"}>
              <Icon name={hide ? "eye" : "eye-slash"} />
            </button>
            <button className="ibtn" onClick={next} aria-label="Generate a new password">
              <Icon name="refresh2" />
            </button>
            <button className="ibtn" onClick={() => copyText(pw, "Password copied")} disabled={!pw} aria-label="Copy password">
              <Icon name="copy" />
            </button>
          </div>
          <div className="meter">
            <div className="segs">
              {[1, 2, 3, 4].map((i) => (
                <i key={i} style={i <= (grade[1] as number) ? { background: grade[2] as string } : undefined} />
              ))}
            </div>
            <div className="ml2">
              <b style={{ color: grade[2] as string }}>{grade[0]}</b>
              <span>
                {o.length} characters · {bits} bits · cracked in {crackTime(bits)}
              </span>
            </div>
          </div>
          {hist.length > 0 && (
            <div className="hist">
              <h4>Earlier this session</h4>
              {hist.map((h) => (
                <div key={h}>
                  <span>{hide ? "•".repeat(h.length) : h}</span>
                  <button className="ibtn" onClick={() => copyText(h, "Password copied")} aria-label="Copy this password">
                    <Icon name="copy" />
                  </button>
                </div>
              ))}
              <p className="hint">Only kept until you leave this page.</p>
            </div>
          )}
        </div>
      }
      settings={
        <>
          <Range label="Length" value={o.length} min={8} max={64} marks={["8", "64"]} onChange={(length) => set({ length })} />
          <div className="grp">
            <Toggle label="Uppercase" hint="A to Z" checked={o.upper} onChange={(upper) => set({ upper })} />
            <Toggle label="Lowercase" hint="a to z" checked={o.lower} onChange={(lower) => set({ lower })} />
            <Toggle label="Numbers" hint="0 to 9" checked={o.digits} onChange={(digits) => set({ digits })} />
            <Toggle label="Symbols" hint="! @ # $ % & * and more" checked={o.symbols} onChange={(symbols) => set({ symbols })} />
          </div>
          <div className="grp">
            <Toggle label="Avoid look-alikes" hint="Skips 0 O 1 l I so it’s easy to read." checked={o.similar} onChange={(similar) => set({ similar })} />
          </div>
          {!pool && <Note kind="bad">Turn on at least one character type.</Note>}
        </>
      }
      action={
        <>
          <Summary rows={[["Strength", String(grade[0])]]} />
          <PrimaryButton icon="copy" onClick={() => copyText(pw, "Password copied")} disabled={!pw}>
            Copy password
          </PrimaryButton>
          <SecondaryButton icon="refresh2" onClick={next} disabled={!pool}>
            New password
          </SecondaryButton>
          <Privacy text="Made on your device. Never stored or sent." />
        </>
      }
    />
  );
}
