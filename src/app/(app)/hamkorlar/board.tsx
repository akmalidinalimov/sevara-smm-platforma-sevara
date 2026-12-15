"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteLead, moveLead, saveLead } from "@/app/partner-actions";
import { OBJECTIONS, SOURCES, STAGE_LABEL, STAGES, nextStage, type Stage } from "@/lib/partners";

type Lead = { id: number; name: string; contact: string; source: string; itemId: number | null; stage: string; objection: string | null; nextStep: string; nextDate: string | null; note: string };
type Obj = { key: string; client_says: string; answer: string };
const SRC = Object.fromEntries(SOURCES);
const OBJ = Object.fromEntries(OBJECTIONS);
const empty = { name: "", contact: "", source: "direct", itemId: "", nextStep: "", nextDate: "", note: "" };

export default function Board(props: { brandId: number; today: string; leads: Lead[]; items: { id: number; title: string }[]; kitObjections: Obj[] }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);
  const [form, setForm] = useState<(typeof empty & { id?: number }) | null>(null);
  const [open, setOpen] = useState<Lead | null>(null);
  const [copied, setCopied] = useState(false);
  const say = (r: { ok?: boolean; error?: string; msg?: string }) => { setMsg(r.error ? { text: r.error } : r.msg ? { ok: true, text: r.msg } : null); if (!r.error) router.refresh(); return !r.error; };
  const submit = () => start(async () => {
    if (!form) return;
    const r = await saveLead({ id: form.id, brandId: props.brandId, name: form.name, contact: form.contact, source: form.source, itemId: form.itemId ? Number(form.itemId) : null, nextStep: form.nextStep, nextDate: form.nextDate, note: form.note });
    if (say(r)) setForm(null);
  });
  const move = (id: number, stage: string, objection?: string | null) => start(async () => { say(await moveLead(id, stage, objection)); setOpen(null); });
  const answer = (key: string | null) => props.kitObjections.find((o) => o.key === key);
  const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ruxsat yo'q */ } };

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 10 }}>
        <h3 style={{ margin: 0 }}>Lidlar</h3>
        <button className="btn sm" onClick={() => setForm({ ...empty })} data-testid="lead-add">+ Lid</button>
      </div>
      {msg && <div className={`notice ${msg.ok ? "ok" : "bad"}`} style={{ marginBottom: 10 }} data-testid="lead-msg">{msg.text}</div>}
      <div className="kanban" style={{ display: "grid", gridAutoFlow: "column", gridAutoColumns: "minmax(200px,1fr)", gap: 10, overflowX: "auto", paddingBottom: 6, scrollSnapType: "x mandatory" }}>
        {STAGES.map((s) => {
          const list = props.leads.filter((l) => l.stage === s);
          return (
            <div key={s} className="kcol" style={{ minHeight: 180, scrollSnapAlign: "start" }} data-testid={`col-${s}`}>
              <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}><b>{STAGE_LABEL[s]}</b><span className="badge">{list.length}</span></div>
              <div className="grid" style={{ gap: 8 }}>
                {list.map((l) => {
                  const late = !!l.nextDate && l.nextDate < props.today && !["joined", "rejected"].includes(l.stage);
                  const nx = nextStage(l.stage);
                  return (
                    <div key={l.id} className="card" style={{ padding: 10, borderColor: late ? "#e53e3e" : undefined }} data-testid="lead-card" data-late={late ? "1" : "0"}>
                      <button className="linkish" style={{ fontWeight: 700, textAlign: "left", padding: 0, background: "none", border: 0, cursor: "pointer" }} onClick={() => setOpen(l)} data-notr>{l.name}</button>
                      <div className="muted small">{SRC[l.source] ?? l.source}{l.contact ? <> · <span data-notr>{l.contact}</span></> : null}</div>
                      {l.nextStep && <div className="small" style={{ marginTop: 4 }}><span data-notr>{l.nextStep}</span>{l.nextDate ? <span className={`badge ${late ? "bad" : ""}`} style={{ marginLeft: 6 }}>{l.nextDate}</span> : null}</div>}
                      {l.objection && <div className="small" style={{ marginTop: 4 }}><span className="pill">{OBJ[l.objection]}</span></div>}
                      {nx && <button className="btn ghost sm" style={{ marginTop: 6, minHeight: 36 }} disabled={busy} onClick={() => move(l.id, nx)} data-testid="lead-next">→ {STAGE_LABEL[nx]}</button>}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {form && (
        <div className="modal-bg" onClick={() => setForm(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Lid">
            <h2>{form.id ? "Lidni tahrirlash" : "Yangi lid"}</h2>
            <div className="notice small" data-testid="t65">Faqat ism va aloqa yozing — pasport, karta, manzil kiritmang</div>
            <div className="field"><label htmlFor="ln">Ism</label><input id="ln" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={60} data-testid="lead-name" /></div>
            <div className="field"><label htmlFor="lc">Aloqa (@handle yoki telefon, ixtiyoriy)</label><input id="lc" className="input" value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} maxLength={60} data-testid="lead-contact" /></div>
            <div className="field"><label htmlFor="ls">Manba</label><select id="ls" className="input" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} data-testid="lead-source">{SOURCES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
            {props.items.length > 0 && <div className="field"><label htmlFor="li">Qaysi kontentdan (ixtiyoriy)</label><select id="li" className="input" value={form.itemId} onChange={(e) => setForm({ ...form, itemId: e.target.value })}><option value="">—</option>{props.items.map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}</select></div>}
            <div className="field"><label htmlFor="lx">Keyingi qadam</label><input id="lx" className="input" value={form.nextStep} onChange={(e) => setForm({ ...form, nextStep: e.target.value })} maxLength={120} data-testid="lead-step" /></div>
            <div className="field"><label htmlFor="ld">Sana</label><input id="ld" type="date" className="input" value={form.nextDate} onChange={(e) => setForm({ ...form, nextDate: e.target.value })} data-testid="lead-date" /></div>
            <div className="field"><label htmlFor="lo">Izoh</label><textarea id="lo" className="input" rows={3} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} maxLength={500} /></div>
            <div className="row"><button className="btn" disabled={busy} onClick={submit} data-testid="lead-save">Saqlash</button><button className="btn ghost" onClick={() => setForm(null)}>Bekor qilish</button></div>
          </div>
        </div>
      )}

      {open && (
        <div className="modal-bg" onClick={() => setOpen(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={open.name} data-testid="lead-modal">
            <h2 data-notr>{open.name}</h2>
            <div className="muted small">{SRC[open.source]} · {STAGE_LABEL[open.stage as Stage]}{open.contact ? <> · <span data-notr>{open.contact}</span></> : null}</div>
            {open.note && <div className="small" data-notr>{open.note}</div>}
            <div className="field"><label htmlFor="lst">Bosqich</label>
              <select id="lst" className="input" value={open.stage} onChange={(e) => move(open.id, e.target.value)} data-testid="lead-stage">{STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}</select></div>
            <div className="field"><label htmlFor="lob">E&apos;tiroz</label>
              <select id="lob" className="input" value={open.objection ?? ""} onChange={(e) => { const v = e.target.value || null; setOpen({ ...open, objection: v }); start(async () => { say(await moveLead(open.id, open.stage, v)); }); }} data-testid="lead-objection">
                <option value="">—</option>{OBJECTIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
            {open.objection && (answer(open.objection) ? (
              <div className="card" style={{ padding: 12, background: "var(--surface2)" }} data-testid="objection-answer">
                <div className="muted small">Javob (Hamkor to&apos;plamidan):</div>
                <div data-notr style={{ whiteSpace: "pre-line" }}>{answer(open.objection)!.answer}</div>
                <button className="btn ghost sm" style={{ marginTop: 6 }} onClick={() => copy(answer(open.objection)!.answer)}>{copied ? "✓ Nusxalandi" : "Nusxa"}</button>
              </div>
            ) : <div className="muted small">Bu e&apos;tirozga javob uchun pastda &quot;Hamkor to&apos;plami&quot;ni yarating.</div>)}
            <div className="row">
              <button className="btn ghost" onClick={() => { setForm({ id: open.id, name: open.name, contact: open.contact, source: open.source, itemId: open.itemId ? String(open.itemId) : "", nextStep: open.nextStep, nextDate: open.nextDate ?? "", note: open.note }); setOpen(null); }} data-testid="lead-edit">Tahrirlash</button>
              <button className="btn ghost" disabled={busy} onClick={() => start(async () => { say(await deleteLead(open.id)); setOpen(null); })} data-testid="lead-del">O&apos;chirish</button>
              <button className="btn ghost" onClick={() => setOpen(null)}>Yopish</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
