"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { audit } from "@/lib/settings";
import * as F from "@/lib/kontent/flow";

/** v2.7-port P2 — Kontent oqimi server amallari (har biri foydalanuvchini serverda tekshiradi) */
type Res = { ok?: boolean; error?: string; msg?: string };
const err = (e: unknown): Res => ({ error: e instanceof Error ? e.message : String(e) });
const ok = (msg: string): Res => { revalidatePath("/studio/kontent"); return { ok: true, msg }; };
const int = (x: unknown) => { const n = Number(x); if (!Number.isInteger(n) || n <= 0) throw new Error("Noto'g'ri raqam"); return n; };

export async function flowAction(itemId: number) {
  await requireUser();
  return F.getFlow(int(itemId));
}

export async function captionsGen(itemId: number): Promise<Res> {
  await requireUser();
  try { await F.startCaptions(int(itemId)); return { ok: true, msg: "Claude 3 xil variant yozmoqda…" }; } catch (e) { return err(e); }
}
export async function captionPick(itemId: number, id: string): Promise<Res> {
  const u = await requireUser();
  try { const c = await F.pickCaption(int(itemId), String(id)); await audit(u.name, "kf_caption", String(itemId), c.label); return ok("Caption tanlandi."); } catch (e) { return err(e); }
}

export async function hookScoreAction(ideaId: number): Promise<Res> {
  await requireUser();
  try { await F.startHookScore(int(ideaId)); return { ok: true, msg: "Baholanmoqda…" }; } catch (e) { return err(e); }
}
export async function hookScoresAction(ideaIds: number[]) {
  await requireUser();
  return F.hookScores(ideaIds.map(int).slice(0, 100));
}

export async function noteAdd(itemId: number, t: number, text: string): Promise<Res> {
  const u = await requireUser();
  try { await F.addNote(int(itemId), Number(t) || 0, String(text ?? ""), u.name); return { ok: true, msg: "Izoh qo'shildi." }; } catch (e) { return err(e); }
}
export async function noteAction(noteId: number, act: "done" | "reopen" | "del"): Promise<Res> {
  await requireUser();
  if (!["done", "reopen", "del"].includes(act)) return { error: "Noto'g'ri amal" };
  try { await F.noteAct(int(noteId), act); return { ok: true }; } catch (e) { return err(e); }
}
export async function notesSend(itemId: number): Promise<Res> {
  const u = await requireUser();
  try { await F.sendNotes(int(itemId)); await audit(u.name, "kf_notes_send", String(itemId)); return { ok: true, msg: "Izohlar montajga yuborildi." }; } catch (e) { return err(e); }
}

export async function coverLoad(itemId: number) {
  await requireUser();
  try { return { cover: await F.coverVariants(int(itemId)) }; } catch (e) { return { error: e instanceof Error ? e.message : String(e), cover: null }; }
}
export async function coverPick(itemId: number, i: number): Promise<Res> {
  await requireUser();
  try { await F.pickCover(int(itemId), Number(i)); return ok(`${Number(i) + 1}-variant muqova bo'ldi.`); } catch (e) { return err(e); }
}

export async function qualityCheck(itemId: number): Promise<Res> {
  await requireUser();
  try { const q = await F.checkVideo(int(itemId)); return q ? { ok: true, msg: "Tekshirildi." } : { error: "Tekshiruv ketmoqda" }; } catch (e) { return err(e); }
}

export async function retentionSave(itemId: number, avgWatch: string, dropS: string): Promise<Res> {
  await requireUser();
  const n = (s: string) => (String(s ?? "").trim() === "" ? null : Number(String(s).replace(",", ".")));
  try { await F.setRetention(int(itemId), n(avgWatch), n(dropS)); return ok("Saqlandi."); } catch (e) { return err(e); }
}

export async function trashAction(itemId: number): Promise<Res> {
  const u = await requireUser();
  try { await F.trashItem(int(itemId)); await audit(u.name, "kf_trash", String(itemId)); return ok("Savatga olindi."); } catch (e) { return err(e); }
}
export async function restoreAction(itemId: number): Promise<Res> {
  const u = await requireUser();
  try { await F.restoreItem(int(itemId)); await audit(u.name, "kf_restore", String(itemId)); return ok("Qaytarildi."); } catch (e) { return err(e); }
}

export async function templatesLoad(brandId: number) {
  await requireUser();
  return F.templates(int(brandId));
}
export async function templateAction(brandId: number, act: "fav" | "next" | "caption", id: string | number | null) {
  await requireUser();
  if (!["fav", "next", "caption"].includes(act)) return { error: "Noto'g'ri amal" };
  try { return { data: await F.templateAct(int(brandId), act, id) }; } catch (e) { return err(e); }
}

export async function tracksLoad(brandId: number) {
  await requireUser();
  return (await F.listTracks(int(brandId))).map((t) => ({ id: t.id, name: t.name, path: t.path, mood: t.mood, fav: t.fav, durS: t.durS }));
}
export async function trackAction(trackId: number, o: { fav?: boolean; mood?: string; del?: boolean }): Promise<Res> {
  await requireUser();
  try { await F.trackAct(int(trackId), { fav: o.fav === undefined ? undefined : !!o.fav, mood: o.mood === undefined ? undefined : String(o.mood), del: !!o.del }); return { ok: true }; } catch (e) { return err(e); }
}
export async function itemMusic(itemId: number, trackId: number | null): Promise<Res> {
  await requireUser();
  try { await F.setItemMusic(int(itemId), trackId ? int(trackId) : null); return { ok: true, msg: trackId ? "Musiqa tanlandi." : "Musiqa olib tashlandi." }; } catch (e) { return err(e); }
}

export async function gridSwap(a: number, b: number): Promise<Res> {
  await requireUser();
  try { await F.swapDates(int(a), int(b)); return ok("Kunlar almashtirildi."); } catch (e) { return err(e); }
}
export async function retimeAction(brandId: number): Promise<Res> {
  await requireUser();
  try { const r = await F.retime(int(brandId)); return ok(r.moved ? `Vaqt qayta hisoblandi — ${r.moved} ta reja ko'chdi.` : "Vaqt qayta hisoblandi."); } catch (e) { return err(e); }
}

export async function fillQueueAction(brandId: number): Promise<Res> {
  const u = await requireUser();
  try {
    const ids = await F.fillQueue(int(brandId));
    if (!ids.length) return { error: "Navbat uchun g'oya yo'q — G'oyalarda ★ belgilang yoki hook tanlang" };
    await audit(u.name, "kf_fill_queue", String(brandId), ids.join(","));
    return ok(`${ids.length} ta g'oya ishlab chiqarishga berildi — ssenariylar tasdig'ingizni kutadi.`);
  } catch (e) { return err(e); }
}
export async function autoSet(brandId: number, key: "gateOn" | "nightOn" | "bestOn" | "autoRetry", on: boolean): Promise<Res> {
  const u = await requireUser();
  if (!["gateOn", "nightOn", "bestOn", "autoRetry"].includes(key)) return { error: "Noto'g'ri sozlama" };
  try { await F.setAuto(int(brandId), key, !!on); await audit(u.name, "kf_auto", String(brandId), `${key}=${on}`); return ok("Saqlandi."); } catch (e) { return err(e); }
}
export async function bestNow(brandId: number): Promise<Res> {
  await requireUser();
  try { await F.startWeeklyBest(int(brandId)); return { ok: true, msg: "Tahlil qilinmoqda…" }; } catch (e) { return err(e); }
}
export async function bestToBank(brandId: number, week: string): Promise<Res> {
  await requireUser();
  try { const n = await F.bestIdeasToBank(int(brandId), String(week)); return ok(`${n} ta g'oya bankka qo'shildi.`); } catch (e) { return err(e); }
}
export async function runStatus(purpose: string, brandId: number) {
  await requireUser();
  if (!purpose.startsWith("cf-kf-")) return null;
  const r = await db.agentRun.findFirst({ where: { purpose, brandId: int(brandId) }, orderBy: { id: "desc" } });
  return r ? { status: r.status, error: r.errorMessage } : null;
}

export async function gridLoad(brandId: number | null) {
  await requireUser();
  return F.igGrid(brandId ? int(brandId) : null);
}
export async function draftsLoad(brandId: number | null) {
  await requireUser();
  return F.drafts(brandId ? int(brandId) : null);
}
export async function bufferLoad(brandId: number) {
  await requireUser();
  return F.buffer(int(brandId));
}
export async function weeklyLoad(brandId: number) {
  await requireUser();
  return F.weekly(int(brandId));
}
export async function autoLoad(brandId: number) {
  await requireUser();
  const k = await F.kb(int(brandId));
  return { gateOn: k.gateOn, nightOn: k.nightOn, bestOn: k.bestOn, autoRetry: k.autoRetry, scheduler: process.env.FACTORY_SCHEDULER !== "0" };
}
export async function retryAction(itemId: number): Promise<Res> {
  const u = await requireUser();
  try {
    const it = await db.contentItem.findUniqueOrThrow({ where: { id: int(itemId) } });
    if (it.chainState === "running") return { error: "Agent hozir ishlayapti — tugashini kuting" };
    await F.retryItem(it.id);
    await audit(u.name, "kf_retry", String(itemId));
    return ok("Qayta urinilmoqda…");
  } catch (e) { return err(e); }
}
