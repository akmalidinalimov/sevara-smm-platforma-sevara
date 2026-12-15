"use server";
import fs from "node:fs";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { MEDIA_DIR } from "@/lib/agent/paths";
import { startAudit, startAds, startChain, tashkentToday } from "@/lib/agent/chain";
import { parseRubrics, rubricsError, GOAL_METRICS, type GoalMetric } from "@/lib/m11";
import { shiftMonth } from "@/lib/labels";

type Res = { ok?: boolean; error?: string; msg?: string; id?: number };
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

// ---------------- F57 ----------------
export async function runAuditAction(brandId: number): Promise<Res> {
  await requireUser();
  const b = await db.brand.findUniqueOrThrow({ where: { id: brandId } });
  if (b.status === "archived") return { error: "Brend arxivda" };
  if (b.knowledgeMd.trim().split("\n").length < 5) return { error: "Avval bilim bazasini to'ldiring — audit shundan foydalanadi" };
  const id = await startAudit(brandId);
  return { ok: true, id, msg: "Audit boshlandi. Natija tayyor bo'lganda shu yerda chiqadi." };
}

export async function deleteShot(assetId: number): Promise<Res> {
  await requireUser();
  const a = await db.mediaAsset.findUniqueOrThrow({ where: { id: assetId } });
  if (a.type !== "profile_shot") return { error: "Bu skrinshot emas" };
  const abs = path.join(MEDIA_DIR, a.path);
  if (abs.startsWith(MEDIA_DIR) && fs.existsSync(abs)) fs.rmSync(abs);
  await db.mediaAsset.delete({ where: { id: a.id } });
  return { ok: true };
}

export async function saveIgHandle(brandId: number, handle: string): Promise<Res> {
  await requireUser();
  const h = handle.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@/, "").replace(/\/.*$/, "");
  if (h && !/^[A-Za-z0-9._]{1,30}$/.test(h)) return { error: "Instagram manzili noto'g'ri (masalan: @sevara.smm)" };
  await db.brand.update({ where: { id: brandId }, data: { igHandle: h || null } });
  return { ok: true, msg: "Saqlandi." };
}

/** V20: rubrikalarni qo'llash */
export async function applyRubrics(brandId: number, json: string): Promise<Res> {
  await requireUser();
  const r = parseRubrics(json);
  if (!r.length) return { error: "Rubrikalar bo'sh" };
  const err = rubricsError(r);
  if (err) return { error: err };
  await db.brand.update({ where: { id: brandId }, data: { rubricsJson: JSON.stringify(r) } });
  revalidatePath(`/brendlar`);
  return { ok: true, msg: "Rubrikalar qo'llandi — strateg keyingi oylik rejada shulardan foydalanadi." };
}

/** F57: 9 boshlang'ich postni g'oyalar qutisiga */
export async function auditPostsToIdeas(auditId: number): Promise<Res> {
  await requireUser();
  const a = await db.profileAudit.findUniqueOrThrow({ where: { id: auditId } });
  const res = JSON.parse(a.resultJson) as { starter_posts?: { rubric: string; format: string; hook: string; why: string; pin?: boolean }[]; ideas_added?: boolean };
  if (res.ideas_added) return { error: "Bu audit postlari allaqachon qo'shilgan" };
  const posts = (res.starter_posts ?? []).slice(0, 9);
  const keys = new Set(parseRubrics((await db.brand.findUniqueOrThrow({ where: { id: a.brandId } })).rubricsJson).map((r) => r.key));
  await db.$transaction([
    ...posts.map((p) =>
      db.contentItem.create({
        data: {
          brandId: a.brandId, format: ["carousel", "reels", "post"].includes(p.format) ? p.format : "post",
          title: p.hook.slice(0, 120), hook: p.hook, ideaText: `${p.pin ? "📌 Pin post. " : ""}${p.why}`,
          source: "agency", status: "idea", rubric: keys.has(p.rubric) ? p.rubric : p.rubric || null,
          durationS: p.format === "reels" ? 30 : null,
        },
      }),
    ),
    db.profileAudit.update({ where: { id: a.id }, data: { resultJson: JSON.stringify({ ...res, ideas_added: true }) } }),
  ]);
  return { ok: true, msg: `${posts.length} ta g'oya Content Lab'ga qo'shildi.` };
}

// ---------------- F58 ----------------
export async function createAdPlan(brandId: number, input: { month: string; goal: string; productIds: number[]; budget: string; currency: string; note: string }): Promise<Res> {
  await requireUser();
  const b = await db.brand.findUniqueOrThrow({ where: { id: brandId } });
  if (!b.adsEnabled) return { error: "Bu brendda reklama yoqilmagan" };
  if (!MONTH.test(input.month)) return { error: "Oy noto'g'ri" };
  if (!["sales", "messages", "awareness"].includes(input.goal)) return { error: "Maqsadni tanlang" };
  const ids = [...new Set(input.productIds.map(Number))].filter(Boolean);
  if (ids.length < 1 || ids.length > 3) return { error: "1–3 ta mahsulot tanlang" };
  if ((await db.product.count({ where: { brandId, id: { in: ids } } })) !== ids.length) return { error: "Mahsulot topilmadi" };
  const raw = input.budget.replace(/[\s,]/g, "");
  let budget: number | null = null;
  if (raw) {
    if (!/^\d+$/.test(raw) || Number(raw) <= 0) return { error: "Budjet musbat butun son bo'lsin yoki bo'sh qoldiring" };
    budget = Number(raw);
  }
  const p = await db.adPlan.create({
    data: { brandId, month: input.month, goal: input.goal, productIds: JSON.stringify(ids), budget, currency: input.currency === "USD" ? "USD" : "UZS", note: input.note.slice(0, 500) },
  });
  await startAds(p.id);
  return { ok: true, id: p.id, msg: "Reklama strategi ishga tushdi." };
}

/** F58: kreativ → ContentItem (placement=ad) + odatdagi zanjir */
export async function createAdCreative(planId: number, n: number): Promise<Res> {
  await requireUser();
  const p = await db.adPlan.findUniqueOrThrow({ where: { id: planId }, include: { brand: true } });
  const r = JSON.parse(p.resultJson || "{}") as { creatives?: { n: number; format: string; hook: string; visual: string; product: string; audience: string; copies: { primary: string; headline: string; cta: string }[] }[]; made?: Record<string, number> };
  const c = (r.creatives ?? []).find((x) => x.n === n) ?? (r.creatives ?? [])[n - 1];
  if (!c) return { error: "Kreativ topilmadi" };
  if (r.made?.[String(n)]) return { ok: true, id: r.made[String(n)], msg: "Bu kreativ allaqachon yaratilgan." };
  const ids = JSON.parse(p.productIds || "[]") as number[];
  const prods = await db.product.findMany({ where: { brandId: p.brandId, id: { in: ids } } });
  const prod = prods.find((x) => x.name.toLowerCase() === (c.product ?? "").toLowerCase()) ?? prods[0] ?? null;
  const it = await db.contentItem.create({
    data: {
      brandId: p.brandId, format: c.format, title: c.hook.slice(0, 120), hook: c.hook,
      ideaText: `Reklama kreativi (${p.month}, maqsad: ${p.goal}). Vizual: ${c.visual}\nMatn variantlari: ${c.copies.map((x) => `${x.primary} | ${x.headline} | ${x.cta}`).join(" || ")}`,
      productId: prod?.id ?? null, source: "agency", status: "idea", placement: "ad",
      production: c.format === "reels" ? p.brand.reelsProd : null, durationS: c.format === "reels" ? 30 : null,
      slides: c.format === "carousel" ? 5 : c.format === "stories" ? 3 : null,
    },
  });
  await db.adPlan.update({ where: { id: p.id }, data: { resultJson: JSON.stringify({ ...r, made: { ...(r.made ?? {}), [String(n)]: it.id } }) } });
  await startChain(it.id);
  return { ok: true, id: it.id, msg: "Kreativ yaratilmoqda — format agenti → copywriter → QA (reklama siyosati)." };
}

/** F58: budjet → Moliya (ad_transit, D39) */
export async function adBudgetToFinance(planId: number): Promise<Res> {
  await requireUser();
  const p = await db.adPlan.findUniqueOrThrow({ where: { id: planId } });
  if (p.budget == null) return { error: "Budjet kiritilmagan" };
  const r = JSON.parse(p.resultJson || "{}");
  if (r.expenseId) return { error: "Budjet Moliyaga allaqachon yozilgan" };
  const e = await db.expenseEntry.create({ data: { brandId: p.brandId, month: p.month, category: "ad_transit", note: `Reklama budjeti (strategiya #${p.id})`, amount: p.budget, currency: p.currency } });
  await db.adPlan.update({ where: { id: p.id }, data: { resultJson: JSON.stringify({ ...r, expenseId: e.id }) } });
  return { ok: true, msg: "Moliyaga yozildi (reklama budjeti, tranzit)." };
}

// ---------------- F60 ----------------
export async function saveGoal(input: { id?: number; brandId: number; month: string; metric: string; label: string; target: string; isMain: boolean; note?: string }): Promise<Res> {
  await requireUser();
  if (!MONTH.test(input.month)) return { error: "Oy noto'g'ri" };
  if (!GOAL_METRICS.includes(input.metric as GoalMetric)) return { error: "Metrikani tanlang" };
  const label = input.label.trim().slice(0, 40);
  if (input.metric === "custom" && !label) return { error: "Maqsad nomini yozing" };
  const t = input.target.replace(/[\s,]/g, "");
  if (!/^\d+$/.test(t) || Number(t) <= 0) return { error: "Reja 0 dan katta butun son bo'lsin" }; // V21
  const n = await db.brandGoal.count({ where: { brandId: input.brandId, month: input.month, ...(input.id ? { id: { not: input.id } } : {}) } });
  if (!input.id && n >= 6) return { error: "Bir oyda ko'pi bilan 6 ta maqsad" };
  const dup = await db.brandGoal.findFirst({ where: { brandId: input.brandId, month: input.month, metric: input.metric, label, ...(input.id ? { id: { not: input.id } } : {}) } });
  if (dup) return { error: "Bu maqsad shu oyda allaqachon bor" };
  const data = { brandId: input.brandId, month: input.month, metric: input.metric, label, target: Number(t), isMain: !!input.isMain, note: (input.note ?? "").slice(0, 200) };
  const g = await db.$transaction(async (tx) => {
    if (data.isMain) await tx.brandGoal.updateMany({ where: { brandId: data.brandId, month: data.month }, data: { isMain: false } });
    return input.id ? tx.brandGoal.update({ where: { id: input.id }, data }) : tx.brandGoal.create({ data });
  });
  return { ok: true, id: g.id, msg: "Saqlandi." };
}

export async function setGoalFact(id: number, value: string): Promise<Res> {
  await requireUser();
  const v = value.replace(/[\s,]/g, "");
  if (!/^\d+$/.test(v)) return { error: "Fakt 0 yoki musbat butun son" };
  await db.brandGoal.update({ where: { id }, data: { manual: Number(v) } });
  return { ok: true, msg: "Fakt saqlandi." };
}

export async function deleteGoal(id: number): Promise<Res> {
  await requireUser();
  await db.brandGoal.delete({ where: { id } });
  return { ok: true };
}

export async function copyGoalsFromPrev(brandId: number, month: string): Promise<Res> {
  await requireUser();
  if (!MONTH.test(month)) return { error: "Oy noto'g'ri" };
  const prev = await db.brandGoal.findMany({ where: { brandId, month: shiftMonth(month, -1) } });
  if (!prev.length) return { error: "O'tgan oyda maqsad yo'q" };
  let n = 0;
  for (const g of prev) {
    const ex = await db.brandGoal.findFirst({ where: { brandId, month, metric: g.metric, label: g.label } });
    if (ex) continue;
    if ((await db.brandGoal.count({ where: { brandId, month } })) >= 6) break;
    await db.brandGoal.create({ data: { brandId, month, metric: g.metric, label: g.label, target: g.target, isMain: g.isMain, note: g.note } });
    n++;
  }
  return { ok: true, msg: n ? `${n} ta maqsad ko'chirildi.` : "Hammasi allaqachon bor." };
}

export async function todayMonth() {
  return tashkentToday().slice(0, 7);
}
