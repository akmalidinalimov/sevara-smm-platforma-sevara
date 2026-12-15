"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveLabSkills, saveZavodSetting } from "@/app/zavod-actions";

export default function SettingsForm(p: { brandId: number; enabled: boolean; autopilot: boolean; bankTarget: number }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [f, setF] = useState({ enabled: p.enabled, autopilot: p.autopilot, bankTarget: String(p.bankTarget) });
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);
  const save = () => start(async () => {
    const r = await saveZavodSetting(p.brandId, { enabled: f.enabled, autopilot: f.autopilot, bankTarget: Number(f.bankTarget) });
    setMsg(r.error ? { text: r.error } : { ok: true, text: "Saqlandi." });
    if (!r.error) router.refresh();
  });
  return (
    <div className="card" data-testid="zavod-settings">
      <h3 style={{ marginTop: 0 }}>Sozlama</h3>
      <label className="row"><input type="checkbox" checked={f.enabled} onChange={(e) => setF({ ...f, enabled: e.target.checked })} data-testid="set-enabled" /> Kontent zavodi shu brendda yoqilgan</label>
      <p className="muted small" style={{ margin: "4px 0 12px 26px" }}>O&apos;chirsangiz — hamma avtomat ishlar to&apos;xtaydi, ma&apos;lumotlar saqlanadi.</p>
      <label className="row"><input type="checkbox" checked={f.autopilot} onChange={(e) => setF({ ...f, autopilot: e.target.checked })} data-testid="set-autopilot" /> Avtopilot: har kuni 07:00 tahlil, bankni to&apos;ldirish, yakshanba 10:00 haftalik reja</label>
      <p className="muted small" style={{ margin: "4px 0 12px 26px" }}>Kompyuter (server) yoqiq bo&apos;lgandagina ishlaydi. Har ish Claude obunasidan foydalanadi.</p>
      <label className="row">Bankdagi g&apos;oyalar soni (maqsad): <input type="number" min={10} max={200} value={f.bankTarget} onChange={(e) => setF({ ...f, bankTarget: e.target.value })} style={{ width: 90 }} data-testid="set-target" /></label>
      <div className="row" style={{ marginTop: 14 }}>
        <button className="btn" disabled={busy} onClick={save} data-testid="set-save">Saqlash</button>
        {msg && <span className={`notice ${msg.ok ? "ok" : "bad"}`} data-testid="set-msg">{msg.text}</span>}
      </div>
    </div>
  );
}

/** Umumiy (hamma brend): zavod standartlari Content Lab'dagi reels/motion/karusel agentlariga ham qo'llansinmi */
export function LabSkillsForm(p: { on: boolean }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [on, setOn] = useState(p.on);
  const toggle = (v: boolean) => { setOn(v); start(async () => { await saveLabSkills(v); router.refresh(); }); };
  return (
    <div className="card" data-testid="lab-skills">
      <h3 style={{ marginTop: 0 }}>Content Lab bilan bog&apos;lash</h3>
      <label className="row"><input type="checkbox" checked={on} disabled={busy} onChange={(e) => toggle(e.target.checked)} data-testid="lab-skills-on" /> Zavod standartlari Content Lab&apos;da ham ishlatilsin</label>
      <p className="muted small" style={{ margin: "4px 0 0 26px" }}>Yoqiq bo&apos;lsa: reels ssenariysi (5 hook turi, so&apos;z byudjeti, CTA), motion video standarti va karusel qoidalari Content Lab&apos;dagi barcha kontentga ham qo&apos;llanadi. Hamma brendga tegishli. O&apos;chirsangiz — Content Lab avvalgidek ishlaydi.</p>
    </div>
  );
}
