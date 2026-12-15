"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addIdea, clearHook, pickHook, regenHooks, rejectIdea, restoreIdea, setIdeaSeries, setTaste, toggleStar } from "@/app/zavod-bank-actions";
import { produceIdeaAction } from "@/app/zavod-ishlab-actions";

type Hook = { key: string; type: string; text: string; recommended?: boolean };
export type IdeaView = {
  id: number; topic: string; about: string; why: string; signal: string; status: string; star: boolean; taste: string | null; source: string;
  format: string; length: string | null; funnel: string; ctaType: string; rubric: string | null; rubricName: string | null;
  seriesId: number | null; seriesName: string | null; plan: { t: string; text: string }[]; hooks: Hook[]; hookKey: string | null; hookText: string; hooksPending: boolean;
};
type Res = { ok?: boolean; error?: string; msg?: string };

const FORMAT: Record<string, string> = { reels: "Reels", carousel: "Karusel", post: "Post", stories: "Stories" };
const FUNNEL: Record<string, string> = { attention: "E'tibor", trust: "Ishonch", sale: "Sotuv" };
const HOOK_TYPE: Record<string, string> = { A: "Provokatsiya", B: "Shok raqam", C: "“Siz” muammosi", D: "Savol", E: "Kinoya" };
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

function useAct() {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);
  const act = (f: () => Promise<Res>) => start(async () => {
    const r = await f();
    setMsg(r.error ? { text: r.error } : r.msg ? { ok: true, text: r.msg } : null);
    router.refresh();
  });
  return { busy, msg, act, router };
}

export function AddIdea(p: { brandId: number; series: { id: number; name: string }[] }) {
  const { busy, msg, act } = useAct();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ topic: "", about: "", seriesId: "" });
  if (!open) return <div><button className="btn ghost" onClick={() => setOpen(true)} data-testid="idea-add-open">＋ O&apos;z g&apos;oyamni qo&apos;shish</button></div>;
  return (
    <div className="card" data-testid="idea-add">
      <h3 style={{ marginTop: 0 }}>O&apos;z g&apos;oyangiz</h3>
      <p className="muted small" style={{ marginTop: 0 }}>Mavzuni yozing — agent unga 5 hook va qisqa reja yozib beradi.</p>
      <div className="grid" style={{ gap: 10 }}>
        <div className="field"><label>Mavzu</label><input className="input" value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })} placeholder="Masalan: 4 farzand bilan vaqtni qanday rejalayman" data-testid="idea-topic" /></div>
        <div className="field"><label>Qisqa tavsif (ixtiyoriy)</label><textarea className="input" rows={2} value={f.about} onChange={(e) => setF({ ...f, about: e.target.value })} data-testid="idea-about" /></div>
        {p.series.length > 0 && (
          <div className="field"><label>Seriya</label>
            <select className="input" value={f.seriesId} onChange={(e) => setF({ ...f, seriesId: e.target.value })} data-testid="idea-series">
              <option value="">— seriyasiz —</option>
              {p.series.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </div>
        )}
        <div className="row">
          <button className="btn" disabled={busy} data-testid="idea-save" onClick={() => act(async () => {
            const r = await addIdea(p.brandId, { topic: f.topic, about: f.about, seriesId: Number(f.seriesId) || null });
            if (!r.error) setF({ topic: "", about: "", seriesId: "" });
            return r;
          })}>Qo&apos;shish</button>
          <button className="btn ghost" onClick={() => setOpen(false)}>Yopish</button>
          {msg && <span className={`notice ${msg.ok ? "ok" : "bad"}`} data-testid="idea-add-msg">{msg.text}</span>}
        </div>
      </div>
    </div>
  );
}

export function IdeaCard({ idea: i, series, labels }: { idea: IdeaView; series: { id: number; name: string; format: string }[]; labels: { cta: Record<string, string>; length: Record<string, string> } }) {
  const { busy, msg, act, router } = useAct();
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<string | null>(null);
  const [own, setOwn] = useState("");
  useEffect(() => {
    if (!i.hooksPending) return;
    const t = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(t);
  }, [i.hooksPending, router]);
  const inBank = i.status === "bank";
  return (
    <div className="card" style={{ padding: 16, opacity: i.status === "rejected" ? 0.65 : 1 }} data-testid="idea" data-id={i.id} data-status={i.status}>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ flex: "1 1 320px", minWidth: 0 }}>
          <div className="row" style={{ gap: 6 }}>
            <b style={{ fontSize: 17 }} data-notr data-testid="idea-topic-text">{i.topic}</b>
            {i.source === "owner" && <span className="badge">o&apos;zim</span>}
            {i.hookKey && inBank && <span className="badge ok" data-testid="idea-ready">Hook {i.hookKey} ✓</span>}
            {!inBank && <span className={`badge ${i.status === "rejected" ? "bad" : "run"}`}>{i.status === "rejected" ? "Rad etilgan" : i.status === "done" ? "Tayyor" : "Ishlab chiqarishda"}</span>}
          </div>
          <div className="row" style={{ gap: 4, marginTop: 6 }}>
            {i.seriesName && <span className="pill" data-testid="idea-series-pill">🗂 {i.seriesName}</span>}
            {i.rubricName && <span className="pill">{i.rubricName}</span>}
            <span className="pill">{FORMAT[i.format] ?? i.format}{i.length ? ` · ${labels.length[i.length] ?? i.length}` : ""}</span>
            <span className="pill">{FUNNEL[i.funnel] ?? i.funnel}</span>
            <span className="pill">CTA: {labels.cta[i.ctaType] ?? i.ctaType}</span>
          </div>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <button className={`btn sm ${i.star ? "" : "ghost"}`} title="Tanlangan" disabled={busy} onClick={() => act(() => toggleStar(i.id))} data-testid="idea-star" aria-pressed={i.star}>★</button>
          <button className={`btn sm ${i.taste === "liked" ? "" : "ghost"}`} title="Yoqdi" disabled={busy} onClick={() => act(() => setTaste(i.id, "liked"))} data-testid="idea-like" aria-pressed={i.taste === "liked"}>👍</button>
          <button className={`btn sm ${i.taste === "disliked" ? "bad" : "ghost"}`} title="Yoqmadi" disabled={busy} onClick={() => act(() => setTaste(i.id, "disliked"))} data-testid="idea-dislike" aria-pressed={i.taste === "disliked"}>👎</button>
          {inBank && i.hookKey && <button className="btn sm" disabled={busy} onClick={() => act(() => produceIdeaAction(i.id, i.hookKey))} data-testid="idea-produce" title="1-tasdiq: g'oya + hook. Keyin ssenariy tasdig'i va tayyor kontent tasdig'i">▶ Ishlab chiqarishga</button>}
          {inBank && <button className="btn sm ghost" disabled={busy} onClick={() => act(() => rejectIdea(i.id))} data-testid="idea-reject">Rad etish</button>}
          {i.status === "rejected" && <button className="btn sm ghost" disabled={busy} onClick={() => act(() => restoreIdea(i.id))} data-testid="idea-restore">Bankka qaytarish</button>}
        </div>
      </div>
      {i.about && <p style={{ margin: "10px 0 4px" }} data-notr>{i.about}</p>}
      {(i.why || i.signal) && <p className="small muted" style={{ margin: 0 }} data-notr>{i.why}{i.signal ? <> · <b>Signal:</b> {i.signal}</> : null}</p>}
      {i.hookKey && i.hookText && <div className="notice ok small" style={{ marginTop: 8 }}><b>Tanlangan hook ({i.hookKey}):</b> <span data-notr data-testid="idea-hooktext">{i.hookText}</span></div>}
      <div className="row" style={{ marginTop: 8 }}>
        <button className="linkish small" onClick={() => setOpen(!open)} data-testid="idea-open" style={{ background: "none", border: 0, padding: 0, cursor: "pointer" }}>
          {open ? "▲ Yopish" : i.hooks.length ? `▼ 5 hook va reja${inBank && !i.hookKey ? " — hookni tanlang" : ""}` : i.hooksPending ? "Hooklar yozilmoqda…" : "▼ Batafsil"}
        </button>
        {i.hooksPending && <span className="badge run" data-testid="idea-hooks-pending">hooklar yozilmoqda</span>}
      </div>
      {open && (
        <div className="grid" style={{ gap: 12, marginTop: 10 }} data-testid="idea-detail">
          <div>
            <b className="small">5 hook</b>
            {i.hooks.length === 0 ? (
              <p className="muted small">Hooklar hali yo&apos;q.{inBank && !i.hooksPending && <> <button className="btn sm ghost" disabled={busy} onClick={() => act(() => regenHooks(i.id))} data-testid="idea-regen">5 hook yozdirish</button></>}</p>
            ) : (
              <div className="grid" style={{ gap: 6, marginTop: 6 }} data-testid="idea-hooks">
                {i.hooks.map((h) => (
                  <div key={h.key} className="row" style={{ gap: 8, alignItems: "flex-start", padding: "8px 10px", borderRadius: 12, background: i.hookKey === h.key ? "#ecf9ea" : "var(--surface2)" }} data-hook={h.key}>
                    <span className="badge" title={h.type}>{h.key}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="small muted">{HOOK_TYPE[h.key] ?? h.type}{h.recommended && <span className="badge ok" style={{ marginLeft: 6 }} data-testid="hook-rec">agent tavsiyasi</span>}</div>
                      {edit === h.key ? (
                        <div className="row" style={{ marginTop: 4 }}>
                          <input className="input" value={own} onChange={(e) => setOwn(e.target.value)} data-testid="hook-edit-input" />
                          <span className={`small ${words(own) > 14 ? "" : "muted"}`} style={{ color: words(own) > 14 ? "var(--bad)" : undefined }}>{words(own)}/14</span>
                          <button className="btn sm" disabled={busy} onClick={() => act(async () => { const r = await pickHook(i.id, h.key, own); if (!r.error) setEdit(null); return r; })} data-testid="hook-edit-save">Saqlash va tanlash</button>
                          <button className="btn sm ghost" onClick={() => setEdit(null)}>Bekor</button>
                        </div>
                      ) : <div data-notr>{h.text}</div>}
                    </div>
                    {inBank && edit !== h.key && (
                      <div className="row" style={{ gap: 4 }}>
                        {i.hookKey === h.key
                          ? <button className="btn sm ghost" disabled={busy} onClick={() => act(() => clearHook(i.id))} data-testid="hook-unpick">Bekor qilish</button>
                          : <button className="btn sm" disabled={busy} onClick={() => act(() => pickHook(i.id, h.key))} data-testid="hook-pick">Tanlash</button>}
                        <button className="btn sm ghost" title="O'zgartirish" onClick={() => { setEdit(h.key); setOwn(h.text); }} data-testid="hook-edit">✎</button>
                      </div>
                    )}
                  </div>
                ))}
                {inBank && <div><button className="btn sm ghost" disabled={busy || i.hooksPending} onClick={() => act(() => regenHooks(i.id))} data-testid="idea-regen">↻ Boshqa 5 hook</button></div>}
              </div>
            )}
          </div>
          {i.plan.length > 0 && (
            <div>
              <b className="small">Reja</b>
              <ol className="small" style={{ margin: "6px 0 0", paddingLeft: 20 }} data-notr data-testid="idea-plan">{i.plan.map((b, k) => <li key={k}><span className="muted">{b.t}</span> {b.text}</li>)}</ol>
            </div>
          )}
          {inBank && series.length > 0 && (
            <div className="row small">
              <span className="muted">Seriya:</span>
              <select className="input" style={{ width: "auto", padding: "6px 10px", fontSize: 14 }} value={i.seriesId ?? ""} disabled={busy}
                onChange={(e) => act(() => setIdeaSeries(i.id, Number(e.target.value) || null))} data-testid="idea-set-series">
                <option value="">— seriyasiz —</option>
                {series.filter((x) => x.format === "any" || x.format === i.format || x.id === i.seriesId).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </div>
          )}
        </div>
      )}
      {msg && <div className={`notice small ${msg.ok ? "ok" : "bad"}`} style={{ marginTop: 8 }} data-testid="idea-msg">{msg.text}</div>}
    </div>
  );
}
