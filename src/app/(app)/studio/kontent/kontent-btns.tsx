"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { bestNow, bestToBank, fillQueueAction } from "@/app/kontent-actions";

type Res = { ok?: boolean; error?: string; msg?: string };
const ACTS = {
  fill: (b: number) => fillQueueAction(b),
  best: (b: number) => bestNow(b),
  bank: (b: number, w?: string) => bestToBank(b, w ?? ""),
} satisfies Record<string, (b: number, w?: string) => Promise<Res>>;

/** v2.7-port P2: Zaxira / haftalik karta tugmasi (server amali → xabar → yangilash) */
export function KfBtn({ act, brandId, week, label, pri, testid }: { act: keyof typeof ACTS; brandId: number; week?: string; label: string; pri?: boolean; testid?: string }) {
  const r = useRouter();
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<Res | null>(null);
  return (
    <span className="st-row" style={{ marginTop: 10 }}>
      <button className={`st-btn sm ${pri ? "pri" : ""}`} disabled={busy} data-testid={testid} onClick={() => start(async () => { const x = await ACTS[act](brandId, week); setMsg(x); if (!x.error) r.refresh(); })}>{busy ? "…" : label}</button>
      {msg && <span className={`notice ${msg.error ? "bad" : "ok"} small`} data-testid="kf-btn-msg">{msg.error ?? msg.msg}</span>}
    </span>
  );
}
