"use server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { hasMainResult, newToken, transition } from "@/lib/workflow";
import { startChain } from "@/lib/agent/chain";

type Res = { ok?: boolean; error?: string; msg?: string; url?: string };
const err = (e: unknown): Res => ({ error: e instanceof Error ? e.message : "Xatolik yuz berdi. Qayta urinib ko'ring." });

/** F13/F33: "Tasdiqqa yuborish" — natija yo'q bo'lsa avval yaratiladi, zanjir oxirida o'zi in_review ga o'tadi */
export async function sendToReview(itemId: number): Promise<Res> {
  const u = await requireUser();
  try {
    const it = await db.contentItem.findUniqueOrThrow({ where: { id: itemId } });
    if (!(await hasMainResult(itemId, it.format))) {
      if (it.chainState !== "running") await startChain(itemId);
      return { ok: true, msg: `Avval ${it.format} yaratilyapti — tayyor bo'lgach o'zi tasdiqqa yuboriladi.` };
    }
    await transition(itemId, "in_review", { userId: u.id, name: u.name });
    return { ok: true, msg: "Saqlandi." };
  } catch (e) { return err(e); }
}

export async function approveItem(itemId: number, skipClient = false): Promise<Res> {
  const u = await requireUser();
  try { await transition(itemId, "approved", { userId: u.id, name: u.name }, { skipClient }); return { ok: true, msg: "Tasdiqlandi." }; } catch (e) { return err(e); }
}

export async function requestChanges(itemId: number, text: string): Promise<Res> {
  const u = await requireUser();
  try { await transition(itemId, "changes_requested", { userId: u.id, name: u.name }, { comment: text }); return { ok: true, msg: "Qaytarildi, izoh saqlandi." }; } catch (e) { return err(e); }
}

export async function backToDraft(itemId: number): Promise<Res> {
  const u = await requireUser();
  try { await transition(itemId, "draft", { userId: u.id, name: u.name }); return { ok: true, msg: "Saqlandi." }; } catch (e) { return err(e); }
}

export async function markPublished(itemId: number, url: string): Promise<Res> {
  const u = await requireUser();
  try { await transition(itemId, "published", { userId: u.id, name: u.name }, { url: url.trim() }); return { ok: true, msg: "Joylandi deb belgilandi." }; } catch (e) { return err(e); }
}

/** Kanban: sudrab holat o'zgartirish (izoh kerak bo'lsa — comment) */
export async function moveStatus(itemId: number, to: string, comment?: string): Promise<Res> {
  const u = await requireUser();
  try {
    if (to === "client_review") return await sendToClient([itemId]);
    await transition(itemId, to, { userId: u.id, name: u.name }, { comment, skipClient: true });
    return { ok: true, msg: "Saqlandi." };
  } catch (e) { return err(e); }
}

/** F37: bitta yoki bir nechta kontent → havola (7 kun), kontentlar client_review */
export async function sendToClient(itemIds: number[]): Promise<Res> {
  const u = await requireUser();
  try {
    const items = await db.contentItem.findMany({ where: { id: { in: itemIds } }, include: { brand: true } });
    if (items.length === 0) return { error: "Kontent tanlanmagan" };
    const brandIds = new Set(items.map((i) => i.brandId));
    if (brandIds.size > 1) return { error: "Bitta havolaga faqat bitta brend kontentlari" };
    const bad = items.find((i) => i.status !== "in_review" && i.status !== "client_review");
    if (bad) return { error: `«${bad.title}» ichki tasdiqda emas — avval tasdiqqa yuboring` };
    if (!items[0].brand.clientApproval) return { error: "Bu brendda mijoz tasdig'i o'chiq" };
    for (const i of items) if (i.status === "in_review") await transition(i.id, "client_review", { userId: u.id, name: u.name });
    const token = newToken();
    await db.clientLink.create({
      data: { token, brandId: items[0].brandId, itemIds: JSON.stringify(items.map((i) => i.id)), expiresAt: new Date(Date.now() + 7 * 864e5), createdBy: u.id },
    });
    // nisbiy yo'l — brauzer o'z domeni bilan to'liq havola yasaydi
    return { ok: true, url: `/p/${token}`, msg: "Havola nusxalandi — mijozga yuboring. 7 kun amal qiladi." };
  } catch (e) { return err(e); }
}

/** "Mijoz tasdiqladi" — rahbar qo'lda belgilaydi */
export async function clientApprovedManually(itemId: number): Promise<Res> {
  const u = await requireUser();
  try { await transition(itemId, "approved", { userId: u.id, name: u.name }, { comment: undefined }); return { ok: true, msg: "Tasdiqlandi." }; } catch (e) { return err(e); }
}

export async function revokeLink(linkId: number): Promise<Res> {
  await requireUser();
  await db.clientLink.update({ where: { id: linkId }, data: { revokedAt: new Date() } });
  return { ok: true };
}

export async function addComment(itemId: number, text: string): Promise<Res> {
  const u = await requireUser();
  const t = text.trim();
  if (t.length < 1 || t.length > 1000) return { error: "Izoh 1–1000 belgi" };
  await db.comment.create({ data: { itemId, userId: u.id, authorName: u.name, text: t } });
  return { ok: true };
}

/** F42: mas'ul va muddat */
export async function setAssignment(itemId: number, assignee: string, dueDate: string): Promise<Res> {
  await requireUser();
  if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return { error: "Noto'g'ri format." };
  await db.contentItem.update({ where: { id: itemId }, data: { assignee: assignee.trim().slice(0, 80) || null, dueDate: dueDate || null } });
  return { ok: true, msg: "Saqlandi." };
}

export async function deleteItem(itemId: number): Promise<Res> {
  await requireUser();
  const it = await db.contentItem.findUnique({ where: { id: itemId } });
  if (!it) return { ok: true };
  if (it.chainState === "running") return { error: "Agent hozir ishlayapti — tugashini kuting" };
  await db.contentItem.delete({ where: { id: itemId } });
  return { ok: true };
}
