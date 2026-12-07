/// <reference lib="webworker" />
type Req = { id: number; pattern: string; flags: string; text: string; replace: string | null };
export type RegexMatch = { index: number; text: string; groups: (string | undefined)[]; named: Record<string, string | undefined> | null };

self.onmessage = (e: MessageEvent<Req>) => {
  const { id, pattern, flags, text, replace } = e.data;
  try {
    const re = new RegExp(pattern, flags);
    const matches: RegexMatch[] = [];
    if (pattern) {
      if (re.global || re.sticky) {
        let m: RegExpExecArray | null;
        re.lastIndex = 0;
        while ((m = re.exec(text)) && matches.length < 2000) {
          matches.push({ index: m.index, text: m[0], groups: m.slice(1), named: m.groups ? { ...m.groups } : null });
          if (m[0] === "") re.lastIndex += 1;
        }
      } else {
        const m = re.exec(text);
        if (m) matches.push({ index: m.index, text: m[0], groups: m.slice(1), named: m.groups ? { ...m.groups } : null });
      }
    }
    const replaced = replace != null && pattern ? text.replace(re, replace) : null;
    (self as unknown as Worker).postMessage({ id, matches, replaced, capped: matches.length >= 2000 });
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, error: String((err as Error).message || err) });
  }
};
