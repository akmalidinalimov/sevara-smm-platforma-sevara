"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ico } from "./studio/icons";

/** D52/F51: telefonda pastki tab-bar + yon panel (Menyu). ≤760px da CSS ko'rsatadi. */
export default function MobileBar({ review, running, hidden = [], studio = false }: { review: number; running: number; hidden?: string[]; studio?: boolean }) {
  const p = usePathname();
  const [open, setOpen] = useState(false);
  const [prevP, setPrevP] = useState(p);
  if (p !== prevP) { setPrevP(p); setOpen(false); }
  useEffect(() => {
    document.documentElement.toggleAttribute("data-drawer", open);
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);
  const on = (h: string) => (p.startsWith(h) ? "on" : "");
  const E = (emoji: string, ic: string) => <span>{studio ? <Ico n={ic} s="s" /> : emoji}</span>;
  return (
    <>
      {open && <div className="drawer-bg" onClick={() => setOpen(false)} data-testid="drawer-bg" />}
      <nav className="tabbar" aria-label="Asosiy menyu" data-testid="tabbar">
        <Link href={studio ? "/studio" : "/dashboard"} className={studio ? (p === "/studio" ? "on" : "") : on("/dashboard")}>{E("🏠", "home")}Bosh{studio && review > 0 && <b className="cnt">{review}</b>}</Link>
        {studio ? <Link href="/studio/goyalar" className={on("/studio/goyalar")}>{E("💡", "idea")}G&apos;oyalar</Link>
        : hidden.includes("/pipeline")
          ? <Link href="/zavod" className={on("/zavod")}><span>🏭</span>Zavod{review > 0 && <b className="cnt">{review}</b>}</Link>
          : <Link href="/pipeline" className={on("/pipeline")}><span>🧭</span>Pipeline{review > 0 && <b className="cnt">{review}</b>}</Link>}
        <Link href={studio ? "/studio/goyalar?add=1" : "/yarat"} className={`yarat ${on("/yarat")} ${running ? "busy" : ""}`} aria-label="Yarat">{E("✨", "plus")}Yarat</Link>
        {studio ? <Link href="/studio/reja" className={on("/studio/reja")}>{E("📅", "cal")}Reja</Link>
          : <Link href="/kalendar" className={on("/kalendar")}><span>🗓</span>Kalendar</Link>}
        <button className={open ? "on" : ""} onClick={() => setOpen(!open)} data-testid="menu-btn" aria-expanded={open}>{E("☰", "menu")}Menyu</button>
      </nav>
    </>
  );
}
