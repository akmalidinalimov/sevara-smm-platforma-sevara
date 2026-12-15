import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { tashkentToday } from "@/lib/agent/chain";
import { FORMAT } from "@/lib/labels";
import { HAFTA, K_DESC, K_LABEL, K_RANK, OYF, addDays, coverOf, kOf, type K } from "@/lib/studio";
import { Ico } from "../icons";
import { DaySheet, type DayIt } from "./reja-ui";
import { WeekPlan, AutoInfo, CalGrid, type CalDay } from "./p1-reja";
import { parseRubrics } from "@/lib/m11";
import { parseJson } from "@/lib/factory/core";
import { analystConfig } from "@/lib/factory/bank";
import { sourcesRunning, weekView } from "@/lib/factory/goyalar";
import type { SrcMode } from "@/lib/goyalar";
import type { SrcState } from "../p1-ui";
import "../p1.css";

export const dynamic = "force-dynamic";

/** v2.5 Reja (manba "Reja"): haftalik avtopilot + oylik kalendar; kunni bosib vaqt, sana, holat — Pipeline o'rniga */
export default async function Reja({ searchParams }: { searchParams: Promise<{ brand?: string; m?: string; day?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const today = tashkentToday();
  const brands = await db.brand.findMany({ where: { status: "active" }, orderBy: { id: "asc" }, select: { id: true, slug: true, name: true, rubricsJson: true } });
  const brand = brands.find((b) => b.slug === sp.brand) ?? null;
  const m = /^\d{4}-\d{2}$/.test(sp.m ?? "") ? sp.m! : (sp.day ?? today).slice(0, 7);
  const [y, mo] = m.split("-").map(Number);
  const first = `${m}-01`, nd = new Date(Date.UTC(y, mo, 0)).getUTCDate(), last = `${m}-${String(nd).padStart(2, "0")}`;
  const bw = brand ? { brandId: brand.id } : {};
  const rows = await db.contentItem.findMany({
    where: { brand: { status: "active" }, ...bw, plannedDate: { gte: first, lte: last } }, orderBy: [{ plannedDate: "asc" }, { plannedTime: "asc" }],
    include: { brand: { select: { name: true } }, versions: { where: { isCurrent: true, kind: { in: ["slides", "video"] } }, select: { kind: true, payloadJson: true } } },
  });
  const unsched = await db.contentItem.findMany({ where: { brand: { status: "active" }, ...bw, plannedDate: null, status: { not: "published" } }, orderBy: { id: "desc" }, take: 40, select: { id: true, title: true, format: true } });
  const wv = brand ? await weekView(brand.id) : null;
  let src: SrcState | null = null;
  if (brand) {
    const prof = await db.cfBrandProfile.findUnique({ where: { brandId: brand.id } });
    const sv = parseJson<{ mode?: SrcMode; note?: string; rivals?: string[] }>(prof?.sourcesJson, {});
    src = { mode: sv.mode ?? "mix", note: sv.note ?? "", rivals: sv.rivals ?? [], all: (await analystConfig(brand.id)).competitors, running: !!(await sourcesRunning(brand.id)) };
  }
  const rubrics = Object.fromEntries(brands.flatMap((b) => parseRubrics(b.rubricsJson).map((r) => [r.key, r.name])));
  const toIt = (i: (typeof rows)[number]): DayIt => ({ id: i.id, title: i.title, hook: i.hook, format: i.format, fmt: FORMAT[i.format] ?? i.format, brand: i.brand.name, k: kOf(i.status, i.chainState), status: i.status, date: i.plannedDate!, time: i.plannedTime, cover: coverOf(i.versions) });
  const byDay = new Map<string, DayIt[]>();
  for (const i of rows) { const a = byDay.get(i.plannedDate!) ?? []; a.push(toIt(i)); byDay.set(i.plannedDate!, a); }
  const off = (new Date(first + "T00:00:00Z").getUTCDay() + 6) % 7;
  const prev = mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, "0")}`, next = mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, "0")}`;
  const q = (o: Record<string, string | undefined>) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries({ brand: brand?.slug, m, ...o })) if (v) p.set(k, v); return `/studio/reja?${p}`; };
  const day = sp.day && /^\d{4}-\d{2}-\d{2}$/.test(sp.day) ? sp.day : null;
  const dayItems = day ? (day.slice(0, 7) === m ? byDay.get(day) ?? [] : (await db.contentItem.findMany({ where: { brand: { status: "active" }, ...bw, plannedDate: day },
    include: { brand: { select: { name: true } }, versions: { where: { isCurrent: true, kind: { in: ["slides", "video"] } }, select: { kind: true, payloadJson: true } } } })).map(toIt)) : [];
  const cal: CalDay[] = Array.from({ length: nd }, (_, k) => {
    const d = `${m}-${String(k + 1).padStart(2, "0")}`, its = byDay.get(d) ?? [];
    const main = K_RANK.find((r) => its.some((x) => x.k === r));
    const dots = [its.find((x) => x.format !== "reels" && x.format !== "stories"), its.find((x) => x.format === "reels" || x.format === "stories")].filter(Boolean) as DayIt[];
    return { d, n: k + 1, href: q({ day: d }), dots: dots.map((x) => x.k), movable: its.some((x) => x.status !== "published"),
      cls: `${d === today ? "today" : ""} ${main ? "c-" + main : ""} ${(off + k) % 7 > 4 ? "we" : ""} ${day === d ? "sel" : ""}` };
  });
  return (
    <div className="p1">
      <div className="st-seg">
        <Link href={q({ brand: undefined })} className={!brand ? "on" : ""}>Hammasi</Link>
        {brands.map((b) => <Link key={b.id} href={q({ brand: b.slug })} className={brand?.id === b.id ? "on" : ""}>{b.name}</Link>)}
      </div>
      <div className="st-top"><div><small>Karusel kunduzi · Reels kechqurun · kunni bosing</small><h1>Reja</h1></div></div>
      <div className="st-cols">
        <div>
          <div className="st-calw" data-testid="st-cal">
            <div className="st-calh"><h2>{OYF[mo - 1]}{y !== Number(today.slice(0, 4)) ? ` ${y}` : ""}</h2>
              <div className="nv"><Link href={q({ m: prev, day: undefined })} aria-label="Oldingi oy"><Ico n="left" s="s" /></Link><Link href={q({ m: next, day: undefined })} aria-label="Keyingi oy"><Ico n="right" s="s" /></Link></div></div>
            <div className="st-wk">{HAFTA.map((h) => <span key={h}>{h}</span>)}</div>
            <CalGrid days={cal} off={off} brandId={brand?.id ?? null} />
          </div>
          <WeekPlan auto={process.env.FACTORY_SCHEDULER !== "0"} brandId={brand?.id ?? null} brandName={brand?.name ?? null} src={src} rubrics={rubrics}
            week={wv ? { id: wv.id, weekStart: wv.weekStart, end: addDays(wv.weekStart, 6), status: wv.status, items: wv.items } : null} />
          <AutoInfo />
        </div>
        <div>
          <div className="st-panel" style={{ marginTop: 0 }}><h3><Ico n="text" s="s" />Ranglar ma&apos;nosi</h3>
            {(["wait", "ok", "plan", "err", "pub"] as K[]).map((k) => <div key={k} style={{ display: "flex", gap: 10, alignItems: "center", margin: "8px 0" }}><i className={`k-${k}`} style={{ width: 14, height: 14, borderRadius: "50%", flex: "none" }} /><b style={{ fontSize: 15 }}>{K_LABEL[k]}</b><span className="muted small">{K_DESC[k]}</span></div>)}
            <p className="muted small" style={{ margin: "10px 0 0" }}>Nuqtalar: chap — karusel/post, o&apos;ng — reels.</p>
          </div>
          {unsched.length > 0 && <><div className="st-sec"><h2>Sanasi yo&apos;q · {unsched.length}</h2></div>
            <div className="st-row" style={{ margin: 0 }}>{unsched.map((u) => <Link key={u.id} className="st-btn sm" href={`/studio/kontent?id=${u.id}`}>#{u.id} {u.title.slice(0, 26)}</Link>)}</div></>}
        </div>
      </div>
      {day && <DaySheet day={day} items={dayItems} unsched={unsched} closeHref={q({ day: undefined })} />}
    </div>
  );
}
