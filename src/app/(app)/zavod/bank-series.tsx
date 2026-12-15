"use client";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createSeries, deleteSeries, seriesIdeas, toggleSeries, updateSeries } from "@/app/zavod-bank-actions";

export type SeriesView = { id: number; name: string; rubric: string; rubricName: string | null; format: string; desc: string; active: boolean; bank: number; total: number; pending: boolean };
type Res = { ok?: boolean; error?: string; msg?: string };
const FORMATS: [string, string][] = [["any", "Har qanday"], ["reels", "Reels"], ["carousel", "Karusel"], ["post", "Post"], ["stories", "Stories"]];
const FMT = Object.fromEntries(FORMATS);
const EMPTY = { name: "", rubric: "", format: "any", desc: "" };

function SeriesForm(p: { init: typeof EMPTY; rubrics: { key: string; name: string }[]; busy: boolean; onSave: (v: typeof EMPTY) => void; onCancel?: () => void; label: string }) {
  const [f, setF] = useState(p.init);
  return (
    <div className="grid" style={{ gap: 10 }} data-testid="series-form">
      <div className="field"><label>Seriya nomi</label><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Masalan: Ona va lider kundaligi" data-testid="series-name" /></div>
      <div className="row" style={{ alignItems: "flex-end" }}>
        <div className="field" style={{ flex: "1 1 180px" }}><label>Rubrika</label>
          <select className="input" value={f.rubric} onChange={(e) => setF({ ...f, rubric: e.target.value })} data-testid="series-rubric">
            <option value="">— rubrikasiz —</option>
            {p.rubrics.map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}
          </select>
        </div>
        <div className="field" style={{ flex: "1 1 150px" }}><label>Format</label>
          <select className="input" value={f.format} onChange={(e) => setF({ ...f, format: e.target.value })} data-testid="series-format">
            {FORMATS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
      </div>
      <div className="field"><label>Seriya g&apos;oyasi (agent shunga qarab yozadi)</label><textarea className="input" rows={3} value={f.desc} onChange={(e) => setF({ ...f, desc: e.target.value })} placeholder="Har epizodda nima bo'ladi, qanday ohangda, kimga" data-testid="series-desc" /></div>
      <div className="row">
        <button className="btn" disabled={p.busy} onClick={() => p.onSave(f)} data-testid="series-save">{p.label}</button>
        {p.onCancel && <button className="btn ghost" onClick={p.onCancel}>Bekor</button>}
      </div>
    </div>
  );
}

export default function SeriesBoard(p: { brandId: number; brandSlug: string; series: SeriesView[]; rubrics: { key: string; name: string }[] }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);
  const [edit, setEdit] = useState<number | null>(null);
  const [formKey, setFormKey] = useState(0);
  const pending = p.series.some((x) => x.pending);
  useEffect(() => {
    if (!pending) return;
    const t = setInterval(() => router.refresh(), 2500);
    return () => clearInterval(t);
  }, [pending, router]);
  const act = (f: () => Promise<Res>, after?: () => void) => start(async () => {
    const r = await f();
    setMsg(r.error ? { text: r.error } : { ok: true, text: r.msg ?? "Saqlandi." });
    if (!r.error) after?.();
    router.refresh();
  });
  return (
    <div className="grid" data-testid="series-tab">
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Seriyalar</h3>
        <p className="muted small" style={{ marginTop: 0 }}>Seriya — takrorlanadigan rukn (masalan, har hafta bir xil formatdagi epizod). Ularni o&apos;zingiz yaratasiz; agent g&apos;oyalarni shu seriyalarga bo&apos;lib yozadi va bankda ulushini kuzatadi.</p>
        {msg && <div className={`notice ${msg.ok ? "ok" : "bad"}`} style={{ marginBottom: 10 }} data-testid="series-msg">{msg.text}</div>}
        {p.series.length === 0 ? <p className="muted" data-testid="series-empty">Hali seriya yo&apos;q. Birinchisini pastda yarating.</p> : (
          <div className="grid" style={{ gap: 10 }} data-testid="series-list">
            {p.series.map((x) => (
              <div key={x.id} className="card" style={{ padding: 14, opacity: x.active ? 1 : 0.6 }} data-testid="series" data-id={x.id}>
                {edit === x.id ? (
                  <SeriesForm init={{ name: x.name, rubric: x.rubric, format: x.format, desc: x.desc }} rubrics={p.rubrics} busy={busy} label="Saqlash"
                    onSave={(v) => act(() => updateSeries(x.id, v), () => setEdit(null))} onCancel={() => setEdit(null)} />
                ) : (
                  <>
                    <div className="row" style={{ justifyContent: "space-between" }}>
                      <div className="row" style={{ gap: 6 }}>
                        <b style={{ fontSize: 16 }} data-notr data-testid="series-title">{x.name}</b>
                        {x.rubricName && <span className="pill">{x.rubricName}</span>}
                        <span className="pill">{FMT[x.format] ?? x.format}</span>
                        {!x.active && <span className="badge warn">to&apos;xtatilgan</span>}
                        {x.pending && <span className="badge run" data-testid="series-pending">g&apos;oyalar yozilmoqda</span>}
                      </div>
                      <span className="small"><span className="muted">Bankda</span> <b data-testid="series-bank">{x.bank}</b> <span className="muted">· jami {x.total}</span></span>
                    </div>
                    {x.desc && <p className="small" style={{ margin: "8px 0 0" }} data-notr>{x.desc}</p>}
                    <div className="row" style={{ marginTop: 10, gap: 6 }}>
                      {x.active && <button className="btn sm" disabled={busy || x.pending} onClick={() => act(() => seriesIdeas(x.id, 5))} data-testid="series-gen">💡 5 ta g&apos;oya</button>}
                      <Link className="btn sm ghost" href={`/zavod?brand=${p.brandSlug}&tab=bank&f=all&s=${x.id}`}>G&apos;oyalarni ko&apos;rish</Link>
                      <button className="btn sm ghost" onClick={() => setEdit(x.id)} data-testid="series-edit">✎ Tahrirlash</button>
                      <button className="btn sm ghost" disabled={busy} onClick={() => act(() => toggleSeries(x.id))} data-testid="series-toggle">{x.active ? "To'xtatish" : "Qayta yoqish"}</button>
                      {x.total === 0 && <button className="btn sm ghost" disabled={busy} onClick={() => act(() => deleteSeries(x.id))} data-testid="series-delete">O&apos;chirish</button>}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="card" data-testid="series-new">
        <h3 style={{ marginTop: 0 }}>Yangi seriya</h3>
        <SeriesForm key={formKey} init={EMPTY} rubrics={p.rubrics} busy={busy} label="Seriya yaratish" onSave={(v) => act(() => createSeries(p.brandId, v), () => setFormKey((k) => k + 1))} />
      </div>
    </div>
  );
}
