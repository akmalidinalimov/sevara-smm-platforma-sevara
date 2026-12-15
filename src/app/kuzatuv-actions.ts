"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { audit } from "@/lib/settings";
import { startFactoryRun } from "@/lib/factory/core";
import { checkManual, cleanPost, mergePosts, parseNum, parsePaste, type KzPost } from "@/lib/kuzatuv";
import { addAccount, kzAccounts, mustTrack, postsOf, removeAccount, writeData } from "@/lib/kuzatuv-data";

/** v2.7-port P5 amallari: Kuzatuv akkauntlari (qo'shish, o'chirish, qo'lda / matn kiritish, Claude tahlili va hisoboti). */
type Res = { ok?: boolean; error?: string; msg?: string; handle?: string };
const err = (e: unknown): Res => ({ error: e instanceof Error ? e.message : String(e) });
const touch = () => { revalidatePath("/analitika"); revalidatePath("/studio"); revalidatePath("/zavod"); };
async function brandOr(brandId: number) {
  if (!(await db.brand.findUnique({ where: { id: brandId } }))) throw new Error("Brend topilmadi");
}
const LANGS = ["", "UZ", "RU", "EN"];

export async function kzAdd(brandId: number, handle: string, note = ""): Promise<Res> {
  const u = await requireUser();
  try {
    await brandOr(brandId);
    const h = await addAccount(brandId, String(handle ?? ""), String(note ?? ""));
    await audit(u.name, "kz_add", String(brandId), h);
    touch();
    return { ok: true, handle: h, msg: `@${h} qo'shildi. Endi ma'lumot kiriting: qo'lda, matn yoki skrinshot.` };
  } catch (e) { return err(e); }
}

export async function kzRemove(brandId: number, handle: string): Promise<Res> {
  const u = await requireUser();
  try {
    await removeAccount(brandId, String(handle ?? ""));
    await audit(u.name, "kz_remove", String(brandId), handle);
    touch();
    return { ok: true, msg: "O'chirildi" };
  } catch (e) { return err(e); }
}

/** profil raqamlarini qo'lda kiritish */
export async function kzManual(brandId: number, handle: string, v: { name?: string; followers?: string; postsTotal?: string; avgViews?: string; lang?: string; note?: string }): Promise<Res> {
  const u = await requireUser();
  try {
    const h = await mustTrack(brandId, handle);
    const c = checkManual(v);
    if ("error" in c) return { error: c.error };
    const lang = String(v.lang ?? "").toUpperCase();
    await writeData(brandId, h, { name: String(v.name ?? "").trim(), ...c.ok, lang: LANGS.includes(lang) ? lang : "", source: "qo'lda" });
    await db.kzAccount.update({ where: { brandId_handle: { brandId, handle: h } }, data: { note: String(v.note ?? "").trim().slice(0, 300) } });
    await audit(u.name, "kz_manual", String(brandId), h);
    touch();
    return { ok: true, msg: "Saqlandi" };
  } catch (e) { return err(e); }
}

/** bitta videoni qo'lda qo'shish */
export async function kzAddVideo(brandId: number, handle: string, v: { url?: string; title?: string; views?: string; likes?: string; comments?: string; format?: string }): Promise<Res> {
  await requireUser();
  try {
    const h = await mustTrack(brandId, handle);
    for (const k of ["views", "likes", "comments"] as const) {
      if (String(v[k] ?? "").trim() && parseNum(v[k]) === null) return { error: "Raqam noto'g'ri: masalan 12 500, 12.5K yoki 1,2 mln" };
    }
    if (String(v.url ?? "").trim() && !/^https?:\/\//i.test(String(v.url).trim())) return { error: "Havola https:// bilan boshlansin" };
    const p = cleanPost({ ...v, views: String(v.views ?? "").trim() || null, likes: String(v.likes ?? "").trim() || null, comments: String(v.comments ?? "").trim() || null });
    if (!p || (!p.title && !p.url) || p.views === null) return { error: "Video uchun sarlavha (yoki havola) va ko'rishlar soni kerak" };
    await writeData(brandId, h, { posts: mergePosts(await postsOf(brandId, h), [p]), source: "qo'lda" });
    touch();
    return { ok: true, msg: "Video qo'shildi" };
  } catch (e) { return err(e); }
}

export async function kzRemoveVideo(brandId: number, handle: string, key: { url: string; title: string }): Promise<Res> {
  await requireUser();
  try {
    const h = await mustTrack(brandId, handle);
    const left = (await postsOf(brandId, h)).filter((p: KzPost) => !(p.url === key.url && p.title === key.title));
    await db.kzAccount.update({ where: { brandId_handle: { brandId, handle: h } }, data: { postsJson: JSON.stringify(left) } });
    touch();
    return { ok: true, msg: "Video olib tashlandi" };
  } catch (e) { return err(e); }
}

/** nusxa qilingan matn yoki JSON (manba rival_import formati) */
export async function kzPaste(brandId: number, handle: string, text: string): Promise<Res> {
  const u = await requireUser();
  try {
    const h = await mustTrack(brandId, handle);
    if (String(text ?? "").length > 50_000) return { error: "Matn juda uzun (50 000 belgigacha)" };
    const p = parsePaste(String(text ?? ""));
    const pr = p.profile;
    if (!p.posts.length && pr.followers === undefined && pr.postsTotal === undefined && pr.avgViews === undefined)
      return { error: "Matndan raqam topilmadi. Har qatorda bitta video yozing: havola, «120K views», sarlavha — yoki skrinshot yuklang." };
    await writeData(brandId, h, {
      ...(pr.name ? { name: pr.name } : {}), ...(pr.followers !== undefined ? { followers: pr.followers } : {}), ...(pr.postsTotal !== undefined ? { postsTotal: pr.postsTotal } : {}),
      ...(pr.avgViews !== undefined ? { avgViews: pr.avgViews } : {}), ...(pr.lang ? { lang: pr.lang } : {}),
      posts: p.posts.length ? mergePosts(await postsOf(brandId, h), p.posts) : null, source: "matn",
    });
    await audit(u.name, "kz_paste", String(brandId), `${h}: ${p.posts.length} video`);
    touch();
    return { ok: true, msg: `${p.posts.length} ta video${pr.followers !== undefined ? ", obunachilar soni" : ""} saqlandi` };
  } catch (e) { return err(e); }
}

const busy = (brandId: number, purpose: string) => db.agentRun.findMany({ where: { brandId, purpose, status: { in: ["queued", "running"] } }, select: { paramsJson: true } });

export async function kzAnalyze(brandId: number, handle: string): Promise<Res> {
  const u = await requireUser();
  try {
    const h = await mustTrack(brandId, handle);
    const a = (await kzAccounts(brandId)).find((x) => x.handle === h);
    if (!a?.posts.length) return { error: "Bu akkauntda hali video yo'q — avval videolarni kiriting" };
    if ((await busy(brandId, "cf-kz-analyze")).some((r) => r.paramsJson.includes(`"${h}"`))) return { error: "Tahlil ketyapti" };
    await startFactoryRun(brandId, "cf-kz-analyze", { handle: h }, { dedupe: false });
    await audit(u.name, "kz_analyze", String(brandId), h);
    touch();
    return { ok: true, msg: "Claude tahlil qilmoqda (1–2 daqiqa)" };
  } catch (e) { return err(e); }
}

export async function kzReportRun(brandId: number): Promise<Res> {
  const u = await requireUser();
  try {
    const accs = await kzAccounts(brandId);
    if (!accs.some((a) => a.posts.length || a.followers !== null)) return { error: "Hisobot uchun kamida bitta akkauntda ma'lumot bo'lishi kerak" };
    await startFactoryRun(brandId, "cf-kz-report", {});
    await audit(u.name, "kz_report", String(brandId), "");
    touch();
    return { ok: true, msg: "Claude hisobot yozmoqda (2–4 daqiqa)" };
  } catch (e) { return err(e); }
}

/** UI so'rovi: ketayotgan ishlar (tugma holati, kutish) */
export async function kzRuns(brandId: number) {
  await requireUser();
  const rows = await db.agentRun.findMany({ where: { brandId, purpose: { startsWith: "cf-kz-" }, status: { in: ["queued", "running"] } }, select: { purpose: true, paramsJson: true, stage: true } });
  return rows.map((r) => { let h = ""; try { h = String(JSON.parse(r.paramsJson).handle ?? ""); } catch { /* */ } return { purpose: r.purpose, handle: h, stage: r.stage }; });
}
