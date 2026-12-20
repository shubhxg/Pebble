/** Seeded fake data for the Mock Data Generator. Uses reserved example domains, 555-01xx phones and TEST-NET IPs. */

export const TYPES = {
  id: "Row number",
  uuid: "UUID",
  firstName: "First name",
  lastName: "Last name",
  fullName: "Full name",
  email: "Email",
  username: "Username",
  phone: "Phone",
  company: "Company",
  jobTitle: "Job title",
  street: "Street address",
  city: "City",
  country: "Country",
  zip: "Postcode",
  date: "Date",
  datetime: "Date and time",
  number: "Number (1–1000)",
  price: "Price",
  boolean: "True / false",
  url: "Website",
  ip: "IP address",
  color: "Colour hex",
  sentence: "Sentence",
  status: "Status",
} as const;
export type FieldType = keyof typeof TYPES;
export type Field = { id: string; name: string; type: FieldType };
export type Format = "json" | "csv" | "sql" | "ndjson";

const FIRST = ["Ava", "Liam", "Maya", "Noah", "Zara", "Ethan", "Aisha", "Lucas", "Mei", "Omar", "Sofia", "Arjun", "Chloe", "Mateo", "Hana", "Leo", "Priya", "Elias", "Nora", "Kenji", "Amara", "Diego", "Isla", "Yusuf", "Freya", "Ravi", "Lena", "Tomás", "Ines", "Kai", "Emma", "Jonas", "Leila", "Sam", "Ana", "Felix", "Rosa", "Ibrahim", "Julia", "Theo", "Aiko", "Marco", "Nia", "Oscar", "Sara", "Victor", "Yara", "Ben", "Clara", "Dev"];
const LAST = ["Patel", "Smith", "García", "Chen", "Okafor", "Müller", "Rossi", "Nguyen", "Kim", "Silva", "Johnson", "Khan", "Novak", "Tanaka", "Dubois", "Haddad", "Larsen", "O'Connor", "Ivanova", "Mendes", "Brown", "Sato", "Fischer", "Lopez", "Wilson", "Ahmed", "Costa", "Jensen", "Moreau", "Singh", "Andersen", "Park", "Ali", "Becker", "Reyes", "Hughes", "Kowalski", "Martin", "Yilmaz", "Clarke"];
const CITIES: [string, string][] = [["Lisbon", "Portugal"], ["Toronto", "Canada"], ["Berlin", "Germany"], ["Bengaluru", "India"], ["Austin", "United States"], ["Melbourne", "Australia"], ["Osaka", "Japan"], ["Nairobi", "Kenya"], ["São Paulo", "Brazil"], ["Copenhagen", "Denmark"], ["Seoul", "South Korea"], ["Dublin", "Ireland"], ["Mexico City", "Mexico"], ["Amsterdam", "Netherlands"], ["Singapore", "Singapore"], ["Cape Town", "South Africa"], ["Barcelona", "Spain"], ["Manchester", "United Kingdom"], ["Lyon", "France"], ["Istanbul", "Turkey"], ["Warsaw", "Poland"], ["Auckland", "New Zealand"], ["Seattle", "United States"], ["Pune", "India"], ["Milan", "Italy"], ["Stockholm", "Sweden"], ["Lagos", "Nigeria"], ["Vancouver", "Canada"], ["Kyoto", "Japan"], ["Dubai", "United Arab Emirates"]];
const COMPANY_A = ["North", "Blue", "Bright", "Silver", "Quiet", "Swift", "Green", "Clear", "Open", "Little", "Copper", "Maple", "Harbor", "Pixel", "Cedar", "Lumen"];
const COMPANY_B = ["Labs", "Works", "Studio", "Systems", "Co", "Collective", "Partners", "Digital", "Health", "Logistics", "Foods", "Analytics", "Cloud", "Design"];
const JOBS = ["Product Designer", "Software Engineer", "Data Analyst", "Marketing Manager", "Customer Success Lead", "Account Executive", "Operations Manager", "Frontend Developer", "Backend Engineer", "UX Researcher", "Content Strategist", "HR Partner", "Finance Analyst", "Project Manager", "QA Engineer", "DevOps Engineer", "Sales Manager", "Support Specialist", "Brand Designer", "Engineering Manager"];
const STREETS = ["Oak Street", "Maple Avenue", "Station Road", "Park Lane", "River Road", "Hill Street", "Church Street", "Garden Way", "Mill Lane", "Market Square", "Lake Drive", "Elm Close", "King Street", "Harbour Road", "Willow Grove"];
const WORDS = "the quick team ships small updates every week with care while users enjoy faster pages clean design better search simple settings and friendly support across all devices".split(" ");
const STATUS = ["active", "pending", "inactive", "suspended"];
const DOMAINS = ["example.com", "example.org", "example.net"];

/** Mulberry32: tiny, fast, good enough for test data, and repeatable from a seed. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ascii = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]/g, "").toLowerCase();

export function generate(fields: Field[], rows: number, seed: number): Record<string, unknown>[] {
  const r = rng(seed);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)];
  const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
  const hex = (n: number) => Array.from({ length: n }, () => Math.floor(r() * 16).toString(16)).join("");
  const now = Date.UTC(2026, 0, 1);
  const out: Record<string, unknown>[] = [];
  for (let i = 0; i < rows; i++) {
    // One person per row, so name, email and username agree with each other.
    const first = pick(FIRST);
    const last = pick(LAST);
    const [city, country] = pick(CITIES);
    const row: Record<string, unknown> = {};
    for (const f of fields) {
      const key = f.name.trim() || f.type;
      let v: unknown;
      switch (f.type) {
        case "id": v = i + 1; break;
        case "uuid": v = `${hex(8)}-${hex(4)}-4${hex(3)}-${"89ab"[int(0, 3)]}${hex(3)}-${hex(12)}`; break;
        case "firstName": v = first; break;
        case "lastName": v = last; break;
        case "fullName": v = `${first} ${last}`; break;
        case "email": v = `${ascii(first)}.${ascii(last)}${r() < 0.3 ? int(1, 99) : ""}@${pick(DOMAINS)}`; break;
        case "username": v = `${ascii(first)}${r() < 0.5 ? "_" : ""}${ascii(last).slice(0, int(3, 6))}${int(1, 999)}`; break;
        case "phone": v = `+1 (${int(201, 989)}) 555-01${String(int(0, 99)).padStart(2, "0")}`; break;
        case "company": v = `${pick(COMPANY_A)} ${pick(COMPANY_B)}`; break;
        case "jobTitle": v = pick(JOBS); break;
        case "street": v = `${int(1, 240)} ${pick(STREETS)}`; break;
        case "city": v = city; break;
        case "country": v = country; break;
        case "zip": v = String(int(10000, 99999)); break;
        case "date": v = new Date(now - int(0, 3 * 365) * 86400000).toISOString().slice(0, 10); break;
        case "datetime": v = new Date(now - int(0, 3 * 365 * 86400) * 1000).toISOString().replace(/\.\d{3}Z$/, "Z"); break;
        case "number": v = int(1, 1000); break;
        case "price": v = Math.round((r() * 495 + 5) * 100) / 100; break;
        case "boolean": v = r() < 0.5; break;
        case "url": v = `https://${ascii(pick(COMPANY_A))}${ascii(pick(COMPANY_B))}.example.com`; break;
        case "ip": v = `${pick(["192.0.2", "198.51.100", "203.0.113"])}.${int(1, 254)}`; break;
        case "color": v = `#${hex(6).toUpperCase()}`; break;
        case "sentence": {
          const w = Array.from({ length: int(6, 12) }, () => pick(WORDS)).join(" ");
          v = w[0].toUpperCase() + w.slice(1) + ".";
          break;
        }
        case "status": v = pick(STATUS); break;
      }
      row[key] = v;
    }
    out.push(row);
  }
  return out;
}

const csvCell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return /[",\n\r]/.test(s) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const sqlIdent = (s: string) => `"${s.replace(/"/g, '""')}"`;
const sqlVal = (v: unknown) => (typeof v === "number" ? String(v) : typeof v === "boolean" ? (v ? "TRUE" : "FALSE") : v == null ? "NULL" : `'${String(v).replace(/'/g, "''")}'`);

export function format(rows: Record<string, unknown>[], keys: string[], f: Format, table = "users"): string {
  if (f === "json") return JSON.stringify(rows, null, 2) + "\n";
  if (f === "ndjson") return rows.map((r) => JSON.stringify(r)).join("\n") + "\n";
  if (f === "csv") return [keys.map(csvCell).join(","), ...rows.map((r) => keys.map((k) => csvCell(r[k])).join(","))].join("\r\n") + "\r\n";
  const t = sqlIdent(table.trim() || "data");
  const cols = keys.map(sqlIdent).join(", ");
  // Batches of 500 rows keep each statement within common database limits.
  const out: string[] = [];
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500).map((r) => `  (${keys.map((k) => sqlVal(r[k])).join(", ")})`);
    out.push(`INSERT INTO ${t} (${cols}) VALUES\n${chunk.join(",\n")};`);
  }
  return out.join("\n\n") + "\n";
}

/** Unique column keys in field order (a repeated name is used once, its last value wins). */
export const keysOf = (fields: Field[]) => [...new Set(fields.map((f) => f.name.trim() || f.type))];
