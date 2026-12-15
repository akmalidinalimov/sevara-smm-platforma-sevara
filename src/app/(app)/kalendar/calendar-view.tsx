"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FORMAT, FORMAT_IC, STATUS, STATUS_COLOR } from "@/lib/labels";
import { moveItemDate } from "@/app/smm-actions";

type It = { id: number; date: string; time: string | null; format: string; title: string; status: string; running: boolean; brand: string; color: string };
const HD = ["Du", "Se", "Chor", "Pay", "Ju", "Sha", "Yak"];
const W = ["Yakshanba", "Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba"];

export default function CalendarView({ view, month, today, days, items: init, showBrand }: { view: string; month: string; today: string; days: string[]; items: It[]; showBrand: boolean }) {
  const [items, setItems] = useState(init);
  const [over, setOver] = useState<string | null>(null);
  const [toast, setToast] = useState<{ t: string; bad?: boolean } | null>(null);
  const router = useRouter();
  const [prevInit, setPrevInit] = useState(init);
  if (init !== prevInit) { setPrevInit(init); setItems(init); }
  // D52: telefonda standart ko'rinish — Hafta (kunlar ro'yxati), agar foydalanuvchi o'zi tanlamagan bo'lsa
  useEffect(() => {
    if (view !== "month" || window.innerWidth > 760) return;
    const u = new URL(window.location.href);
    if (u.searchParams.has("view")) return;
    u.searchParams.set("view", "week");
    u.searchParams.set("start", today.slice(0, 7) === month ? today : `${month}-01`);
    router.replace(u.pathname + u.search);
  }, [view, month, today, router]);

  const drop = async (date: string, id: number) => {
    setOver(null);
    const it = items.find((x) => x.id === id);
    if (!it || it.date === date) return;
    setItems(items.map((x) => (x.id === id ? { ...x, date } : x)));
    const r = await moveItemDate(id, date);
    setToast(r.error ? { t: r.error, bad: true } : { t: r.msg ?? "Sana o'zgartirildi." });
    setTimeout(() => setToast(null), 2500);
    router.refresh();
  };

  const card = (i: It) => (
    <Link
      key={i.id}
      href={`/kontent/${i.id}`}
      className="ci"
      draggable={i.status !== "published"}
      onDragStart={(e) => e.dataTransfer.setData("text/plain", String(i.id))}
      style={{ borderLeftColor: STATUS_COLOR[i.status], "--c": STATUS_COLOR[i.status] } as React.CSSProperties}
      title={`${i.brand} · ${FORMAT[i.format] ?? i.format} · ${STATUS[i.status]}${i.time ? " · " + i.time : ""}\n${i.title}`}
    >
      {showBrand && <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: 4, background: i.color, marginRight: 4 }} />}
      {FORMAT_IC[i.format]} <small>{i.time ?? ""}</small> {i.running ? "⏳ " : ""}{i.title}
    </Link>
  );

  return (
    <>
      {toast && <div className={`notice ${toast.bad ? "bad" : "ok"}`} style={{ position: "fixed", bottom: 20, right: 20, zIndex: 40 }}>{toast.t}</div>}
      <div className={view === "week" ? "wk" : "cal month"}>
        {view === "month" && HD.map((h) => <div key={h} className="hd">{h}</div>)}
        {days.map((d) => {
          const list = items.filter((x) => x.date === d);
          const out = view === "month" && d.slice(0, 7) !== month;
          return (
            <div
              key={d}
              className={`day ${out ? "out" : ""} ${d === today ? "today" : ""} ${over === d ? "over" : ""}`}
              onDragOver={(e) => { e.preventDefault(); setOver(d); }}
              onDragLeave={() => setOver((o) => (o === d ? null : o))}
              onDrop={(e) => { e.preventDefault(); void drop(d, Number(e.dataTransfer.getData("text/plain"))); }}
              data-date={d}
            >
              <span className="dn">{view === "week" ? `${W[new Date(d + "T00:00:00Z").getUTCDay()]}, ${d.slice(8)}.${d.slice(5, 7)}` : Number(d.slice(8))}{list.length > 0 && view === "week" ? ` · ${list.length} ta` : ""}</span>
              {list.map(card)}
              {view === "week" && list.length === 0 && <span className="muted small">Bo&apos;sh</span>}
            </div>
          );
        })}
      </div>
    </>
  );
}
