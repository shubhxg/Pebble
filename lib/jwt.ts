/** JWT decoding and signature checks with the browser's Web Crypto. No network, no libraries. */

export type Decoded = {
  header: Record<string, unknown>;
  payload: unknown;
  headerRaw: string;
  payloadRaw: string;
  parts: [string, string, string];
};

export class JwtError extends Error {}

export function b64urlToBytes(s: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]*={0,2}$/.test(s)) throw new JwtError("contains characters that aren’t allowed in a JWT");
  const b = s.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  if (b.length % 4 === 1) throw new JwtError("has a part with the wrong length");
  const bin = atob(b + "=".repeat((4 - (b.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const utf8 = (b: Uint8Array) => new TextDecoder("utf-8", { fatal: true }).decode(b);

function jsonPart(s: string, name: string): { value: unknown; raw: string } {
  let raw: string;
  try {
    raw = utf8(b64urlToBytes(s));
  } catch (e) {
    throw new JwtError(`The ${name} ${e instanceof JwtError ? e.message : "isn’t valid text"}.`);
  }
  try {
    return { value: JSON.parse(raw), raw };
  } catch {
    throw new JwtError(`The ${name} isn’t valid JSON.`);
  }
}

export function decode(token: string): Decoded {
  const t = token.trim().replace(/^Bearer\s+/i, "").replace(/\s+/g, "");
  if (!t) throw new JwtError("Paste a token.");
  const parts = t.split(".");
  if (parts.length === 5) throw new JwtError("This is an encrypted token (JWE). Its contents can only be read with the private key.");
  if (parts.length !== 3) throw new JwtError(`A JWT has 3 parts separated by dots. This one has ${parts.length}.`);
  const h = jsonPart(parts[0], "header");
  if (!h.value || typeof h.value !== "object" || Array.isArray(h.value)) throw new JwtError("The header must be a JSON object.");
  const p = jsonPart(parts[1], "payload");
  if (parts[2]) b64urlToBytes(parts[2]);
  return { header: h.value as Record<string, unknown>, payload: p.value, headerRaw: h.raw, payloadRaw: p.raw, parts: parts as [string, string, string] };
}

/** Time claim status relative to `now` (seconds). */
export function timeStatus(payload: unknown, now = Date.now() / 1000): { state: "active" | "expired" | "early" | "none"; exp?: number; nbf?: number } {
  if (!payload || typeof payload !== "object") return { state: "none" };
  const p = payload as Record<string, unknown>;
  const exp = typeof p.exp === "number" ? p.exp : undefined;
  const nbf = typeof p.nbf === "number" ? p.nbf : undefined;
  if (exp === undefined && nbf === undefined) return { state: "none" };
  if (exp !== undefined && now >= exp) return { state: "expired", exp, nbf };
  if (nbf !== undefined && now < nbf) return { state: "early", exp, nbf };
  return { state: "active", exp, nbf };
}

export function relTime(sec: number, now = Date.now() / 1000): string {
  const d = sec - now;
  const a = Math.abs(d);
  const units: [number, string][] = [
    [60, "second"],
    [60, "minute"],
    [24, "hour"],
    [30, "day"],
    [12, "month"],
    [Infinity, "year"],
  ];
  let v = a;
  let name = "second";
  for (const [k, n] of units) {
    name = n;
    if (v < k) break;
    v /= k;
  }
  const r = Math.floor(v);
  const s = `${r} ${name}${r === 1 ? "" : "s"}`;
  return a < 5 ? "just now" : d > 0 ? `in ${s}` : `${s} ago`;
}

type Alg = { kind: "hmac" | "rsa" | "pss" | "ec" | "ed"; hash?: string; curve?: string; size?: number };
const ALGS: Record<string, Alg> = {
  HS256: { kind: "hmac", hash: "SHA-256" },
  HS384: { kind: "hmac", hash: "SHA-384" },
  HS512: { kind: "hmac", hash: "SHA-512" },
  RS256: { kind: "rsa", hash: "SHA-256" },
  RS384: { kind: "rsa", hash: "SHA-384" },
  RS512: { kind: "rsa", hash: "SHA-512" },
  PS256: { kind: "pss", hash: "SHA-256", size: 32 },
  PS384: { kind: "pss", hash: "SHA-384", size: 48 },
  PS512: { kind: "pss", hash: "SHA-512", size: 64 },
  ES256: { kind: "ec", hash: "SHA-256", curve: "P-256" },
  ES384: { kind: "ec", hash: "SHA-384", curve: "P-384" },
  ES512: { kind: "ec", hash: "SHA-512", curve: "P-521" },
  EdDSA: { kind: "ed" },
  Ed25519: { kind: "ed" },
};

export const isHmac = (alg: unknown) => typeof alg === "string" && ALGS[alg]?.kind === "hmac";
export const isSupported = (alg: unknown) => typeof alg === "string" && alg in ALGS;

function pemToDer(pem: string): ArrayBuffer {
  const m = pem.match(/-----BEGIN ([A-Z ]+)-----([\s\S]*?)-----END \1-----/);
  if (!m) throw new JwtError("Paste a PEM public key (-----BEGIN PUBLIC KEY-----) or a JWK.");
  if (m[1] !== "PUBLIC KEY") throw new JwtError(m[1].includes("PRIVATE") ? "That’s a private key. Paste the public key instead." : `“${m[1]}” keys aren’t supported. Use a PUBLIC KEY (SPKI) PEM.`);
  const bin = atob(m[2].replace(/\s+/g, ""));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

export type Verify = "valid" | "invalid";

/**
 * Checks the signature. For HMAC, `key` is the shared secret (text, or base64 when `b64` is set).
 * For RSA, EC and EdDSA, `key` is a public key as SPKI PEM or JWK JSON.
 */
export async function verify(d: Decoded, key: string, b64 = false): Promise<Verify> {
  const alg = String(d.header.alg ?? "");
  if (alg === "none") throw new JwtError("This token isn’t signed (alg is “none”), so there’s nothing to verify.");
  const A = ALGS[alg];
  if (!A) throw new JwtError(`The “${alg}” algorithm isn’t supported.`);
  if (!d.parts[2]) throw new JwtError("This token has no signature.");
  const data = new TextEncoder().encode(`${d.parts[0]}.${d.parts[1]}`);
  const sig = b64urlToBytes(d.parts[2]);
  const subtle = crypto.subtle;
  if (A.kind === "hmac") {
    let raw: Uint8Array;
    if (b64) {
      try {
        raw = b64urlToBytes(key.trim().replace(/\+/g, "-").replace(/\//g, "_"));
      } catch {
        throw new JwtError("The secret isn’t valid base64.");
      }
    } else raw = new TextEncoder().encode(key);
    if (!raw.length) throw new JwtError("Enter the secret.");
    const k = await subtle.importKey("raw", raw as BufferSource, { name: "HMAC", hash: A.hash! }, false, ["verify"]);
    return (await subtle.verify("HMAC", k, sig as BufferSource, data)) ? "valid" : "invalid";
  }
  const params =
    A.kind === "rsa"
      ? { name: "RSASSA-PKCS1-v1_5", hash: A.hash! }
      : A.kind === "pss"
        ? { name: "RSA-PSS", hash: A.hash! }
        : A.kind === "ec"
          ? { name: "ECDSA", namedCurve: A.curve! }
          : { name: "Ed25519" };
  let k: CryptoKey;
  const txt = key.trim();
  if (!txt) throw new JwtError("Paste the public key.");
  try {
    if (txt.startsWith("{")) {
      const jwk = JSON.parse(txt);
      const one = Array.isArray(jwk.keys) ? jwk.keys.find((x: { kid?: string }) => !d.header.kid || x.kid === d.header.kid) ?? jwk.keys[0] : jwk;
      k = await subtle.importKey("jwk", { ...one, alg: undefined, use: undefined, key_ops: undefined }, params, false, ["verify"]);
    } else k = await subtle.importKey("spki", pemToDer(txt), params, false, ["verify"]);
  } catch (e) {
    if (e instanceof JwtError) throw e;
    throw new JwtError(A.kind === "ed" ? "Couldn’t read that key, or this browser can’t check EdDSA signatures." : `Couldn’t read that key for ${alg}. Check it’s the matching public key.`);
  }
  const vp = A.kind === "pss" ? { name: "RSA-PSS", saltLength: A.size! } : A.kind === "ec" ? { name: "ECDSA", hash: A.hash! } : params;
  return (await subtle.verify(vp, k, sig as BufferSource, data)) ? "valid" : "invalid";
}

export const CLAIMS: Record<string, string> = {
  iss: "Issuer",
  sub: "Subject",
  aud: "Audience",
  exp: "Expires",
  nbf: "Not before",
  iat: "Issued at",
  jti: "Token ID",
  azp: "Authorized party",
  scope: "Scope",
  name: "Name",
  email: "Email",
  role: "Role",
  roles: "Roles",
  nonce: "Nonce",
  alg: "Algorithm",
  typ: "Type",
  kid: "Key ID",
  cty: "Content type",
};
