"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { refillBank, runAnalyst } from "@/app/zavod-bank-actions";

type Run = { id: number; status: string; progress: number; stage: string | null; error: string | null; at: string } | null;

/** Ish tugmasi + holat (ketayotganda sahifa har 2.5 s yangilanadi) */
export default function BankRun(p: { kind: "refill" | "analyst"; brandId: number; run: Run; disabled?: boolean; hint?: string }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);
  const running = !!p.run && ["queued", "running"].includes(p.run.status);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => router.refresh(), 2500);
    return () => clearInterval(t);
  }, [running, router]);
  const go = () => start(async () => {
    const r = p.kind === "refill" ? await refillBank(p.brandId) : await runAnalyst(p.brandId);
    setMsg(r.error ? { text: r.error } : { ok: true, text: r.msg ?? "Boshlandi." });
    router.refresh();
  });
  return (
    <div data-testid={`run-${p.kind}`}>
      <div className="row">
        <button className="btn" disabled={busy || running || p.disabled} onClick={go} data-testid={`btn-${p.kind}`}>
          {p.kind === "refill" ? "💡 Bankni to'ldirish" : "📊 Hozir tahlil qilish"}
        </button>
        {running && <span className="badge run" data-testid="run-state">{p.run!.stage ?? "navbatda"} · {p.run!.progress}%</span>}
        {!running && p.run?.status === "succeeded" && <span className="badge ok" data-testid="run-state">tayyor</span>}
        {!running && p.run?.status === "failed" && <span className="badge bad" data-testid="run-state" title={p.run.error ?? ""}>xato</span>}
      </div>
      {running && <div className="bar" style={{ marginTop: 8 }}><i style={{ width: `${Math.max(3, p.run!.progress)}%` }} /></div>}
      {!running && p.run?.status === "failed" && <div className="notice bad small" style={{ marginTop: 8 }} data-notr>{p.run.error}</div>}
      {p.hint && <p className="muted small" style={{ marginBottom: 0 }}>{p.hint}</p>}
      {msg && <div className={`notice ${msg.ok ? "ok" : "bad"}`} style={{ marginTop: 8 }} data-testid={`msg-${p.kind}`}>{msg.text}</div>}
    </div>
  );
}
