"use server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { audit } from "@/lib/settings";
import { parseRubrics } from "@/lib/m11";
import { getSetting, startFactoryRun } from "@/lib/factory/core";
import { FORMATS, HOOK_KEYS, HOOK_MAX_WORDS, HOOK_TYPES, findRepeat, saveAnalystConfig, startHooksRun, startSeriesRun, wordCount } from "@/lib/factory/bank";

/** Modul B amallari: tahlil, bank, hook tanlash, seriyalar. Hammasi Sevara tasdig'i bilan, platformada. */
type Res = { ok?: boolean; error?: string; msg?: string };

async function ideaOf(id: number) {
  return db.cfIdea.findUnique({ where: { id } });
}
async function enabled(brandId: number) {
  return (await getSetting(brandId)).enabled;
}

// ---------------- tahlil ----------------
export async function runAnalyst(brandId: number): Promise<Res> {
  await requireUser();
  if (!(await enabled(brandId))) return { error: "Bu brendda Kontent zavodi o'chirilgan" };
  await startFactoryRun(brandId, "cf-analyst");
  return { ok: true, msg: "Tahlil boshlandi — 2–5 daqiqa." };
}

export async function saveAnalystSettings(brandId: number, v: { competitors: string; directQuestions: string }): Promise<Res> {
  const u = await requireUser();
  const lines = (s: string) => [...new Set(s.split(/\n/).map((x) => x.trim()).filter(Boolean))];
  const competitors = [...new Set(lines(v.competitors ?? "").map((x) => x.replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@/, "").replace(/\/.*$/, "")).filter(Boolean))];
  const directQuestions = lines(v.directQuestions ?? "");
  if (competitors.length > 20) return { error: "Raqobatchilar ko'pi bilan 20 ta" };
  if (competitors.some((c) => !/^[a-z0-9._]{2,40}$/i.test(c) && !/^[\p{L}\p{N} .,'’-]{2,60}$/u.test(c))) return { error: "Raqobatchi: Instagram nomi yoki qisqa nom (har qatorda bittadan)" };
  if (directQuestions.length > 30 || directQuestions.some((q) => q.length > 300)) return { error: "Direct savollari: ko'pi bilan 30 ta, har biri 300 belgigacha" };
  await saveAnalystConfig(brandId, { competitors, directQuestions });
  await audit(u.name, "zavod_analyst_config", String(brandId), `${competitors.length} raqobatchi, ${directQuestions.length} savol`);
  return { ok: true, msg: "Saqlandi." };
}

// ---------------- bank ----------------
export async function refillBank(brandId: number): Promise<Res> {
  await requireUser();
  if (!(await enabled(brandId))) return { error: "Bu brendda Kontent zavodi o'chirilgan" };
  const st = await getSetting(brandId);
  const have = await db.cfIdea.count({ where: { brandId, status: "bank" } });
  await startFactoryRun(brandId, "cf-ideagen", have >= st.bankTarget ? { n: 5, round: 99 } : {});
  return { ok: true, msg: have >= st.bankTarget ? "Bank to'la — yana 5 ta qo'shimcha g'oya so'raldi." : `G'oyalar yozilmoqda — bank ${st.bankTarget} taga yetguncha davom etadi.` };
}

export async function addIdea(brandId: number, v: { topic: string; about: string; seriesId: number | null }): Promise<Res> {
  const u = await requireUser();
  const topic = (v.topic ?? "").replace(/\s+/g, " ").trim();
  const about = (v.about ?? "").trim();
  if (topic.length < 3 || topic.length > 140) return { error: "Mavzu 3–140 belgi bo'lsin" };
  if (about.length > 900) return { error: "Tavsif 900 belgigacha" };
  const all = await db.cfIdea.findMany({ where: { brandId }, select: { topic: true } });
  const rep = findRepeat(topic, all.map((i) => i.topic));
  if (rep) return { error: `Bunday g'oya bor: «${rep}»` };
  let rubric: string | null = null, format = "reels";
  if (v.seriesId) {
    const ser = await db.cfSeries.findFirst({ where: { id: v.seriesId, brandId } });
    if (!ser) return { error: "Seriya topilmadi" };
    rubric = ser.rubric; if (ser.format !== "any") format = ser.format;
  }
  const i = await db.cfIdea.create({ data: { brandId, topic, about, seriesId: v.seriesId || null, rubric, format, source: "owner", taste: "liked" } });
  await audit(u.name, "zavod_idea_add", String(i.id), topic);
  if (await enabled(brandId)) await startHooksRun(brandId, i.id);
  return { ok: true, msg: "G'oya qo'shildi — 5 hook yozilmoqda." };
}

export async function toggleStar(ideaId: number): Promise<Res> {
  await requireUser();
  const i = await ideaOf(ideaId);
  if (!i) return { error: "G'oya topilmadi" };
  await db.cfIdea.update({ where: { id: i.id }, data: { star: !i.star } });
  return { ok: true };
}

export async function setTaste(ideaId: number, taste: "liked" | "disliked" | null): Promise<Res> {
  await requireUser();
  if (taste !== null && taste !== "liked" && taste !== "disliked") return { error: "Noto'g'ri baho" };
  const i = await ideaOf(ideaId);
  if (!i) return { error: "G'oya topilmadi" };
  await db.cfIdea.update({ where: { id: i.id }, data: { taste: i.taste === taste ? null : taste } });
  return { ok: true };
}

export async function rejectIdea(ideaId: number): Promise<Res> {
  const u = await requireUser();
  const i = await ideaOf(ideaId);
  if (!i) return { error: "G'oya topilmadi" };
  if (i.status !== "bank") return { error: "Faqat bankdagi g'oyani rad etish mumkin" };
  await db.cfIdea.update({ where: { id: i.id }, data: { status: "rejected", star: false } });
  await audit(u.name, "zavod_idea_reject", String(i.id), i.topic);
  return { ok: true, msg: "Rad etildi. Bank avtomatik to'ldiriladi." };
}

export async function restoreIdea(ideaId: number): Promise<Res> {
  const u = await requireUser();
  const i = await ideaOf(ideaId);
  if (!i) return { error: "G'oya topilmadi" };
  if (i.status !== "rejected") return { error: "G'oya rad etilmagan" };
  await db.cfIdea.update({ where: { id: i.id }, data: { status: "bank", taste: i.taste === "disliked" ? null : i.taste } });
  await audit(u.name, "zavod_idea_restore", String(i.id), i.topic);
  return { ok: true };
}

/** Sevara hookni tanlaydi (yoki o'zgartirib yozadi). Ishlab chiqarishga yuborish — C modul. */
export async function pickHook(ideaId: number, key: string, text?: string): Promise<Res> {
  const u = await requireUser();
  const i = await ideaOf(ideaId);
  if (!i) return { error: "G'oya topilmadi" };
  if (i.status !== "bank") return { error: "Hookni faqat bankdagi g'oyada tanlash mumkin" };
  const k = String(key).toUpperCase();
  if (!(HOOK_KEYS as readonly string[]).includes(k)) return { error: "Hook A–E" };
  const hooks = JSON.parse(i.hooksJson || "[]") as { key: string; type: string; text: string }[];
  const own = (text ?? "").replace(/\s+/g, " ").trim();
  const base = hooks.find((h) => h.key === k)?.text ?? "";
  const final = own || base;
  if (!final) return { error: "Bu hook hali yozilmagan" };
  if (wordCount(final) > HOOK_MAX_WORDS) return { error: `Hook ${HOOK_MAX_WORDS} so'zdan oshmasin (hozir ${wordCount(final)})` };
  const next = own && own !== base ? hooks.map((h) => (h.key === k ? { ...h, text: own } : h)) : hooks;
  if (own && !hooks.find((h) => h.key === k)) next.push({ key: k, type: HOOK_TYPES[k], text: own });
  await db.cfIdea.update({ where: { id: i.id }, data: { hookKey: k, hookText: final, hooksJson: JSON.stringify(next) } });
  await audit(u.name, "zavod_hook_pick", String(i.id), `${k}: ${final}`);
  return { ok: true, msg: `Hook ${k} tanlandi.` };
}

export async function clearHook(ideaId: number): Promise<Res> {
  await requireUser();
  const i = await ideaOf(ideaId);
  if (!i || i.status !== "bank") return { error: "G'oya topilmadi" };
  await db.cfIdea.update({ where: { id: i.id }, data: { hookKey: null, hookText: "" } });
  return { ok: true };
}

export async function regenHooks(ideaId: number): Promise<Res> {
  await requireUser();
  const i = await ideaOf(ideaId);
  if (!i || i.status !== "bank") return { error: "G'oya topilmadi" };
  if (!(await enabled(i.brandId))) return { error: "Bu brendda Kontent zavodi o'chirilgan" };
  await startHooksRun(i.brandId, i.id);
  return { ok: true, msg: "5 hook qayta yozilmoqda." };
}

export async function setIdeaSeries(ideaId: number, seriesId: number | null): Promise<Res> {
  await requireUser();
  const i = await ideaOf(ideaId);
  if (!i) return { error: "G'oya topilmadi" };
  if (seriesId) {
    const ser = await db.cfSeries.findFirst({ where: { id: seriesId, brandId: i.brandId } });
    if (!ser) return { error: "Seriya topilmadi" };
    if (ser.format !== "any" && ser.format !== i.format) return { error: `Bu seriya faqat ${ser.format} formatida` };
    await db.cfIdea.update({ where: { id: i.id }, data: { seriesId, ...(ser.rubric ? { rubric: ser.rubric } : {}) } });
  } else await db.cfIdea.update({ where: { id: i.id }, data: { seriesId: null } });
  return { ok: true };
}

// ---------------- seriyalar (Sevara o'zi yaratadi) ----------------
type SeriesIn = { name: string; rubric: string; format: string; desc: string };
async function checkSeries(brandId: number, v: SeriesIn, selfId?: number): Promise<string | null> {
  const name = (v.name ?? "").replace(/\s+/g, " ").trim();
  if (name.length < 2 || name.length > 60) return "Seriya nomi 2–60 belgi";
  if ((v.desc ?? "").length > 400) return "Tavsif 400 belgigacha";
  if (v.format !== "any" && !(FORMATS as readonly string[]).includes(v.format)) return "Noto'g'ri format";
  const b = await db.brand.findUnique({ where: { id: brandId } });
  if (!b) return "Brend topilmadi";
  if (v.rubric && !parseRubrics(b.rubricsJson).some((r) => r.key === v.rubric)) return "Rubrika brend profilida yo'q";
  const same = await db.cfSeries.findMany({ where: { brandId } });
  if (same.some((x) => x.id !== selfId && x.name.toLowerCase() === name.toLowerCase())) return "Bunday nomli seriya bor";
  return null;
}

export async function createSeries(brandId: number, v: SeriesIn): Promise<Res> {
  const u = await requireUser();
  const err = await checkSeries(brandId, v);
  if (err) return { error: err };
  if ((await db.cfSeries.count({ where: { brandId, active: true } })) >= 20) return { error: "Faol seriyalar ko'pi bilan 20 ta" };
  const x = await db.cfSeries.create({ data: { brandId, name: v.name.replace(/\s+/g, " ").trim(), rubric: v.rubric || null, format: v.format || "any", desc: (v.desc ?? "").trim() } });
  await audit(u.name, "zavod_series_add", String(x.id), x.name);
  return { ok: true, msg: "Seriya yaratildi." };
}

export async function updateSeries(id: number, v: SeriesIn): Promise<Res> {
  const u = await requireUser();
  const x = await db.cfSeries.findUnique({ where: { id } });
  if (!x) return { error: "Seriya topilmadi" };
  const err = await checkSeries(x.brandId, v, id);
  if (err) return { error: err };
  await db.cfSeries.update({ where: { id }, data: { name: v.name.replace(/\s+/g, " ").trim(), rubric: v.rubric || null, format: v.format || "any", desc: (v.desc ?? "").trim() } });
  await audit(u.name, "zavod_series_edit", String(id), v.name);
  return { ok: true, msg: "Saqlandi." };
}

export async function toggleSeries(id: number): Promise<Res> {
  const u = await requireUser();
  const x = await db.cfSeries.findUnique({ where: { id } });
  if (!x) return { error: "Seriya topilmadi" };
  await db.cfSeries.update({ where: { id }, data: { active: !x.active } });
  await audit(u.name, x.active ? "zavod_series_pause" : "zavod_series_resume", String(id), x.name);
  return { ok: true };
}

export async function deleteSeries(id: number): Promise<Res> {
  const u = await requireUser();
  const x = await db.cfSeries.findUnique({ where: { id } });
  if (!x) return { error: "Seriya topilmadi" };
  const used = await db.cfIdea.count({ where: { seriesId: id } });
  if (used) return { error: `Seriyada ${used} ta g'oya bor — o'chirish o'rniga to'xtating` };
  await db.cfSeries.delete({ where: { id } });
  await audit(u.name, "zavod_series_delete", String(id), x.name);
  return { ok: true };
}

export async function seriesIdeas(id: number, n = 5): Promise<Res> {
  await requireUser();
  const x = await db.cfSeries.findUnique({ where: { id } });
  if (!x || !x.active) return { error: "Faol seriya topilmadi" };
  if (!(await enabled(x.brandId))) return { error: "Bu brendda Kontent zavodi o'chirilgan" };
  if (!Number.isInteger(n) || n < 1 || n > 10) return { error: "1–10 ta" };
  await startSeriesRun(x.brandId, id, n);
  return { ok: true, msg: `«${x.name}» uchun ${n} ta g'oya yozilmoqda.` };
}
