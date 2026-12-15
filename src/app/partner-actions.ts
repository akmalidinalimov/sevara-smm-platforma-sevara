"use server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { startChain, startPartnerKit } from "@/lib/agent/chain";
import { STAGES, SOURCES, OBJECTIONS } from "@/lib/partners";

type Res = { ok?: boolean; error?: string; msg?: string; id?: number };
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export async function saveLead(input: { id?: number; brandId: number; name: string; contact: string; source: string; itemId?: number | null; nextStep: string; nextDate: string; note: string }): Promise<Res> {
  await requireUser();
  const b = await db.brand.findUniqueOrThrow({ where: { id: input.brandId } });
  if (!b.partnersEnabled) return { error: "Bu brendda Hamkorlar yoqilmagan" };
  const name = input.name.trim();
  if (name.length < 2 || name.length > 60) return { error: "Ism 2–60 belgi bo'lsin" };
  if (input.contact.trim().length > 60) return { error: "Aloqa 60 belgidan oshmasin" };
  if (!SOURCES.some(([k]) => k === input.source)) return { error: "Manbani tanlang" };
  if (input.nextStep.length > 120) return { error: "Keyingi qadam 120 belgidan oshmasin" };
  if (input.nextDate && !DAY.test(input.nextDate)) return { error: "Sana noto'g'ri" };
  if (input.note.length > 500) return { error: "Izoh 500 belgidan oshmasin" };
  let itemId: number | null = null;
  if (input.itemId) {
    const it = await db.contentItem.findFirst({ where: { id: input.itemId, brandId: b.id } });
    if (!it) return { error: "Kontent topilmadi" };
    itemId = it.id;
  }
  const data = { brandId: b.id, name, contact: input.contact.trim(), source: input.source, itemId, nextStep: input.nextStep.trim(), nextDate: input.nextDate || null, note: input.note.trim() };
  const l = input.id ? await db.partnerLead.update({ where: { id: input.id }, data }) : await db.partnerLead.create({ data });
  return { ok: true, id: l.id, msg: "Saqlandi." };
}

export async function moveLead(id: number, stage: string, objection?: string | null): Promise<Res> {
  await requireUser();
  if (!(STAGES as readonly string[]).includes(stage)) return { error: "Bosqich noto'g'ri" };
  if (objection && !OBJECTIONS.some(([k]) => k === objection)) return { error: "E'tiroz noto'g'ri" };
  const l = await db.partnerLead.findUniqueOrThrow({ where: { id } });
  if (l.stage === stage && objection === undefined) return { ok: true };
  await db.partnerLead.update({
    where: { id },
    data: { stage, ...(l.stage !== stage ? { stageAt: new Date() } : {}), ...(objection !== undefined ? { objection: objection || null } : {}) },
  });
  return { ok: true };
}

export async function deleteLead(id: number): Promise<Res> {
  await requireUser();
  await db.partnerLead.delete({ where: { id } });
  return { ok: true };
}

export async function runPartnerKit(brandId: number, note: string): Promise<Res> {
  await requireUser();
  const b = await db.brand.findUniqueOrThrow({ where: { id: brandId } });
  if (!b.partnersEnabled) return { error: "Bu brendda Hamkorlar yoqilmagan" };
  if (b.knowledgeMd.trim().split("\n").length < 5) return { error: "Avval bilim bazasini to'ldiring — agent shundan foydalanadi" };
  const id = await startPartnerKit(brandId, note.slice(0, 500));
  return { ok: true, id, msg: "Hamkor to'plami tayyorlanmoqda." };
}

type Kit = { offer_posts?: { format: string; hook: string; angle: string; rubric: string }[]; presentation?: { title: string; slides: { title: string; points: string[] }[] }; ideas_added?: boolean; carousel_id?: number };

export async function kitPostsToIdeas(kitId: number): Promise<Res> {
  await requireUser();
  const k = await db.partnerKit.findUniqueOrThrow({ where: { id: kitId } });
  const r = JSON.parse(k.resultJson) as Kit;
  if (r.ideas_added) return { error: "Bu postlar allaqachon qo'shilgan" };
  const posts = (r.offer_posts ?? []).slice(0, 3);
  await db.$transaction([
    ...posts.map((p) => db.contentItem.create({
      data: { brandId: k.brandId, format: ["carousel", "reels", "post"].includes(p.format) ? p.format : "post", title: p.hook.slice(0, 120), hook: p.hook, ideaText: `Hamkor taklifi (organik). ${p.angle}`, source: "agency", status: "idea", rubric: p.rubric || "offer", durationS: p.format === "reels" ? 30 : null },
    })),
    db.partnerKit.update({ where: { id: k.id }, data: { resultJson: JSON.stringify({ ...r, ideas_added: true }) } }),
  ]);
  return { ok: true, msg: `${posts.length} ta g'oya Content Lab'ga qo'shildi.` };
}

export async function kitDeckToCarousel(kitId: number): Promise<Res> {
  await requireUser();
  const k = await db.partnerKit.findUniqueOrThrow({ where: { id: kitId } });
  const r = JSON.parse(k.resultJson) as Kit;
  if (r.carousel_id) return { ok: true, id: r.carousel_id, msg: "Karusel allaqachon yaratilgan." };
  const p = r.presentation;
  if (!p?.slides?.length) return { error: "Taqdimot rejasi yo'q" };
  const it = await db.contentItem.create({
    data: {
      brandId: k.brandId, format: "carousel", title: p.title.slice(0, 120), hook: p.slides[0].title,
      ideaText: `Hamkorlar uchun taqdimot (8 slayd, organik, daromad va'dasisiz).\n${p.slides.map((s, i) => `${i + 1}. ${s.title}: ${s.points.join("; ")}`).join("\n")}`,
      source: "agency", status: "idea", rubric: "offer", slides: Math.min(10, p.slides.length),
    },
  });
  await db.partnerKit.update({ where: { id: k.id }, data: { resultJson: JSON.stringify({ ...r, carousel_id: it.id }) } });
  await startChain(it.id);
  return { ok: true, id: it.id, msg: "Taqdimot karuseli yaratilmoqda." };
}
