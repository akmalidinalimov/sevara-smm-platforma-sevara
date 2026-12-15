"use server";
import { redirect } from "next/navigation";
import { homePath } from "@/lib/ui-flags";
import { db } from "@/lib/db";
import { createSession, destroySession, requireUser, verifyPassword } from "@/lib/auth";
import { approveScript, startChain, startChatEdit, startProductCurator, supportedFormat } from "@/lib/agent/chain";

export async function login(_: unknown, fd: FormData) {
  const login = String(fd.get("login") ?? "").trim().toLowerCase();
  const pw = String(fd.get("password") ?? "");
  const u = await db.user.findUnique({ where: { login } });
  if (!u || u.status !== "active" || !verifyPassword(pw, u.passwordHash)) return { error: "Login yoki parol noto'g'ri" };
  await createSession(u.id);
  const pr = await db.userPrefs.findUnique({ where: { userId: u.id } });
  redirect(pr?.remember && pr.lastView && pr.lastView.startsWith("/") && !pr.lastView.startsWith("/login") ? pr.lastView : homePath());
}

export async function logout() {
  await destroySession();
  redirect("/login");
}

export async function createContent(_: unknown, fd: FormData) {
  await requireUser();
  const brandId = Number(fd.get("brandId"));
  const format = String(fd.get("format") ?? "carousel");
  const topic = String(fd.get("topic") ?? "").trim();
  const slides = Number(fd.get("slides") || 0) || null;
  const productId = Number(fd.get("productId") || 0) || null;
  if (!brandId) return { error: "Brendni tanlang" };
  if (topic.length < 3 || topic.length > 2000) return { error: "Mavzuni yozing (3–2000 belgi)" };
  if (!supportedFormat(format)) return { error: "Bu format hozircha tayyor emas" };
  if (format !== "stories" && slides !== null && (slides < 3 || slides > 10)) return { error: "Slaydlar soni 3–10" };
  if (format === "stories" && slides !== null && (slides < 1 || slides > 6)) return { error: "Kadrlar soni 1–6" };
  let production: string | null = null;
  let durationS: number | null = null;
  if (format === "reels") {
    production = String(fd.get("production") ?? "motion") === "filmed" ? "filmed" : "motion";
    durationS = Number(fd.get("durationS") || 30);
    if (durationS < 15 || durationS > 90) return { error: "Davomiylik 15–90 soniya" };
  }
  const item = await db.contentItem.create({
    data: {
      brandId, format, title: topic.slice(0, 80), ideaText: topic,
      slides: format === "reels" ? null : slides, productId, status: "idea", production, durationS,
    },
  });
  await startChain(item.id);
  return { ok: true, itemId: item.id };
}

export async function retryContent(itemId: number) {
  await requireUser();
  const item = await db.contentItem.findUniqueOrThrow({ where: { id: itemId } });
  if (item.chainState === "running") return;
  await startChain(item.id);
}

export async function approveScriptAction(itemId: number) {
  await requireUser();
  await approveScript(itemId);
}

export async function chatEditAction(itemId: number, kind: string, message: string) {
  await requireUser();
  const text = message.trim();
  if (text.length < 2 || text.length > 2000) return { error: "Izoh yozing (2–2000 belgi)" };
  if (!["slides", "script", "video", "caption"].includes(kind)) return { error: "Noto'g'ri bo'lim" };
  const item = await db.contentItem.findUniqueOrThrow({ where: { id: itemId } });
  if (item.chainState === "running") return { error: "Agent hozir ishlayapti — tugashini kuting" };
  await startChatEdit(itemId, kind, text);
  return { ok: true };
}

/** Versiyaga qaytish (F27): tanlangan versiya joriy bo'ladi; tasdiqdagi kontent qoralamaga qaytadi (R11) */
export async function revertVersion(versionId: number) {
  await requireUser();
  const v = await db.contentVersion.findUniqueOrThrow({ where: { id: versionId } });
  await db.$transaction([
    db.contentVersion.updateMany({ where: { itemId: v.itemId, kind: v.kind }, data: { isCurrent: false } }),
    db.contentVersion.update({ where: { id: v.id }, data: { isCurrent: true } }),
  ]);
  const item = await db.contentItem.findUniqueOrThrow({ where: { id: v.itemId } });
  if (["in_review", "client_review", "approved"].includes(item.status))
    await db.contentItem.update({ where: { id: item.id }, data: { status: "draft" } });
}

// ---------------- Mahsulot banki (F52) ----------------

/** Egasining javobi (needs_info savoliga) yoki ma'lumotni yangilash → kurator qayta ishlaydi */
export async function updateProduct(productId: number, data: { name?: string; category?: string; ownerText?: string; pageUrl?: string; answer?: string }) {
  await requireUser();
  const name = (data.name ?? "").trim().slice(0, 120);
  const pageUrl = (data.pageUrl ?? "").trim().slice(0, 500);
  if (pageUrl && !/^https?:\/\//i.test(pageUrl)) return { error: "Sahifa havolasi http(s):// bilan boshlansin" };
  const p = await db.product.findUniqueOrThrow({ where: { id: productId } });
  await db.product.update({
    where: { id: productId },
    data: {
      ...(name ? { name, nameSource: "owner" } : {}),
      ...(data.category !== undefined ? { category: data.category.trim().slice(0, 80) } : {}),
      ...(data.ownerText !== undefined ? { ownerText: data.ownerText.trim().slice(0, 2000) } : {}),
      ...(pageUrl || data.pageUrl === "" ? { pageUrl } : {}),
    },
  });
  const answer = (data.answer ?? "").trim();
  await startProductCurator(productId, answer ? `Egasi javobi (savol: ${p.question ?? "-"}): ${answer}` : undefined);
  return { ok: true };
}

export async function deleteProduct(productId: number) {
  await requireUser();
  await db.product.delete({ where: { id: productId } });
}

/** Kartadan "Reklama karusel" / "Reklama reels" → item.product_id bilan zanjir */
export async function createProductAd(productId: number, format: "carousel" | "reels") {
  await requireUser();
  const p = await db.product.findUniqueOrThrow({ where: { id: productId } });
  if (p.status !== "ready") return { error: "Avval mahsulot kartasi tayyor bo'lsin" };
  const d = JSON.parse(p.dataJson || "{}");
  const angle = (d.ad_angles ?? [])[0] as string | undefined;
  const item = await db.contentItem.create({
    data: {
      brandId: p.brandId,
      format,
      title: `${p.name} — reklama`.slice(0, 80),
      ideaText: `Mahsulot reklamasi: ${p.name}. Faktlar faqat mahsulot kartasidan (products.json, id ${p.code}); muqova/hero kadrda tozalangan mahsulot rasmi.${angle ? " G'oya: " + angle : ""}`,
      productId: p.id,
      status: "idea",
      production: format === "reels" ? "motion" : null,
      durationS: format === "reels" ? 30 : null,
    },
  });
  await startChain(item.id);
  return { ok: true, itemId: item.id };
}
