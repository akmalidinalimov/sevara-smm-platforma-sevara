"use server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { MAX_FOCUS, MAX_PROJECTS, parseFocus } from "@/lib/projects";

type Res = { ok?: boolean; error?: string; msg?: string };
const WEEK = /^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/;

async function weekRow(projectId: number, week: string) {
  return db.projectWeek.upsert({ where: { projectId_week: { projectId, week } }, create: { projectId, week }, update: {} });
}

export async function addFocus(projectId: number, week: string, text: string): Promise<Res> {
  await requireUser();
  if (!WEEK.test(week)) return { error: "Hafta noto'g'ri" };
  const t = text.trim();
  if (!t || t.length > 80) return { error: "Fokus 1–80 belgi bo'lsin" };
  const w = await weekRow(projectId, week);
  const f = parseFocus(w.focusJson);
  if (f.length >= MAX_FOCUS) return { error: "Haftada ko'pi bilan 3 ta fokus" };
  await db.projectWeek.update({ where: { id: w.id }, data: { focusJson: JSON.stringify([...f, { text: t, done: false }]) } });
  return { ok: true };
}

export async function toggleFocus(projectId: number, week: string, i: number, remove = false): Promise<Res> {
  await requireUser();
  const w = await weekRow(projectId, week);
  const f = parseFocus(w.focusJson);
  if (!f[i]) return { error: "Topilmadi" };
  const next = remove ? f.filter((_, k) => k !== i) : f.map((x, k) => (k === i ? { ...x, done: !x.done } : x));
  await db.projectWeek.update({ where: { id: w.id }, data: { focusJson: JSON.stringify(next) } });
  return { ok: true };
}

export async function setHours(projectId: number, week: string, plan: string, fact: string): Promise<Res> {
  await requireUser();
  if (!WEEK.test(week)) return { error: "Hafta noto'g'ri" };
  const n = (v: string) => (v.trim() === "" ? null : /^\d{1,3}$/.test(v.trim()) && Number(v) <= 168 ? Number(v) : NaN);
  const p = n(plan), f = n(fact);
  if (Number.isNaN(p) || Number.isNaN(f)) return { error: "Soat 0–168 butun son bo'lsin" };
  const w = await weekRow(projectId, week);
  await db.projectWeek.update({ where: { id: w.id }, data: { hoursPlan: p, hoursFact: f } });
  return { ok: true, msg: "Saqlandi." };
}

export async function addProject(name: string, brandIds: number[]): Promise<Res> {
  await requireUser();
  const nm = name.trim();
  if (nm.length < 2 || nm.length > 40) return { error: "Nomi 2–40 belgi bo'lsin" };
  if ((await db.project.count({ where: { archived: false } })) >= MAX_PROJECTS) return { error: "Ko'pi bilan 4 ta loyiha" };
  const ids = [...new Set(brandIds.map(Number))].filter(Boolean);
  await db.project.create({ data: { key: `p-${Date.now().toString(36)}`, name: nm, icon: "📁", kind: "other", brandIds: JSON.stringify(ids), sort: 10 } });
  return { ok: true, msg: "Loyiha qo'shildi." };
}

export async function archiveProject(id: number): Promise<Res> {
  await requireUser();
  const p = await db.project.findUniqueOrThrow({ where: { id } });
  if (p.kind !== "other") return { error: "Asosiy loyihani o'chirib bo'lmaydi" };
  await db.project.update({ where: { id }, data: { archived: true } });
  return { ok: true };
}
