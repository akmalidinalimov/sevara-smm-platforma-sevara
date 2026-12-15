"use server";
/** v2.7-port P7: Umumiy studiya — server amallari (har biri requireUser) */
import fs from "node:fs";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { MEDIA_DIR } from "@/lib/agent/paths";
import { BANK_NAMES } from "@/lib/montaj/fonts";
import { CANCEL_MSG, autoTitle, checkParams, cleanParams, isUsTool, templateParams, validateKit, type UsSettings } from "@/lib/umumiy/core";
import { startUsRun } from "@/lib/umumiy/jobs";
import { writeUsSettings } from "@/lib/umumiy/settings";
import { retryMjJob } from "./montaj-center-actions";

type R = { ok?: boolean; error?: string; id?: number };
const PATHS = () => { revalidatePath("/studio/umumiy"); revalidatePath("/studio"); };
const err = (e: unknown): R => ({ error: e instanceof Error ? e.message : String(e) });
async function brandOf(id: unknown) {
  const b = await db.brand.findUnique({ where: { id: Number(id) || 0 } });
  if (!b || b.status !== "active") throw new Error("Brendni tanlang");
  return b;
}

export async function createUsJob(input: { brandId: number; tool: string; title?: string; params?: Record<string, unknown> }): Promise<R> {
  await requireUser();
  try {
    if (!isUsTool(input.tool)) return { error: "Vositani tanlang" };
    const b = await brandOf(input.brandId);
    const p = cleanParams(input.tool, input.params ?? {});
    const bad = checkParams(input.tool, p);
    if (bad) return { error: bad };
    const a = p.asset ? await db.mjAsset.findFirst({ where: { id: Number(p.asset), brandId: b.id } }) : null;
    if (p.asset && !a) return { error: "Fayl topilmadi — shu brend yuklamalaridan tanlang" };
    if (input.tool === "export" && a?.kind !== "video") return { error: "Videoni tanlang" };
    const title = String(input.title ?? "").trim().slice(0, 80) || autoTitle(input.tool, p, a?.name);
    const job = await db.mjJob.create({ data: { brandId: b.id, tool: input.tool, title, paramsJson: JSON.stringify(p), assetsJson: JSON.stringify(a ? [a.id] : []) } });
    await startUsRun(b.id, input.tool, job.id);
    await writeUsSettings({ lastBrand: b.id });
    PATHS();
    return { ok: true, id: job.id };
  } catch (e) {
    return err(e);
  }
}

/** Qayta: Umumiy studiya ishi — xuddi shu parametrlar bilan; Videomontaj ishi — mavjud amal */
export async function retryUsJob(jobId: number): Promise<R> {
  await requireUser();
  const j = await db.mjJob.findUnique({ where: { id: Number(jobId) } });
  if (!j) return { error: "Ish topilmadi" };
  if (!isUsTool(j.tool)) { const r = await retryMjJob(j.id); PATHS(); return r; }
  await db.mjJob.update({ where: { id: j.id }, data: { status: "queued", error: null, progress: 0, stage: "navbatda", resultJson: "{}" } });
  await startUsRun(j.brandId, j.tool, j.id);
  PATHS();
  return { ok: true, id: j.id };
}

/** To'xtatish: navbatdagi yoki ishlayotgan Umumiy studiya ishi; Videomontaj ishi faqat navbatda bo'lsa */
export async function cancelUsJob(jobId: number): Promise<R> {
  await requireUser();
  const j = await db.mjJob.findUnique({ where: { id: Number(jobId) } });
  if (!j) return { error: "Ish topilmadi" };
  if (j.status !== "queued" && j.status !== "running") return { error: "Ish allaqachon tugagan" };
  const us = isUsTool(j.tool);
  if (!us && (j.itemId || j.status === "running")) return { error: "Bu ishni to'xtatib bo'lmaydi — tugashini kuting" };
  const runs = await db.agentRun.findMany({ where: { purpose: us ? `us-${j.tool}` : `mj-${j.tool}`, status: { in: ["queued", "running"] }, paramsJson: JSON.stringify({ jobId: j.id }) } });
  for (const r of runs) if (r.status === "queued" || us) await db.agentRun.update({ where: { id: r.id }, data: { status: "failed", finishedAt: new Date(), stage: "to'xtatildi", errorMessage: CANCEL_MSG } });
  await db.mjJob.update({ where: { id: j.id }, data: { status: "failed", stage: "to'xtatildi", error: CANCEL_MSG } });
  PATHS();
  return { ok: true };
}

export async function deleteUsJob(jobId: number): Promise<R> {
  await requireUser();
  const j = await db.mjJob.findUnique({ where: { id: Number(jobId) } });
  if (!j) return { ok: true };
  if (j.status === "queued" || j.status === "running") return { error: "Avval ishni to'xtating" };
  const b = await db.brand.findUnique({ where: { id: j.brandId } });
  await db.mjJob.delete({ where: { id: j.id } });
  if (b) fs.rmSync(path.join(MEDIA_DIR, b.slug, "mj", "jobs", String(j.id)), { recursive: true, force: true });
  PATHS();
  return { ok: true };
}

// ---------------- Uslublar ----------------
export async function setStyleMode(id: number, mode: string): Promise<R> {
  await requireUser();
  await db.usStyle.update({ where: { id: Number(id) }, data: { mode: mode === "copy" ? "copy" : "inspired" } }).catch(() => null);
  PATHS();
  return { ok: true };
}
export async function deleteUsStyle(id: number): Promise<R> {
  await requireUser();
  const s = await db.usStyle.findUnique({ where: { id: Number(id) } });
  if (!s) return { ok: true };
  if (s.sheet) fs.rmSync(path.join(MEDIA_DIR, s.sheet), { force: true });
  await db.usStyle.delete({ where: { id: s.id } });
  PATHS();
  return { ok: true };
}

// ---------------- Brend-kit ----------------
export async function saveUsKit(brandId: number, input: Record<string, unknown>): Promise<R> {
  await requireUser();
  try {
    const b = await brandOf(brandId);
    const { kit, error } = validateKit(input, BANK_NAMES);
    if (!kit) return { error };
    if (kit.logoAssetId && !(await db.mjAsset.findFirst({ where: { id: kit.logoAssetId, brandId: b.id, kind: "image" } }))) return { error: "Logo shu brend rasmlaridan tanlanadi" };
    await db.usKit.upsert({ where: { brandId: b.id }, update: kit, create: { brandId: b.id, ...kit } });
    PATHS();
    return { ok: true };
  } catch (e) {
    return err(e);
  }
}
export async function resetUsKit(brandId: number): Promise<R> {
  await requireUser();
  await db.usKit.deleteMany({ where: { brandId: Number(brandId) } });
  PATHS();
  return { ok: true };
}

// ---------------- Shablonlar ----------------
export async function saveUsTemplate(input: { name: string; type: string; params: Record<string, unknown> }): Promise<R> {
  await requireUser();
  if (!isUsTool(input.type)) return { error: "Vositani tanlang" };
  const name = String(input.name ?? "").trim().slice(0, 60);
  if (name.length < 2) return { error: "Shablon nomini yozing" };
  const t = await db.usTemplate.create({ data: { name, type: input.type, paramsJson: JSON.stringify(templateParams(input.type, input.params ?? {})) } });
  PATHS();
  return { ok: true, id: t.id };
}
export async function deleteUsTemplate(id: number): Promise<R> {
  await requireUser();
  await db.usTemplate.deleteMany({ where: { id: Number(id) } });
  PATHS();
  return { ok: true };
}

// ---------------- Sozlama ----------------
export async function saveUsSettings(patch: Partial<UsSettings>): Promise<R> {
  await requireUser();
  await writeUsSettings({ defaultBrand: patch.defaultBrand ?? null, caption: patch.caption, music: patch.music });
  PATHS();
  revalidatePath("/studio/videomontaj");
  return { ok: true };
}
