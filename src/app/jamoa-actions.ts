"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { audit, agentModels } from "@/lib/settings";
import { setSetting, getSetting } from "@/lib/finance";
import { startFactoryRun, parseJson } from "@/lib/factory/core";
import { startTeamTrainer } from "@/lib/factory/jamoa";
import { decideEdit, lastHr, revertEdit, revertLessons, runHr, setTrainerWeekly, trainerView, type TrainerView } from "@/lib/jamoa/service";
import { RERUN, tierOf } from "@/lib/jamoa/rules";

/** v2.7-port P6 — Jamoa amallari (har biri Sevara tugmasi bilan; avtomatik o'zgarish yo'q) */
type Res = { ok?: boolean; error?: string; msg?: string };
const fail = (e: unknown): Res => ({ error: e instanceof Error ? e.message : String(e) });
const done = (msg: string): Res => { revalidatePath("/studio/jamoa"); return { ok: true, msg }; };

async function hostBrand(brandId?: number | null) {
  const b = brandId ? await db.brand.findFirst({ where: { id: brandId, status: "active" } }) : null;
  return b ?? (await db.brand.findFirst({ where: { status: "active" }, orderBy: { id: "asc" } }));
}

/** «Hozir o'qitish» (ixtiyoriy yangilik matni yoki havola) */
export async function trainNow(note: string, brandId?: number | null): Promise<Res> {
  const u = await requireUser();
  const b = await hostBrand(brandId);
  if (!b) return { error: "Faol brend yo'q" };
  const busy = await db.agentRun.findFirst({ where: { purpose: "cf-jamoa-trener", status: { in: ["queued", "running"] } } });
  if (busy) return { error: "Trener hozir ishlayapti — tugagach natija shu yerda chiqadi" };
  await startTeamTrainer(b.id, String(note ?? "").trim().slice(0, 2000));
  await audit(u.name, "jamoa_trainer", String(b.id), note ? "yangilik bilan" : "tugma");
  return done("Trener ishga tushdi — tugagach darslar va tahrir takliflari shu yerda chiqadi");
}
export async function trainerWeeklySet(on: boolean): Promise<Res> {
  const u = await requireUser();
  await setTrainerWeekly(!!on);
  await audit(u.name, "jamoa_trainer_weekly", null, on ? "on" : "off");
  return done(on ? "Haftalik trener yoqildi (yakshanba 08:00)" : "Haftalik trener o'chirildi");
}
export async function trainerLoad(): Promise<TrainerView> {
  await requireUser();
  return trainerView();
}
export async function editDecide(id: number, approve: boolean): Promise<Res> {
  const u = await requireUser();
  try { const m = await decideEdit(Number(id), !!approve, u.name); await audit(u.name, "jamoa_edit", String(id), approve ? "applied" : "rejected"); return done(m); } catch (e) { return fail(e); }
}
export async function editRevert(id: number): Promise<Res> {
  const u = await requireUser();
  try { const m = await revertEdit(Number(id), u.name); await audit(u.name, "jamoa_edit_revert", String(id)); return done(m); } catch (e) { return fail(e); }
}
export async function lessonsRevert(runId: number): Promise<Res> {
  const u = await requireUser();
  try { const m = await revertLessons(Number(runId), u.name); await audit(u.name, "jamoa_lessons_revert", String(runId)); return done(m); } catch (e) { return fail(e); }
}

/** Nazoratchi: hozir tekshirish (tokensiz) */
export async function hrCheck(): Promise<Res> {
  await requireUser();
  const r = await runHr();
  return done(r.issues.length ? `${r.issues.length} ta holat topildi` : "Hammasi joyida — ochiq holat yo'q");
}
/** Nazoratchi tavsiyasini Sevara tasdiqlaydi: qayta ishga tushirish, kuchliroq model (Opus), qotgan ishni tiklash */
export async function hrFix(key: string, fix: "rerun" | "opus" | "reset"): Promise<Res> {
  const u = await requireUser();
  const rep = await lastHr();
  const i = rep?.issues.find((x) => x.key === key);
  if (!i || !i.fixes.includes(fix)) return { error: "Bu tavsiya eskirgan — «Tekshirish»ni bosing" };
  try {
    if (fix === "reset") {
      await db.agentRun.updateMany({ where: { id: i.runId, status: "running" }, data: { status: "failed", finishedAt: new Date(), stage: "xato", errorMessage: "Qotib qolgan edi — Nazoratchi tavsiyasi bilan to'xtatildi" } });
      await audit(u.name, "jamoa_hr_reset", String(i.runId));
      return done(`#${i.runId} ish to'xtatildi — kerak bo'lsa qayta ishga tushiring`);
    }
    if (fix === "rerun") {
      if (!RERUN.has(i.agent)) return { error: "Bu agentni bu yerdan qayta ishga tushirib bo'lmaydi" };
      const b = await hostBrand(i.brandId);
      if (!b) return { error: "Faol brend yo'q" };
      await startFactoryRun(b.id, i.agent, i.agent === "cf-ideagen" ? { n: 10, source: "nazoratchi" } : { source: "nazoratchi" });
      await audit(u.name, "jamoa_hr_rerun", i.agent, b.slug);
      return done(`${i.agent} qayta ishga tushdi (${b.name})`);
    }
    if (u.role !== "admin") return { error: "Modelni faqat Admin o'zgartiradi (Sozlamalar → Tizim)" }; // D51
    const cur = (await agentModels()).find((a) => a.agent === i.agent);
    if (!cur) return { error: "Agent topilmadi" };
    if (tierOf(cur.model) === "opus") return { error: "Allaqachon Opus" };
    const over = parseJson<Record<string, string>>(await getSetting("agent_models", "{}"), {});
    over[i.agent] = "opus";
    await setSetting("agent_models", JSON.stringify(over));
    await audit(u.name, "model_change", i.agent, `${cur.model} → opus (Nazoratchi tavsiyasi)`);
    return done(`${i.agent} endi Opus'da. Qaytarish: Sozlamalar → Tizim → Agent modellari`);
  } catch (e) { return fail(e); }
}
