"use client";
import { useDeferredValue, useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { Group, PrimaryButton, Privacy, SecondaryButton, Seg, Summary, TextField } from "@/components/ui";
import { Workbench } from "@/components/tool/Workbench";
import { copyText, downloadBlob } from "@/lib/download";
import { formatBytes, plural, uid } from "@/lib/format";
import { TYPES, format, generate, keysOf, type Field, type FieldType, type Format } from "@/lib/mock";
import "@/styles/mock-data-generator.css";

type Template = "users" | "employees" | "customers" | "orders";
const f = (name: string, type: FieldType): Field => ({ id: `${name}-${type}`, name, type });
const TEMPLATES: Record<Template, { label: string; table: string; fields: Field[] }> = {
  users: { label: "Users", table: "users", fields: [f("id", "id"), f("name", "fullName"), f("email", "email"), f("username", "username"), f("signed_up", "date"), f("status", "status")] },
  employees: { label: "Employees", table: "employees", fields: [f("id", "id"), f("first_name", "firstName"), f("last_name", "lastName"), f("job_title", "jobTitle"), f("company", "company"), f("phone", "phone"), f("city", "city")] },
  customers: { label: "Customers", table: "customers", fields: [f("id", "uuid"), f("name", "fullName"), f("email", "email"), f("phone", "phone"), f("street", "street"), f("city", "city"), f("postcode", "zip"), f("country", "country")] },
  orders: { label: "Orders", table: "orders", fields: [f("order_id", "id"), f("customer_id", "uuid"), f("total", "price"), f("paid", "boolean"), f("status", "status"), f("created_at", "datetime")] },
};
const FORMATS: { value: Format; label: string; ext: string; mime: string }[] = [
  { value: "json", label: "JSON", ext: "json", mime: "application/json" },
  { value: "csv", label: "CSV", ext: "csv", mime: "text/csv" },
  { value: "sql", label: "SQL", ext: "sql", mime: "application/sql" },
  { value: "ndjson", label: "NDJSON", ext: "ndjson", mime: "application/x-ndjson" },
];
const MAX_ROWS = 10000;
const PREVIEW = 30;
const START_SEED = 20260101;

export default function MockDataGenerator() {
  const [template, setTemplate] = useState<Template | "">("users");
  const [fields, setFields] = useState<Field[]>(TEMPLATES.users.fields);
  const [rowsText, setRowsText] = useState("100");
  const [fmt, setFmt] = useState<Format>("json");
  const [table, setTable] = useState("users");
  const [seed, setSeed] = useState(START_SEED);

  const n = Number(rowsText);
  const rowsOk = Number.isInteger(n) && n >= 1 && n <= MAX_ROWS;
  const rows = rowsOk ? n : Math.min(MAX_ROWS, Math.max(1, Math.round(n) || 1));
  const live = fields.filter((x) => x.name.trim());
  const keys = keysOf(live);
  const dupes = live.length - keys.length;

  const dFields = useDeferredValue(live);
  const dRows = useDeferredValue(rows);
  const data = useMemo(() => (dFields.length ? generate(dFields, dRows, seed) : []), [dFields, dRows, seed]);
  const dKeys = useMemo(() => keysOf(dFields), [dFields]);
  const out = useMemo(() => (data.length ? format(data, dKeys, fmt, table) : ""), [data, dKeys, fmt, table]);
  const preview = useMemo(() => (data.length ? format(data.slice(0, PREVIEW), dKeys, fmt, table) : ""), [data, dKeys, fmt, table]);
  const meta = FORMATS.find((x) => x.value === fmt)!;
  const fileName = `${(table.trim() || "data").replace(/[^\w-]+/g, "_")}.${meta.ext}`;

  const update = (id: string, p: Partial<Field>) => {
    setTemplate("");
    setFields((fs) => fs.map((x) => (x.id === id ? { ...x, ...p } : x)));
  };

  const applyTemplate = (t: Template) => {
    setTemplate(t);
    setFields(TEMPLATES[t].fields);
    setTable(TEMPLATES[t].table);
  };

  return (
    <Workbench
      onReset={() => {
        applyTemplate("users");
        setRowsText("100");
        setFmt("json");
        setSeed(START_SEED);
      }}
      work={
        <>
          <div className="md-f">
            <div className="ph2">
              Fields
              <span className="md-n">{plural(fields.length, "field")}</span>
              <span className="sp" />
              <button className="btn sm ghost" onClick={() => setSeed(Math.floor(Math.random() * 2 ** 31))}>
                <Icon name="refresh2" />
                Shuffle
              </button>
            </div>
            <div className="md-list">
              {fields.map((x, i) => (
                <div className="md-row" key={x.id}>
                  <span className="md-i">{i + 1}</span>
                  <input className="md-name" value={x.name} onChange={(e) => update(x.id, { name: e.target.value })} spellCheck={false} placeholder="field_name" aria-label={`Field ${i + 1} name`} aria-invalid={!x.name.trim()} />
                  <select className="md-type" value={x.type} onChange={(e) => update(x.id, { type: e.target.value as FieldType })} aria-label={`Field ${i + 1} type`}>
                    {(Object.keys(TYPES) as FieldType[]).map((t) => (
                      <option key={t} value={t}>
                        {TYPES[t]}
                      </option>
                    ))}
                  </select>
                  <span className="md-ex">{data[0] && x.name.trim() ? String(data[0][x.name.trim()] ?? "") : ""}</span>
                  <button
                    className="ibtn"
                    onClick={() => {
                      setTemplate("");
                      setFields((fs) => fs.filter((y) => y.id !== x.id));
                    }}
                    disabled={fields.length === 1}
                    aria-label={`Remove ${x.name || "field"}`}
                  >
                    <Icon name="trash" />
                  </button>
                </div>
              ))}
            </div>
            <div className="md-add">
              <button
                className="btn sm ghost"
                disabled={fields.length >= 30}
                onClick={() => {
                  setTemplate("");
                  const name = `field_${fields.length + 1}`;
                  setFields((fs) => [...fs, { id: uid(), name, type: "sentence" }]);
                }}
              >
                <Icon name="add" />
                Add field
              </button>
              {dupes > 0 && <span className="md-warn">Two fields share a name, so only one column is kept.</span>}
            </div>
          </div>
          <div className="md-out">
            <div className="ph2">
              Preview
              <span className="md-n">{data.length > PREVIEW ? `first ${PREVIEW} of ${data.length.toLocaleString()} rows` : plural(data.length, "row")}</span>
              <span className="sp" />
              <button className="btn sm ghost" disabled={!out} onClick={() => copyText(out, `${plural(data.length, "row")} copied`)}>
                <Icon name="copy" />
                Copy all
              </button>
            </div>
            {out ? (
              <pre className="code md-code" tabIndex={0} aria-label="Data preview">
                {preview}
                {data.length > PREVIEW && <span className="md-more">{`\n… ${(data.length - PREVIEW).toLocaleString()} more rows in the download`}</span>}
              </pre>
            ) : (
              <div className="err soft">Give at least one field a name to see data here.</div>
            )}
          </div>
        </>
      }
      settings={
        <>
          <Group label="Start from">
            <Seg label="Start from" wrap options={(Object.keys(TEMPLATES) as Template[]).map((t) => ({ value: t, label: TEMPLATES[t].label }))} value={template as Template} onChange={applyTemplate} />
          </Group>
          <TextField label="Rows" type="number" value={rowsText} onChange={setRowsText} bad={!rowsOk} hint={rowsOk ? `Up to ${MAX_ROWS.toLocaleString()}.` : `Enter a whole number from 1 to ${MAX_ROWS.toLocaleString()}.`} />
          <Group label="Format">
            <Seg label="Format" options={FORMATS} value={fmt} onChange={setFmt} />
          </Group>
          {fmt === "sql" && <TextField label="Table name" value={table} onChange={setTable} mono placeholder="users" />}
        </>
      }
      action={
        <>
          <Summary
            rows={[
              ["Rows", data.length.toLocaleString()],
              ["Size", out ? formatBytes(new Blob([out]).size) : "–"],
            ]}
          />
          <PrimaryButton icon="document-download" disabled={!out || !rowsOk} onClick={() => downloadBlob(new Blob([out], { type: meta.mime }), fileName)}>
            Download .{meta.ext}
          </PrimaryButton>
          <SecondaryButton icon="copy" disabled={!out || !rowsOk} onClick={() => copyText(out, `${plural(data.length, "row")} copied`)}>
            Copy {meta.label}
          </SecondaryButton>
          <Privacy text="Made on your device. All data is fictional." />
        </>
      }
    />
  );
}
