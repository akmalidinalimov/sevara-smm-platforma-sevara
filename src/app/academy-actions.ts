"use server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { startLessonWriter } from "@/lib/agent/chain";
import { MEMBER_STAGES, parseDone } from "@/lib/academy";

type Res = { ok?: boolean; error?: string; msg?: string; id?: number };
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export async function saveLesson(id: number, input: { title: string; bodyMd: string; task: string; minutes: number }): Promise<Res> {
  await requireUser();
  const title = input.title.trim();
  if (title.length < 2 || title.length > 100) return { error: "Sarlavha 2–100 belgi bo'lsin" };
  if (input.bodyMd.length > 6000) return { error: "Matn 6000 belgidan oshmasin" };
  if (input.task.length > 300) return { error: "Vazifa 300 belgidan oshmasin" };
  if (!Number.isInteger(input.minutes) || input.minutes < 3 || input.minutes > 60) return { error: "Daqiqa 3–60 butun son bo'lsin" };
  await db.lesson.update({ where: { id }, data: { title, bodyMd: input.bodyMd, task: input.task.trim(), minutes: input.minutes } });
  return { ok: true, msg: "Saqlandi." };
}

export async function setLessonStatus(id: number, status: "draft" | "ready"): Promise<Res> {
  await requireUser();
  const l = await db.lesson.findUniqueOrThrow({ where: { id } });
  if (status === "ready" && l.bodyMd.trim().length < 100) return { error: "Avval dars matnini yozing (kamida 100 belgi)" };
  await db.lesson.update({ where: { id }, data: { status } });
  return { ok: true, msg: status === "ready" ? "Dars tayyor — jamoaga ochiq." : "Qoralamaga qaytarildi." };
}

export async function runLessonWriter(id: number): Promise<Res> {
  await requireUser();
  const sev = await db.brand.findFirst({ where: { slug: "sevara-shuhratbekovna" } }) ?? await db.brand.findFirst({ where: { type: "internal" }, orderBy: { id: "asc" } });
  if (!sev) return { error: "Rahbar brendi topilmadi" };
  if (sev.knowledgeMd.trim().split("\n").length < 5) return { error: "Avval bilim bazasini to'ldiring — agent shundan foydalanadi" };
  const l = await db.lesson.findUniqueOrThrow({ where: { id } });
  if (l.status === "ready") return { error: "Tayyor darsni qayta yozish uchun avval qoralamaga qaytaring" };
  const rid = await startLessonWriter(sev.id, id);
  return { ok: true, id: rid, msg: "Dars matni yozilmoqda." };
}

export async function addMember(input: { name: string; startDate: string; stage: string }): Promise<Res> {
  await requireUser();
  const name = input.name.trim();
  if (name.length < 2 || name.length > 60) return { error: "Ism 2–60 belgi bo'lsin" };
  if (!DAY.test(input.startDate)) return { error: "Boshlagan sanani tanlang" };
  if (!MEMBER_STAGES.some(([k]) => k === input.stage)) return { error: "Bosqich noto'g'ri" };
  const m = await db.teamMember.create({ data: { name, startDate: input.startDate, stage: input.stage } });
  return { ok: true, id: m.id, msg: "A'zo qo'shildi." };
}

export async function setMemberStage(id: number, stage: string): Promise<Res> {
  await requireUser();
  if (!MEMBER_STAGES.some(([k]) => k === stage)) return { error: "Bosqich noto'g'ri" };
  await db.teamMember.update({ where: { id }, data: { stage } });
  return { ok: true };
}

export async function toggleDone(memberId: number, lessonId: number): Promise<Res> {
  await requireUser();
  const [m, l] = await Promise.all([db.teamMember.findUniqueOrThrow({ where: { id: memberId } }), db.lesson.findUniqueOrThrow({ where: { id: lessonId } })]);
  if (l.status !== "ready") return { error: "Faqat tayyor darsni belgilash mumkin" };
  const d = parseDone(m.doneJson);
  const next = d.includes(lessonId) ? d.filter((x) => x !== lessonId) : [...d, lessonId];
  await db.teamMember.update({ where: { id: memberId }, data: { doneJson: JSON.stringify(next), ...(m.stage === "new" && next.length ? { stage: "learning" } : {}) } });
  return { ok: true };
}

export async function deleteMember(id: number): Promise<Res> {
  await requireUser();
  await db.teamMember.delete({ where: { id } });
  return { ok: true, msg: "O'chirildi." };
}
