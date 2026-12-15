"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { runLessonWriter, saveLesson, setLessonStatus } from "@/app/academy-actions";
import { KIND_LABEL } from "@/lib/academy";
import MiniMd from "@/components/mini-md";

type L = { id: number; day: number; title: string; kind: string; outline: string; bodyMd: string; task: string; questions: string[]; minutes: number; status: string };

export default function LessonView({ l, run }: { l: L; run: { status: string; progress: number; stage: string | null; error: string | null } | null }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState({ title: l.title, bodyMd: l.bodyMd, task: l.task, minutes: String(l.minutes) });
  const [copied, setCopied] = useState(false);
  const running = run && ["queued", "running"].includes(run.status);
  useEffect(() => { if (!running) return; const t = setInterval(() => router.refresh(), 2500); return () => clearInterval(t); }, [running, router]);
  const say = (r: { ok?: boolean; error?: string; msg?: string }) => { setMsg(r.error ? { text: r.error } : { ok: true, text: r.msg ?? "Saqlandi." }); if (!r.error) { setEdit(false); router.refresh(); } };
  const text = [`${l.day}-kun. ${l.title}`, "", l.bodyMd, l.task ? `\nVazifa: ${l.task}` : "", l.questions.length ? `\nSavollar:\n${l.questions.map((q, i) => `${i + 1}. ${q}`).join("\n")}` : ""].join("\n").trim();
  return (
    <div className="card" data-testid="lesson-view" data-status={l.status}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h3 style={{ margin: 0 }}>{l.day}-kun · <span data-notr>{l.title}</span></h3>
        <span className={`badge ${l.status === "ready" ? "ok" : ""}`} data-testid="lesson-status">{l.status === "ready" ? "Tayyor" : "Qoralama"}</span>
      </div>
      <p className="muted small" style={{ margin: "4px 0 10px" }}>{`${KIND_LABEL[l.kind] ?? l.kind} · ${l.minutes} daqiqa`}</p>
      {l.status === "draft" && l.bodyMd && <div className="notice" style={{ marginBottom: 10 }} data-testid="t67">Dars matni AI qoralamasi — o&apos;qib, &quot;Tayyor&quot; qiling</div>}
      {msg && <div className={`notice ${msg.ok ? "ok" : "bad"}`} style={{ marginBottom: 10 }} data-testid="lesson-msg">{msg.text}</div>}
      {running && <div className="notice" style={{ marginBottom: 10 }} data-testid="lesson-progress">⏳ {run!.progress}% — {run!.stage}</div>}
      {run?.status === "failed" && <div className="notice bad" style={{ marginBottom: 10 }}>{run.error}</div>}
      {edit ? (
        <div className="grid" style={{ gap: 10 }}>
          <div className="field"><label htmlFor="lt">Sarlavha</label><input id="lt" className="input" value={f.title} maxLength={100} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
          <div className="field"><label htmlFor="lb">Dars matni</label><textarea id="lb" className="input" rows={14} value={f.bodyMd} maxLength={6000} onChange={(e) => setF({ ...f, bodyMd: e.target.value })} data-testid="lesson-body" /></div>
          <div className="row">
            <div className="field" style={{ flex: "1 1 240px" }}><label htmlFor="lk">Bugungi vazifa</label><input id="lk" className="input" value={f.task} maxLength={300} onChange={(e) => setF({ ...f, task: e.target.value })} /></div>
            <div className="field" style={{ width: 110 }}><label htmlFor="lm">Daqiqa</label><input id="lm" className="input" inputMode="numeric" value={f.minutes} onChange={(e) => setF({ ...f, minutes: e.target.value })} data-testid="lesson-minutes" /></div>
          </div>
          <div className="row">
            <button className="btn" disabled={busy} onClick={() => start(async () => say(await saveLesson(l.id, { ...f, minutes: Number(f.minutes) })))} data-testid="lesson-save">Saqlash</button>
            <button className="btn ghost" disabled={busy} onClick={() => setEdit(false)}>Bekor qilish</button>
          </div>
        </div>
      ) : (
        <>
          {l.bodyMd ? (
            <MiniMd data-notr style={{ lineHeight: 1.55 }} data-testid="lesson-body-view" text={l.bodyMd} />
          ) : (
            <div className="muted" data-testid="lesson-outline">
              <p className="small" style={{ margin: "0 0 6px" }}>Matn hali yozilmagan. Reja:</p>
              <ul data-notr style={{ margin: 0 }}>{l.outline.split("\n").filter(Boolean).map((x, i) => <li key={i}>{x}</li>)}</ul>
            </div>
          )}
          {l.task && <div className="card" style={{ padding: 12, marginTop: 12 }}><b>Bugungi vazifa:</b> <span data-notr data-testid="lesson-task">{l.task}</span></div>}
          {l.questions.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <b className="small">Tekshiruv savollari (jamoa chatiga)</b>
              <ol data-notr style={{ margin: "6px 0 0" }} data-testid="lesson-questions">{l.questions.map((q, i) => <li key={i}>{q}</li>)}</ol>
            </div>
          )}
          <div className="row" style={{ marginTop: 14, flexWrap: "wrap" }}>
            {l.bodyMd && <button className="btn ghost sm" onClick={async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* */ } }} data-testid="lesson-copy">{copied ? "✓ Nusxa olindi" : "Nusxa (Telegram)"}</button>}
            {l.status === "draft" && <button className="btn ghost sm" disabled={busy || !!running} onClick={() => start(async () => say(await runLessonWriter(l.id)))} data-testid="lesson-ai">✨ AI bilan yozish</button>}
            <button className="btn ghost sm" disabled={busy} onClick={() => setEdit(true)} data-testid="lesson-edit">Tahrirlash</button>
            {l.status === "draft"
              ? <button className="btn sm" disabled={busy || !!running} onClick={() => start(async () => say(await setLessonStatus(l.id, "ready")))} data-testid="lesson-ready">Tayyor deb belgilash</button>
              : <button className="btn ghost sm" disabled={busy} onClick={() => start(async () => say(await setLessonStatus(l.id, "draft")))} data-testid="lesson-unready">Qoralamaga qaytarish</button>}
          </div>
        </>
      )}
    </div>
  );
}
