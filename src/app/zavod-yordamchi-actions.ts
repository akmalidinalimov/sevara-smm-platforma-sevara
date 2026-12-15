"use server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { audit } from "@/lib/settings";
import { startFactoryRun, getSetting } from "@/lib/factory/core";
import {
  RESET_MARK, assistantBusy, conversation, executeAction, quickAnswer, quickIntent, snapshot, toMsg,
  type Action, type Msg,
} from "@/lib/factory/yordamchi";

type Res = { ok?: boolean; error?: string; msg?: string };
export type ChatState = { messages: Msg[]; busy: boolean; error: string | null };

async function brandOf(brandId: number) {
  const b = await db.brand.findFirst({ where: { id: brandId, status: "active" } });
  if (!b) throw new Error("Profil topilmadi");
  return b;
}

/** Suhbat holati (UI har 1,5 s so'raydi, javob kelguncha) */
export async function pollChat(brandId: number): Promise<ChatState> {
  await requireUser();
  const messages = await conversation(brandId);
  const busy = await assistantBusy(brandId);
  let error: string | null = null;
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  const lastAsst = [...messages].reverse().find((m) => m.role === "assistant");
  if (!busy && lastUser && (!lastAsst || lastAsst.id < lastUser.id)) {
    const r = await db.agentRun.findFirst({ where: { brandId, purpose: "cf-assistant" }, orderBy: { id: "desc" } });
    if (r?.status === "failed") error = r.errorMessage?.includes("limit") ? "Claude limiti tugadi — keyinroq qayta yozing." : `Javob olinmadi: ${(r.errorMessage ?? "xato").slice(0, 160)}`;
  }
  return { messages, busy, error };
}

/** Sevara xabari: tezkor buyruq bo'lsa darhol javob, aks holda yordamchi agenti navbatga. */
export async function sendChat(brandId: number, text: string, voice = false): Promise<Res & { state?: ChatState }> {
  const u = await requireUser();
  const t = String(text ?? "").trim();
  if (!t) return { error: "Xabar bo'sh" };
  if (t.length > 2000) return { error: "Xabar 2000 belgidan oshmasin" };
  const b = await brandOf(brandId);
  const s = await getSetting(b.id);
  const m = await db.cfMessage.create({ data: { brandId: b.id, role: "user", text: t, voice: !!voice } });
  const q = quickIntent(t);
  if (q?.kind === "idea" && q.topic) {
    const a: Action = { type: "idea_add", topic: q.topic.slice(0, 200), about: "", format: "reels", status: "pending", label: `G'oya qo'shish: ${q.topic.slice(0, 50)}` };
    await db.cfMessage.create({ data: { brandId: b.id, role: "assistant", text: `"${a.topic}" g'oyasini bankka qo'shamanmi? Tasdiqlasangiz qo'shiladi.`, actionsJson: JSON.stringify([a]), voice: !!voice } });
  } else if (q && q.kind !== "idea") {
    const ans = quickAnswer(q.kind, await snapshot(b.id), b.slug);
    await db.cfMessage.create({ data: { brandId: b.id, role: "assistant", text: ans.text, actionsJson: JSON.stringify(ans.actions), voice: !!voice } });
  } else if (!s.enabled) {
    await db.cfMessage.create({ data: { brandId: b.id, role: "assistant", text: "Bu profilda Kontent zavodi o'chirilgan. Sozlama tabida yoqing — keyin savollaringizga javob beraman.", voice: !!voice } });
  } else {
    await startFactoryRun(b.id, "cf-assistant", { message_id: m.id }, { dedupe: false });
  }
  await audit(u.name, "zavod_assistant", String(b.id), voice ? "ovoz" : "matn");
  return { ok: true, state: await pollChat(b.id) };
}

/** Taklif qilingan amalni bajarish (faqat Sevara bosganda) yoki bekor qilish */
export async function decideAction(brandId: number, messageId: number, index: number, run: boolean): Promise<Res & { state?: ChatState }> {
  const u = await requireUser();
  const b = await brandOf(brandId);
  const m = await db.cfMessage.findFirst({ where: { id: messageId, brandId: b.id, role: "assistant" } });
  if (!m) return { error: "Xabar topilmadi" };
  const msg = toMsg(m);
  const a = msg.actions[index];
  if (!a) return { error: "Amal topilmadi" };
  if (a.status !== "pending") return { error: "Bu amal allaqachon ko'rib chiqilgan" };
  if (!run) {
    a.status = "cancelled";
  } else {
    try {
      a.result = await executeAction(b, a, msg.voice ? "voice" : "assistant", u.id);
      a.status = "done";
      await audit(u.name, "zavod_assistant_action", String(b.id), JSON.stringify({ type: a.type, idea: a.idea_id ?? null, result: a.result }));
    } catch (e) {
      a.status = "failed";
      a.result = e instanceof Error ? e.message : String(e);
    }
  }
  await db.cfMessage.update({ where: { id: m.id }, data: { actionsJson: JSON.stringify(msg.actions) } });
  return { ok: a.status !== "failed", error: a.status === "failed" ? a.result : undefined, msg: a.result, state: await pollChat(b.id) };
}

/** Yangi suhbat — eski xabarlar o'chirilmaydi, faqat belgi qo'yiladi */
export async function newChat(brandId: number): Promise<Res & { state?: ChatState }> {
  await requireUser();
  const b = await brandOf(brandId);
  await db.cfMessage.create({ data: { brandId: b.id, role: "system", text: RESET_MARK } });
  return { ok: true, state: await pollChat(b.id) };
}
