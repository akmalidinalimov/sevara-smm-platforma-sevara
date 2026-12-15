"use server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { startChain, startPlan, supportedFormat } from "@/lib/agent/chain";
import { pickTime, parseActivity, DAY_ORDER, DEFAULT_SLOTS } from "@/lib/schedule";

type Res = { ok?: boolean; error?: string; msg?: string };
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function startPlanAction(brandId: number, month: string): Promise<Res> {
  await requireUser();
  if (!MONTH.test(month)) return { error: "Oy noto'g'ri" };
  const b = await db.brand.findUniqueOrThrow({ where: { id: brandId } });
  if (b.status === "archived") return { error: "Brend arxivda — avval arxivdan chiqaring" };
  if (b.pkgPosts + b.pkgReels + b.pkgStories === 0) return { error: "Oylik paket 0 — Brand Kit tabida paketni kiriting" };
  await startPlan(brandId, month);
  return { ok: true, msg: "Strateg ishga tushdi. Natija tayyor bo'lganda shu yerda ko'rinadi." };
}

/** S6 drag-drop / S5: sana o'zgartirish → T18, vaqt R15 bo'yicha qayta hisoblanadi */
export async function moveItemDate(itemId: number, date: string): Promise<Res> {
  await requireUser();
  if (!DATE.test(date) || Number.isNaN(Date.parse(date))) return { error: "Sana noto'g'ri" };
  const it = await db.contentItem.findUniqueOrThrow({ where: { id: itemId }, include: { brand: true } });
  if (it.status === "published") return { error: "Joylangan kontent sanasini o'zgartirib bo'lmaydi" };
  const t = pickTime(parseActivity(it.brand.audienceJson), date, it.format);
  await db.contentItem.update({ where: { id: itemId }, data: { plannedDate: date, plannedTime: t.time, plannedTimeReason: t.reason } });
  return { ok: true, msg: "Sana o'zgartirildi." };
}

export async function setItemTime(itemId: number, time: string): Promise<Res> {
  await requireUser();
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { error: "Vaqt HH:MM ko'rinishida" };
  await db.contentItem.update({ where: { id: itemId }, data: { plannedTime: time, plannedTimeReason: "Qo'lda belgilangan" } });
  return { ok: true, msg: "Saqlandi." };
}

/** F30: 7×6 matritsa 0–3 */
export async function saveActivity(brandId: number, days: Record<string, number[]>): Promise<Res> {
  await requireUser();
  const clean: Record<string, number[]> = {};
  for (const d of DAY_ORDER) {
    const row = days[d] ?? [];
    if (row.length !== 6 || row.some((v) => !Number.isInteger(v) || v < 0 || v > 3)) return { error: "Faollik qiymatlari 0–3" };
    clean[d] = row;
  }
  const b = await db.brand.findUniqueOrThrow({ where: { id: brandId } });
  const today = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
  const json = { _izoh: "Instagram → Professional panel → Auditoriya → Eng faol vaqtlar. 0=past, 3=eng yuqori. Oyiga 1 marta yangilang.", updated: today, slots: DEFAULT_SLOTS, days: clean };
  await db.brand.update({ where: { id: b.id }, data: { audienceJson: JSON.stringify(json) } });
  // hali ishlanmagan rejali bandlarning vaqti yangi jadval bo'yicha
  const act = parseActivity(JSON.stringify(json));
  const items = await db.contentItem.findMany({ where: { brandId, status: "idea", plannedDate: { gte: today }, NOT: { plannedTimeReason: "Qo'lda belgilangan" } } });
  for (const it of items) {
    if (!it.plannedDate) continue;
    const t = pickTime(act, it.plannedDate, it.format);
    await db.contentItem.update({ where: { id: it.id }, data: { plannedTime: t.time, plannedTimeReason: t.reason } });
  }
  return { ok: true, msg: "Saqlandi." };
}

/** Reja bandlarini ishlab chiqarishga yuborish (D32 zanjiri) → T42 */
export async function produceItems(ids: number[], when: "now" | "night" = "now"): Promise<Res> {
  await requireUser();
  const items = await db.contentItem.findMany({ where: { id: { in: ids.slice(0, 40) } } });
  let n = 0;
  for (const it of items) {
    if (it.status !== "idea" || it.chainState === "running" || !supportedFormat(it.format)) continue;
    await startChain(it.id, { night: when === "night" });
    n++;
  }
  if (n === 0) return { error: "Tanlanganlar orasida yaratiladigan band yo'q" };
  return { ok: true, msg: when === "night" ? `${n} ta kontent kechki navbatga qo'yildi — tunda o'zi yaratiladi` : `${n} ta kontent kalendarga joylandi va navbatga qo'yildi` };
}

export async function deletePlanItem(itemId: number): Promise<Res> {
  await requireUser();
  const it = await db.contentItem.findUniqueOrThrow({ where: { id: itemId } });
  if (it.status !== "idea" || it.chainState === "running") return { error: "Faqat \"G'oya\" holatidagi bandni o'chirish mumkin" };
  await db.contentItem.delete({ where: { id: itemId } });
  return { ok: true };
}
