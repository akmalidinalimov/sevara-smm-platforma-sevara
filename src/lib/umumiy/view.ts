/** v2.7-port P7: Umumiy studiya ko'rinishi — hamma brendlar bir joyda, har element o'z brendi bilan */
import { db } from "@/lib/db";
import { jobViews } from "@/lib/montaj/view";
import { BANK_NAMES } from "@/lib/montaj/fonts";
import { US_TOOLS, kitFrom, type Kit, type StyleCard } from "./core";

export type UsFile = { path: string; label: string; kind: string; size: number };
export type UsJob = {
  id: number; brandId: number; brand: string; tool: string; title: string; status: string; progress: number; stage: string; error: string | null; itemId: number | null;
  poster: string | null; mp4: string | null; files: UsFile[]; text: string | null; hooks: string[]; cta: string[]; log: string[]; style: number | null; note: string | null; createdAt: string; params: Record<string, unknown>;
};
export type UsAsset = { id: number; brandId: number; brand: string; kind: string; name: string; path: string; thumb: string | null; durS: number | null; createdAt: string };
export type UsStyleV = { id: number; brandId: number | null; brand: string; name: string; mode: string; source: string; summary: string; sheet: string | null; card: StyleCard & { metrics?: Record<string, unknown> } };
export type UsBrand = { id: number; slug: string; name: string; kit: Kit; custom: boolean };
const P = <T,>(s: string | null | undefined, d: T): T => { try { return s ? (JSON.parse(s) as T) : d; } catch { return d; } };

export async function usBrands(): Promise<UsBrand[]> {
  const [brands, kits] = await Promise.all([
    db.brand.findMany({ where: { status: "active" }, orderBy: { id: "asc" }, select: { id: true, slug: true, name: true, kitJson: true } }),
    db.usKit.findMany(),
  ]);
  return brands.map((b) => { const row = kits.find((k) => k.brandId === b.id) ?? null; return { id: b.id, slug: b.slug, name: b.name, kit: kitFrom(b.kitJson, row, BANK_NAMES), custom: !!row }; });
}

export async function usJobs(brands: { id: number; name: string }[], take = 60): Promise<UsJob[]> {
  const nm = (id: number) => brands.find((b) => b.id === id)?.name ?? "—";
  const own = await db.mjJob.findMany({ where: { tool: { in: US_TOOLS }, brandId: { in: brands.map((b) => b.id) } }, orderBy: { id: "desc" }, take });
  const out: UsJob[] = own.map((j) => {
    const r = P<Record<string, unknown>>(j.resultJson, {});
    return {
      id: j.id, brandId: j.brandId, brand: nm(j.brandId), tool: j.tool, title: j.title, status: j.status, progress: j.progress, stage: j.stage, error: j.error, itemId: null,
      poster: (r.poster as string) ?? null, mp4: (r.mp4 as string) ?? null, files: (r.files as UsFile[]) ?? [], text: (r.text as string) ?? null,
      hooks: (r.hooks as string[]) ?? [], cta: (r.cta as string[]) ?? [], log: (r.log as string[]) ?? [], style: (r.style as number) ?? null, note: (r.note as string) ?? null,
      createdAt: j.createdAt.toISOString(), params: P(j.paramsJson, {}),
    };
  });
  // Videomontaj markazi ishlari (mavjud ko'rinish: zanjir holati bilan)
  for (const b of brands) {
    for (const v of await jobViews(b.id, 20)) {
      out.push({ id: v.id, brandId: b.id, brand: b.name, tool: v.tool, title: v.title, status: v.status, progress: v.progress, stage: v.stage, error: v.error, itemId: v.itemId,
        poster: v.poster, mp4: v.mp4, files: v.mp4 ? [{ path: v.mp4, label: "MP4", kind: "video", size: 0 }] : [], text: null, hooks: [], cta: [], log: v.stage ? [v.stage] : [], style: null, note: v.note, createdAt: v.createdAt, params: {} });
    }
  }
  return out.sort((a, b) => b.id - a.id).slice(0, take);
}

export async function usAssets(brands: { id: number; name: string }[], take = 120): Promise<UsAsset[]> {
  const nm = (id: number) => brands.find((b) => b.id === id)?.name ?? "—";
  const rows = await db.mjAsset.findMany({ where: { brandId: { in: brands.map((b) => b.id) } }, orderBy: { id: "desc" }, take });
  return rows.map((a) => ({ id: a.id, brandId: a.brandId, brand: nm(a.brandId), kind: a.kind, name: a.name, path: a.path, thumb: a.thumb, durS: a.durS, createdAt: a.createdAt.toISOString() }));
}

export async function usStyles(brands: { id: number; name: string }[]): Promise<UsStyleV[]> {
  const rows = await db.usStyle.findMany({ orderBy: { id: "desc" } });
  return rows.map((s) => ({ id: s.id, brandId: s.brandId, brand: brands.find((b) => b.id === s.brandId)?.name ?? "Umumiy", name: s.name, mode: s.mode, source: s.source, summary: s.summary, sheet: s.sheet, card: P(s.cardJson, {} as UsStyleV["card"]) }));
}

export async function usTemplates() {
  const rows = await db.usTemplate.findMany({ orderBy: { id: "desc" } });
  return rows.map((t) => ({ id: t.id, name: t.name, type: t.type, params: P<Record<string, unknown>>(t.paramsJson, {}) }));
}
