"use client";
import { useCallback, useState } from "react";
import { Icon } from "@/components/Icon";
import { Note, PrimaryButton, Privacy, Summary, TextField } from "@/components/ui";
import { EmptyState, PDF_ACCEPT, WorkHead, Workbench } from "@/components/tool/Workbench";
import { NeedsPassword, friendlyPdfError, lockState, openForEdit, readBytes, savePdf } from "@/lib/pdf";
import { baseName, formatBytes, plural, uid } from "@/lib/format";
import { downloadMany } from "@/lib/download";
import { addRecent } from "@/lib/store";
import { toast } from "@/lib/toast";

type Item = {
  id: string;
  name: string;
  size: number;
  bytes?: Uint8Array;
  lock?: "none" | "restricted" | "password";
  state: "loading" | "ready" | "done" | "wrong" | "error";
  error?: string;
  out?: Blob;
};

export default function UnlockPdf() {
  const [items, setItems] = useState<Item[]>([]);
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  const patch = (id: string, p: Partial<Item>) => setItems((xs) => xs.map((i) => (i.id === id ? { ...i, ...p } : i)));

  const add = useCallback(async (files: File[]) => {
    const fresh: Item[] = files.map((f) => ({ id: uid(), name: f.name, size: f.size, state: "loading" }));
    setItems((xs) => [...xs, ...fresh]);
    addRecent(
      files.map((f) => f.name),
      "unlock-pdf",
    );
    for (let k = 0; k < files.length; k++) {
      try {
        const bytes = await readBytes(files[k]);
        patch(fresh[k].id, { bytes, lock: await lockState(bytes), state: "ready" });
      } catch (e) {
        patch(fresh[k].id, { state: "error", error: friendlyPdfError(e) });
      }
    }
  }, []);

  const needsPw = items.some((i) => i.lock === "password" && i.state !== "done");
  const unlockable = items.filter((i) => i.bytes && i.lock !== "none" && i.state !== "error");

  const unlock = async () => {
    setBusy(true);
    const outs: { name: string; blob: Blob }[] = [];
    let wrong = 0;
    for (const it of unlockable) {
      try {
        const doc = await openForEdit(it.bytes!, it.lock === "password" ? pw : "");
        const blob = await savePdf(doc);
        patch(it.id, { state: "done", out: blob });
        outs.push({ name: `${baseName(it.name)}-unlocked.pdf`, blob });
      } catch (e) {
        if (e instanceof NeedsPassword) {
          wrong++;
          patch(it.id, { state: "wrong" });
        } else patch(it.id, { state: "error", error: friendlyPdfError(e) });
      }
    }
    setBusy(false);
    if (outs.length) {
      await downloadMany(outs, "unlocked-pdfs.zip");
      toast(outs.length > 1 ? `Unlocked ${outs.length} files` : "Unlocked PDF saved");
    } else if (wrong) toast("That password didn’t work. Check it and try again.", "error");
  };

  const pill = (i: Item) => {
    if (i.state === "loading") return <span className="busy" />;
    if (i.state === "error") return <span className="pill b">Can’t read</span>;
    if (i.state === "wrong") return <span className="pill b">Wrong password</span>;
    if (i.state === "done")
      return (
        <span className="pill">
          <Icon name="unlock" />
          Unlocked
        </span>
      );
    if (i.lock === "none") return <span className="pill n">Not protected</span>;
    if (i.lock === "restricted") return <span className="pill w">Restrictions only</span>;
    return (
      <span className="pill w">
        <Icon name="lock1" />
        Needs password
      </span>
    );
  };

  return (
    <Workbench
      accept={PDF_ACCEPT}
      kindLabel="PDF files"
      onFiles={add}
      work={
        items.length === 0 ? (
          <EmptyState art="unlock-pdf" title="Drop a locked PDF here" text="You’ll need the password you use to open it." formats="PDF" />
        ) : (
          <>
            <WorkHead title={plural(items.length, "file")} meta={formatBytes(items.reduce((s, i) => s + i.size, 0))} />
            <div className="rows">
              {items.map((i) => (
                <div className="row" key={i.id} style={{ cursor: "default" }}>
                  <div className="thumb doc">
                    <Icon name={i.state === "done" || i.lock === "none" ? "document-text" : "lock1"} />
                  </div>
                  <div>
                    <div className="nm">{i.name}</div>
                    <div className={i.state === "error" ? "mt bad" : "mt"}>
                      {i.state === "error"
                        ? i.error
                        : i.lock === "none"
                          ? "This file opens without a password."
                          : i.lock === "restricted"
                            ? "Opens freely but blocks printing or copying. No password needed."
                            : formatBytes(i.size)}
                    </div>
                  </div>
                  <div className="res">{pill(i)}</div>
                  <div className="ra">
                    <button className="ibtn" aria-label={`Remove ${i.name}`} onClick={() => setItems((xs) => xs.filter((x) => x.id !== i.id))}>
                      <Icon name="trash" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )
      }
      settings={
        <>
          <TextField
            label="PDF password"
            type={show ? "text" : "password"}
            value={pw}
            onChange={(v) => {
              setPw(v);
              setItems((xs) => xs.map((i) => (i.state === "wrong" ? { ...i, state: "ready" } : i)));
            }}
            placeholder={needsPw ? "Enter the password" : "Not needed for these files"}
            hint="The password you type to open the file. It never leaves this device."
          />
          <div className="grp">
            <button type="button" className="btn sm" onClick={() => setShow(!show)}>
              <Icon name={show ? "eye-slash" : "eye"} />
              {show ? "Hide password" : "Show password"}
            </button>
          </div>
          <Note kind="warn" icon="shield-tick">
            Only unlock files you own or have permission to change.
          </Note>
        </>
      }
      action={
        <>
          <Summary rows={[["Files to unlock", String(unlockable.length)]]} />
          <PrimaryButton icon="unlock" onClick={unlock} busy={busy} disabled={!unlockable.length || (needsPw && !pw)}>
            {needsPw && !pw ? "Enter the password" : unlockable.length > 1 ? "Unlock and download all" : "Unlock and download"}
          </PrimaryButton>
          <Privacy />
        </>
      }
    />
  );
}
