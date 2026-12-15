"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import GoalRing from "@/components/goal-ring";
import { copyGoalsFromPrev, deleteGoal, saveGoal, setGoalFact } from "@/app/m11-actions";
import { AUTO_METRICS, GOAL_LABEL, GOAL_METRICS, STATE_UI, type GoalMetric } from "@/lib/m11";
import type { GoalRow } from "@/lib/goals";

export default function Goals({ month, brands, rows, sel }: { month: string; brands: { id: number; name: string }[]; rows: GoalRow[]; sel: number | null }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);
  const [form, setForm] = useState<{ brandId: number; metric: string; label: string; target: string; isMain: boolean } | null>(null);
  const [fact, setFact] = useState<{ id: number; v: string } | null>(null);
  const say = (r: { ok?: boolean; error?: string; msg?: string }) => { setMsg(r.error ? { text: r.error } : { ok: true, text: r.msg ?? "Saqlandi." }); if (!r.error) { setForm(null); setFact(null); } router.refresh(); };
  const list = sel ? brands.filter((b) => b.id === sel) : brands;

  return (
    <div className="grid" data-testid="goals-tab" style={{ gridTemplateColumns: "minmax(0,1fr)" }}>
      {msg && <div className={`notice ${msg.ok ? "ok" : "bad"}`}>{msg.text}</div>}
      {list.map((b) => {
        const rs = rows.filter((r) => r.brandId === b.id);
        return (
          <div key={b.id} className="card" data-testid="goal-brand">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <h3 style={{ margin: 0 }}>{b.name}</h3>
              <div className="row">
                <button className="btn ghost sm" disabled={busy} onClick={() => start(async () => say(await copyGoalsFromPrev(b.id, month)))}>O&apos;tgan oydan ko&apos;chirish</button>
                <button className="btn sm" data-testid="goal-add" disabled={busy || rs.length >= 6} onClick={() => setForm({ brandId: b.id, metric: "followers", label: "", target: "", isMain: rs.length === 0 })}>+ Maqsad</button>
              </div>
            </div>
            {form?.brandId === b.id && (
              <div className="row" style={{ marginTop: 12, alignItems: "flex-end" }} data-testid="goal-form">
                <div className="field" style={{ flex: "1 1 160px" }}>
                  <label>Metrika</label>
                  <select className="input" value={form.metric} onChange={(e) => setForm({ ...form, metric: e.target.value })} data-testid="goal-metric">
                    {GOAL_METRICS.map((m) => <option key={m} value={m}>{GOAL_LABEL[m]}{AUTO_METRICS.has(m) ? " (avto)" : ""}</option>)}
                  </select>
                </div>
                <div className="field" style={{ flex: "1 1 160px" }}>
                  <label>Nomi{form.metric === "custom" ? " *" : " (ixtiyoriy)"}</label>
                  <input className="input" maxLength={40} value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} data-testid="goal-label" />
                </div>
                <div className="field" style={{ flex: "0 1 120px" }}>
                  <label>Reja</label>
                  <input className="input" inputMode="numeric" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} data-testid="goal-target" />
                </div>
                <label className="row small" style={{ gap: 6 }}><input type="checkbox" checked={form.isMain} onChange={(e) => setForm({ ...form, isMain: e.target.checked })} /> Asosiy</label>
                <button className="btn" data-testid="goal-save" disabled={busy} onClick={() => start(async () => say(await saveGoal({ ...form, month })))}>Saqlash</button>
                <button className="btn ghost" onClick={() => setForm(null)}>Bekor</button>
              </div>
            )}
            {rs.length === 0 ? <p className="muted small" style={{ marginBottom: 0 }}>Bu oyga maqsad qo&apos;yilmagan.</p> : (
              <div className="m11g" style={{ marginTop: 12 }}>
                {rs.map((g) => {
                  const ui = STATE_UI[g.state];
                  return (
                    <div key={g.id} className="goal" data-testid="goal-row" data-state={g.state} data-pct={g.pct}>
                      <span style={{ color: ui.color }}><GoalRing pct={g.pct} color={ui.color} /></span>
                      <div style={{ minWidth: 0 }}>
                        <div className="row" style={{ gap: 6 }}>
                          <b>{g.title}</b>
                          {g.isMain && <span className="badge">asosiy</span>}
                          <span className="badge">{AUTO_METRICS.has(g.metric as GoalMetric) ? (g.manual ? "avto + qo'lda" : "avto") : "qo'lda"}</span>
                          <span className="badge" style={{ background: ui.color + "22", color: ui.color }} data-testid="goal-state">{ui.label}</span>
                        </div>
                        <div className="small muted">
                          Fakt <b data-testid="goal-fact">{g.fact}</b> / reja {g.target} · <b data-testid="goal-pct">{g.pct.toFixed(1)}%</b>{g.pace != null ? ` · bugungi sur'at ${g.pace}` : ""}
                        </div>
                        {g.autoNote && <div className="small muted">{g.autoNote}</div>}
                        <div className="goalbar">
                          <i style={{ width: `${Math.min(100, g.pct)}%`, background: ui.color }} />
                          {g.pace != null && <s style={{ left: `${Math.min(100, (g.pace / g.target) * 100)}%` }} />}
                        </div>
                        <div className="row small" style={{ marginTop: 6 }}>
                          {fact?.id === g.id ? (
                            <>
                              <input className="input" style={{ width: 110, padding: "6px 9px" }} inputMode="numeric" value={fact.v} onChange={(e) => setFact({ id: g.id, v: e.target.value })} data-testid="fact-input" />
                              <button className="btn sm" disabled={busy} onClick={() => start(async () => say(await setGoalFact(g.id, fact.v)))} data-testid="fact-save">OK</button>
                            </>
                          ) : (
                            <button className="linkish" onClick={() => setFact({ id: g.id, v: String(g.manual) })} data-testid="fact-open">{AUTO_METRICS.has(g.metric as GoalMetric) ? "+ qo'lda qo'shish" : "+ Fakt"}</button>
                          )}
                          <button className="linkish muted" onClick={() => start(async () => say(await deleteGoal(g.id)))}>o&apos;chirish</button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
      <p className="muted small">Qora chiziq — bugungi kutilgan sur&apos;at. Yashil: sur&apos;atdan oldinda · Sariq: sur&apos;atning 80%+ · Qizil: undan past.</p>
    </div>
  );
}
