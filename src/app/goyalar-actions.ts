"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { audit, getSys } from "@/lib/settings";
import { monogramOf, parseKit, uniqueSlug } from "@/lib/brands";
import { getSetting, parseJson, startFactoryRun } from "@/lib/factory/core";
import { analystConfig, findRepeat } from "@/lib/factory/bank";
import { pickHook } from "@/app/zavod-bank-actions";
import { approveDnk, buildWeekRanked, makeFromWeek, profileOf, scriptBusy, sourcesRunning, startScriptRun } from "@/lib/factory/goyalar";
import { checkSource, cleanAnswers, cleanReason, manualEdit, normHandle, parseScripts, type SrcMode } from "@/lib/goyalar";

/** v2.7-port P1 amallari: G'oyalar (ssenariy, davomiylik, o'chirish sababi), G'oya manbasi, Reja (10 mavzu, sudrash), savolnoma va DNK. */
type Res = { ok?: boolean; error?: string; msg?: string; slug?: string; n?: number };
const err = (e: unknown): Res => ({ error: e instanceof Error ? e.message : String(e) });
const touch = () => { revalidatePath("/studio/goyalar"); revalidatePath("/studio/reja"); };
async function bankIdea(id: number) {
  const i = await db.cfIdea.findUnique({ where: { id } });
  if (!i) throw new Error("G'oya topilmadi");
  return i;
}
async function enabledOr(brandId: number) {
  if (!(await getSetting(brandId)).enabled) throw new Error("Bu brendda zanjir pauzada — avval «Zanjirni yoqish»ni bosing");
}

// ───────────── G'oyalar ─────────────
/** «Mening g'oyam» — hook va ssenariy avtomatik yozilmaydi, faqat tugma bilan (manba 8584941) */
export async function addOwnIdea(brandId: number, topic: string, about = ""): Promise<Res> {
  const u = await requireUser();
  const t = (topic ?? "").replace(/\s+/g, " ").trim();
  if (t.length < 3 || t.length > 140) return { error: "Mavzu 3–140 belgi bo'lsin" };
  if ((about ?? "").length > 900) return { error: "Tavsif 900 belgigacha" };
  if (!(await db.brand.findUnique({ where: { id: brandId } }))) return { error: "Brend topilmadi" };
  const rep = findRepeat(t, (await db.cfIdea.findMany({ where: { brandId }, select: { topic: true } })).map((i) => i.topic));
  if (rep) return { error: `Bunday g'oya bor: «${rep}»` };
  const i = await db.cfIdea.create({ data: { brandId, topic: t, about: (about ?? "").trim(), source: "owner", taste: "liked" } });
  await audit(u.name, "zavod_idea_add", String(i.id), t);
  touch();
  return { ok: true, msg: "G'oya qo'shildi. «Hook va ssenariy yozish»ni bosing." };
}

export async function writeScript(ideaId: number, note = "", fresh = false): Promise<Res> {
  const u = await requireUser();
  try {
    const i = await bankIdea(ideaId);
    if (i.status !== "bank") return { error: "Ssenariy faqat bankdagi g'oyada yoziladi" };
    await enabledOr(i.brandId);
    if (await scriptBusy(i.id)) return { error: "Hozir yozilmoqda" };
    await startScriptRun(i.id, { note: String(note ?? "").slice(0, 1500), fresh });
    await audit(u.name, "p1_script", String(i.id), note ? `izoh: ${note.slice(0, 120)}` : fresh ? "yangi variant" : "yozish");
    touch();
    return { ok: true, msg: "Yozilmoqda… (1–3 daqiqa)" };
  } catch (e) { return err(e); }
}

export async function scriptMany(ids: number[]): Promise<Res> {
  const u = await requireUser();
  const list = [...new Set((ids ?? []).map(Number).filter(Number.isInteger))].slice(0, 15);
  if (!list.length) return { error: "G'oyalarni belgilang" };
  let n = 0;
  for (const id of list) {
    const i = await db.cfIdea.findUnique({ where: { id } });
    if (!i || i.status !== "bank" || !(await getSetting(i.brandId)).enabled || (await scriptBusy(id))) continue;
    await startScriptRun(id); n++;
  }
  await audit(u.name, "p1_script_many", list.join(","), `${n} ta`);
  touch();
  return n ? { ok: true, n, msg: `${n} ta g'oyaga navbat bilan hook va ssenariy yozilmoqda.` } : { error: "Belgilangan g'oyalarga hozir yozib bo'lmaydi" };
}

export async function editScript(ideaId: number, voices: string[]): Promise<Res> {
  await requireUser();
  try {
    const i = await bankIdea(ideaId);
    if (i.status === "done") return { error: "Tayyor kontent ssenariysi o'zgarmaydi" };
    if (!Array.isArray(voices) || voices.some((v) => typeof v !== "string")) return { error: "ssenariy yo'q" };
    const next = manualEdit(parseScripts(i.scriptsJson), voices, new Date().toISOString());
    if (!next) return { error: "ssenariy yo'q" };
    await db.cfIdea.update({ where: { id: i.id }, data: { scriptsJson: JSON.stringify(next) } });
    touch();
    return { ok: true, msg: "Saqlandi." };
  } catch (e) { return err(e); }
}

export async function editIdeaText(ideaId: number, topic: string, about: string): Promise<Res> {
  await requireUser();
  try {
    const i = await bankIdea(ideaId);
    if (i.status !== "bank") return { error: "Faqat bankdagi g'oya tahrirlanadi" };
    const t = (topic ?? "").replace(/\s+/g, " ").trim();
    if (t.length < 3 || t.length > 140) return { error: "Mavzu 3–140 belgi bo'lsin" };
    if ((about ?? "").length > 3000) return { error: "Tavsif 3000 belgigacha" };
    await db.cfIdea.update({ where: { id: i.id }, data: { topic: t, about: (about ?? "").trim() } });
    touch();
    return { ok: true, msg: "Saqlandi." };
  } catch (e) { return err(e); }
}

/** Davomiylik: "" = Avto (3/3/1), short | medium | long = qo'lda */
export async function setLength(ideaId: number, v: string): Promise<Res> {
  await requireUser();
  try {
    const i = await bankIdea(ideaId);
    if (i.status !== "bank") return { error: "Davomiylik ishlab chiqarishdan oldin o'zgaradi" };
    if (i.format !== "reels") return { error: "Davomiylik faqat reels uchun" };
    const manual = ["short", "medium", "long"].includes(v);
    await db.cfIdea.update({ where: { id: i.id }, data: manual ? { length: v, lengthManual: true } : { lengthManual: false } });
    touch();
    return { ok: true, msg: "Saqlandi." };
  } catch (e) { return err(e); }
}

/** O'z hook variantingiz — tanlangan (yoki tavsiya/A) hook matni almashadi va tanlanadi */
export async function saveOwnHook(ideaId: number, text: string): Promise<Res> {
  try {
    const i = await bankIdea(ideaId);
    const hooks = parseJson<{ key: string; recommended?: boolean }[]>(i.hooksJson, []);
    const key = i.hookKey ?? hooks.find((h) => h.recommended)?.key ?? "A";
    const r = await pickHook(i.id, key, text);
    touch();
    return r;
  } catch (e) { return err(e); }
}

export async function rejectWithReason(ideaId: number, chips: string[] = [], own = ""): Promise<Res> {
  const u = await requireUser();
  try {
    const i = await bankIdea(ideaId);
    if (i.status !== "bank") return { error: "Faqat bankdagi g'oyani rad etish mumkin" };
    const reason = cleanReason(Array.isArray(chips) ? chips : [], String(own ?? ""));
    await db.cfIdea.update({ where: { id: i.id }, data: { status: "rejected", star: false, rejectReason: reason, weekId: null } });
    await audit(u.name, "zavod_idea_reject", String(i.id), reason ? `${i.topic} — ${reason}` : i.topic);
    touch();
    return { ok: true, msg: "O'chirildi" };
  } catch (e) { return err(e); }
}

export async function undoReject(ideaId: number): Promise<Res> {
  const u = await requireUser();
  try {
    const i = await bankIdea(ideaId);
    if (i.status !== "rejected") return { ok: true };
    await db.cfIdea.update({ where: { id: i.id }, data: { status: "bank", rejectReason: "", taste: i.taste === "disliked" ? null : i.taste } });
    await audit(u.name, "zavod_idea_restore", String(i.id), i.topic);
    touch();
    return { ok: true, msg: "Qaytarildi" };
  } catch (e) { return err(e); }
}

// ───────────── G'oya manbasi ─────────────
export async function runSources(brandId: number, mode: string, note: string, rivals: string[]): Promise<Res> {
  const u = await requireUser();
  try {
    await enabledOr(brandId);
    const all = (await analystConfig(brandId)).competitors;
    const sel = (Array.isArray(rivals) ? rivals : []).map(normHandle).filter((h) => h && all.map((x) => x.toLowerCase()).includes(h));
    const e = checkSource(mode, String(note ?? ""), mode === "mine" ? [] : sel);
    if (e) return { error: e };
    if (await sourcesRunning(brandId)) return { error: "Hozir reja tuzilmoqda" };
    await db.cfBrandProfile.upsert({ where: { brandId }, create: { brandId, sourcesJson: JSON.stringify({ mode, note, rivals: sel }) }, update: { sourcesJson: JSON.stringify({ mode, note, rivals: sel }) } });
    await startFactoryRun(brandId, "cf-ideagen-sources", { mode: mode as SrcMode, note: String(note ?? "").trim(), rivals: sel });
    await audit(u.name, "p1_sources", String(brandId), mode);
    touch();
    return { ok: true, msg: "G'oyalar yozilmoqda (2–5 daqiqa). Tayyor bo'lsa 10 mavzuli reja Rejada chiqadi." };
  } catch (x) { return err(x); }
}

// ───────────── Reja ─────────────
export async function buildWeekRankedAction(brandId: number): Promise<Res> {
  const u = await requireUser();
  try {
    const b = await db.brand.findUniqueOrThrow({ where: { id: brandId } });
    const w = await buildWeekRanked(b, "qo'lda");
    if (!w) return { error: "Bankda mos g'oya yo'q — avval g'oyalar bankini to'ldiring" };
    await audit(u.name, "zavod_week_build", String(w.id), w.weekStart);
    touch();
    return { ok: true, msg: "Reja tuzildi." };
  } catch (e) { return err(e); }
}

export async function makeFromWeekAction(ideaId: number, kind: string): Promise<Res> {
  const u = await requireUser();
  if (kind !== "reels" && kind !== "carousel") return { error: "Noto'g'ri format" };
  try {
    const id = await makeFromWeek(ideaId, kind);
    await audit(u.name, "zavod_produce", String(ideaId), `reja: ${kind}, item ${id}`);
    touch();
    return { ok: true, msg: kind === "reels" ? "Video ishlab chiqarishga berildi — ssenariy yozilmoqda." : "Karusel ishlab chiqarishga berildi — ssenariy yozilmoqda." };
  } catch (e) { return err(e); }
}

/** Kalendarda sudrash (manba #19): kun kontenti boshqa kunga ko'chadi; band kun bo'lsa kunlar almashadi. Vaqt saqlanadi. */
export async function moveDayAction(from: string, to: string, brandId: number | null): Promise<Res> {
  await requireUser();
  const D = /^\d{4}-\d{2}-\d{2}$/;
  if (!D.test(from) || !D.test(to) || from === to) return { error: "Sana noto'g'ri" };
  const w = { brand: { status: "active" }, ...(brandId ? { brandId } : {}), status: { not: "published" } };
  const a = await db.contentItem.findMany({ where: { ...w, plannedDate: from }, select: { id: true } });
  const b = await db.contentItem.findMany({ where: { ...w, plannedDate: to }, select: { id: true } });
  if (!a.length) return { error: "Joylangan kontent sanasini o'zgartirib bo'lmaydi" };
  await db.$transaction([
    db.contentItem.updateMany({ where: { id: { in: a.map((x) => x.id) } }, data: { plannedDate: to } }),
    db.contentItem.updateMany({ where: { id: { in: b.map((x) => x.id) } }, data: { plannedDate: from } }),
  ]);
  touch();
  return { ok: true, msg: b.length ? "Kunlar almashtirildi" : `→ ${to.slice(8, 10)}.${to.slice(5, 7)}` };
}

// ───────────── Savolnoma, DNK, zanjir ─────────────
/** brandId yo'q — yangi brend ochiladi (zanjir pauzada, DNK qoralamasi yoziladi) */
export async function saveAnswers(brandId: number | null, raw: Record<string, unknown>): Promise<Res> {
  const u = await requireUser();
  const { answers, error } = cleanAnswers(raw ?? {});
  if (!answers) return { error };
  const handle = normHandle(answers.handle ?? "");
  try {
    let id = brandId;
    if (!id) {
      const slug = await uniqueSlug(answers.name);
      const kit = parseKit("{}", answers.name);
      const { pkg } = await getSys();
      const b = await db.brand.create({ data: { name: answers.name, slug, description: answers.about.slice(0, 300), igHandle: handle || null, pkgPosts: pkg.posts, pkgReels: pkg.reels, pkgStories: pkg.stories, kitJson: JSON.stringify({ ...kit, monogram: monogramOf(answers.name) }) } });
      id = b.id;
      await db.cfSetting.upsert({ where: { brandId: id }, create: { brandId: id, enabled: false }, update: { enabled: false } });
      await db.cfBrandProfile.create({ data: { brandId: id, answersJson: JSON.stringify(answers) } });
      await startFactoryRun(id, "cf-dnk");
      await audit(u.name, "p1_brand_new", String(id), answers.name);
      revalidatePath("/brendlar");
      return { ok: true, slug, msg: "Brend ochildi. Zanjir pauzada: DNK qoralamasini ko'rib chiqib, o'zingiz yoqasiz." };
    }
    const b = await db.brand.findUniqueOrThrow({ where: { id } });
    await db.brand.update({ where: { id }, data: { ...(handle ? { igHandle: handle } : {}) } });
    await db.cfBrandProfile.upsert({ where: { brandId: id }, create: { brandId: id, answersJson: JSON.stringify(answers) }, update: { answersJson: JSON.stringify(answers) } });
    await audit(u.name, "p1_answers", String(id), `${Object.keys(answers).length} javob`);
    return { ok: true, slug: b.slug, msg: "Saqlandi. DNK'ni yangi javoblar asosida qayta yozish uchun «DNK'ni qayta yozish»ni bosing." };
  } catch (e) { return err(e); }
}

export async function redoDnk(brandId: number): Promise<Res> {
  const u = await requireUser();
  try {
    const p = await profileOf(brandId);
    if (p.answersJson === "{}") return { error: "Avval savolnomani to'ldiring" };
    if (await db.agentRun.findFirst({ where: { brandId, purpose: "cf-dnk", status: { in: ["queued", "running"] } } })) return { error: "DNK hozir yozilmoqda" };
    await startFactoryRun(brandId, "cf-dnk");
    await audit(u.name, "p1_dnk_redo", String(brandId));
    return { ok: true, msg: "Claude DNK qoralamasini yozyapti, 1–3 daqiqa…" };
  } catch (e) { return err(e); }
}

export async function approveDnkAction(brandId: number): Promise<Res> {
  const u = await requireUser();
  try { await approveDnk(brandId); await audit(u.name, "p1_dnk_save", String(brandId)); return { ok: true, msg: "DNK saqlandi — zanjir endi shuni o'qiydi." }; } catch (e) { return err(e); }
}

export async function discardDnk(brandId: number): Promise<Res> {
  await requireUser();
  await db.cfBrandProfile.update({ where: { brandId }, data: { dnkDraft: "" } }).catch(() => null);
  return { ok: true, msg: "Qoralama bekor qilindi." };
}

/** ▶ Zanjirni yoqish / Pauzaga qo'yish (CfSetting.enabled) */
export async function toggleChain(brandId: number): Promise<Res> {
  const u = await requireUser();
  const s = await getSetting(brandId);
  await db.cfSetting.update({ where: { brandId }, data: { enabled: !s.enabled } });
  await audit(u.name, s.enabled ? "p1_chain_pause" : "p1_chain_on", String(brandId));
  revalidatePath("/studio/savolnoma");
  return { ok: true, msg: s.enabled ? "Zanjir pauzada" : "Zanjir yoqildi" };
}
