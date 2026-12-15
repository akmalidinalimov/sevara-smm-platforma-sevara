"use client";
import { useState } from "react";
import { clientDecision } from "@/app/client-actions";

type It = { id: number; title: string; format: string; status: string; date: string | null; time: string | null; images: string[]; video: string | null; poster: string | null; caption: string; hashtags: string };

export default function ClientItems({ token, items, accent }: { token: string; items: It[]; accent: string }) {
  const [name, setName] = useState(() => (typeof window !== "undefined" ? localStorage.getItem("client-name") ?? "" : ""));
  const [state, setState] = useState<Record<number, { status: string; msg?: string; bad?: boolean }>>({});
  const [open, setOpen] = useState<number | null>(null);
  const [text, setText] = useState("");
  const decide = async (id: number, d: "approve" | "changes") => {
    if (name.trim().length < 2) { setState({ ...state, [id]: { status: "client_review", msg: "Ismingizni yozing", bad: true } }); return; }
    localStorage.setItem("client-name", name.trim());
    const r = await clientDecision(token, id, d, name, text);
    if (r.error) setState({ ...state, [id]: { status: "client_review", msg: r.error, bad: true } });
    else { setState({ ...state, [id]: { status: d === "approve" ? "approved" : "changes_requested", msg: r.msg } }); setOpen(null); setText(""); }
  };
  return (
    <div className="grid">
      <div className="card field">
        <label htmlFor="cn">Ismingiz (qaror shu ism bilan yoziladi)</label>
        <input id="cn" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Masalan: Dilnoza" suppressHydrationWarning />
      </div>
      {items.map((it) => {
        const st = state[it.id]?.status ?? it.status;
        return (
          <div key={it.id} className="card grid" style={{ gap: 12 }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div>
                <b style={{ fontSize: 17 }}>{it.title}</b>
                <div className="small muted">{it.format}{it.date ? ` · ${it.date.slice(8)}.${it.date.slice(5, 7)}.${it.date.slice(0, 4)}` : ""}{it.time ? ` · ${it.time}` : ""}</div>
              </div>
              {st === "approved" && <span className="badge ok">Tasdiqlandi</span>}
              {st === "changes_requested" && <span className="badge warn">Izoh yuborildi</span>}
            </div>
            {it.video ? (
              <video className="reel" src={it.video} poster={it.poster ?? undefined} controls playsInline preload="metadata" style={{ margin: "0 auto" }} />
            ) : it.images.length > 0 ? (
              <div className="strip">{it.images.map((src, i) => <img key={i} src={src} alt={`${i + 1}-slayd`} style={{ height: 380 }} />)}</div>
            ) : (
              <div className="notice">Bu kontentda media yo&apos;q.</div>
            )}
            {it.caption && <div className="caption">{it.caption}{it.hashtags ? `\n\n${it.hashtags}` : ""}</div>}
            {state[it.id]?.msg && <div className={`notice ${state[it.id].bad ? "bad" : "ok"}`}>{state[it.id].msg}</div>}
            {st === "client_review" && (
              open === it.id ? (
                <div className="grid" style={{ gap: 8 }}>
                  <textarea className="input" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Nimani o'zgartirish kerak?" autoFocus />
                  <div className="row" style={{ justifyContent: "flex-end" }}>
                    <button className="btn ghost" onClick={() => setOpen(null)}>Bekor qilish</button>
                    <button className="btn" style={{ background: accent, color: "#fff" }} onClick={() => decide(it.id, "changes")}>Izohni yuborish</button>
                  </div>
                </div>
              ) : (
                <div className="row" style={{ justifyContent: "flex-end" }}>
                  <button className="btn ghost" onClick={() => { setOpen(it.id); setText(""); }}>✎ Izoh qoldirish</button>
                  <button className="btn" style={{ background: accent, color: "#fff" }} onClick={() => decide(it.id, "approve")}>✓ Tasdiqlayman</button>
                </div>
              )
            )}
          </div>
        );
      })}
    </div>
  );
}
