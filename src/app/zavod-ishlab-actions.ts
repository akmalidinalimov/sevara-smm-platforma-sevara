"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { audit } from "@/lib/settings";
import { approveWeek, buildWeek, produceIdea, rejectWeek, retryCritic, setIdeaHook, swapWeekItem, syncBrand } from "@/lib/factory/ishlab";

type Res = { ok?: boolean; error?: string; msg?: string; itemId?: number };
const err = (e: unknown): Res => ({ error: e instanceof Error ? e.message : String(e) });
const done = (msg: string, extra: Res = {}): Res => { revalidatePath("/zavod"); return { ok: true, msg, ...extra }; };

/** Ko'prik: g'oya → kontent → mavjud zanjir (ssenariy tasdig'i, montaj, render, mijoz havolasi o'zgarmaydi) */
export async function produceIdeaAction(ideaId: number, hookKey?: string | null): Promise<Res> {
  const u = await requireUser();
  try {
    const itemId = await produceIdea(ideaId, { hookKey: hookKey || null });
    await audit(u.name, "zavod_produce", String(ideaId), `item ${itemId} hook ${hookKey ?? "-"}`);
    return done("Ishlab chiqarishga berildi — ssenariy yozilmoqda.", { itemId });
  } catch (e) { return err(e); }
}

export async function buildWeekAction(brandId: number): Promise<Res> {
  const u = await requireUser();
  try {
    const b = await db.brand.findUniqueOrThrow({ where: { id: brandId } });
    const w = await buildWeek(b, "qo'lda");
    if (!w) return { error: "Bankda mos g'oya yo'q — avval g'oyalar bankini to'ldiring" };
    await audit(u.name, "zavod_week_build", String(w.id), w.weekStart);
    return done("Reja tuzildi.");
  } catch (e) { return err(e); }
}

export async function approveWeekAction(weekId: number): Promise<Res> {
  const u = await requireUser();
  try {
    const r = await approveWeek(weekId);
    await audit(u.name, "zavod_week_approve", String(weekId), `${r.n} ta${r.errors.length ? `; xato: ${r.errors.join(" | ")}` : ""}`);
    return done(`Hafta tasdiqlandi: ${r.n} ta g'oya ishlab chiqarishda.${r.errors.length ? ` ${r.errors.length} tasi boshlanmadi.` : ""}`);
  } catch (e) { return err(e); }
}

export async function swapWeekItemAction(weekId: number, idx: number): Promise<Res> {
  const u = await requireUser();
  try {
    const id = await swapWeekItem(weekId, idx);
    await audit(u.name, "zavod_week_swap", String(weekId), `${idx + 1} → g${id}`);
    return done("Almashtirildi.");
  } catch (e) { return err(e); }
}

export async function rejectWeekAction(weekId: number): Promise<Res> {
  const u = await requireUser();
  try { await rejectWeek(weekId); await audit(u.name, "zavod_week_reject", String(weekId)); return done("Reja bekor qilindi."); } catch (e) { return err(e); }
}

export async function setIdeaHookAction(ideaId: number, key: string): Promise<Res> {
  await requireUser();
  try { await setIdeaHook(ideaId, key); return done("Hook o'zgartirildi."); } catch (e) { return err(e); }
}

export async function retryCriticAction(ideaId: number): Promise<Res> {
  const u = await requireUser();
  try { await retryCritic(ideaId); await audit(u.name, "zavod_critic_retry", String(ideaId)); return done("Yana bir tuzatish boshlandi."); } catch (e) { return err(e); }
}

export async function syncNowAction(brandId: number): Promise<Res> {
  await requireUser();
  try { await syncBrand(brandId); return done("Yangilandi."); } catch (e) { return err(e); }
}
