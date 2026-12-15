"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { transition } from "@/lib/workflow";

type Res = { ok?: boolean; error?: string; msg?: string };

/** Bosh: "Hammasini tasdiqlash" — ichki tasdiqdagi (in_review) kontentlar → approved. Mijozdagilarga tegmaydi. */
export async function approveAllAction(brandId: number | null): Promise<Res> {
  const u = await requireUser();
  const items = await db.contentItem.findMany({ where: { status: "in_review", brand: { status: "active" }, ...(brandId ? { brandId } : {}) }, select: { id: true } });
  if (!items.length) return { error: "Tasdiq kutayotgan kontent yo'q" };
  let n = 0;
  for (const i of items) { try { await transition(i.id, "approved", { userId: u.id, name: u.name }, { skipClient: true }); n++; } catch { /* qoidaga to'g'ri kelmasa o'tkazib yuboriladi */ } }
  revalidatePath("/studio");
  return { ok: true, msg: `${n} ta kontent tasdiqlandi.` };
}

/** Reja: ikki kontentning joylash vaqtini almashtirish (manba "Almashtirish"). Sanasizi bilan almashsa, birinchisi sanasiz qoladi. */
export async function swapItemsAction(aId: number, bId: number): Promise<Res> {
  await requireUser();
  const [a, b] = await Promise.all([db.contentItem.findUnique({ where: { id: aId } }), db.contentItem.findUnique({ where: { id: bId } })]);
  if (!a || !b) return { error: "Kontent topilmadi" };
  if (a.status === "published" || b.status === "published") return { error: "Joylangan kontent sanasini o'zgartirib bo'lmaydi" };
  await db.$transaction([
    db.contentItem.update({ where: { id: b.id }, data: { plannedDate: a.plannedDate, plannedTime: a.plannedTime, plannedTimeReason: a.plannedTimeReason } }),
    db.contentItem.update({ where: { id: a.id }, data: { plannedDate: b.plannedDate, plannedTime: b.plannedTime, plannedTimeReason: b.plannedTimeReason } }),
  ]);
  revalidatePath("/studio/reja");
  return { ok: true, msg: "Almashtirildi." };
}
