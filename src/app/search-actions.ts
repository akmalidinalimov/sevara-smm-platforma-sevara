"use server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { FORMAT, STATUS } from "@/lib/labels";

/** F50: server qidiruvi — kontent sarlavhasi va brend nomi, jami 12 ta */
export async function searchAll(q: string) {
  await requireUser();
  const s = q.trim().slice(0, 80);
  if (s.length < 2) return [];
  const [brands, items] = await Promise.all([
    db.brand.findMany({ where: { name: { contains: s } }, take: 4, select: { name: true, slug: true, status: true } }),
    db.contentItem.findMany({ where: { title: { contains: s } }, take: 12, orderBy: { updatedAt: "desc" }, select: { id: true, title: true, format: true, status: true, brand: { select: { name: true } } } }),
  ]);
  return [
    ...brands.map((b) => ({ kind: "brand", label: `🏷 ${b.name}`, hint: b.status === "archived" ? "brend · arxiv" : "brend", href: `/brendlar/${b.slug}` })),
    ...items.map((i) => ({ kind: "item", label: i.title, hint: `${i.brand.name} · ${FORMAT[i.format] ?? i.format} · ${STATUS[i.status] ?? i.status}`, href: `/kontent/${i.id}` })),
  ].slice(0, 12);
}
