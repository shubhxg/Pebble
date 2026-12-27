"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { Group, Note, PrimaryButton, Privacy, SecondaryButton, Summary, TextField, Toggle } from "@/components/ui";
import { Workbench } from "@/components/tool/Workbench";
import { copyText } from "@/lib/download";
import { CLAIMS, JwtError, decode, isHmac, isSupported, relTime, timeStatus, verify, type Decoded, type Verify } from "@/lib/jwt";
import "@/styles/jwt-decoder.css";

/** Signed with HS256 and the secret “pebble-secret”. */
const SAMPLE = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyXzgyMTMiLCJuYW1lIjoiQXZhIFBhdGVsIiwiZW1haWwiOiJhdmFAZXhhbXBsZS5jb20iLCJyb2xlIjoiYWRtaW4iLCJpc3MiOiJodHRwczovL2F1dGgucGViYmxlLmFwcCIsImF1ZCI6InBlYmJsZS13ZWIiLCJpYXQiOjE3NjYwMDAwMDAsImV4cCI6MTkyNDk5MjAwMH0.uehEUhzxm_nBkVZhgIUVApER2IYfMAqsKtkd-a0wneY";
const TIME_CLAIMS = new Set(["exp", "nbf", "iat", "auth_time", "updated_at"]);

function highlight(json: string): ReactNode[] {
  const re = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false)\b|\bnull\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
  const out: ReactNode[] = [];
  let last = 0;
  let k = 0;
  for (let m = re.exec(json); m; m = re.exec(json)) {
    out.push(json.slice(last, m.index));
    if (m[1]) out.push(<span key={k++} className={m[2] ? "k" : "s"}>{m[1]}</span>, m[2] ?? "");
    else if (m[3]) out.push(<span key={k++} className="b">{m[0]}</span>);
    else if (m[0] === "null") out.push(<span key={k++} className="z">null</span>);
    else out.push(<span key={k++} className="n">{m[0]}</span>);
    last = re.lastIndex;
  }
  out.push(json.slice(last));
  return out;
}

const pretty = (v: unknown) => JSON.stringify(v, null, 2);
const fmtDate = (s: number) => new Date(s * 1000).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

function Claims({ obj }: { obj: Record<string, unknown> }) {
  const keys = Object.keys(obj);
  if (!keys.length) return null;
  return (
    <table className="jcl">
      <tbody>
        {keys.map((k) => {
          const v = obj[k];
          const time = TIME_CLAIMS.has(k) && typeof v === "number";
          return (
            <tr key={k}>
              <th>
                <code>{k}</code>
                {CLAIMS[k] && <span>{CLAIMS[k]}</span>}
              </th>
              <td>
                {time ? (
                  <>
                    {fmtDate(v as number)} <span className="jrel">{relTime(v as number)}</span>
                  </>
                ) : typeof v === "string" ? (
                  v
                ) : (
                  <code>{JSON.stringify(v)}</code>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export default function JwtDecoder() {
  const [token, setToken] = useState("");
  const [key, setKey] = useState("");
  const [b64, setB64] = useState(false);
  const [check, setCheck] = useState<{ for: string; result: Verify | { error: string } } | null>(null);
  const [, setTick] = useState(0);

  // Keeps "expires in …" honest while the page is open.
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  const r = useMemo((): { ok: true; d: Decoded } | { ok: false; error: string } | null => {
    if (!token.trim()) return null;
    try {
      return { ok: true, d: decode(token) };
    } catch (e) {
      return { ok: false, error: e instanceof JwtError ? e.message : "This doesn’t look like a JWT." };
    }
  }, [token]);

  const d = r?.ok ? r.d : null;
  const alg = d ? String(d.header.alg ?? "") : "";
  const hmac = isHmac(alg);
  const ts = d ? timeStatus(d.payload) : null;
  const sig = `${token}|${key}|${b64}`;

  // A secret and a public key are different things: start fresh when the token's key type changes.
  const keyKind = d ? (hmac ? "secret" : "public") : null;
  const [seenKind, setSeenKind] = useState(keyKind);
  if (keyKind && keyKind !== seenKind) {
    setSeenKind(keyKind);
    if (seenKind) {
      setKey("");
      setB64(false);
    }
  }

  useEffect(() => {
    if (!d || !key.trim() || alg === "none" || !isSupported(alg)) return;
    let live = true;
    const run = sig;
    verify(d, key, b64).then(
      (result) => live && setCheck({ for: run, result }),
      (e) => live && setCheck({ for: run, result: { error: e instanceof JwtError ? e.message : "Couldn’t check the signature." } }),
    );
    return () => {
      live = false;
    };
  }, [d, key, b64, alg, sig]);

  const result = key.trim() && check?.for === sig ? check.result : null;

  const status = !d ? null : ts?.state === "expired" ? (
    <span className="pill ddel">
      <Icon name="danger" />
      Expired {relTime(ts.exp!)}
    </span>
  ) : ts?.state === "early" ? (
    <span className="pill w">Not valid until {relTime(ts.nbf!)}</span>
  ) : ts?.state === "active" && ts.exp ? (
    <span className="pill">
      <Icon name="tick-circle" />
      Expires {relTime(ts.exp)}
    </span>
  ) : (
    <span className="pill n">No expiry</span>
  );

  return (
    <Workbench
      onReset={() => {
        setKey("");
        setB64(false);
      }}
      work={
        <>
          <div className="jw">
            <div className="pane">
              <div className="ph2">
                Encoded token
                <span className="sp" />
                <button className="btn sm ghost" onClick={() => setToken(SAMPLE)}>
                  Sample
                </button>
                <button className="btn sm ghost" onClick={() => setToken("")} disabled={!token}>
                  Clear
                </button>
              </div>
              <textarea className="ta jta" value={token} onChange={(e) => setToken(e.target.value)} spellCheck={false} aria-label="JWT" placeholder="Paste a JWT (eyJhbGciOi…)" />
              {d && (
                <div className="jtok" aria-label="Token parts">
                  <span className="jh">{d.parts[0]}</span>.<span className="jp">{d.parts[1]}</span>.<span className="js">{d.parts[2]}</span>
                  <div className="jleg">
                    <span>
                      <i className="jdot jh" />
                      Header
                    </span>
                    <span>
                      <i className="jdot jp" />
                      Payload
                    </span>
                    <span>
                      <i className="jdot js" />
                      Signature
                    </span>
                  </div>
                </div>
              )}
            </div>
            <div className="pane">
              {!r ? (
                <div className="err soft">Paste a token on the left to see its header, payload and claims.</div>
              ) : !r.ok ? (
                <div className="err" role="alert">
                  <b>Can’t decode this token.</b>
                  <br />
                  {r.error}
                </div>
              ) : (
                <>
                  <div className="ph2">
                    <span className="jdot jh" />
                    Header
                    <span className="sp" />
                    <button className="btn sm ghost" onClick={() => copyText(pretty(d!.header), "Header copied")}>
                      <Icon name="copy" />
                      Copy
                    </button>
                  </div>
                  <pre className="code jcode">{highlight(pretty(d!.header))}</pre>
                  <div className="ph2 jtop">
                    <span className="jdot jp" />
                    Payload
                    <span className="sp" />
                    <button className="btn sm ghost" onClick={() => copyText(pretty(d!.payload), "Payload copied")}>
                      <Icon name="copy" />
                      Copy
                    </button>
                  </div>
                  <pre className="code jcode">{highlight(pretty(d!.payload))}</pre>
                </>
              )}
            </div>
          </div>
          {d && d.payload && typeof d.payload === "object" && !Array.isArray(d.payload) && (
            <div className="jclaims">
              <div className="ph2">Claims</div>
              <Claims obj={d.payload as Record<string, unknown>} />
            </div>
          )}
          <div className="stat">
            {!r ? (
              <span className="pill n">Waiting for a token</span>
            ) : !r.ok ? (
              <span className="pill w">
                <Icon name="danger" />
                Invalid token
              </span>
            ) : (
              <>
                {status}
                <span>{alg || "No algorithm"}</span>
                {result === "valid" && (
                  <span className="pill">
                    <Icon name="shield-tick" />
                    Signature verified
                  </span>
                )}
                {result === "invalid" && <span className="pill ddel">Signature doesn’t match</span>}
              </>
            )}
          </div>
        </>
      }
      settings={
        <>
          {hmac || !d ? (
            <TextField label="Secret" value={key} onChange={setKey} mono placeholder="your-256-bit-secret" hint={d ? "Enter the secret the token was signed with to verify it." : "Optional. Verifies the signature."} />
          ) : (
            <Group label="Public key" hint="Paste it as PEM (BEGIN PUBLIC KEY) or JWK to verify the signature.">
              <textarea className="jkey" value={key} onChange={(e) => setKey(e.target.value)} spellCheck={false} aria-label="Public key" placeholder={"-----BEGIN PUBLIC KEY-----\n…\n-----END PUBLIC KEY-----"} />
            </Group>
          )}
          {hmac && (
            <div className="grp">
              <Toggle label="Secret is base64" hint="Turn on if your secret is base64 encoded." checked={b64} onChange={setB64} />
            </div>
          )}
          {d && alg === "none" && <Note kind="bad">This token isn’t signed (alg “none”). Anyone could have changed it, so don’t trust it.</Note>}
          {d && alg && alg !== "none" && !isSupported(alg) && <Note>The {alg} algorithm can be decoded but not verified here.</Note>}
          {result === "valid" && (
            <Note kind="ok" icon="shield-tick">
              <b>Signature verified.</b> This token was signed with this key and hasn’t been changed.
            </Note>
          )}
          {result === "invalid" && (
            <Note kind="bad" icon="danger">
              <b>Signature doesn’t match.</b> The key is wrong, or the token was changed.
            </Note>
          )}
          {result && typeof result === "object" && <Note kind="bad">{result.error}</Note>}
        </>
      }
      action={
        <>
          <Summary
            rows={[
              ["Algorithm", alg || "–"],
              ["Status", !d ? "–" : ts?.state === "expired" ? "Expired" : ts?.state === "early" ? "Not yet valid" : ts?.state === "active" ? "Active" : "No expiry"],
            ]}
          />
          <PrimaryButton icon="copy" onClick={() => copyText(pretty(d!.payload), "Payload copied")} disabled={!d}>
            Copy payload
          </PrimaryButton>
          <SecondaryButton icon="copy" onClick={() => copyText(pretty(d!.header), "Header copied")} disabled={!d}>
            Copy header
          </SecondaryButton>
          <Privacy text="Decoded on your device. Tokens and keys are never sent." />
        </>
      }
    />
  );
}
