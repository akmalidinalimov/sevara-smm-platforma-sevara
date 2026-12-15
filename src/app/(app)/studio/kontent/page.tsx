import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { FORMAT } from "@/lib/labels";
import { K_LABEL, coverOf, kOf, type K } from "@/lib/studio";
import ContentView, { type ItemV } from "./content-view";
// v2.7-port P2 — Kontent oqimi
import { drafts as draftsOf, kb, reasonOf, trashedIds } from "@/lib/kontent/flow";
import type { BestTimes } from "@/lib/kontent/rules";
import KontentBar from "./kontent-bar";
import MediaGuard from "./media-guard";
import WeeklyCard from "./weekly-card";
import ZaxiraWidget from "./zaxira-widget";

export const dynamic = "force-dynamic";

const F: [string, string][] = [["all", "Hammasi"], ["wait", "Tasdiq kutyapti"], ["script", "Ssenariy"], ["ok", "Tasdiqlangan"], ["err", "Qayta ishlash"], ["pub", "Joylandi"], ["plan", "Rejada"]];

/** v2.5 Kontent (manba "Kontent"): tayyor reel/karusellar to'ri; bosilganda ko'rish va holatni o'zgartirish */
export default async function Kontent({ searchParams }: { searchParams: Promise<{ brand?: string; f?: string; id?: string; q?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const brands = await db.brand.findMany({ where: { status: "active" }, orderBy: { id: "asc" }, select: { id: true, slug: true, name: true } });
  const brand = brands.find((b) => b.slug === sp.brand) ?? null;
  const f = F.some(([k]) => k === sp.f) || sp.f === "trash" ? sp.f! : "all";
  const rows = await db.contentItem.findMany({
    where: { brand: { status: "active" }, ...(brand ? { brandId: brand.id } : {}) },
    orderBy: [{ updatedAt: "desc" }], take: 300,
    include: { brand: { select: { name: true } }, versions: { where: { isCurrent: true }, select: { kind: true, payloadJson: true } } },
  });
  const trash = await trashedIds();
  const kk = (i: (typeof rows)[number]): K => kOf(i.status, i.chainState);
  const match = (i: (typeof rows)[number], k: string) => k === "trash" ? trash.has(i.id) : trash.has(i.id) ? false : k === "all" ? true : k === "script" ? i.chainState === "awaiting_script" : kk(i) === k;
  const list = rows.filter((i) => match(i, f));
  const q = (o: Record<string, string | undefined>) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries({ brand: brand?.slug, f, ...o })) if (v) p.set(k, v); return `/studio/kontent?${p}`; };
  const items: ItemV[] = list.map((i) => {
    const sl = i.versions.find((v) => v.kind === "slides"), vd = i.versions.find((v) => v.kind === "video"), sc = i.versions.find((v) => v.kind === "script"), cp = i.versions.find((v) => v.kind === "caption");
    const P = (v?: { payloadJson: string }) => { try { return v ? JSON.parse(v.payloadJson) : null; } catch { return null; } };
    const s = P(sl), v = P(vd), c = P(cp);
    return {
      id: i.id, title: i.title, hook: i.hook, format: i.format, fmt: FORMAT[i.format] ?? i.format, brand: i.brand.name, status: i.status, k: kk(i), kl: K_LABEL[kk(i)],
      running: i.chainState === "running", script: i.chainState === "awaiting_script", date: i.plannedDate, time: i.plannedTime,
      cover: coverOf(i.versions), slides: (s?.slides ?? []).map((x: { png: string }) => x.png).filter(Boolean), mp4: v?.mp4 ?? null,
      caption: typeof c?.caption === "string" ? c.caption : typeof c?.text === "string" ? c.text : sc ? "" : "", trashed: trash.has(i.id),
    };
  });
  const fb = brand ?? brands[0] ?? null;
  const kfb = fb ? await kb(fb.id) : null;
  const times = (() => { try { const t = JSON.parse(kfb?.bestTimesJson || "null") as BestTimes | null; return t ? { reel: t.reel, reason: reasonOf(t) } : null; } catch { return null; } })();
  const dr = await draftsOf(brand?.id ?? null);
  const firstWait = rows.find((i) => !trash.has(i.id) && match(i, "wait"));
  return (
    <>
      <MediaGuard />
      <div className="st-seg">
        <Link href={q({ brand: undefined })} className={!brand ? "on" : ""}>Hammasi</Link>
        {brands.map((b) => <Link key={b.id} href={q({ brand: b.slug })} className={brand?.id === b.id ? "on" : ""}>{b.name}</Link>)}
      </div>
      <div className="st-top"><div><small>Tayyor va tayyorlanayotgan kontent</small><h1>Kontent</h1></div><div style={{ display: "flex", gap: 8 }}><Link href="/studio/videomontaj" className="st-btn sm" data-testid="st-to-videomontaj">Videomontaj markazi</Link>{/* v2.7-port P3 */}<Link href="/studio/goyalar?add=1" className="st-btn pri sm">+ Yaratish</Link></div></div>
      {fb && <KontentBar brandId={fb.id} brandName={fb.name} drafts={dr} base={q({})} times={times} quickHref={firstWait ? q({ f: "wait", id: String(firstWait.id), q: "1" }) : null} />}
      {brand && <div className="kf-grid2" style={{ marginBottom: 14 }}><ZaxiraWidget brandId={brand.id} /><WeeklyCard brandId={brand.id} /></div>}
      <div className="st-chips">{F.map(([k, t]) => <Link key={k} href={q({ f: k })} className={f === k ? "on" : ""}>{t}<em>{rows.filter((i) => match(i, k)).length}</em></Link>)}
        {trash.size > 0 && <Link href={q({ f: "trash" })} className={f === "trash" ? "on" : ""} data-testid="kf-trash-chip">Savat<em>{rows.filter((i) => match(i, "trash")).length}</em></Link>}</div>
      <ContentView key={`${f}-${sp.q ?? ""}-${sp.id ?? ""}`} items={items} openId={sp.id ? Number(sp.id) : null} showBrand={!brand} quick={sp.q === "1"} />
    </>
  );
}
