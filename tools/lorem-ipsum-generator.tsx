"use client";
import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { Group, PrimaryButton, Privacy, SecondaryButton, Seg, Summary, TextField, Toggle } from "@/components/ui";
import { Workbench } from "@/components/tool/Workbench";
import { copyText } from "@/lib/download";
import { LIMITS, countWords, lorem, render, type Length, type Unit } from "@/lib/lorem";
import "@/styles/lorem-ipsum-generator.css";

const UNITS: { value: Unit; label: string; one: string; many: string; start: string }[] = [
  { value: "paragraphs", label: "Paragraphs", one: "paragraph", many: "paragraphs", start: "3" },
  { value: "sentences", label: "Sentences", one: "sentence", many: "sentences", start: "5" },
  { value: "words", label: "Words", one: "word", many: "words", start: "50" },
  { value: "list", label: "List", one: "item", many: "items", start: "8" },
];
const START_SEED = 7;

export default function LoremIpsumGenerator() {
  const [unit, setUnit] = useState<Unit>("paragraphs");
  const [amount, setAmount] = useState("3");
  const [length, setLength] = useState<Length>("medium");
  const [classic, setClassic] = useState(true);
  const [html, setHtml] = useState(false);
  const [seed, setSeed] = useState(START_SEED);

  const u = UNITS.find((x) => x.value === unit)!;
  const n = Number(amount);
  const ok = Number.isInteger(n) && n >= 1 && n <= LIMITS[unit];
  const blocks = useMemo(() => lorem(unit, ok ? n : 1, { classic, length, seed }), [unit, n, ok, classic, length, seed]);
  const text = useMemo(() => render(blocks, unit, html), [blocks, unit, html]);
  const plain = useMemo(() => render(blocks, unit, false), [blocks, unit]);
  const words = countWords(blocks);
  const chars = plain.trimEnd().length;

  return (
    <Workbench
      onReset={() => {
        setUnit("paragraphs");
        setAmount("3");
        setLength("medium");
        setClassic(true);
        setHtml(false);
        setSeed(START_SEED);
      }}
      work={
        <>
          <div className="ph2">
            {html ? "HTML" : "Text"}
            <span className="li-n">{ok ? `${n.toLocaleString()} ${n === 1 ? u.one : u.many}` : ""}</span>
            <span className="sp" />
            <button className="btn sm ghost" onClick={() => setSeed(Math.floor(Math.random() * 2 ** 31))}>
              <Icon name="refresh2" />
              New text
            </button>
            <button className="btn sm ghost" disabled={!ok} onClick={() => copyText(text, "Text copied")}>
              <Icon name="copy" />
              Copy
            </button>
          </div>
          {!ok ? (
            <div className="err soft">
              Enter a whole number of {u.many} from 1 to {LIMITS[unit].toLocaleString()}.
            </div>
          ) : html ? (
            <pre className="code li-code" tabIndex={0} aria-label="HTML output">
              {text}
            </pre>
          ) : (
            <div className="li-out" tabIndex={0} aria-label="Generated text">
              {unit === "list" ? (
                <ul>
                  {blocks.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              ) : (
                blocks.map((b, i) => <p key={i}>{b}</p>)
              )}
            </div>
          )}
          <div className="stat">
            <span>{words.toLocaleString()} words</span>
            <span>{chars.toLocaleString()} characters</span>
            {unit !== "words" && unit !== "sentences" && (
              <span>
                {blocks.length.toLocaleString()} {blocks.length === 1 ? u.one : u.many}
              </span>
            )}
          </div>
        </>
      }
      settings={
        <>
          <Group label="Generate">
            <Seg
              label="Generate"
              wrap
              options={UNITS}
              value={unit}
              onChange={(v) => {
                setUnit(v);
                setAmount(UNITS.find((x) => x.value === v)!.start);
              }}
            />
          </Group>
          <TextField label={`How many ${u.many}`} type="number" value={amount} onChange={setAmount} bad={!ok} hint={ok ? `Up to ${LIMITS[unit].toLocaleString()}.` : `Enter 1 to ${LIMITS[unit].toLocaleString()}.`} />
          {unit === "paragraphs" && (
            <Group label="Paragraph length">
              <Seg label="Paragraph length" options={[{ value: "short", label: "Short" }, { value: "medium", label: "Medium" }, { value: "long", label: "Long" }]} value={length} onChange={setLength} />
            </Group>
          )}
          <div className="grp">
            <Toggle label="Start with “Lorem ipsum”" hint="Opens with the classic first line." checked={classic} onChange={setClassic} />
            <Toggle label="HTML tags" hint={unit === "list" ? "Wraps the list in <ul> and <li>." : "Wraps each paragraph in <p>."} checked={html} onChange={setHtml} />
          </div>
        </>
      }
      action={
        <>
          <Summary
            rows={[
              ["Words", ok ? words.toLocaleString() : "–"],
              ["Characters", ok ? chars.toLocaleString() : "–"],
            ]}
          />
          <PrimaryButton icon="copy" disabled={!ok} onClick={() => copyText(text, "Text copied")}>
            Copy {html ? "HTML" : "text"}
          </PrimaryButton>
          <SecondaryButton icon="refresh2" disabled={!ok} onClick={() => setSeed(Math.floor(Math.random() * 2 ** 31))}>
            New text
          </SecondaryButton>
          <Privacy text="Made on your device" />
        </>
      }
    />
  );
}
