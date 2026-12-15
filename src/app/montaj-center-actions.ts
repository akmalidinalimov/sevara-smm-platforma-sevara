"use server";
/** v2.7-port P3: Videomontaj markazi va Uslub o'rgatish — server amallari (har biri requireUser + brend tekshiruvi) */
import fs from "node:fs";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { MEDIA_DIR, PACK_DIR } from "@/lib/agent/paths";
import { approveScript, startChain } from "@/lib/agent/chain";
import { startMjRun } from "@/lib/montaj/jobs";
import { normCap } from "@/lib/montaj/captions";
import { EXPERT_TEMPLATES, CAROUSEL_STYLES } from "@/lib/montaj/library";
import { isKbKind } from "@/lib/montaj/kb";
import type { MjParams } from "@/lib/montaj/hooks";

type R = { ok?: boolean; error?: string; id?: number };
const TOOLS = ["auto", "expert", "montaj", "caption", "format", "motion", "karusel"] as const;
type Tool = (typeof TOOLS)[number];
const PATHS = () => { revalidatePath("/studio/videomontaj"); revalidatePath("/studio/uslub"); };

async function brandOf(id: unknown) {
  const b = await db.brand.findUnique({ where: { id: Number(id) || 0 } });
  if (!b || b.status !== "active") throw new Error("Brendni tanlang");
  return b;
}
const err = (e: unknown): R => ({ error: e instanceof Error ? e.message : String(e) });

/** Chiplarni tozalash: faqat ma'lum kalitlar */
function cleanParams(p: Record<string, unknown>): MjParams {
  const s = (v: unknown, n = 40) => (typeof v === "string" && v ? v.slice(0, n) : null);
  return {
    template: s(p.template), caption: s(p.caption), capPos: (["past", "orta", "tepa"] as const).find((x) => x === p.capPos) ?? null,
    transparent: !!p.transparent, hook: s(p.hook), music: s(p.music), sfx: s(p.sfx, 120), grade: s(p.grade), pace: s(p.pace),
    format: s(p.format), broll: s(p.broll), brollAssets: Array.isArray(p.brollAssets) ? p.brollAssets.map(Number).filter(Boolean).slice(0, 12) : [],
    brandColors: !!p.brandColors, images: p.images === "own" ? "own" : "none", note: typeof p.note === "string" ? p.note.slice(0, 1500) : "",
  };
}

export async function createMjJob(input: { brandId: number; tool: string; title?: string; assets?: number[]; params?: Record<string, unknown> }): Promise<R> {
  await requireUser();
  try {
    const b = await brandOf(input.brandId);
    const tool = TOOLS.find((t) => t === input.tool) as Tool | undefined;
    if (!tool) return { error: "Asbobni tanlang" };
    const P = cleanParams(input.params ?? {});
    const ids = [...new Set((input.assets ?? []).map(Number).filter(Boolean))];
    const assets = ids.length ? await db.mjAsset.findMany({ where: { id: { in: ids }, brandId: b.id } }) : [];
    const vids = assets.filter((a) => a.kind === "video");
    const needVideo = ["auto", "expert", "montaj", "caption", "format"].includes(tool);
    if (needVideo && !vids.length) return { error: tool === "auto" ? "Kamida bitta klip tanlang" : "Videoni tanlang yoki yuklang" };
    if ((tool === "motion" || tool === "karusel") && (P.note ?? "").trim().length < 5) return { error: "Mavzuni yozing (5+ belgi)" };
    if (tool === "expert" && P.template && !P.template.startsWith("mj:") && !EXPERT_TEMPLATES.some((t) => t.id === P.template)) return { error: "Shablon topilmadi" };
    const title = String(input.title ?? "").trim().slice(0, 80) || (vids[0]?.name ?? P.note ?? "Video").slice(0, 60);
    const job = await db.mjJob.create({ data: { brandId: b.id, tool, title, paramsJson: JSON.stringify(P), assetsJson: JSON.stringify((tool === "auto" ? vids : vids.slice(0, 1)).map((a) => a.id)) } });

    if (tool === "auto" || tool === "caption" || tool === "format") {
      await startMjRun(b.id, `mj-${tool}`, { jobId: job.id });
    } else {
      // expert / montaj / motion / karusel → mavjud zanjir (reja tasdig'i va QA bilan)
      const production = tool === "expert" ? "expert" : tool === "montaj" ? "montage" : tool === "motion" ? "motion" : null;
      const track = P.music && P.music !== "none" ? await db.kfTrack.findFirst({ where: { id: Number(P.music), brandId: b.id } }) : null;
      const item = await db.contentItem.create({
        data: {
          brandId: b.id, format: tool === "karusel" ? "carousel" : "reels", production, title,
          ideaText: (P.note || title).slice(0, 2000), status: "idea", source: "agency", musicPath: track?.path ?? null,
          ...(tool === "karusel" ? { slides: 6 } : {}),
        },
      });
      if (vids[0] && (tool === "expert" || tool === "montaj")) {
        const ext = path.extname(vids[0].path) || ".mp4";
        const relRaw = `${b.slug}/${item.id}/raw${ext}`;
        fs.mkdirSync(path.dirname(path.join(MEDIA_DIR, relRaw)), { recursive: true });
        fs.copyFileSync(path.join(MEDIA_DIR, vids[0].path), path.join(MEDIA_DIR, relRaw));
        const side = path.join(MEDIA_DIR, vids[0].path) + ".transcript.json"; // sinov (TRANSCRIBE_STUB) uchun
        if (fs.existsSync(side)) fs.copyFileSync(side, path.join(MEDIA_DIR, relRaw) + ".transcript.json");
        await db.contentItem.update({ where: { id: item.id }, data: { rawVideo: relRaw } });
      }
      await db.mjJob.update({ where: { id: job.id }, data: { itemId: item.id, status: "running", stage: "zanjirda" } });
      await startChain(item.id);
    }
    PATHS();
    return { ok: true, id: job.id };
  } catch (e) {
    return err(e);
  }
}

/** Reja tasdig'i (expert/montaj ishlari) */
export async function approveMjPlan(jobId: number): Promise<R> {
  await requireUser();
  try {
    const j = await db.mjJob.findUniqueOrThrow({ where: { id: Number(jobId) } });
    if (!j.itemId) return { error: "Bu ishda reja yo'q" };
    const r = await approveScript(j.itemId);
    PATHS();
    return r === "gate" ? { ok: true, error: "Sifat darvozasi tekshiruvi ketmoqda — Kontent bo'limida ko'ring" } : { ok: true };
  } catch (e) {
    return err(e);
  }
}

export async function retryMjJob(jobId: number): Promise<R> {
  await requireUser();
  const j = await db.mjJob.findUnique({ where: { id: Number(jobId) } });
  if (!j) return { error: "Ish topilmadi" };
  if (j.itemId) { await startChain(j.itemId); await db.mjJob.update({ where: { id: j.id }, data: { status: "running", error: null } }); }
  else { await db.mjJob.update({ where: { id: j.id }, data: { status: "queued", error: null, progress: 0 } }); await startMjRun(j.brandId, `mj-${j.tool}`, { jobId: j.id }); }
  PATHS();
  return { ok: true };
}

export async function deleteMjJob(jobId: number): Promise<R> {
  await requireUser();
  const j = await db.mjJob.findUnique({ where: { id: Number(jobId) } });
  if (!j) return { ok: true };
  const b = await db.brand.findUnique({ where: { id: j.brandId } });
  await db.mjJob.delete({ where: { id: j.id } });
  if (b) fs.rmSync(path.join(MEDIA_DIR, b.slug, "mj", "jobs", String(j.id)), { recursive: true, force: true });
  PATHS();
  return { ok: true };
}

/** Shablon ko'rinishlari (tanlangan video ustida) — bir marta render, keyin keshdan */
export async function requestPreviews(input: { brandId: number; assetId: number; lib: string }): Promise<R> {
  await requireUser();
  try {
    const b = await brandOf(input.brandId);
    const a = await db.mjAsset.findFirst({ where: { id: Number(input.assetId), brandId: b.id, kind: "video" } });
    if (!a) return { error: "Videoni tanlang" };
    const lib = input.lib === "caption" ? "caption" : "expert";
    const busy = await db.agentRun.findFirst({ where: { purpose: "mj-preview", brandId: b.id, status: { in: ["queued", "running"] }, paramsJson: { contains: `"assetId":${a.id},` } } });
    const id = busy?.id ?? (await startMjRun(b.id, "mj-preview", { assetId: a.id, lib, jobId: null }));
    return { ok: true, id };
  } catch (e) {
    return err(e);
  }
}

export async function deleteMjAsset(id: number): Promise<R> {
  await requireUser();
  const a = await db.mjAsset.findUnique({ where: { id: Number(id) } });
  if (!a) return { ok: true };
  fs.rmSync(path.join(MEDIA_DIR, a.path), { force: true });
  if (a.thumb) fs.rmSync(path.join(MEDIA_DIR, a.thumb), { force: true });
  await db.mjAsset.delete({ where: { id: a.id } });
  PATHS();
  return { ok: true };
}

/** O'z caption shabloni (yaratish / tahrirlash) */
export async function saveCaptionTemplate(input: { brandId: number; id?: number | null; name: string; spec: Record<string, unknown> }): Promise<R> {
  await requireUser();
  try {
    const b = await brandOf(input.brandId);
    const name = String(input.name ?? "").trim().slice(0, 40);
    if (name.length < 2) return { error: "Uslubga nom bering" };
    const spec = normCap({ ...input.spec, id: "", name, custom: true });
    const data = { name, specJson: JSON.stringify(spec) };
    if (input.id) {
      const t = await db.mjTemplate.findFirst({ where: { id: Number(input.id), brandId: b.id, kind: "caption" } });
      if (!t) return { error: "Shablon topilmadi" };
      await db.mjTemplate.update({ where: { id: t.id }, data });
      PATHS();
      return { ok: true, id: t.id };
    }
    const t = await db.mjTemplate.create({ data: { brandId: b.id, kind: "caption", source: "own", ...data } });
    PATHS();
    return { ok: true, id: t.id };
  } catch (e) {
    return err(e);
  }
}

export async function deleteMjTemplate(id: number): Promise<R> {
  await requireUser();
  const t = await db.mjTemplate.findUnique({ where: { id: Number(id) } });
  if (!t) return { ok: true };
  await db.mjTemplate.delete({ where: { id: t.id } });
  if (t.skill && /^learned-\d+$/.test(t.skill)) fs.rmSync(path.join(PACK_DIR, ".claude", "skills", t.skill), { recursive: true, force: true });
  await db.mjSample.updateMany({ where: { templateId: t.id }, data: { templateId: null } });
  PATHS();
  return { ok: true };
}

// ---------------- Uslub o'rgatish ----------------
export async function createSample(input: { brandId: number; kind: string; title?: string; note?: string; assets?: number[]; url?: string }): Promise<R> {
  await requireUser();
  try {
    const b = await brandOf(input.brandId);
    if (!isKbKind(input.kind)) return { error: "Kutubxonani tanlang" };
    const ids = (input.assets ?? []).map(Number).filter(Boolean);
    const assets = ids.length ? await db.mjAsset.findMany({ where: { id: { in: ids }, brandId: b.id } }) : [];
    const url = String(input.url ?? "").trim();
    if (url && !/^https?:\/\/\S+$/i.test(url)) return { error: "Havola noto'g'ri" };
    if (!assets.length && !url) return { error: "Namuna faylini yuklang yoki havola bering" };
    const s = await db.mjSample.create({
      data: {
        brandId: b.id, kind: input.kind, title: String(input.title ?? "").trim().slice(0, 60) || assets[0]?.name || "Namuna",
        note: String(input.note ?? "").slice(0, 1500), sourceUrl: url || null, filesJson: JSON.stringify(assets.map((a) => a.path)),
      },
    });
    await startMjRun(b.id, "mj-learn", { sampleId: s.id });
    PATHS();
    return { ok: true, id: s.id };
  } catch (e) {
    return err(e);
  }
}

export async function answerSample(input: { id: number; answers: Record<string, string>; name?: string }): Promise<R> {
  await requireUser();
  const s = await db.mjSample.findUnique({ where: { id: Number(input.id) } });
  if (!s) return { error: "Namuna topilmadi" };
  if (s.status !== "asking" && s.status !== "learned") return { error: "Namuna hali tahlil qilinmoqda" };
  const answers: Record<string, string> = {};
  for (const [k, v] of Object.entries(input.answers ?? {})) if (typeof v === "string") answers[k.slice(0, 40)] = v.slice(0, 300);
  if (input.name) answers.name = String(input.name).slice(0, 50);
  await db.mjSample.update({ where: { id: s.id }, data: { answersJson: JSON.stringify(answers), status: "finalizing", error: null } });
  await startMjRun(s.brandId, "mj-finalize", { sampleId: s.id });
  PATHS();
  return { ok: true };
}

export async function retrySample(id: number): Promise<R> {
  await requireUser();
  const s = await db.mjSample.findUnique({ where: { id: Number(id) } });
  if (!s) return { error: "Namuna topilmadi" };
  await db.mjSample.update({ where: { id: s.id }, data: { status: "queued", error: null } });
  await startMjRun(s.brandId, "mj-learn", { sampleId: s.id });
  PATHS();
  return { ok: true };
}

export async function deleteSample(id: number): Promise<R> {
  await requireUser();
  const s = await db.mjSample.findUnique({ where: { id: Number(id) } });
  if (!s) return { ok: true };
  await db.mjSample.delete({ where: { id: s.id } });
  PATHS();
  return { ok: true };
}

/** Karusel uslubi tanlovi uchun ro'yxat (UI) */
export async function carouselStyleIds() {
  return CAROUSEL_STYLES.map((s) => s.id);
}
