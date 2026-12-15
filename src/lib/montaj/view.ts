/** v2.7-port P3: markaz ishlari va uslub namunalari — UI ko'rinishi (holat zanjirdan olinadi) */
import fs from "node:fs";
import { db } from "@/lib/db";
import { fileKey } from "./cache";
import { previewKeyFor, previewPath, previewSpecs } from "./jobs";
import { KB_KINDS, type KbKind } from "./kb";

export type JobV = {
  id: number; tool: string; title: string; status: string; progress: number; stage: string; error: string | null; itemId: number | null;
  mp4: string | null; preview: string | null; poster: string | null; note: string | null; qa: Record<string, unknown> | null; createdAt: string;
};
const P = <T,>(s: string | null | undefined, d: T): T => { try { return s ? (JSON.parse(s) as T) : d; } catch { return d; } };

export async function jobViews(brandId: number, take = 12): Promise<JobV[]> {
  const jobs = await db.mjJob.findMany({ where: { brandId, tool: { notIn: ["deck", "post", "style", "export"] } }, orderBy: { id: "desc" }, take });
  const out: JobV[] = [];
  for (const j of jobs) {
    const r = P<Record<string, unknown>>(j.resultJson, {});
    const v: JobV = { id: j.id, tool: j.tool, title: j.title, status: j.status, progress: j.progress, stage: j.stage, error: j.error, itemId: j.itemId,
      mp4: (r.mp4 as string) ?? null, preview: (r.preview as string) ?? null, poster: (r.poster as string) ?? null, note: (r.note as string) ?? (r.summary as string) ?? null,
      qa: (r.qa as Record<string, unknown>) ?? null, createdAt: j.createdAt.toISOString() };
    if (j.itemId) {
      // expert / montaj / motion / karusel — mavjud zanjir holati
      const it = await db.contentItem.findUnique({ where: { id: j.itemId }, include: { versions: { where: { isCurrent: true }, select: { kind: true, payloadJson: true } } } });
      if (!it) { v.status = "failed"; v.error = "Kontent o'chirilgan"; out.push(v); continue; }
      const run = await db.agentRun.findFirst({ where: { itemId: it.id }, orderBy: { id: "desc" } });
      const vid = P<Record<string, unknown> | null>(it.versions.find((x) => x.kind === "video")?.payloadJson, null);
      const sl = P<{ slides?: { png?: string }[] } | null>(it.versions.find((x) => x.kind === "slides")?.payloadJson, null);
      v.progress = run?.progress ?? 0; v.stage = run?.stage ?? "";
      if (it.chainState === "awaiting_script") v.status = "awaiting_plan";
      else if (it.chainState === "failed" || run?.status === "failed") { v.status = "failed"; v.error = run?.errorMessage ?? "Xato"; }
      else if (it.chainState === "done") v.status = "done";
      else v.status = "running";
      if (vid) { v.mp4 = (vid.mp4 as string) ?? null; v.preview = (vid.preview as string) ?? null; v.poster = (vid.poster as string) ?? null; v.qa = (vid.qa_report as Record<string, unknown>) ?? null; v.note = (vid.notes as string) ?? null; }
      if (sl?.slides?.[0]?.png) v.poster = sl.slides[0].png;
    }
    out.push(v);
  }
  return out;
}

/** Tanlangan video uchun tayyor shablon ko'rinishlari: id → /media/... (yo'q bo'lsa — kiritilmaydi) */
export async function previewMap(brand: { id: number; slug: string }, assetId: number | null, lib: string) {
  if (!assetId) return { map: {} as Record<string, string>, busy: false };
  const a = await db.mjAsset.findFirst({ where: { id: assetId, brandId: brand.id, kind: "video" } });
  if (!a) return { map: {}, busy: false };
  const { MEDIA_DIR } = await import("@/lib/agent/paths");
  const f = `${MEDIA_DIR}/${a.path}`;
  if (!fs.existsSync(f)) return { map: {}, busy: false };
  const vkey = fileKey(f);
  const learned = await db.mjTemplate.findMany({ where: { brandId: brand.id, kind: "caption" } });
  const map: Record<string, string> = {};
  for (const s of previewSpecs(lib, learned)) {
    const p = previewPath(brand.slug, previewKeyFor(vkey, s));
    if (fs.existsSync(p)) map[s.id] = p.slice(MEDIA_DIR.length + 1).replaceAll("\\", "/");
  }
  const busy = !!(await db.agentRun.findFirst({ where: { purpose: "mj-preview", brandId: brand.id, status: { in: ["queued", "running"] }, paramsJson: { contains: `"assetId":${a.id},` } } }));
  return { map, busy };
}

/** Uslub o'rgatish hisoblagichlari: har kutubxona bo'yicha shablon va namuna soni */
export async function kbCounts(brandId: number | null) {
  const w = brandId ? { brandId } : {};
  const [tpl, smp] = await Promise.all([
    db.mjTemplate.groupBy({ by: ["kind"], where: { ...w, source: "learned" }, _count: { _all: true } }),
    db.mjSample.groupBy({ by: ["kind"], where: w, _count: { _all: true } }),
  ]);
  const by = (Object.keys(KB_KINDS) as KbKind[]).map((k) => ({ kind: k, name: KB_KINDS[k].lib, templates: tpl.find((t) => t.kind === k)?._count._all ?? 0, samples: smp.find((s) => s.kind === k)?._count._all ?? 0 }));
  return { templates: by.reduce((a, x) => a + x.templates, 0), samples: by.reduce((a, x) => a + x.samples, 0), by };
}
