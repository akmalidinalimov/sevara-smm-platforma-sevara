"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { cleanLayout, metaOf, widgets, type Layout } from "@/lib/widgets";
import { HEAD_FONTS } from "@/lib/studio-ui";
import "@/app/(app)/studio/widgets"; // vidjetlar ro'yxati (id tekshiruvi uchun)

/** v2.7-port P4: Bosh vidjetlari joylashuvi (tartib, yashirilgan, o'lcham) — har foydalanuvchiniki alohida */
export async function saveWidgetLayout(raw: Partial<Layout>) {
  const u = await requireUser();
  const l = cleanLayout(raw ?? {}, widgets().map(metaOf));
  const layoutJson = JSON.stringify(l);
  await db.studioUi.upsert({ where: { userId: u.id }, create: { userId: u.id, layoutJson }, update: { layoutJson } });
  return { ok: true };
}
export async function resetWidgetLayout() {
  const u = await requireUser();
  await db.studioUi.upsert({ where: { userId: u.id }, create: { userId: u.id }, update: { layoutJson: "{}" } });
  revalidatePath("/studio");
  return { ok: true };
}
/** Studiya sarlavhalari shrifti (faqat o'rnatilgan @fontsource shriftlari) */
export async function setHeadFont(font: string) {
  const u = await requireUser();
  if (!HEAD_FONTS.some((f) => f.v === font)) return { error: "Noto'g'ri qiymat" };
  await db.studioUi.upsert({ where: { userId: u.id }, create: { userId: u.id, headFont: font }, update: { headFont: font } });
  revalidatePath("/", "layout");
  return { ok: true };
}
