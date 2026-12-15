"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { decideAction, newChat, pollChat, sendChat, type ChatState } from "@/app/zavod-yordamchi-actions";

const QUICK = ["Nima kutyapti?", "Haftalik rejani ko'rsat", "Bankda nima bor?", "Bugun qaysi g'oyani tanlay?"];
const ST: Record<string, [string, string]> = { done: ["ok", "bajarildi"], cancelled: ["", "bekor qilindi"], failed: ["bad", "bajarilmadi"] };

export default function YordamchiChat(p: { brandId: number; brandName: string; initial: ChatState }) {
  const router = useRouter();
  const [st, setSt] = useState<ChatState>(p.initial);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [rec, setRec] = useState<"idle" | "rec" | "wait">("idle");
  const mr = useRef<MediaRecorder | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [st.messages.length, st.busy]);
  useEffect(() => {
    if (!st.busy) return;
    const t = setInterval(async () => setSt(await pollChat(p.brandId)), 1500);
    return () => clearInterval(t);
  }, [st.busy, p.brandId]);

  const send = (msg: string, voice = false) => start(async () => {
    setErr(null);
    const r = await sendChat(p.brandId, msg, voice);
    if (r.error) return setErr(r.error);
    setText("");
    if (r.state) setSt(r.state);
  });
  const decide = (mid: number, i: number, run: boolean) => start(async () => {
    setErr(null);
    const act = st.messages.find((m) => m.id === mid)?.actions[i];
    const r = await decideAction(p.brandId, mid, i, run);
    if (r.error) setErr(r.error);
    // v2.7-port P6: [[SOZ]] sozlamasi darhol ko'rinsin (Kun/Tun, o'lcham, animatsiya)
    if (r.ok && run && act?.type === "setting" && ["mode", "size", "motion"].includes(String(act.key))) document.documentElement.setAttribute(`data-${act.key}`, String(act.value));
    if (r.state) setSt(r.state);
    if (r.ok) router.refresh();
  });

  async function mic() {
    if (rec === "rec") { mr.current?.stop(); return; }
    setErr(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return setErr("Bu brauzer ovoz yozishni qo'llamaydi. Chrome yoki Safari'ni ishlating.");
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return setErr("Mikrofonga ruxsat berilmadi. Brauzer manzil satridagi 🔒 belgisidan ruxsat bering."); }
    const type = ["audio/webm", "audio/ogg", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
    const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const parts: Blob[] = [];
    r.ondataavailable = (e) => e.data.size && parts.push(e.data);
    r.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      setRec("wait");
      try {
        const blob = new Blob(parts, { type: (r.mimeType || type || "audio/webm").split(";")[0] });
        const out = await transcribeBlob(blob);
        if (out.error) setErr(out.error); else if (out.text) send(out.text, true);
      } finally { setRec("idle"); }
    };
    mr.current = r; r.start(); setRec("rec");
    setTimeout(() => { if (r.state === "recording") r.stop(); }, 60_000);
  }

  const busy = pending || st.busy;
  return (
    <div className="grid" data-testid="yordamchi">
      <div className="card">
        <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
          <h3 style={{ margin: 0 }}><span className="em-c">🤖 </span>Yordamchi · {p.brandName}</h3>
          <button className="btn ghost" disabled={busy} onClick={() => start(async () => { const r = await newChat(p.brandId); if (r.state) setSt(r.state); })} data-testid="ya-new">Yangi suhbat</button>
        </div>
        <p className="muted small" style={{ margin: "6px 0 12px" }}>Yozing yoki 🎙 bosib gapiring. Yordamchi faqat taklif qiladi — har amal siz &quot;Bajarish&quot; bosgandan keyin bajariladi. Joylash va ssenariy tasdig&apos;i faqat o&apos;z sahifasida.</p>
        <div className="chat" ref={box} style={{ maxHeight: 460, minHeight: 160 }} data-testid="ya-chat">
          {st.messages.length === 0 && <p className="muted" data-testid="ya-empty">Salom! Masalan: &quot;Nima kutyapti?&quot;, &quot;Haftalik rejani ko&apos;rsat&quot; yoki &quot;G&apos;oya qo&apos;sh: …&quot;.</p>}
          {st.messages.map((m) => (
            <div key={m.id} className={`msg ${m.role === "user" ? "user" : "agent"}`} data-testid={m.role === "user" ? "ya-user" : "ya-reply"}>
              {m.voice && m.role === "user" && <span title="ovozdan" data-testid="ya-voice">🎙 </span>}{m.text}
              {m.actions.length > 0 && (
                <div className="grid" style={{ gap: 6, marginTop: 8 }}>
                  {m.actions.map((a, i) => (
                    <div key={i} className="row small" style={{ gap: 6, flexWrap: "wrap" }} data-testid="ya-action" data-kind={a.type}>
                      {a.type === "open" ? (
                        <a className="btn ghost" href={a.href} data-testid="ya-open">↗ {a.label}</a>
                      ) : a.status === "pending" ? (
                        <>
                          <span style={{ fontWeight: 600 }}>{a.label}</span>
                          <button className="btn" disabled={busy} onClick={() => decide(m.id, i, true)} data-testid="ya-do">Bajarish</button>
                          <button className="btn ghost" disabled={busy} onClick={() => decide(m.id, i, false)} data-testid="ya-cancel">Bekor</button>
                        </>
                      ) : (
                        <><span>{a.label}</span><span className={`badge ${ST[a.status ?? ""]?.[0] ?? ""}`} data-testid="ya-status">{ST[a.status ?? ""]?.[1] ?? a.status}</span>{a.result && <span className="muted">{a.result}</span>}</>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
          {st.busy && <div className="msg agent muted" data-testid="ya-typing">Yordamchi o&apos;ylayapti…</div>}
        </div>
        {(err || st.error) && <div className="notice bad" style={{ marginTop: 10 }} data-testid="ya-err">{err || st.error}</div>}
        <div className="chips" style={{ margin: "12px 0 8px" }}>
          {QUICK.map((q) => <button key={q} className="chip" disabled={busy} onClick={() => send(q)} data-testid="ya-quick">{q}</button>)}
        </div>
        <form className="row" style={{ gap: 8, alignItems: "flex-end" }} onSubmit={(e) => { e.preventDefault(); if (text.trim()) send(text); }}>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={2000} placeholder="Savol yoki buyruq…" style={{ flex: 1, fontSize: 16, minWidth: 0 }} data-testid="ya-input"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (text.trim()) send(text); } }} />
          <button type="button" className={`btn ${rec === "rec" ? "" : "ghost"}`} onClick={mic} disabled={rec === "wait" || pending} title="Ovozli buyruq" data-testid="ya-mic" style={{ minWidth: 48, minHeight: 44 }}>
            {rec === "rec" ? "⏹ To'xtatish" : rec === "wait" ? "…" : "🎙"}
          </button>
          <button className="btn" disabled={busy || !text.trim()} data-testid="ya-send" style={{ minHeight: 44 }}>Yuborish</button>
        </form>
        {rec === "rec" && <p className="small" style={{ color: "var(--bad)", margin: "6px 0 0" }} data-testid="ya-rec">● Yozilmoqda… gapirib bo&apos;lgach &quot;To&apos;xtatish&quot;ni bosing (60 s gacha).</p>}
        {rec === "wait" && <p className="muted small" style={{ margin: "6px 0 0" }}>Ovoz matnga o&apos;girilmoqda…</p>}
      </div>
    </div>
  );
}

/** Ovozni matnga: /api/zavod/voice (lokal Whisper). Testda ham shu chaqiriladi. */
export async function transcribeBlob(blob: Blob): Promise<{ text?: string; error?: string }> {
  try {
    const r = await fetch("/api/zavod/voice", { method: "POST", headers: { "content-type": blob.type || "audio/webm" }, body: blob });
    const j = await r.json().catch(() => ({}));
    return r.ok ? { text: j.text } : { error: j.error ?? "Ovozni matnga o'girib bo'lmadi" };
  } catch { return { error: "Server bilan aloqa yo'q" }; }
}
