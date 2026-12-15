"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import HookScore from "../studio/kontent/hook-score"; // v2.7-port P2: hook baho
import { approveWeekAction, buildWeekAction, produceIdeaAction, rejectWeekAction, retryCriticAction, setIdeaHookAction, swapWeekItemAction, syncNowAction } from "@/app/zavod-ishlab-actions";

type Res = { ok?: boolean; error?: string; msg?: string };
const ACTIONS = {
  build: (a: number[]) => buildWeekAction(a[0]),
  approve: (a: number[]) => approveWeekAction(a[0]),
  swap: (a: number[]) => swapWeekItemAction(a[0], a[1]),
  reject: (a: number[]) => rejectWeekAction(a[0]),
  retry: (a: number[]) => retryCriticAction(a[0]),
  sync: (a: number[]) => syncNowAction(a[0]),
} satisfies Record<string, (a: number[]) => Promise<Res>>;

/** Bitta amal tugmasi: bosiladi → server amali → xabar → sahifa yangilanadi */
export function ActBtn(p: { act: keyof typeof ACTIONS; args: number[]; label: string; kind?: "ghost" | "bad" | ""; sm?: boolean; confirm?: string; testid?: string }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<Res | null>(null);
  const go = () => {
    if (p.confirm && !window.confirm(p.confirm)) return;
    start(async () => {
      const r = await ACTIONS[p.act](p.args);
      setMsg(r);
      if (!r.error) router.refresh();
    });
  };
  return (
    <span className="row" style={{ gap: 6 }}>
      <button className={`btn ${p.kind ?? ""} ${p.sm ? "sm" : ""}`} disabled={busy} onClick={go} data-testid={p.testid}>{busy ? "…" : p.label}</button>
      {msg && <span className={`notice ${msg.error ? "bad" : "ok"} small`} data-testid="ishlab-msg">{msg.error ?? msg.msg}</span>}
    </span>
  );
}

/** Hook tanlash (A–E) — rejadagi yoki bankdagi g'oya uchun */
export function HookPick(p: { ideaId: number; hooks: { key: string; text: string }[]; value: string | null; produce?: boolean }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [key, setKey] = useState(p.value ?? p.hooks[0]?.key ?? "");
  const [msg, setMsg] = useState<Res | null>(null);
  const change = (k: string) => {
    setKey(k);
    if (p.produce) return;
    start(async () => { const r = await setIdeaHookAction(p.ideaId, k); setMsg(r.error ? r : null); if (!r.error) router.refresh(); });
  };
  const produce = () => start(async () => { const r = await produceIdeaAction(p.ideaId, key || null); setMsg(r); if (!r.error) router.refresh(); });
  return (
    <span className="row" style={{ gap: 6 }}>
      {p.hooks.length > 0 && (
        <select value={key} disabled={busy} onChange={(e) => change(e.target.value)} data-testid="hook-pick" style={{ maxWidth: 320 }}>
          {p.hooks.map((h) => <option key={h.key} value={h.key}>{h.key}: {h.text.slice(0, 70)}</option>)}
        </select>
      )}
      {p.hooks.length > 1 && <HookScore ideaId={p.ideaId} hooks={p.hooks} value={key} onPick={change} />}
      {p.produce && <button className="btn sm" disabled={busy} onClick={produce} data-testid="produce-btn">{busy ? "…" : "▶ Ishlab chiqarishga"}</button>}
      {msg && <span className={`notice ${msg.error ? "bad" : "ok"} small`} data-testid="ishlab-msg">{msg.error ?? msg.msg}</span>}
    </span>
  );
}
