"use server";
import { db } from "@/lib/db";
import { linkByToken, notifyAll, rateOk, transition } from "@/lib/workflow";

type Res = { ok?: boolean; error?: string; msg?: string };

/** S14: mijoz qarori (login'siz, token orqali) */
export async function clientDecision(token: string, itemId: number, decision: "approve" | "changes", name: string, text: string): Promise<Res> {
  if (!rateOk(token)) return { error: "Juda ko'p so'rov. Bir daqiqadan keyin urinib ko'ring." };
  const link = await linkByToken(token);
  if (!link) return { error: "Havola muddati tugagan yoki bekor qilingan. Agentlikdan yangi havola so'rang." };
  const ids = JSON.parse(link.itemIds) as number[];
  if (!ids.includes(itemId)) return { error: "Sahifa topilmadi yoki o'chirilgan." };
  const n = name.trim().slice(0, 80);
  if (n.length < 2) return { error: "Ismingizni yozing" };
  const it = await db.contentItem.findUnique({ where: { id: itemId } });
  if (!it) return { error: "Sahifa topilmadi yoki o'chirilgan." };
  if (it.status !== "client_review") return { error: "Bu kontent bo'yicha qaror allaqachon qabul qilingan." };
  try {
    if (decision === "approve") {
      await transition(itemId, "approved", { name: n, source: "client_link" });
      await notifyAll(link.brandId, itemId, "ok", `${n} (mijoz) tasdiqladi: «${it.title}»`, `/kontent/${itemId}`);
      return { ok: true, msg: "Rahmat! Tasdiqlandi." };
    }
    if (text.trim().length < 1) return { error: "Bu maydon majburiy." };
    await transition(itemId, "changes_requested", { name: n, source: "client_link" }, { comment: text });
    await notifyAll(link.brandId, itemId, "bad", `${n} (mijoz) tuzatish so'radi: «${it.title}» — ${text.trim().slice(0, 80)}`, `/kontent/${itemId}`);
    return { ok: true, msg: "Rahmat! Izohingiz agentlikka yuborildi." };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Xatolik yuz berdi. Qayta urinib ko'ring." };
  }
}
