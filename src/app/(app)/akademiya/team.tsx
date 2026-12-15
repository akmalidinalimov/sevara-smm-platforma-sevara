"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addMember, deleteMember, setMemberStage, toggleDone } from "@/app/academy-actions";
import { MEMBER_STAGES } from "@/lib/academy";

type M = { id: number; name: string; startDate: string; stage: string; done: number[]; pct: number | null };

export default function Team({ today, lessons, members }: { today: string; lessons: { id: number; day: number; title: string }[]; members: M[] }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);
  const [f, setF] = useState({ name: "", startDate: today, stage: "new" });
  const act = (fn: () => Promise<{ ok?: boolean; error?: string; msg?: string }>, after?: () => void) => start(async () => {
    const r = await fn();
    if (r.error) setMsg({ text: r.error });
    else { if (r.msg) setMsg({ ok: true, text: r.msg }); after?.(); router.refresh(); }
  });
  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>A&apos;zo qo&apos;shish</h3>
        <p className="muted small" style={{ marginTop: 0 }}>Faqat ism va boshlagan sana — telefon, manzil kabi shaxsiy ma&apos;lumot kiritilmaydi.</p>
        <div className="row" style={{ alignItems: "flex-end", flexWrap: "wrap" }}>
          <div className="field" style={{ flex: "1 1 200px" }}><label htmlFor="mn">Ism</label><input id="mn" className="input" value={f.name} maxLength={60} onChange={(e) => setF({ ...f, name: e.target.value })} data-testid="member-name" /></div>
          <div className="field"><label htmlFor="md">Boshlagan sana</label><input id="md" type="date" className="input" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} data-testid="member-date" /></div>
          <div className="field"><label htmlFor="ms">Bosqich</label>
            <select id="ms" className="input" value={f.stage} onChange={(e) => setF({ ...f, stage: e.target.value })}>{MEMBER_STAGES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </div>
          <button className="btn" disabled={busy} onClick={() => act(() => addMember(f), () => setF({ ...f, name: "" }))} data-testid="member-add">Qo&apos;shish</button>
        </div>
        {msg && <div className={`notice ${msg.ok ? "ok" : "bad"}`} style={{ marginTop: 10 }} data-testid="member-msg">{msg.text}</div>}
      </div>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Jamoa va progress</h3>
        {!lessons.length && <div className="notice" style={{ marginBottom: 10 }}>Hali tayyor dars yo&apos;q — progress &quot;—&quot; ko&apos;rinadi.</div>}
        {!members.length ? <p className="muted">Hali a&apos;zo qo&apos;shilmagan.</p> : (
          <div className="grid" style={{ gap: 10 }}>
            {members.map((m) => (
              <div key={m.id} className="card" style={{ padding: 12 }} data-testid="member">
                <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
                  <div><b data-notr>{m.name}</b> <span className="muted small">· {m.startDate.split("-").reverse().join(".")} dan</span></div>
                  <div className="row">
                    <select className="input" aria-label="Bosqich" value={m.stage} disabled={busy} onChange={(e) => act(() => setMemberStage(m.id, e.target.value))} data-testid="member-stage" style={{ width: "auto" }}>{MEMBER_STAGES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                    <b data-testid="member-pct" style={{ minWidth: 44, textAlign: "right" }}>{m.pct == null ? "—" : `${m.pct}%`}</b>
                    <button className="linkish" aria-label="O'chirish" disabled={busy} onClick={() => { if (confirm(`${m.name} — o'chirilsinmi?`)) act(() => deleteMember(m.id)); }} data-testid="member-del">✕</button>
                  </div>
                </div>
                <div style={{ height: 6, background: "var(--surface2)", borderRadius: 4, margin: "8px 0" }}><div style={{ width: `${m.pct ?? 0}%`, height: "100%", background: "var(--accent-fill, #0B7A08)", borderRadius: 4 }} /></div>
                <div className="row" style={{ flexWrap: "wrap", gap: 6 }}>
                  {lessons.map((l) => {
                    const on = m.done.includes(l.id);
                    return <button key={l.id} type="button" className={`chip ${on ? "on" : ""}`} disabled={busy} title={l.title} onClick={() => act(() => toggleDone(m.id, l.id))} data-testid="member-lesson" aria-pressed={on}>{`${on ? "✓ " : ""}${l.day}-kun`}</button>;
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
