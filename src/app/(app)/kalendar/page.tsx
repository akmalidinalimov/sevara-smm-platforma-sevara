import { studioGo } from "@/lib/ui-flags";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { tashkentToday } from "@/lib/agent/chain";
import { parseKit } from "@/lib/brands";
import { FORMAT, STATUS, STATUS_COLOR, monthName, shiftMonth } from "@/lib/labels";
import { daysInMonth, ymd } from "@/lib/schedule";
import CalendarView from "./calendar-view";

export const dynamic = "force-dynamic";

const addDays = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const monday = (d: string) => addDays(d, -((new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7));

type SP = { brand?: string; month?: string; view?: string; start?: string; f?: string; s?: string };

export default async function Kalendar({ searchParams }: { searchParams: Promise<SP> }) {
  await studioGo(searchParams, "/studio/reja");
  await requireUser();
  const sp = await searchParams;
  const today = tashkentToday();
  const view = sp.view === "week" ? "week" : "month";
  const month = /^\d{4}-\d{2}$/.test(sp.month ?? "") ? sp.month! : today.slice(0, 7);
  const brands = await db.brand.findMany({ where: { status: "active" }, orderBy: { id: "asc" } });
  const brand = brands.find((b) => b.slug === sp.brand) ?? null;

  let from: string, to: string;
  if (view === "week") {
    from = monday(/^\d{4}-\d{2}-\d{2}$/.test(sp.start ?? "") ? sp.start! : today);
    to = addDays(from, 6);
  } else {
    from = monday(ymd(month, 1));
    const last = ymd(month, daysInMonth(month));
    to = addDays(monday(last), 6);
  }
  const items = await db.contentItem.findMany({
    where: {
      plannedDate: { gte: from, lte: to },
      brand: { status: "active" },
      ...(brand ? { brandId: brand.id } : {}),
      ...(sp.f && FORMAT[sp.f] ? (sp.f === "post" ? { format: { in: ["post", "carousel"] } } : { format: sp.f }) : {}),
      ...(sp.s && STATUS[sp.s] ? { status: sp.s } : {}),
    },
    orderBy: [{ plannedDate: "asc" }, { plannedTime: "asc" }],
    include: { brand: { select: { name: true, kitJson: true } } },
  });

  const base: SP = { brand: sp.brand, month, view, start: sp.start, f: sp.f, s: sp.s };
  const href = (o: Partial<SP>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...base, ...o })) if (v) p.set(k, v);
    return `/kalendar?${p}`;
  };
  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);

  return (
    <>
      <h1>Kalendar</h1>
      <p className="sub">Kartochkani boshqa kunga sudrab qo&apos;ying — sana va joylash vaqti yangilanadi.</p>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 10 }}>
        <div className="chips">
          <Link href={href({ brand: undefined })} className={`chip ${!brand ? "on" : ""}`}>Barcha brendlar</Link>
          {brands.map((b) => <Link key={b.id} href={href({ brand: b.slug })} className={`chip ${brand?.id === b.id ? "on" : ""}`}>{b.name}</Link>)}
        </div>
        <div className="seg">
          <Link href={href({ view: "month" })}><button className={view === "month" ? "on" : ""}>Oy</button></Link>
          <Link href={href({ view: "week", start: view === "week" ? from : today.slice(0, 7) === month ? today : ymd(month, 1) })}><button className={view === "week" ? "on" : ""}>Hafta</button></Link>
        </div>
      </div>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
        <div className="row">
          {view === "month" ? (
            <>
              <Link className="btn ghost sm" href={href({ month: shiftMonth(month, -1) })} aria-label="Oldingi">←</Link>
              <b style={{ minWidth: 130, textAlign: "center" }}>{monthName(month)}</b>
              <Link className="btn ghost sm" href={href({ month: shiftMonth(month, 1) })} aria-label="Keyingi">→</Link>
            </>
          ) : (
            <>
              <Link className="btn ghost sm" href={href({ start: addDays(from, -7), month: addDays(from, -7).slice(0, 7) })} aria-label="Oldingi">←</Link>
              <b style={{ minWidth: 170, textAlign: "center" }}>{from.slice(8)}.{from.slice(5, 7)} – {to.slice(8)}.{to.slice(5, 7)}.{to.slice(0, 4)}</b>
              <Link className="btn ghost sm" href={href({ start: addDays(from, 7), month: addDays(from, 7).slice(0, 7) })} aria-label="Keyingi">→</Link>
            </>
          )}
          <Link className="btn ghost sm" href={href({ month: today.slice(0, 7), start: today })}>Bugun</Link>
        </div>
        <form className="row" action="/kalendar">
          {Object.entries(base).filter(([k, v]) => v && k !== "f" && k !== "s").map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          <select name="f" className="input" defaultValue={sp.f ?? ""} style={{ width: "auto", padding: "8px 10px" }}>
            <option value="">Barcha formatlar</option>
            <option value="post">Post / karusel</option><option value="reels">Reels</option><option value="stories">Stories</option>
          </select>
          <select name="s" className="input" defaultValue={sp.s ?? ""} style={{ width: "auto", padding: "8px 10px" }}>
            <option value="">Barcha holatlar</option>
            {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <button className="btn ghost sm">Filtr</button>
        </form>
      </div>
      <div className="row small" style={{ gap: 12, marginBottom: 10 }}>
        {Object.entries(STATUS).map(([k, v]) => <span key={k} className="st"><i style={{ background: STATUS_COLOR[k] }} />{v}</span>)}
      </div>
      <CalendarView
        view={view}
        month={month}
        today={today}
        days={days}
        showBrand={!brand}
        items={items.map((i) => ({
          id: i.id, date: i.plannedDate!, time: i.plannedTime, format: i.format, title: i.title, status: i.status, running: i.chainState === "running",
          brand: i.brand.name, color: parseKit(i.brand.kitJson, i.brand.name).colors.primary,
        }))}
      />
    </>
  );
}
