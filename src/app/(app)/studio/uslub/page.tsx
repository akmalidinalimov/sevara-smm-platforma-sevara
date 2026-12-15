import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { KB_KINDS } from "@/lib/montaj/kb";
import { kbCounts } from "@/lib/montaj/view";
import Uslub from "./uslub";
import "../videomontaj/mj.css";

export const dynamic = "force-dynamic";

/** v2.7-port P3: Uslub o'rgatish — namuna → o'lchov → savollar → shablon (o'z kutubxonasiga) */
export default async function UslubPage({ searchParams }: { searchParams: Promise<{ brand?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const brands = await db.brand.findMany({ where: { status: "active" }, orderBy: { id: "asc" }, select: { id: true, slug: true, name: true } });
  const brand = brands.find((b) => b.slug === sp.brand) ?? brands[0] ?? null;
  if (!brand) return <div className="st-empty">Avval brend qo&apos;shing.</div>;
  const [samples, learned, counts, assets] = await Promise.all([
    db.mjSample.findMany({ where: { brandId: brand.id }, orderBy: { id: "desc" }, take: 30 }),
    db.mjTemplate.findMany({ where: { brandId: brand.id, source: "learned" }, orderBy: { id: "desc" } }),
    kbCounts(brand.id),
    db.mjAsset.findMany({ where: { brandId: brand.id }, orderBy: { id: "desc" }, take: 30 }),
  ]);
  const P = (s: string) => { try { return JSON.parse(s || "{}"); } catch { return {}; } };
  return (
    <Uslub
      brand={{ id: brand.id, slug: brand.slug, name: brand.name }}
      brands={brands.map((b) => ({ slug: b.slug, name: b.name }))}
      kinds={Object.entries(KB_KINDS).map(([k, v]) => ({ id: k, ...v }))}
      counts={counts}
      assets={assets.map((a) => ({ id: a.id, kind: a.kind, name: a.name, thumb: a.thumb }))}
      samples={samples.map((s) => ({ id: s.id, kind: s.kind, title: s.title, note: s.note, url: s.sourceUrl, status: s.status, error: s.error, dossier: P(s.dossierJson), analysis: P(s.analysisJson), answers: P(s.answersJson), templateId: s.templateId }))}
      learned={learned.map((t) => ({ id: t.id, kind: t.kind, name: t.name, skill: t.skill, createdAt: t.createdAt.toISOString().slice(0, 10) }))}
    />
  );
}
