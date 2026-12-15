"use server";
import fs from "node:fs";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { MEDIA_DIR } from "@/lib/agent/paths";
import { startChain, startStyleAnalysis, isMontage } from "@/lib/agent/chain";
import { takeUpload } from "@/lib/media/uploads";

type R = { ok?: boolean; error?: string; id?: number };

/** F53: namuna qo'shish — MP4 (token) yoki havola */
export async function createStyleRef(input: { brandId: number; name: string; section: string; token?: string; url?: string }): Promise<R> {
  await requireUser();
  const brand = await db.brand.findUnique({ where: { id: Number(input.brandId) } });
  if (!brand) return { error: "Brendni tanlang" };
  const name = String(input.name ?? "").trim().slice(0, 80);
  if (name.length < 2) return { error: "Namunaga nom bering (masalan: «Mijoz yoqtirgan reels»)" };
  const url = String(input.url ?? "").trim();
  if (!input.token && !url) return { error: "Videoni yuklang yoki havolani qo'ying" };
  if (url && !/^https?:\/\/\S+$/i.test(url)) return { error: "Havola noto'g'ri" };
  const ref = await db.styleRef.create({
    data: { brandId: brand.id, name, section: input.section === "expert" ? "expert" : "style", sourceUrl: url || null, status: "processing" },
  });
  try {
    if (input.token) {
      const rel = takeUpload(input.token, "video", `${brand.slug}/styles/${ref.id}/namuna`);
      await db.styleRef.update({ where: { id: ref.id }, data: { videoPath: rel } });
    }
  } catch (e) {
    await db.styleRef.delete({ where: { id: ref.id } });
    return { error: e instanceof Error ? e.message : String(e) };
  }
  await startStyleAnalysis(ref.id);
  revalidatePath("/montaj");
  return { ok: true, id: ref.id };
}

/** Havola yuklanmagan namunaga keyin MP4 qo'shish yoki qayta tahlil */
export async function retryStyleRef(id: number, token?: string): Promise<R> {
  await requireUser();
  const ref = await db.styleRef.findUnique({ where: { id }, include: { brand: true } });
  if (!ref) return { error: "Namuna topilmadi" };
  if (token) {
    try {
      const rel = takeUpload(token, "video", `${ref.brand.slug}/styles/${ref.id}/namuna-${Date.now().toString(36)}`);
      await db.styleRef.update({ where: { id }, data: { videoPath: rel } });
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
  } else if (!ref.videoPath && ref.status === "needs_upload") return { error: "Videoni MP4 qilib yuklang" };
  await startStyleAnalysis(id);
  revalidatePath("/montaj");
  return { ok: true };
}

export async function deleteStyleRef(id: number): Promise<R> {
  await requireUser();
  const ref = await db.styleRef.findUnique({ where: { id }, include: { brand: true } });
  if (!ref) return { ok: true };
  await db.styleRef.delete({ where: { id } });
  fs.rmSync(path.join(MEDIA_DIR, ref.brand.slug, "styles", String(id)), { recursive: true, force: true });
  revalidatePath("/montaj");
  return { ok: true };
}

/** F54: yangi montaj → transkript → reja (tasdiq kutadi) */
export async function createMontage(input: {
  brandId: number;
  section: string;
  title: string;
  instruction: string;
  token: string;
  styleRefId?: number | null;
  musicToken?: string | null;
  maxDuration?: number | null;
}): Promise<R> {
  await requireUser();
  const brand = await db.brand.findUnique({ where: { id: Number(input.brandId) } });
  if (!brand) return { error: "Brendni tanlang" };
  const section = input.section === "expert" ? "expert" : "montage";
  const title = String(input.title ?? "").trim().slice(0, 80);
  if (title.length < 3) return { error: "Videoga nom yozing (3+ belgi)" };
  if (!input.token) return { error: "O'z videongizni yuklang" };
  const styleRefId: number | null = Number(input.styleRefId) || null;
  if (styleRefId) {
    const ref = await db.styleRef.findUnique({ where: { id: styleRefId } });
    if (!ref || ref.brandId !== brand.id) return { error: "Uslub boshqa brendga tegishli" };
    if (ref.status !== "ready") return { error: "Uslub kartasi hali tayyor emas" };
  } else if (section === "montage") return { error: "Uslubni tanlang (yoki avval namuna qo'shing)" };
  const maxD = Number(input.maxDuration) || null;
  if (maxD !== null && (maxD < 10 || maxD > 180)) return { error: "Davomiylik 10–180 soniya" };
  const item = await db.contentItem.create({
    data: {
      brandId: brand.id, format: "reels", production: section, title, ideaText: String(input.instruction ?? "").trim().slice(0, 2000) || title,
      status: "idea", durationS: maxD, styleRefId, source: "agency",
    },
  });
  try {
    const raw = takeUpload(input.token, "video", `${brand.slug}/${item.id}/raw`);
    const music = input.musicToken ? takeUpload(input.musicToken, "audio", `${brand.slug}/${item.id}/music`) : null;
    await db.contentItem.update({ where: { id: item.id }, data: { rawVideo: raw, musicPath: music } });
  } catch (e) {
    await db.contentItem.delete({ where: { id: item.id } });
    return { error: e instanceof Error ? e.message : String(e) };
  }
  await startChain(item.id);
  revalidatePath("/montaj");
  return { ok: true, id: item.id };
}

/** F54: reja tasdig'idan oldin subtitr matnini qo'lda tuzatish → yangi versiya */
export async function updatePlanCaptions(itemId: number, captions: { i: number; text: string }[]): Promise<R> {
  const u = await requireUser();
  const item = await db.contentItem.findUnique({ where: { id: itemId } });
  if (!item || !isMontage(item.production)) return { error: "Montaj topilmadi" };
  if (item.chainState === "running") return { error: "Agent ishlayapti — tugashini kuting" };
  const cur = await db.contentVersion.findFirst({ where: { itemId, kind: "script", isCurrent: true }, orderBy: { id: "desc" } });
  if (!cur) return { error: "Reja yo'q" };
  const plan = JSON.parse(cur.payloadJson);
  let n = 0;
  for (const c of captions) {
    const t = String(c.text ?? "").trim().slice(0, 300);
    if (plan.captions?.[c.i] && t && t !== plan.captions[c.i].text) {
      plan.captions[c.i].text = t;
      n++;
    }
  }
  if (!n) return { ok: true };
  await db.$transaction([
    db.contentVersion.updateMany({ where: { itemId, kind: "script" }, data: { isCurrent: false } }),
    db.contentVersion.create({ data: { itemId, kind: "script", payloadJson: JSON.stringify(plan), createdBy: "manual" } }),
  ]);
  await db.chatMessage.create({ data: { itemId, kind: "script", role: "user", text: `${u.name ?? "Rahbar"}: ${n} ta subtitr qo'lda tuzatildi` } });
  return { ok: true };
}
