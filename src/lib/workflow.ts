import { pushNotification } from "@/lib/notify";
import crypto from "node:crypto";
import { db } from "@/lib/db";
import { policyHits } from "@/lib/m11";

/** R11 holat o'tishlari (v1.4). Boshqa o'tishlar yo'q. */
export const TRANS: Record<string, string[]> = {
  idea: ["draft"],
  draft: ["in_review"],
  changes_requested: ["in_review"],
  in_review: ["client_review", "approved", "changes_requested"],
  client_review: ["approved", "changes_requested"],
  approved: ["published", "draft"],
  published: [],
};

/** D32 "tayyor kontent": format natijasi bor (slaydlar / ssenariy) */
export async function hasMainResult(itemId: number, format: string) {
  const kind = format === "reels" ? "script" : "slides";
  return (await db.contentVersion.count({ where: { itemId, kind, isCurrent: true } })) > 0;
}

type Actor = { userId?: number | null; name: string; source?: "user" | "client_link" | "system" };

export async function transition(itemId: number, to: string, actor: Actor, opts: { comment?: string; skipClient?: boolean; url?: string } = {}) {
  const it = await db.contentItem.findUniqueOrThrow({ where: { id: itemId }, include: { brand: true } });
  const from = it.status;
  if (!(TRANS[from] ?? []).includes(to)) throw new Error(`Bu o'tish mumkin emas: ${from} → ${to}`);
  if (it.chainState === "running") throw new Error("Agent hozir ishlayapti — tugashini kuting");
  if (to === "changes_requested" && !opts.comment?.trim()) throw new Error("Bu maydon majburiy.");
  if (opts.comment && opts.comment.length > 1000) throw new Error("Izoh 1000 belgidan oshmasin");
  if (to === "in_review" && !(await hasMainResult(itemId, it.format))) throw new Error("Avval kontent yaratilishi kerak");
  if (to === "client_review" && !it.brand.clientApproval) throw new Error("Bu brendda mijoz tasdig'i o'chiq");
  if (from === "in_review" && to === "approved" && it.brand.clientApproval && !opts.skipClient) throw new Error("Bu brendda avval mijoz tasdig'i kerak");
  if (to === "published" && opts.url && !/^https:\/\//.test(opts.url)) throw new Error("Noto'g'ri format.");
  if (to === "client_review" || to === "approved") {
    const hits = await itemPolicyHits(itemId);
    if (hits.length) throw new Error(`Reklama siyosati (D64): ${hits.map((h) => `"${h.quote}" — ${h.why}`).join("; ")}. Matnni tahrirlang.`);
  }

  const data: Record<string, unknown> = { status: to };
  if (to === "published") { data.publishedAt = new Date(); data.publishedUrl = opts.url || null; }
  await db.$transaction([
    db.contentItem.update({ where: { id: itemId }, data }),
    db.statusChange.create({
      data: { itemId, from, to, userId: actor.userId ?? null, actorName: actor.name, source: actor.source ?? "user", note: opts.comment?.trim() || null },
    }),
    ...(opts.comment?.trim()
      ? [db.comment.create({ data: { itemId, userId: actor.userId ?? null, authorName: actor.name, source: actor.source === "client_link" ? "client" : "internal", text: opts.comment.trim() } })]
      : []),
  ]);
  return { from, to };
}

export function newToken() {
  return crypto.randomBytes(24).toString("base64url"); // 32 belgi
}

/** /p/{token}: amal qiladimi */
export async function linkByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{32,64}$/.test(token)) return null;
  const l = await db.clientLink.findUnique({ where: { token }, include: { brand: true } });
  if (!l || l.revokedAt || l.expiresAt < new Date() || l.brand.status !== "active") return null;
  return l;
}

// Rate limit: 30 so'rov / daqiqa / token (F37)
const g = globalThis as unknown as { __rl?: Map<string, number[]> };
const RL = (g.__rl ??= new Map());
export function rateOk(token: string) {
  const now = Date.now();
  const arr = (RL.get(token) ?? []).filter((t: number) => now - t < 60_000);
  arr.push(now);
  RL.set(token, arr);
  return arr.length <= 30;
}

export async function notifyAll(brandId: number, itemId: number | null, kind: string, text: string, link: string) {
  await pushNotification({ brandId, itemId, kind, text, link });
}

/** D64: joriy versiyalarda taqiqlangan iboralar (reklamada hammasi, organikda daromad va'dasi) */
export async function itemPolicyHits(itemId: number) {
  const it = await db.contentItem.findUniqueOrThrow({ where: { id: itemId } });
  const vs = await db.contentVersion.findMany({ where: { itemId, isCurrent: true, kind: { in: ["slides", "script", "caption"] } }, select: { payloadJson: true } });
  return policyHits([it.title, it.hook, ...vs.map((v) => v.payloadJson)].join("\n"), it.placement === "ad" ? "ad" : "organic");
}
