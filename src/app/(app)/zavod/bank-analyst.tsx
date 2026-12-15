"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveAnalystSettings } from "@/app/zavod-bank-actions";

/** Tahlilchi sozlamasi: raqobatchilar va Direct savollari (IG handle — brend profilida, D78: hozir bo'sh bo'lishi mumkin) */
export default function AnalystConfig(p: { brandId: number; brandSlug: string; igHandle: string; competitors: string[]; directQuestions: string[] }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [f, setF] = useState({ competitors: p.competitors.join("\n"), directQuestions: p.directQuestions.join("\n") });
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);
  const save = () => start(async () => {
    const r = await saveAnalystSettings(p.brandId, f);
    setMsg(r.error ? { text: r.error } : { ok: true, text: r.msg ?? "Saqlandi." });
    if (!r.error) router.refresh();
  });
  return (
    <div className="card" data-testid="analyst-config">
      <h3 style={{ marginTop: 0 }}>Tahlil manbalari</h3>
      <div className="small" style={{ marginBottom: 10 }}>
        <span className="muted">Instagram:</span>{" "}
        {p.igHandle ? <b data-notr data-testid="ig-handle">@{p.igHandle}</b> : <span className="badge warn" data-testid="ig-empty">hali kiritilmagan</span>}{" "}
        <Link className="linkish" href={`/brendlar/${p.brandSlug}`}>brend profilida</Link>
      </div>
      <div className="field"><label>Raqobatchilar (har qatorda bitta Instagram nomi)</label>
        <textarea className="input" rows={4} value={f.competitors} onChange={(e) => setF({ ...f, competitors: e.target.value })} placeholder={"profil_nomi\nboshqa_profil"} data-testid="cfg-competitors" />
      </div>
      <div className="field" style={{ marginTop: 10 }}><label>Direct&apos;da ko&apos;p beriladigan savollar (ixtiyoriy, keyin)</label>
        <textarea className="input" rows={3} value={f.directQuestions} onChange={(e) => setF({ ...f, directQuestions: e.target.value })} placeholder="Har qatorda bitta savol" data-testid="cfg-questions" />
      </div>
      <p className="muted small">Bo&apos;sh qolsa — agent taxmin qilmaydi, faqat ochiq manbalardan oladi.</p>
      <div className="row">
        <button className="btn" disabled={busy} onClick={save} data-testid="cfg-save">Saqlash</button>
        {msg && <span className={`notice ${msg.ok ? "ok" : "bad"}`} data-testid="cfg-msg">{msg.text}</span>}
      </div>
    </div>
  );
}
