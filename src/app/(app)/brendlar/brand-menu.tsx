"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Modal from "@/components/modal";
import { deleteBrand, setBrandStatus } from "@/app/brand-actions";

/** Qator menyusi: Arxivlash (T6), Arxivdan chiqarish, O'chirish (faqat admin, T7) */
export default function BrandMenu({ id, name, status, isAdmin }: { id: number; name: string; status: string; isAdmin: boolean }) {
  const [open, setOpen] = useState(false);
  const [dlg, setDlg] = useState<"" | "archive" | "delete">("");
  const [typed, setTyped] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <div className="menu" onClick={(e) => e.preventDefault()}>
      <button className="btn ghost sm" aria-label="Amallar" onClick={() => setOpen((o) => !o)}>⋯</button>
      {open && (
        <div onMouseLeave={() => setOpen(false)}>
          {status === "active" ? (
            <button onClick={() => { setOpen(false); setDlg("archive"); }}>Arxivlash</button>
          ) : (
            <button onClick={async () => { setOpen(false); await setBrandStatus(id, "active"); router.refresh(); }}>Arxivdan chiqarish</button>
          )}
          {isAdmin && <button style={{ color: "var(--bad)" }} onClick={() => { setOpen(false); setDlg("delete"); }}>O&apos;chirish</button>}
        </div>
      )}
      {dlg === "archive" && (
        <Modal title="Arxivlash" onClose={() => setDlg("")}>
          <p style={{ margin: 0 }}>&quot;{name}&quot; arxivlansinmi? Agentlar to&apos;xtaydi, ma&apos;lumotlar saqlanadi.</p>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button className="btn ghost" onClick={() => setDlg("")}>Bekor qilish</button>
            <button className="btn" onClick={async () => { await setBrandStatus(id, "archived"); setDlg(""); router.refresh(); }}>Arxivlash</button>
          </div>
        </Modal>
      )}
      {dlg === "delete" && (
        <Modal title="Brendni o'chirish" onClose={() => setDlg("")}>
          <p style={{ margin: 0 }}>&quot;{name}&quot; butunlay o&apos;chiriladi: fayllar, kontent, moliya. Tasdiqlash uchun brend nomini yozing.</p>
          <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={name} autoFocus />
          {err && <div className="err">{err}</div>}
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button className="btn ghost" onClick={() => setDlg("")}>Bekor qilish</button>
            <button className="btn bad" disabled={typed.trim() !== name || busy} onClick={async () => {
              setBusy(true);
              const r = await deleteBrand(id, typed);
              setBusy(false);
              if (r?.error) setErr(r.error);
            }}>O&apos;chirish</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
