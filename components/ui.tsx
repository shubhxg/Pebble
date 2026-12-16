"use client";
import { useId, type ReactNode } from "react";
import { Icon } from "./Icon";

export function Group({ label, value, hint, children, bad }: { label?: ReactNode; value?: ReactNode; hint?: ReactNode; children: ReactNode; bad?: boolean }) {
  return (
    <div className="grp">
      {(label || value != null) && (
        <div className="lab">
          <span>{label}</span>
          {value != null && <output>{value}</output>}
        </div>
      )}
      {children}
      {hint && <p className={bad ? "hint bad" : "hint"}>{hint}</p>}
    </div>
  );
}

export function Seg<T extends string>({ options, value, onChange, label, wrap }: { options: readonly T[] | { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string; wrap?: boolean }) {
  const opts = (options as (T | { value: T; label: string })[]).map((o) => (typeof o === "string" ? { value: o, label: o } : o));
  return (
    <div className={wrap ? "sg wrap" : "sg"} role="group" aria-label={label}>
      {opts.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" className="tgl" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}>
      <span>
        <b>{label}</b>
        {hint && <small>{hint}</small>}
      </span>
      <span className="sw" />
    </button>
  );
}

export function Range({ label, value, min, max, step = 1, onChange, unit = "", marks, format }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; unit?: string; marks?: [string, string]; format?: (v: number) => string }) {
  const id = useId();
  const p = ((value - min) / (max - min)) * 100;
  return (
    <div className="grp">
      <div className="lab">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>{format ? format(value) : `${value}${unit}`}</output>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} style={{ ["--p" as string]: `${p}%` }} onChange={(e) => onChange(Number(e.target.value))} />
      {marks && (
        <div className="rmk">
          <span>{marks[0]}</span>
          <span>{marks[1]}</span>
        </div>
      )}
    </div>
  );
}

export function TextField({ label, value, onChange, hint, mono, type = "text", placeholder, bad, autoFocus }: { label: string; value: string; onChange: (v: string) => void; hint?: ReactNode; mono?: boolean; type?: string; placeholder?: string; bad?: boolean; autoFocus?: boolean }) {
  const id = useId();
  return (
    <div className="grp">
      <label className="lab" htmlFor={id}>
        {label}
      </label>
      <input id={id} className={`inp${mono ? " mono" : ""}${bad ? " bad" : ""}`} type={type} value={value} placeholder={placeholder} autoComplete="off" spellCheck={false} autoFocus={autoFocus} onChange={(e) => onChange(e.target.value)} />
      {hint && <p className={bad ? "hint bad" : "hint"}>{hint}</p>}
    </div>
  );
}

export function Summary({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <>
      {rows.map(([k, v]) => (
        <div className="sum" key={k}>
          <span>{k}</span>
          <b>{v}</b>
        </div>
      ))}
    </>
  );
}

export function PrimaryButton({ children, onClick, disabled, busy, icon = "document-download" }: { children: ReactNode; onClick: () => void; disabled?: boolean; busy?: boolean; icon?: Parameters<typeof Icon>[0]["name"] }) {
  return (
    <button type="button" className="primary" onClick={onClick} disabled={disabled || busy}>
      {busy ? <span className="spin" /> : <Icon name={icon} />}
      {children}
    </button>
  );
}

export function SecondaryButton({ children, onClick, disabled, icon }: { children: ReactNode; onClick: () => void; disabled?: boolean; icon?: Parameters<typeof Icon>[0]["name"] }) {
  return (
    <button type="button" className="secondary" onClick={onClick} disabled={disabled}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

export function Privacy({ text = "Files never leave this device" }: { text?: string }) {
  return (
    <div className="priv">
      <Icon name="shield-tick" />
      {text}
    </div>
  );
}

/** Saved quality for every lossy export: visually lossless without the file bloat of 100%. */
export const BEST_QUALITY = 0.95;

export function BestQuality({ text = "Saved at the best quality available." }: { text?: string }) {
  return (
    <Note kind="ok" icon="tick-circle">
      <b>Best quality</b> · {text}
    </Note>
  );
}

export function Note({ kind = "warn", children, icon = "info-circle" }: { kind?: "warn" | "bad" | "ok"; children: ReactNode; icon?: Parameters<typeof Icon>[0]["name"] }) {
  return (
    <div className={kind === "warn" ? "note" : `note ${kind}`} role={kind === "bad" ? "alert" : undefined}>
      <Icon name={icon} />
      <div>{children}</div>
    </div>
  );
}
