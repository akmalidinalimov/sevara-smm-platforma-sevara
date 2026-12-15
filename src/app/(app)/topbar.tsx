"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { readNotifications } from "@/app/notify-actions";
import { fmtDateTime } from "@/lib/fmt";
import LangSwitch from "@/app/lang-switch";

type N = { id: number; kind: string; text: string; link: string | null; read: boolean; createdAt: string };

/** Tepadagi panel: "Vazifalar" (qizil son — waitOf) + qo'ng'iroqcha (F35) */
export default function TopBar({ waiting, unread, notes, quiet, cmdK, lang, studio = false }: { waiting: number; unread: number; notes: N[]; quiet: boolean; cmdK: boolean; lang: string; studio?: boolean }) {
  const [open, setOpen] = useState(false);
  const r = useRouter();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open]);
  const go = async (n: N) => {
    setOpen(false);
    if (!n.read) await readNotifications([n.id]);
    if (n.link) r.push(n.link); else r.refresh();
  };
  return (
    <div className="topbar">
      <LangSwitch lang={lang} />
      {cmdK && <button className="tb-btn" onClick={() => window.dispatchEvent(new Event("open-cmdk"))} aria-label="Tezkor qidiruv" data-testid="cmdk-btn">🔎 <span className="kbd">Ctrl K</span></button>}
      <Link href="/vazifalar" className={`tb-btn ${waiting ? "hot" : ""}`} data-testid="tasks-btn">
        Vazifalar {waiting > 0 && <span className="cnt">{waiting}</span>}
      </Link>
      <div className="menu" ref={box}>
        <button className={`tb-btn ${unread > 0 && !quiet ? "ring" : ""}`} aria-label="Bildirishnomalar" onClick={() => setOpen(!open)} data-testid="bell">
          {studio ? <svg className="i s" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" /></svg> : "🔔"} {unread > 0 && <span className="cnt">{unread}</span>}
        </button>
        {open && (
          <div className="notes" role="menu">
            <div className="row" style={{ justifyContent: "space-between", padding: "10px 14px", borderBottom: "1px solid var(--line)" }}>
              <b>Bildirishnomalar</b>
              {unread > 0 && <button className="linkish" onClick={async () => { await readNotifications("all"); r.refresh(); }}>Hammasini o&apos;qildi</button>}
            </div>
            {notes.length === 0 && <p className="muted" style={{ padding: 14, margin: 0 }}>Hozircha xabar yo&apos;q.</p>}
            {notes.map((n) => (
              <button key={n.id} className={`note ${n.read ? "" : "new"}`} onClick={() => go(n)}>
                <span>{n.kind === "bad" ? "⚠️" : n.kind === "review" ? "👀" : "✅"}</span>
                <span style={{ minWidth: 0 }}>{n.text}<br /><small className="muted">{fmtDateTime(n.createdAt)}</small></span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
