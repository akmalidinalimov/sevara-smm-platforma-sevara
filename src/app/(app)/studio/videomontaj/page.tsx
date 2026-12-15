import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { listTracks } from "@/lib/kontent/flow";
import { listSfx } from "@/lib/montaj/hooks";
import { jobViews, previewMap } from "@/lib/montaj/view";
import { CAPTION_PRESETS } from "@/lib/montaj/captions";
import { EXPERT_TEMPLATES, CAROUSEL_STYLES, CAROUSEL_GENRES, GRADES, HOOK_STYLES, PACES } from "@/lib/montaj/library";
import { FONT_BANK } from "@/lib/montaj/fonts";
import Center from "./center";
import { readUsSettings } from "@/lib/umumiy/settings"; // v2.7-port P7: Umumiy studiya standartlari
import "./mj.css";

export const dynamic = "force-dynamic";

/** v2.7-port P3: Videomontaj markazi — bitta bo'lim, studiya ko'rinishi */
export default async function VideomontajPage({ searchParams }: { searchParams: Promise<{ brand?: string; tool?: string; a?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const brands = await db.brand.findMany({ where: { status: "active" }, orderBy: { id: "asc" }, select: { id: true, slug: true, name: true, kitJson: true } });
  const brand = brands.find((b) => b.slug === sp.brand) ?? brands[0] ?? null;
  if (!brand) return <div className="st-empty">Avval brend qo&apos;shing.</div>;
  const us = await readUsSettings();
  const [assets, jobs, tpls, tracks] = await Promise.all([
    db.mjAsset.findMany({ where: { brandId: brand.id }, orderBy: { id: "desc" }, take: 60 }),
    jobViews(brand.id),
    db.mjTemplate.findMany({ where: { brandId: brand.id }, orderBy: { id: "desc" } }),
    listTracks(brand.id),
  ]);
  const sel = Number(sp.a) || assets.find((a) => a.kind === "video")?.id || null;
  const tool = sp.tool ?? "expert";
  const pv = await previewMap(brand, sel, tool === "caption" ? "caption" : "expert");
  const accent = (() => { try { return (JSON.parse(brand.kitJson || "{}").colors?.accent as string) || null; } catch { return null; } })();
  return (
    <Center
      brand={{ id: brand.id, slug: brand.slug, name: brand.name, accent }}
      brands={brands.map((b) => ({ slug: b.slug, name: b.name }))}
      tool={tool}
      selected={sel}
      assets={assets.map((a) => ({ id: a.id, kind: a.kind, name: a.name, path: a.path, thumb: a.thumb, durS: a.durS }))}
      jobs={jobs}
      captions={CAPTION_PRESETS}
      own={tpls.map((t) => ({ id: t.id, kind: t.kind, name: t.name, source: t.source, spec: JSON.parse(t.specJson || "{}") }))}
      experts={EXPERT_TEMPLATES.map((t) => ({ id: t.id, name: t.name, desc: t.desc, caption: t.caption, grade: t.params.grade ?? "", fx: Object.keys(t.fx ?? {}) }))}
      carousels={CAROUSEL_STYLES}
      genres={CAROUSEL_GENRES}
      grades={Object.fromEntries(Object.entries(GRADES).map(([k, g]) => [k, { name: g.name, css: g.css }]))}
      hooks={HOOK_STYLES}
      paces={Object.fromEntries(Object.entries(PACES).map(([k, p]) => [k, p.name]))}
      tracks={tracks.map((t) => ({ id: t.id, name: t.name, mood: t.mood }))}
      sfx={listSfx()}
      fonts={FONT_BANK.map((f) => ({ name: f.name, file: f.file, cat: f.cat, desc: f.desc }))}
      previews={pv.map}
      previewBusy={pv.busy}
      defCaption={us.caption}
      defMusic={us.music === "none" ? null : (tracks.find((t) => t.mood === us.music)?.id ?? null)}
    />
  );
}
