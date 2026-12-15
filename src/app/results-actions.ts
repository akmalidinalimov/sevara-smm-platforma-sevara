"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { startReport } from "@/lib/agent/chain";

type Res = { ok?: boolean; error?: string; msg?: string };
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const KEYS = ["reach", "views", "likes", "comments", "saves", "shares", "profileVisits", "follows", "dms"] as const;

function intOrNull(v: unknown, opt = false): number | null | undefined {
  const s = String(v ?? "").replace(/\s/g, "");
  if (s === "") return opt ? null : 0;
  const n = Number(s);
  return Number.isInteger(n) && n >= 0 && n <= 1_000_000_000 ? n : undefined;
}

/** S16: joylangan kontent metrikalari (butun son ≥ 0) */
export async function saveMetrics(itemId: number, fd: FormData): Promise<Res> {
  await requireUser();
  const it = await db.contentItem.findUniqueOrThrow({ where: { id: itemId } });
  if (it.status !== "published") return { error: "Natijalar faqat joylangan kontentga kiritiladi" };
  const data: Record<string, number> = {};
  for (const k of KEYS) {
    const v = intOrNull(fd.get(k));
    if (v === undefined || v === null) return { error: "Noto'g'ri format. Butun son, 0 yoki undan katta" };
    data[k] = v;
  }
  await db.contentMetric.upsert({ where: { itemId }, create: { itemId, ...data }, update: data });
  revalidatePath(`/kontent/${itemId}`);
  revalidatePath("/analitika");
  return { ok: true, msg: "Natijalar saqlandi." };
}

/** F40: brend-oy statistikasi (obunachilar boshi/oxiri, Direct jami) */
export async function saveMonthStat(brandId: number, month: string, fd: FormData): Promise<Res> {
  await requireUser();
  if (!MONTH.test(month)) return { error: "Oy noto'g'ri" };
  const followersStart = intOrNull(fd.get("followersStart"), true);
  const followersEnd = intOrNull(fd.get("followersEnd"), true);
  const dmsTotal = intOrNull(fd.get("dmsTotal"), true);
  if (followersStart === undefined || followersEnd === undefined || dmsTotal === undefined) return { error: "Noto'g'ri format. Butun son, 0 yoki undan katta" };
  const data = { followersStart, followersEnd, dmsTotal };
  await db.brandMonthStat.upsert({ where: { brandId_month: { brandId, month } }, create: { brandId, month, ...data }, update: data });
  revalidatePath("/analitika");
  revalidatePath("/hisobot");
  return { ok: true, msg: "Saqlandi." };
}

/** Rahbar xulosani va 3 tavsiyani tahrirlaydi */
export async function saveSummary(brandId: number, month: string, summary: string, recs: string[]): Promise<Res> {
  await requireUser();
  if (!MONTH.test(month)) return { error: "Oy noto'g'ri" };
  const s = summary.trim();
  if (s.split(/\s+/).filter(Boolean).length > 120) return { error: "Xulosa 120 so'zdan oshmasin" };
  const r = recs.map((x) => x.trim().slice(0, 300)).slice(0, 3);
  await db.brandMonthStat.upsert({
    where: { brandId_month: { brandId, month } },
    create: { brandId, month, summary: s, recsJson: JSON.stringify(r), summaryBy: "manual" },
    update: { summary: s, recsJson: JSON.stringify(r), summaryBy: "manual" },
  });
  revalidatePath("/hisobot");
  return { ok: true, msg: "Xulosa saqlandi." };
}

export async function startReportAction(brandId: number, month: string): Promise<Res> {
  await requireUser();
  if (!MONTH.test(month)) return { error: "Oy noto'g'ri" };
  await startReport(brandId, month);
  return { ok: true, msg: "Natijalar tahlilchisi ishga tushdi — xulosa tayyor bo'lganda shu yerda chiqadi." };
}
