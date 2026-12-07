"use client";
import { useMemo, useState } from "react";
import qrcode from "qrcode-generator";
import { Group, Note, PrimaryButton, Privacy, SecondaryButton, Seg, TextField, Toggle } from "@/components/ui";
import { Workbench } from "@/components/tool/Workbench";
import { downloadBlob } from "@/lib/download";
import { toast } from "@/lib/toast";

type Kind = "link" | "text" | "wifi" | "email" | "phone";
type EC = "L" | "M" | "Q" | "H";
const FG = ["#1B1C1F", "#5A4BDA", "#1D6F42", "#B42318", "#0B5CAD"];

qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];

const esc = (s: string) => s.replace(/([\;,:"])/g, "\\$1");

function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

export default function QrCodeGenerator() {
  const [kind, setKind] = useState<Kind>("link");
  const [link, setLink] = useState("https://example.com");
  const [text, setText] = useState("Hello from Pebble");
  const [ssid, setSsid] = useState("");
  const [wpw, setWpw] = useState("");
  const [sec, setSec] = useState<"WPA" | "WEP" | "nopass">("WPA");
  const [hidden, setHidden] = useState(false);
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [phone, setPhone] = useState("");
  const [fg, setFg] = useState(FG[0]);
  const [bg, setBg] = useState<"#ffffff" | "transparent">("#ffffff");
  const [ec, setEc] = useState<EC>("M");
  const [size, setSize] = useState(1024);

  const data = useMemo(() => {
    if (kind === "link") return link.trim() && !/^[a-z][a-z0-9+.-]*:/i.test(link.trim()) ? `https://${link.trim()}` : link.trim();
    if (kind === "text") return text;
    if (kind === "wifi") return ssid ? `WIFI:T:${sec};S:${esc(ssid)};${sec !== "nopass" ? `P:${esc(wpw)};` : ""}${hidden ? "H:true;" : ""};` : "";
    if (kind === "email") return email ? `mailto:${email}${subject ? `?subject=${encodeURIComponent(subject)}` : ""}` : "";
    return phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : "";
  }, [kind, link, text, ssid, wpw, sec, hidden, email, subject, phone]);

  const qr = useMemo(() => {
    if (!data) return null;
    try {
      const q = qrcode(0, ec);
      q.addData(data);
      q.make();
      return q;
    } catch {
      return "too-long" as const;
    }
  }, [data, ec]);

  const n = qr && qr !== "too-long" ? qr.getModuleCount() : 0;
  const margin = 4;
  const path = useMemo(() => {
    if (!qr || qr === "too-long") return "";
    let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + margin} ${r + margin}h1v1h-1z`;
    return d;
  }, [qr, n]);

  const svgString = () =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + margin * 2} ${n + margin * 2}" shape-rendering="crispEdges">${bg !== "transparent" ? `<rect width="100%" height="100%" fill="${bg}"/>` : ""}<path d="${path}" fill="${fg}"/></svg>`;

  const savePng = () => {
    if (!qr || qr === "too-long") return;
    // Whole-pixel modules keep edges sharp; the spare pixels widen the quiet zone so the file is exactly the chosen size.
    const total = n + margin * 2;
    const cell = Math.max(1, Math.floor(size / total));
    const off = Math.floor((size - cell * n) / 2);
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const x = c.getContext("2d")!;
    if (bg !== "transparent") {
      x.fillStyle = bg;
      x.fillRect(0, 0, size, size);
    }
    x.fillStyle = fg;
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.isDark(r, k)) x.fillRect(off + k * cell, off + r * cell, cell, cell);
    c.toBlob((b) => b && downloadBlob(b, "qr-code.png"), "image/png");
  };

  const lowContrast = (1 + 0.05) / (luminance(fg) + 0.05) < 3;

  const caption =
    kind === "wifi" ? (ssid ? <>Scan to join <b>{ssid}</b></> : "Enter your network name") : kind === "email" ? (email ? <>Writes an email to <b>{email}</b></> : "Enter an email address") : kind === "phone" ? (phone ? <>Calls <b>{phone}</b></> : "Enter a phone number") : data ? <>Opens <b>{data.length > 80 ? data.slice(0, 80) + "…" : data}</b></> : "Add some content";

  return (
    <Workbench
      onReset={() => {
        setFg(FG[0]);
        setBg("#ffffff");
        setEc("M");
        setSize(1024);
      }}
      work={
        <div className="gen">
          <div className="qrb" style={{ ["--qbg" as string]: bg === "transparent" ? "repeating-conic-gradient(#eee 0 25%, #fff 0 50%) 0 0/16px 16px" : bg }}>
            {qr === "too-long" ? (
              <p className="qrc" style={{ width: 240 }}>That’s too much for one QR code. Try something shorter.</p>
            ) : qr ? (
              <svg viewBox={`0 0 ${n + margin * 2} ${n + margin * 2}`} shapeRendering="crispEdges" role="img" aria-label={`QR code for ${data}`}>
                <path d={path} fill={fg} />
              </svg>
            ) : (
              <svg viewBox="0 0 29 29" role="img" aria-label="Empty QR code">
                <rect x="4" y="4" width="21" height="21" rx="2" fill="none" stroke="#ddd" strokeDasharray="1 1" strokeWidth=".4" />
              </svg>
            )}
          </div>
          <p className="qrc">{caption}</p>
        </div>
      }
      settings={
        <>
          <Group label="Type">
            <Seg wrap label="Type" options={[{ value: "link", label: "Link" }, { value: "text", label: "Text" }, { value: "wifi", label: "Wi-Fi" }, { value: "email", label: "Email" }, { value: "phone", label: "Phone" }]} value={kind} onChange={setKind} />
          </Group>
          {kind === "link" && <TextField label="Link" value={link} onChange={setLink} placeholder="https://example.com" type="url" />}
          {kind === "text" && (
            <div className="grp">
              <label className="lab" htmlFor="qr-text">
                Text
              </label>
              <textarea id="qr-text" className="inp" style={{ height: 96, padding: 10, resize: "vertical" }} value={text} onChange={(e) => setText(e.target.value)} />
            </div>
          )}
          {kind === "wifi" && (
            <>
              <TextField label="Network name" value={ssid} onChange={setSsid} placeholder="Home-5G" />
              <Group label="Security">
                <Seg label="Security" options={[{ value: "WPA", label: "WPA/WPA2" }, { value: "WEP", label: "WEP" }, { value: "nopass", label: "None" }]} value={sec} onChange={setSec} />
              </Group>
              {sec !== "nopass" && <TextField label="Password" value={wpw} onChange={setWpw} />}
              <div className="grp">
                <Toggle label="Hidden network" checked={hidden} onChange={setHidden} />
              </div>
            </>
          )}
          {kind === "email" && (
            <>
              <TextField label="Email address" value={email} onChange={setEmail} type="email" placeholder="name@example.com" />
              <TextField label="Subject (optional)" value={subject} onChange={setSubject} />
            </>
          )}
          {kind === "phone" && <TextField label="Phone number" value={phone} onChange={setPhone} type="tel" placeholder="+1 555 0100" />}
          <Group label="Colour">
            <div className="colors">
              {FG.map((c) => (
                <button key={c} style={{ ["--c" as string]: c }} aria-pressed={fg === c} aria-label={`Colour ${c}`} onClick={() => setFg(c)} />
              ))}
              <label title="Custom colour">
                <span className="sr">Custom colour</span>
                <input type="color" value={fg} onChange={(e) => setFg(e.target.value)} />
              </label>
            </div>
          </Group>
          <Group label="Background">
            <Seg label="Background" options={[{ value: "#ffffff", label: "White" }, { value: "transparent", label: "Transparent" }]} value={bg} onChange={setBg} />
          </Group>
          <Group label="Damage tolerance" hint="Higher still scans if part of the code is covered or scratched, but makes a denser code.">
            <Seg label="Damage tolerance" options={[{ value: "L", label: "Low" }, { value: "M", label: "Medium" }, { value: "Q", label: "High" }, { value: "H", label: "Max" }]} value={ec} onChange={setEc} />
          </Group>
          <Group label="PNG size">
            <Seg label="PNG size" options={[{ value: "512", label: "512 px" }, { value: "1024", label: "1024 px" }, { value: "2048", label: "2048 px" }]} value={String(size)} onChange={(v) => setSize(Number(v))} />
          </Group>
          {lowContrast && <Note>This colour is light. Dark colours on a white background scan most reliably.</Note>}
        </>
      }
      action={
        <>
          <PrimaryButton onClick={savePng} disabled={!qr || qr === "too-long"}>
            Download PNG
          </PrimaryButton>
          <SecondaryButton
            icon="document-download"
            disabled={!qr || qr === "too-long"}
            onClick={() => {
              downloadBlob(new Blob([svgString()], { type: "image/svg+xml" }), "qr-code.svg");
              toast("SVG saved");
            }}
          >
            Download SVG
          </SecondaryButton>
          <Privacy text="Made on your device" />
        </>
      }
    />
  );
}
