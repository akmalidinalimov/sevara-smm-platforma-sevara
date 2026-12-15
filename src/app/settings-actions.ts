"use server";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { currentUser } from "@/lib/auth";
import sharp from "sharp";
import { db } from "@/lib/db";
import { hashPassword, requireUser } from "@/lib/auth";
import { MEDIA_DIR } from "@/lib/agent/paths";
import { ALLOWED_MODELS, FONTS_UI, THEMES, agentModels, audit, getPrefs, setSetting } from "@/lib/settings";
import { checkClaude } from "@/lib/checks.mjs";
import { makeBackup, restoreBackup, templateImport } from "@/lib/backup";

type Res = { ok?: boolean; error?: string; msg?: string; password?: string; detail?: string };
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const done = () => revalidatePath("/", "layout");

async function admin() {
  const u = await requireUser();
  if (u.role !== "admin") throw new Error("Faqat administrator");
  return u;
}

/** D10: interfeys tili (uz/ru) — profilga va cookie'ga (login sahifasi uchun) */
export async function setLang(lang: string): Promise<Res> {
  if (lang !== "uz" && lang !== "ru" && lang !== "uzc") return { error: "Noto'g'ri qiymat" };
  (await cookies()).set("lang", lang, { path: "/", maxAge: 365 * 86400, sameSite: "lax" });
  const u = await currentUser().catch(() => null);
  if (u) { await getPrefs(u.id); await db.userPrefs.update({ where: { userId: u.id }, data: { lang } }); }
  done();
  return { ok: true };
}

// ── 1. Ko'rinish (har o'zgarish darhol saqlanadi) ──
const VIEW = {
  theme: THEMES.map((t) => t.v) as string[], mode: ["light", "dark", "auto"], font: FONTS_UI.map((f) => f.v) as string[],
  size: ["s", "m", "l", "xl"], density: ["comfort", "compact"],
};
export async function setPref(key: string, value: string | boolean): Promise<Res> {
  const u = await requireUser();
  await getPrefs(u.id);
  const bools = ["contrast", "motion", "mentor", "remember", "notifReview", "notifOk", "notifBad", "quietOn", "cmdK"];
  if (key in VIEW) {
    if (!(VIEW as Record<string, string[]>)[key].includes(String(value))) return { error: "Noto'g'ri qiymat" };
  } else if (bools.includes(key)) {
    if (typeof value !== "boolean") return { error: "Noto'g'ri qiymat" };
  } else if (key === "quietFrom" || key === "quietTo") {
    if (!TIME.test(String(value))) return { error: "Vaqt HH:MM" };
  } else return { error: "Noma'lum sozlama" };
  await db.userPrefs.update({ where: { userId: u.id }, data: { [key]: value } });
  done();
  return { ok: true };
}
export async function resetView(): Promise<Res> {
  const u = await requireUser();
  await db.userPrefs.update({ where: { userId: u.id }, data: { theme: "greenleaf", mode: "light", font: "worksans", size: "m", density: "comfort", contrast: false, motion: true, mentor: true } });
  done();
  return { ok: true, msg: "Standart ko'rinish tiklandi." };
}

/** Oxirgi ochilgan bo'lim (D49) */
export async function saveLastView(p: string) {
  const u = await requireUser();
  if (!/^\/[a-z0-9/_?=&%-]*$/i.test(p) || p.startsWith("/login")) return;
  await db.userPrefs.upsert({ where: { userId: u.id }, create: { userId: u.id, lastView: p.slice(0, 200) }, update: { lastView: p.slice(0, 200) } });
}

// ── 3. Profil (login/parol YO'Q — D50) ──
export async function saveProfile(fd: FormData): Promise<Res> {
  const u = await requireUser();
  const name = String(fd.get("name") ?? "").trim();
  const title = String(fd.get("title") ?? "").trim().slice(0, 60);
  if (name.length < 2 || name.length > 60) return { error: "Ism 2–60 belgi" };
  await db.user.update({ where: { id: u.id }, data: { name } });
  await getPrefs(u.id);
  const data: { title: string; avatarPath?: string } = { title };
  const f = fd.get("avatar");
  if (f && typeof f === "object" && "size" in f && f.size > 0) {
    if (f.size > 5 * 1024 * 1024 || !/^image\/(png|jpeg|webp)$/.test(f.type)) return { error: "Rasm: PNG/JPG/WebP, 5 MB gacha" };
    const rel = `avatars/u${u.id}-${Date.now().toString(36)}.png`;
    fs.mkdirSync(path.join(MEDIA_DIR, "avatars"), { recursive: true });
    await sharp(Buffer.from(await f.arrayBuffer())).rotate().resize(160, 160, { fit: "cover", position: "attention" }).png().toFile(path.join(MEDIA_DIR, rel));
    data.avatarPath = rel;
  }
  await db.userPrefs.update({ where: { userId: u.id }, data });
  done();
  return { ok: true, msg: "Profil saqlandi." };
}

// ── 4. Ish tartibi ──
export async function saveWork(fd: FormData): Promise<Res> {
  await requireUser();
  const n = (k: string) => Number(fd.get(k));
  const pkg = { posts: n("posts"), reels: n("reels"), stories: n("stories") };
  if (Object.values(pkg).some((x) => !Number.isInteger(x) || x < 0 || x > 60)) return { error: "Paket: 0–60 butun son" };
  const nf = String(fd.get("nightFrom")), nt = String(fd.get("nightTo"));
  if (!TIME.test(nf) || !TIME.test(nt) || nf === nt) return { error: "Kechki navbat soatlari HH:MM, boshlanishi va tugashi har xil" };
  await setSetting("pkg_default", JSON.stringify(pkg));
  await setSetting("night_from", nf);
  await setSetting("night_to", nt);
  done();
  return { ok: true, msg: "Ish tartibi saqlandi." };
}

// ── 5. Tizim (faqat Admin) ──
export async function saveSystem(fd: FormData): Promise<Res> {
  const u = await admin();
  const lim = Number(String(fd.get("runLimit") ?? "0").replace(/\s/g, ""));
  const cost = Number(String(fd.get("aiCost") ?? "0").replace(/\s/g, ""));
  if (!Number.isInteger(lim) || lim < 0 || lim > 100000) return { error: "Chegara: 0–100 000 (0 = cheksiz)" };
  if (!Number.isInteger(cost) || cost < 0 || cost > 10_000_000_000) return { error: "AI xarajati: butun son so'm" };
  await setSetting("run_limit", String(lim));
  await setSetting("ai_subscription_monthly_cost", String(cost));
  await audit(u.login, "settings", null, `run_limit=${lim}, ai_cost=${cost}`);
  done();
  return { ok: true, msg: "Saqlandi." };
}

/** D51: agent modeli — faqat ruxsat etilgan ro'yxatdan, jurnal bilan */
export async function setAgentModel(agent: string, model: string): Promise<Res> {
  const u = await admin();
  if (!(ALLOWED_MODELS as readonly string[]).includes(model)) return { error: "Model faqat ro'yxatdan: sonnet, opus, haiku" };
  const list = await agentModels();
  const a = list.find((x) => x.agent === agent);
  if (!a) return { error: "Noma'lum agent" };
  if (a.model === model) return { ok: true };
  let over: Record<string, string> = {};
  try { over = JSON.parse((await db.appMeta.findUnique({ where: { key: "agent_models" } }))?.value ?? "{}"); } catch { /* */ }
  if (model === a.def) delete over[agent]; else over[agent] = model;
  await setSetting("agent_models", JSON.stringify(over));
  await audit(u.login, "model_change", agent, `${a.model} → ${model}`);
  revalidatePath("/sozlamalar");
  return { ok: true, msg: `${agent}: ${model}. Keyingi ishdan kuchga kiradi.` };
}
export async function resetAgentModels(): Promise<Res> {
  const u = await admin();
  await setSetting("agent_models", "{}");
  await audit(u.login, "model_change", "*", "standartga qaytarildi");
  revalidatePath("/sozlamalar");
  return { ok: true, msg: "Barcha modellar standartga qaytdi." };
}

export async function pingClaude(): Promise<Res> {
  await admin();
  const r = checkClaude({ ping: true }) as { ok: boolean; detail: string; fix?: string };
  await setSetting("claude_ping", JSON.stringify({ ok: r.ok, at: new Date().toISOString(), detail: r.detail }));
  revalidatePath("/sozlamalar");
  return r.ok ? { ok: true, msg: "Claude javob berdi ✅", detail: r.detail } : { error: `Claude javob bermadi. ${r.fix ?? ""}`, detail: r.detail };
}

// D50: login/parol — FAQAT Admin, rate limit, audit (parol logga yozilmaydi)
const hits = new Map<string, number[]>();
export async function setCredentials(userId: number, fd: FormData): Promise<Res> {
  const u = await admin();
  const now = Date.now();
  const h = (hits.get(u.login) ?? []).filter((t) => now - t < 60_000);
  if (h.length >= 5) return { error: "Juda ko'p urinish — 1 daqiqadan keyin qayta urinib ko'ring" };
  hits.set(u.login, [...h, now]);
  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target) return { error: "Foydalanuvchi topilmadi" };
  const login = String(fd.get("login") ?? "").trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,32}$/.test(login)) return { error: "Login: 3–32 belgi (a-z, 0-9, . _ -)" };
  if (login !== target.login && (await db.user.findUnique({ where: { login } }))) return { error: "Bu login band" };
  let pw = String(fd.get("password") ?? "");
  const gen = fd.get("generate") === "on" || pw === "";
  if (gen) pw = crypto.randomBytes(9).toString("base64url");
  else if (pw.length < 10 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return { error: "Parol kamida 10 belgi, harf va raqam bilan" };
  await db.user.update({ where: { id: userId }, data: { login, passwordHash: hashPassword(pw) } });
  if (userId !== u.id) await db.session.deleteMany({ where: { userId } }); // eski sessiyalar chiqariladi
  await audit(u.login, "credentials", target.login, login !== target.login ? `login: ${target.login} → ${login}; parol yangilandi` : "parol yangilandi");
  revalidatePath("/sozlamalar");
  return gen ? { ok: true, password: pw, msg: "Saqlandi." } : { ok: true, msg: "Login va parol saqlandi. Foydalanuvchi qayta kiradi." };
}

export async function revokeSession(sessionId: string): Promise<Res> {
  const u = await admin();
  const s = await db.session.findUnique({ where: { id: sessionId }, include: { user: true } });
  if (!s) return { ok: true };
  await db.session.delete({ where: { id: sessionId } });
  await audit(u.login, "sessions_revoke", s.user.login, "bitta sessiya");
  revalidatePath("/sozlamalar");
  return { ok: true, msg: "Sessiya yopildi." };
}

export async function restoreAction(fd: FormData, confirmWord: string): Promise<Res> {
  const u = await admin();
  if (confirmWord !== "TIKLASH") return { error: "Tasdiqlash uchun TIKLASH deb yozing" };
  const f = fd.get("file");
  if (!f || typeof f !== "object" || !("size" in f) || f.size === 0) return { error: "Zaxira faylini tanlang" };
  if (f.size > 200 * 1024 * 1024) return { error: "Fayl juda katta" };
  const before = await makeBackup(); // avtomatik oldingi nusxa
  const r = await restoreBackup(await f.text());
  if (r.error) return { error: r.error };
  await audit(u.login, "restore", null, `oldingi nusxa: ${before.file}`);
  done();
  return { ok: true, msg: `Tiklandi (${r.rows} yozuv). Oldingi holat saqlandi: ${before.file}` };
}

export async function templateImportAction(fd: FormData): Promise<Res> {
  const u = await admin();
  const f = fd.get("file");
  if (!f || typeof f !== "object" || !("size" in f) || f.size === 0) return { error: "Shablon faylini tanlang" };
  const r = await templateImport(await f.text(), u.id);
  if (r.error) return { error: r.error };
  await audit(u.login, "template_import", null, r.msg ?? "");
  done();
  return { ok: true, msg: r.msg };
}
