import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { parseRubrics } from "@/lib/m11";
import { parseJson } from "@/lib/factory/core";
import { analystConfig } from "@/lib/factory/bank";
import { powerCtx, powerOf, seasonOf, scriptStates, sourcesRunning, scriptBusy } from "@/lib/factory/goyalar";
import { parseScripts, seriesParts, tabFromParam, type SrcMode } from "@/lib/goyalar";
import { Ico } from "../icons";
import IdeasView, { type IdeaV, type SeriesV } from "./ideas-view";
import type { SrcState } from "../p1-ui";
import "../p1.css";

export const dynamic = "force-dynamic";

/** v2.7-port P1 G'oyalar: Yangi / Tanlanganlar / Ssenariyli / Tayyor / O'chirilgan + Seriyalar; qidiruv, rubrika, ⚡, mavsum, ssenariy */
export default async function Goyalar({ searchParams }: { searchParams: Promise<{ brand?: string; f?: string; add?: string; id?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const brands = await db.brand.findMany({ where: { status: "active" }, orderBy: { id: "asc" }, select: { id: true, slug: true, name: true, rubricsJson: true } });
  const brand = brands.find((b) => b.slug === sp.brand) ?? null;
  const ids = brand ? [brand.id] : brands.map((b) => b.id);
  const all = await db.cfIdea.findMany({ where: { brandId: { in: ids } }, orderBy: { id: "desc" }, take: 600 });
  const series = await db.cfSeries.findMany({ where: { brandId: { in: ids } }, orderBy: { id: "asc" }, select: { id: true, name: true, brandId: true, active: true } });
  const sname = new Map(series.map((s) => [s.id, s.name]));
  const bname = new Map(brands.map((b) => [b.id, b.name]));
  const rname = new Map(brands.flatMap((b) => parseRubrics(b.rubricsJson).map((r) => [r.key, r.name] as [string, string])));
  const ctx = new Map(await Promise.all(ids.map(async (id) => [id, await powerCtx(id)] as const)));
  const st = await scriptStates(ids);
  const parts = seriesParts(all);
  const items = await db.contentItem.findMany({ where: { id: { in: all.map((i) => i.itemId).filter((x): x is number => !!x) } }, select: { id: true, plannedDate: true } });
  const pdate = new Map(items.map((i) => [i.id, i.plannedDate]));
  const ideas: IdeaV[] = all.map((i) => {
    const c = ctx.get(i.brandId)!;
    const p = powerOf(i, c);
    const season = seasonOf(i);
    const s = st.get(i.id);
    return {
      id: i.id, brandId: i.brandId, brand: bname.get(i.brandId) ?? "", topic: i.topic, about: i.about, why: i.why, signal: i.signal, format: i.format, length: i.length, lengthManual: i.lengthManual, funnel: i.funnel,
      hooks: parseJson(i.hooksJson, []), hookKey: i.hookKey, hookText: i.hookText, star: i.star, status: i.status, itemId: i.itemId, seriesId: i.seriesId, series: i.seriesId ? sname.get(i.seriesId) ?? null : null,
      plan: parseJson(i.planJson, []), rubric: i.rubric, rubricName: i.rubric ? rname.get(i.rubric) ?? i.rubric : null, season, seasonNow: !!season && c.seasons.includes(season),
      power: p.power, powerWhy: p.why, mine: i.source === "owner", scripts: parseScripts(i.scriptsJson), sstate: s === "queued" || s === "running" ? "busy" : s === "error" || s === "failed" ? "error" : "",
      part: parts.get(i.id) ?? null, rejectReason: i.rejectReason, date: (i.itemId ? pdate.get(i.itemId) : null) ?? i.createdAt.toISOString().slice(0, 10), datePlanned: !!(i.itemId && pdate.get(i.itemId)),
    };
  });
  const sers: SeriesV[] = series.map((s) => ({ id: s.id, name: s.name, brand: bname.get(s.brandId) ?? "", active: s.active }));
  let src: SrcState | null = null;
  if (brand) {
    const prof = await db.cfBrandProfile.findUnique({ where: { brandId: brand.id } });
    const sv = parseJson<{ mode?: SrcMode; note?: string; rivals?: string[] }>(prof?.sourcesJson, {});
    src = { mode: sv.mode ?? "mix", note: sv.note ?? "", rivals: sv.rivals ?? [], all: (await analystConfig(brand.id)).competitors, running: !!(await sourcesRunning(brand.id)) };
  }
  const anyBusy = ideas.some((i) => i.sstate === "busy") || !!src?.running || (sp.id ? !!(await scriptBusy(Number(sp.id))) : false);
  const q = (o: Record<string, string | undefined>) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries({ brand: brand?.slug, f: sp.f, ...o })) if (v) p.set(k, v); return `/studio/goyalar?${p}`; };
  return (
    <div className="p1">
      <div className="st-seg">
        <Link href={q({ brand: undefined })} className={!brand ? "on" : ""}>Hammasi</Link>
        {brands.map((b) => <Link key={b.id} href={q({ brand: b.slug })} className={brand?.id === b.id ? "on" : ""}>{b.name}</Link>)}
      </div>
      <div className="st-top"><div><small>★ = tanlash · chapga suring = o&apos;chirish</small><h1>G&apos;oyalar</h1></div>
        <div className="st-row" style={{ marginTop: 0 }}>{brand && <Link href={`/studio/savolnoma?brand=${brand.slug}`} className="st-btn sm" data-testid="p1-q-link"><Ico n="user" s="xs" />Brend savolnomasi</Link>}
          <Link href={q({ add: "1" })} className="st-btn pri sm" data-testid="st-idea-add"><Ico n="plus" s="xs" />G&apos;oya qo&apos;shish</Link></div></div>
      <IdeasView key={brand?.id ?? 0} ideas={ideas} series={sers} brands={brands.map((b) => ({ id: b.id, name: b.name, slug: b.slug }))} brandId={brand?.id ?? null}
        tab0={tabFromParam(sp.f)} add={sp.add === "1"} openId={sp.id ? Number(sp.id) : null} src={src} live={anyBusy} />
    </div>
  );
}
