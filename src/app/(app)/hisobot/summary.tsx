"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { saveSummary, startReportAction } from "@/app/results-actions";

type Run = { status: string; progress: number; stage: string | null; error: string | null } | null;

export default function SummaryEditor(p: { brandId: number; month: string; summary: string; recs: string[]; by: string | null; run: Run; canRun: boolean }) {
  const r = useRouter();
  const [sum, setSum] = useState(p.summary);
  const [recs, setRecs] = useState<string[]>([0, 1, 2].map((i) => p.recs[i] ?? ""));
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const busy = p.run && (p.run.status === "queued" || p.run.status === "running");
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => r.refresh(), 2000);
    return () => clearInterval(t);
  }, [busy, r]);
  const [prev, setPrev] = useState({ s: p.summary, r: p.recs.join("|") });
  if (prev.s !== p.summary || prev.r !== p.recs.join("|")) {
    // agent yangi xulosa yozdi — formani yangilash
    setPrev({ s: p.summary, r: p.recs.join("|") });
    setSum(p.summary);
    setRecs([0, 1, 2].map((i) => p.recs[i] ?? ""));
  }
  const words = sum.split(/\s+/).filter(Boolean).length;
  return (
    <div className="card grid" style={{ gap: 12, alignContent: "start" }} data-testid="summary">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2 style={{ margin: 0 }}>Xulosa va tavsiyalar</h2>
        {p.by && <small className="muted">{p.by === "manual" ? "qo'lda tahrirlangan" : "natijalar tahlilchisi"}</small>}
      </div>
      <button
        className="btn ghost"
        disabled={!!busy || !p.canRun}
        title={p.canRun ? "" : "Avval kamida bitta joylangan kontentga natija kiriting"}
        onClick={async () => { const x = await startReportAction(p.brandId, p.month); setMsg(x.error ? { t: x.error, bad: true } : { t: x.msg ?? "" }); r.refresh(); }}
      >
        {busy ? `⏳ Tahlil qilinmoqda… ${p.run!.progress}%` : "✨ AI xulosa yozsin (natijalar tahlilchisi)"}
      </button>
      {p.run?.status === "failed" && <div className="notice bad">Xulosa yaratilmadi: {p.run.error}</div>}
      <div className="field">
        <label htmlFor="sum">Xulosa <small className="muted">({words}/120 so&apos;z)</small></label>
        <textarea id="sum" className="input" rows={6} value={sum} onChange={(e) => setSum(e.target.value)} placeholder="Oy qanday o'tdi — 3–5 gapda, brendga tushunarli tilda." />
      </div>
      {recs.map((x, i) => (
        <div className="field" key={i}>
          <label htmlFor={`rec${i}`}>Tavsiya {i + 1}</label>
          <input id={`rec${i}`} className="input" value={x} maxLength={300} onChange={(e) => setRecs(recs.map((y, j) => (j === i ? e.target.value : y)))} />
        </div>
      ))}
      <div className="row" style={{ justifyContent: "flex-end", gap: 10 }}>
        {msg && <span role="status" className="small" style={{ color: msg.bad ? "var(--bad)" : undefined }}>{msg.t}</span>}
        <button
          className="btn"
          disabled={words > 120}
          onClick={async () => { const x = await saveSummary(p.brandId, p.month, sum, recs); setMsg(x.error ? { t: x.error, bad: true } : { t: x.msg ?? "" }); if (!x.error) r.refresh(); }}
        >Saqlash</button>
      </div>
    </div>
  );
}
