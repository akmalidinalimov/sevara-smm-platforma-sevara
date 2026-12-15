"use server";
import fs from "node:fs";
import path from "node:path";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { MEDIA_DIR, RUNS_DIR } from "@/lib/agent/paths";
import { saveKnowledge, startBrandAnalyst } from "@/lib/agent/chain";
import { getSys } from "@/lib/settings";
import { money, monogramOf, parseKit, uniqueSlug, validateKit } from "@/lib/brands";

type Res = { ok?: boolean; error?: string; msg?: string };

function settingsFrom(fd: FormData): { data?: Record<string, unknown>; error?: string } {
  const name = String(fd.get("name") ?? "").trim();
  const description = String(fd.get("description") ?? "").trim();
  const contentLang = String(fd.get("contentLang") ?? "uz");
  const fee = money(fd.get("contractFee"));
  if (name.length < 2 || name.length > 60) return { error: "Nomi 2–60 belgi bo'lishi kerak" };
  if (description.length > 300) return { error: "Qisqa tavsif 300 belgidan oshmasin" };
  if (!["uz", "ru", "uz+ru"].includes(contentLang)) return { error: "Kontent tili noto'g'ri" };
  if (fee === null) return { error: "Shartnoma narxi: butun son, 0 yoki undan katta" };
  const contractCurrency = String(fd.get("contractCurrency") ?? "UZS") === "USD" ? "USD" : "UZS";
  const data: Record<string, unknown> = { name, description, contentLang, contractFee: fee, contractCurrency };
  if (fd.has("type")) {
    const type = String(fd.get("type"));
    const paymentDay = Number(fd.get("paymentDay"));
    if (!["client", "internal"].includes(type)) return { error: "Brend turi noto'g'ri" };
    if (!Number.isInteger(paymentDay) || paymentDay < 1 || paymentDay > 28) return { error: "To'lov kuni 1–28" };
    data.type = type;
    data.paymentDay = paymentDay;
    data.reelsProd = String(fd.get("reelsProd")) === "filmed" ? "filmed" : "motion";
    data.clientApproval = fd.get("clientApproval") === "on";
    data.team = JSON.stringify(String(fd.get("team") ?? "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 30));
  }
  return { data };
}

/** S2 "Yangi brend" → T5, S3 ochiladi (F5) */
export async function createBrand(_: unknown, fd: FormData): Promise<Res> {
  await requireUser();
  const { data, error } = settingsFrom(fd);
  if (error || !data) return { error };
  const slug = await uniqueSlug(String(data.name));
  const kit = parseKit("{}", String(data.name));
  const { pkg } = await getSys();
  await db.brand.create({ data: { ...(data as { name: string }), slug, pkgPosts: pkg.posts, pkgReels: pkg.reels, pkgStories: pkg.stories, kitJson: JSON.stringify({ ...kit, monogram: monogramOf(String(data.name)) }) } });
  redirect(`/brendlar/${slug}?tab=files&new=1`);
}

export async function updateBrand(id: number, _: unknown, fd: FormData): Promise<Res> {
  await requireUser();
  const { data, error } = settingsFrom(fd);
  if (error || !data) return { error };
  const b = await db.brand.update({ where: { id }, data });
  revalidatePath(`/brendlar/${b.slug}`);
  return { ok: true, msg: "Saqlandi." };
}

export async function setBrandStatus(id: number, status: "active" | "archived") {
  await requireUser();
  const b = await db.brand.update({ where: { id }, data: { status } });
  if (status === "archived") {
    // T6: agentlar to'xtaydi — navbatdagi ishlar bekor
    await db.agentRun.updateMany({ where: { brandId: id, status: "queued" }, data: { status: "failed", stage: "to'xtatildi", errorMessage: "Brend arxivlandi" } });
  }
  revalidatePath("/brendlar");
  revalidatePath(`/brendlar/${b.slug}`);
}

/** T7: faqat admin, nomni yozib tasdiqlash; DB + fayllar o'chadi */
export async function deleteBrand(id: number, confirmName: string): Promise<Res> {
  const u = await requireUser();
  if (u.role !== "admin") return { error: "Faqat admin o'chira oladi" };
  const b = await db.brand.findUnique({ where: { id } });
  if (!b) return { error: "Brend topilmadi" };
  if (confirmName.trim() !== b.name) return { error: "Brend nomi mos kelmadi" };
  if (await db.agentRun.count({ where: { brandId: id, status: "running" } })) return { error: "Agent hozir ishlayapti — tugashini kuting" };
  await db.brand.delete({ where: { id } });
  const media = path.join(MEDIA_DIR, b.slug);
  if (b.slug && fs.existsSync(media)) fs.rmSync(media, { recursive: true, force: true });
  for (const d of fs.existsSync(RUNS_DIR) ? fs.readdirSync(RUNS_DIR) : []) {
    if (d.startsWith(`brand-${id}-`)) fs.rmSync(path.join(RUNS_DIR, d), { recursive: true, force: true });
  }
  redirect("/brendlar");
}

export async function saveInstruction(id: number, text: string): Promise<Res> {
  await requireUser();
  if (text.length > 20000) return { error: "Matn juda uzun (20 000 belgigacha)" };
  await db.brand.update({ where: { id }, data: { instructionMd: text } });
  return { ok: true, msg: "Saqlandi." };
}

export async function saveKnowledgeAction(id: number, text: string): Promise<Res> {
  await requireUser();
  if (text.length > 200000) return { error: "Matn juda uzun" };
  await saveKnowledge(id, text, "manual");
  return { ok: true, msg: "Saqlandi." };
}

export async function restoreKnowledge(histId: number): Promise<Res> {
  await requireUser();
  const h = await db.knowledgeHistory.findUnique({ where: { id: histId } });
  if (!h) return { error: "Nusxa topilmadi" };
  await saveKnowledge(h.brandId, h.contentMd, "manual");
  return { ok: true, msg: "Saqlandi." };
}

export async function saveKit(id: number, kitInput: Record<string, unknown>, pkg: { posts: number; reels: number; stories: number }): Promise<Res> {
  await requireUser();
  const b = await db.brand.findUniqueOrThrow({ where: { id } });
  const { kit, error } = validateKit(kitInput, parseKit(b.kitJson, b.name));
  if (error || !kit) return { error };
  for (const v of [pkg.posts, pkg.reels, pkg.stories]) {
    if (!Number.isInteger(v) || v < 0 || v > 60) return { error: "Oylik paket: butun son 0–60" };
  }
  await db.brand.update({ where: { id }, data: { kitJson: JSON.stringify(kit), pkgPosts: pkg.posts, pkgReels: pkg.reels, pkgStories: pkg.stories } });
  return { ok: true, msg: "Saqlandi." };
}

export async function deleteSourceFile(fileId: number): Promise<Res> {
  await requireUser();
  const f = await db.sourceFile.findUnique({ where: { id: fileId } });
  if (!f) return { ok: true };
  await db.sourceFile.delete({ where: { id: fileId } });
  const abs = path.join(MEDIA_DIR, f.path);
  if (abs.startsWith(MEDIA_DIR) && fs.existsSync(abs)) fs.rmSync(abs);
  return { ok: true };
}

/** "Bilim bazasini yaratish": fayl yo'q → T40 */
export async function runAnalyst(brandId: number): Promise<Res> {
  await requireUser();
  const b = await db.brand.findUniqueOrThrow({ where: { id: brandId } });
  if (b.status === "archived") return { error: "Brend arxivda — avval arxivdan chiqaring" };
  if ((await db.sourceFile.count({ where: { brandId } })) === 0) return { error: "Fayllar yo'q — avval kamida bitta fayl yuklang." };
  await startBrandAnalyst(brandId);
  return { ok: true, msg: "Brend tahlilchi ishga tushdi. Natija tayyor bo'lganda shu yerda ko'rinadi." };
}
