"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { Group, PrimaryButton, Privacy, SecondaryButton, Seg, Summary } from "@/components/ui";
import { Workbench } from "@/components/tool/Workbench";
import { copyText, downloadBlob } from "@/lib/download";
import { exportPalette, formatHsl, formatRgb, harmony, hexToOklch, hexToRgb, oklchToHex, randomBase, textOn, type Export, type Harmony, type Oklch } from "@/lib/color";
import "@/styles/color-palette-generator.css";

const START_BASE = "#6D5BD0";
const HARMONY_OPTS: { value: Harmony; label: string }[] = [
  { value: "analogous", label: "Analogous" },
  { value: "complementary", label: "Complementary" },
  { value: "triadic", label: "Triadic" },
  { value: "split", label: "Split" },
  { value: "monochrome", label: "Mono" },
];
const HARMONY_HINT: Record<Harmony, string> = {
  analogous: "Neighbouring hues. Calm and cohesive.",
  complementary: "Opposite hues. Strong contrast.",
  triadic: "Three evenly spaced hues. Lively and balanced.",
  split: "A hue and the two beside its opposite. Contrast with less tension.",
  monochrome: "One hue from light to dark.",
};
const FORMATS: { value: Export; label: string }[] = [
  { value: "css", label: "CSS" },
  { value: "scss", label: "SCSS" },
  { value: "tailwind", label: "Tailwind" },
  { value: "json", label: "JSON" },
];

const jitter = (n: number) => Array.from({ length: n }, Math.random);

export default function ColorPaletteGenerator() {
  const [kind, setKind] = useState<Harmony>("analogous");
  const [count, setCount] = useState(5);
  const [base, setBase] = useState<Oklch>(() => hexToOklch(START_BASE)!);
  const [colors, setColors] = useState<string[]>(() => harmony(hexToOklch(START_BASE)!, "analogous", 5));
  const [locked, setLocked] = useState<boolean[]>(() => Array(5).fill(false));
  const [format, setFormat] = useState<Export>("css");
  const [draft, setDraft] = useState<string | null>(null);
  const pickers = useRef<(HTMLInputElement | null)[]>([]);

  /** Rebuilds the palette, keeping locked colours where they are. */
  const rebuild = useCallback(
    (b: Oklch, k: Harmony, n: number, j?: number[]) => {
      const next = harmony(b, k, n, j);
      setColors((cur) => next.map((c, i) => (locked[i] && cur[i] ? cur[i] : c)));
      setLocked((l) => Array.from({ length: n }, (_, i) => l[i] ?? false));
    },
    [locked],
  );

  const generate = useCallback(() => {
    const b = randomBase();
    setBase(b);
    setDraft(null);
    rebuild(b, kind, count, jitter(count));
  }, [rebuild, kind, count]);

  // Space bar makes a new palette, like the classic palette tools.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, button, [contenteditable], [role=switch], [role=radio], [role=tab]")) return;
      e.preventDefault();
      generate();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [generate]);

  const setBaseHex = (hex: string) => {
    const o = hexToOklch(hex);
    if (!o) return;
    setBase(o);
    rebuild(o, kind, count);
  };

  const editSwatch = (i: number, hex: string) => {
    setColors((c) => c.map((x, j) => (j === i ? hex.toUpperCase() : x)));
    setLocked((l) => l.map((x, j) => (j === i ? true : x)));
  };

  const code = exportPalette(colors, format);
  const baseHex = oklchToHex(base);

  const downloadPng = async () => {
    const W = 1200;
    const H = 630;
    const cv = document.createElement("canvas");
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext("2d")!;
    await document.fonts?.ready;
    const w = W / colors.length;
    colors.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(Math.floor(i * w), 0, Math.ceil(w) + 1, H);
      ctx.fillStyle = textOn(c).color;
      ctx.font = `600 ${colors.length > 5 ? 22 : 26}px "JetBrains Mono Variable", ui-monospace, monospace`;
      ctx.fillText(c, i * w + 24, H - 40);
    });
    cv.toBlob((b) => b && downloadBlob(b, "palette.png"), "image/png");
  };

  return (
    <Workbench
      onReset={() => {
        const b = hexToOklch(START_BASE)!;
        setKind("analogous");
        setCount(5);
        setBase(b);
        setFormat("css");
        setDraft(null);
        setLocked(Array(5).fill(false));
        setColors(harmony(b, "analogous", 5));
      }}
      work={
        <>
          <div className="cp-pal" role="list" aria-label="Palette">
            {colors.map((c, i) => {
              const t = textOn(c);
              return (
                <div key={i} className="cp-sw" role="listitem" style={{ background: c, color: t.color }}>
                  <div className="cp-tools">
                    <button className={locked[i] ? "on" : ""} onClick={() => setLocked((l) => l.map((x, j) => (j === i ? !x : x)))} aria-pressed={locked[i]} aria-label={locked[i] ? `Unlock ${c}` : `Lock ${c}`} title={locked[i] ? "Locked: stays when you generate" : "Lock this colour"}>
                      <Icon name={locked[i] ? "lock1" : "unlock"} />
                    </button>
                    <button onClick={() => pickers.current[i]?.click()} aria-label={`Change ${c}`} title="Pick a different colour">
                      <Icon name="edit2" />
                    </button>
                    <input ref={(el) => void (pickers.current[i] = el)} type="color" value={c.toLowerCase()} onChange={(e) => editSwatch(i, e.target.value)} tabIndex={-1} aria-hidden />
                  </div>
                  <button className="cp-lbl" onClick={() => copyText(c, `${c} copied`)} title="Copy hex">
                    <b>{c}</b>
                    <span>{formatRgb(c)}</span>
                    <span className="cp-con">
                      <Icon name="copy" />
                      {t.ratio >= 7 ? "AAA" : "AA"} text · {t.ratio.toFixed(1)}:1
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
          <div className="ph2 cp-bar">
            <span className="cp-hint">
              <kbd>Space</kbd> for a new palette · lock colours to keep them
            </span>
            <span className="sp" />
            <button className="btn sm ghost" onClick={generate}>
              <Icon name="refresh2" />
              Generate
            </button>
          </div>
          <div className="cp-x">
            <div className="ph2">
              Export
              <span className="sp" />
              <button className="btn sm ghost" onClick={() => copyText(code, "Code copied")}>
                <Icon name="copy" />
                Copy
              </button>
            </div>
            <pre className="code cp-code" tabIndex={0} aria-label="Palette code">
              {code}
            </pre>
            <div className="cp-hsl">
              {colors.map((c) => (
                <span key={c}>
                  <i style={{ background: c }} />
                  {formatHsl(c)}
                </span>
              ))}
            </div>
          </div>
        </>
      }
      settings={
        <>
          <Group label="Harmony" hint={HARMONY_HINT[kind]}>
            <Seg
              label="Harmony"
              wrap
              options={HARMONY_OPTS}
              value={kind}
              onChange={(k) => {
                setKind(k);
                rebuild(base, k, count);
              }}
            />
          </Group>
          <Group label="Colours">
            <Seg
              label="Colours"
              options={["3", "4", "5", "6"] as const}
              value={String(count) as "5"}
              onChange={(v) => {
                const n = Number(v);
                setCount(n);
                rebuild(base, kind, n);
              }}
            />
          </Group>
          <Group label="Base colour" hint="The palette is built around this colour.">
            <div className="cp-base">
              <input type="color" value={baseHex.toLowerCase()} onChange={(e) => setBaseHex(e.target.value)} aria-label="Pick base colour" />
              <input
                className="cp-hex"
                value={draft ?? baseHex}
                spellCheck={false}
                aria-label="Base colour hex"
                aria-invalid={draft != null && !hexToRgb(draft)}
                onChange={(e) => {
                  setDraft(e.target.value);
                  if (hexToRgb(e.target.value)) setBaseHex(e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}`);
                }}
                onBlur={() => setDraft(null)}
              />
            </div>
          </Group>
          <Group label="Export as">
            <Seg label="Export as" options={FORMATS} value={format} onChange={setFormat} />
          </Group>
        </>
      }
      action={
        <>
          <Summary
            rows={[
              ["Harmony", HARMONY_OPTS.find((h) => h.value === kind)!.label],
              ["Locked", `${locked.filter(Boolean).length} of ${colors.length}`],
            ]}
          />
          <PrimaryButton icon="refresh2" onClick={generate}>
            New palette
          </PrimaryButton>
          <SecondaryButton icon="copy" onClick={() => copyText(code, "Code copied")}>
            Copy {FORMATS.find((f) => f.value === format)!.label}
          </SecondaryButton>
          <SecondaryButton icon="document-download" onClick={downloadPng}>
            Download PNG
          </SecondaryButton>
          <Privacy text="Made on your device" />
        </>
      }
    />
  );
}
