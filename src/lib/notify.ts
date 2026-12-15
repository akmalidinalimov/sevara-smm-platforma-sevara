import { db } from "@/lib/db";

/** F35 + D48: bildirishnoma — har foydalanuvchining tur bo'yicha sozlamasiga qarab (ok | review | bad) */
export async function pushNotification(n: { brandId?: number | null; itemId?: number | null; kind: string; text: string; link?: string | null }) {
  const users = await db.user.findMany({ where: { status: "active" }, select: { id: true } });
  const prefs = await db.userPrefs.findMany({ where: { userId: { in: users.map((u) => u.id) } } });
  for (const u of users) {
    const p = prefs.find((x) => x.userId === u.id);
    if (p && ((n.kind === "ok" && !p.notifOk) || (n.kind === "review" && !p.notifReview) || (n.kind === "bad" && !p.notifBad))) continue;
    await db.notification.create({ data: { userId: u.id, brandId: n.brandId ?? null, itemId: n.itemId ?? null, kind: n.kind, text: n.text, link: n.link ?? null } });
  }
}
