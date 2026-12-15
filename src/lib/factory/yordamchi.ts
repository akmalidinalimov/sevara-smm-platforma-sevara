import fs from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { PACK_DIR } from "@/lib/agent/paths";
import { findRepeat, startHooksRun } from "./bank";
import { parseUi } from "@/lib/jamoa/rules";
import { parseJson, startFactoryRun, tashkentNow, getSetting, type Brand, type FactoryHandler, type FactoryJob, type Json } from "./core";

/**
 * Modul E — Yordamchi (cf-assistant), ovozli buyruq, MCP (SPEC v2.4).
 * Sevara yozadi yoki gapiradi → tezkor savollarga darhol javob (Claude'siz), qolganiga cf-assistant.
 * Yordamchi faqat O'QIYDI va amal TAKLIF qiladi; har amal Sevara "Bajarish" bosgandan keyin bajariladi.
 * Joylash (publish), ssenariy/kontent tasdig'i yordamchi orqali QILINMAYDI — faqat havola beriladi.
 */

export type Action = {
  /** "setting" — v2.7-port P6 [[SOZ:kalit=qiymat]] (oq ro'yxat, Bajarish bosilgandagina) */
  type: ActionType | "setting";
  key?: string;
  value?: string;
  idea_id?: number;
  week_id?: number;
  topic?: string;
  about?: string;
  series?: string;
  format?: string;
  hook_key?: string;
  n?: number;
  name?: string;
  rubric?: string;
  desc?: string;
  label?: string;
  href?: string;
  status?: "pending" | "done" | "cancelled" | "failed";
  result?: string;
};
/** cf-assistant.md (A modul) bilan bir xil nomlar. week_approve/week_reject — Hafta tabiga havola (tasdiq o'sha yerda). */
export const ACTION_TYPES = ["idea_add", "idea_star", "idea_reject", "idea_pick", "bank_refill", "analyst_run", "series_add", "week_approve", "week_reject", "open"] as const;
const ALIAS: Record<string, string> = { idea_hook: "idea_pick", bank_fill: "bank_refill", analyze: "analyst_run" };
export type ActionType = (typeof ACTION_TYPES)[number];
export type Msg = { id: number; role: string; text: string; actions: Action[]; voice: boolean; at: string };

const FORMATS = ["reels", "carousel", "post", "stories"];
const HOOK_KEYS = ["A", "B", "C", "D", "E"];
/** "Yangi suhbat" belgisi — eski xabarlar o'chirilmaydi, tarix shu belgidan keyin hisoblanadi */
export const RESET_MARK = "— yangi suhbat —";

const WD = ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"];

/* ───────────── Holat (snapshot) — yordamchi va MCP shu ma'lumotni ko'radi ───────────── */

export async function snapshot(brandId: number) {
  const t = tashkentNow();
  const setting = await getSetting(brandId);
  const ideas = await db.cfIdea.findMany({ where: { brandId }, orderBy: [{ star: "desc" }, { id: "desc" }] });
  const series = await db.cfSeries.findMany({ where: { brandId, active: true }, orderBy: { id: "asc" } });
  const bank = ideas.filter((i) => i.status === "bank");
  const hooksWaiting = bank.filter((i) => !i.hookKey && parseJson<unknown[]>(i.hooksJson, []).length > 0);
  const scripts = await db.contentItem.findMany({ where: { brandId, chainState: "awaiting_script" }, orderBy: { id: "asc" }, take: 20, select: { id: true, title: true, format: true } });
  const review = await db.contentItem.findMany({ where: { brandId, status: "in_review" }, orderBy: { id: "asc" }, take: 20, select: { id: true, title: true, format: true } });
  const weeks = await db.cfWeek.findMany({ where: { brandId }, orderBy: { id: "desc" }, take: 2 });
  const week = weeks[0] ?? null;
  const weekIds = week ? parseJson<number[]>(week.ideaIds, []) : [];
  const weekIdeas = weekIds.map((id) => ideas.find((i) => i.id === id)).filter(Boolean) as typeof ideas;
  const short = (i: (typeof ideas)[number]) => ({
    id: i.id, topic: i.topic.slice(0, 140), format: i.format, length: i.length, funnel: i.funnel, star: i.star, status: i.status,
    series: series.find((s) => s.id === i.seriesId)?.name ?? null,
    hooks: parseJson<{ key: string; text: string }[]>(i.hooksJson, []).map((h) => `${h.key}: ${String(h.text).slice(0, 120)}`),
    hook: i.hookKey ? `${i.hookKey}: ${i.hookText}` : null,
  });
  return {
    today: t.date, time: t.hm, weekday: WD[t.weekday],
    factory: { enabled: setting.enabled, autopilot: setting.autopilot, bank_target: setting.bankTarget },
    counts: {
      bank: bank.length, starred: bank.filter((i) => i.star).length, hooks_waiting: hooksWaiting.length,
      production: ideas.filter((i) => i.status === "production").length, done: ideas.filter((i) => i.status === "done").length,
      scripts_waiting: scripts.length, content_review: review.length,
    },
    series: series.map((s) => ({ id: s.id, name: s.name, format: s.format })),
    pending: {
      hooks: hooksWaiting.slice(0, 10).map(short),
      scripts: scripts.map((s) => ({ item_id: s.id, title: s.title, format: s.format })),
      content: review.map((s) => ({ item_id: s.id, title: s.title, format: s.format })),
      week: week && week.status === "draft" ? { id: week.id, week_start: week.weekStart, ideas: weekIdeas.length } : null,
    },
    week: week ? { id: week.id, week_start: week.weekStart, status: week.status, ideas: weekIdeas.map(short) } : null,
    bank: bank.slice(0, 30).map(short),
    production: ideas.filter((i) => i.status === "production").slice(0, 10).map(short),
  };
}
export type Snapshot = Awaited<ReturnType<typeof snapshot>>;

/* ───────────── Tezkor javoblar (Claude'siz, darhol) ───────────── */

const norm = (s: string) => s.toLowerCase().replace(/[ʻʼ‘’`']/g, "'").replace(/\s+/g, " ").trim();

/** Aniq buyruqlarni taniydi. null — Claude'ga yuboriladi. */
export function quickIntent(text: string): { kind: "pending" | "week" | "bank" | "idea"; topic?: string } | null {
  const t = norm(text);
  const A = "[ʻʼ‘’`']";
  const idea = text.trim().match(new RegExp(`^(?:yangi\\s+)?g${A}oya\\s+(?:qo${A}sh|yoz|qil)\\w*\\s*[:\\-–]\\s*(.{3,})$`, "is"))
    ?? text.trim().match(new RegExp(`^bank(?:ka|ga)\\s+qo${A}sh\\w*\\s*[:\\-–]\\s*(.{3,})$`, "is"));
  if (idea) return { kind: "idea", topic: idea[1].trim() };
  if (t.length > 80) return null;
  if (/(nima|nimalar|qaysi\w*) (kutyapti|kutmoqda|tasdiq)|tasdiq kut|kutayotgan|nima qolgan|ish qoldi/.test(t)) return { kind: "pending" };
  if (/haftalik reja|hafta reja|haftani ko'rsat|shu hafta|bu hafta|haftalik/.test(t)) return { kind: "week" };
  if (/^(bank\??$|bankda |g'oyalar banki|bankni ko'rsat)/.test(t)) return { kind: "bank" };
  return null;
}

export function quickAnswer(kind: "pending" | "week" | "bank", s: Snapshot, slug: string): { text: string; actions: Action[] } {
  const L = (tab: string) => `/zavod?brand=${slug}&tab=${tab}`;
  if (kind === "pending") {
    const p = s.pending; const lines: string[] = [];
    if (p.week) lines.push(`• Haftalik reja (${p.week.week_start}) tasdig'ingizni kutyapti — ${p.week.ideas} ta g'oya.`);
    if (p.hooks.length) lines.push(`• ${s.counts.hooks_waiting} ta g'oyada hook tanlanmagan: ${p.hooks.slice(0, 3).map((i) => `#${i.id} ${i.topic}`).join("; ")}.`);
    if (p.scripts.length) lines.push(`• ${p.scripts.length} ta ssenariy tasdiq kutyapti: ${p.scripts.slice(0, 3).map((i) => i.title).join("; ")}.`);
    if (p.content.length) lines.push(`• ${p.content.length} ta tayyor kontent ko'rib chiqishni kutyapti: ${p.content.slice(0, 3).map((i) => i.title).join("; ")}.`);
    if (!lines.length) return { text: "Hozir tasdiq kutayotgan narsa yo'q. Bankda " + s.counts.bank + " ta g'oya bor.", actions: s.counts.bank < s.factory.bank_target ? [{ type: "bank_refill", n: 10, status: "pending", label: "Bankni to'ldirish" }] : [] };
    const actions: Action[] = [];
    if (p.week) actions.push({ type: "open", label: "Haftalik rejani ochish", href: L("hafta") });
    if (p.hooks.length) actions.push({ type: "open", label: "Hook tanlash", href: L("bank") });
    if (p.scripts[0]) actions.push({ type: "open", label: "Ssenariyni ko'rish", href: `/kontent/${p.scripts[0].item_id}` });
    if (p.content[0]) actions.push({ type: "open", label: "Kontentni ko'rish", href: `/kontent/${p.content[0].item_id}` });
    return { text: "Sizni kutayotganlar:\n" + lines.join("\n"), actions };
  }
  if (kind === "week") {
    const w = s.week;
    if (!w || !w.ideas.length) return { text: "Haftalik reja hali tuzilmagan. Avtopilot yakshanba kuni tuzadi yoki Hafta tabida qo'lda boshlang.", actions: [{ type: "open", label: "Hafta tabi", href: L("hafta") }] };
    const st = w.status === "approved" ? "tasdiqlangan" : w.status === "rejected" ? "rad etilgan" : "tasdiq kutyapti";
    return { text: `${w.week_start} haftasi (${st}):\n` + w.ideas.map((i, n) => `${n + 1}. ${i.topic} — ${i.format}${i.length ? `, ${i.length}` : ""}${i.hook ? ` · hook ${i.hook.slice(0, 1)}` : ""}`).join("\n"), actions: [{ type: "open", label: "Haftani ochish", href: L("hafta") }] };
  }
  const b = s.bank;
  if (!b.length) return { text: "Bank bo'sh.", actions: [{ type: "bank_refill", n: 10, status: "pending", label: "Bankni to'ldirish" }] };
  return { text: `Bankda ${s.counts.bank} ta g'oya (★ ${s.counts.starred}). Eng yangilari:\n` + b.slice(0, 7).map((i) => `#${i.id} ${i.star ? "★ " : ""}${i.topic}`).join("\n"), actions: [{ type: "open", label: "Bankni ochish", href: L("bank") }] };
}

/* ───────────── Amallar: tekshirish va bajarish ───────────── */

/** Agent taklif qilgan amalni tozalaydi. Noto'g'ri/xavfli bo'lsa null. */
export function cleanAction(a: Json, ideaIds: Set<number>, ctx: { slug?: string; weekIds?: Set<number> } = {}): Action | null {
  const raw = String(a.type ?? "");
  const type = (ALIAS[raw] ?? raw) as ActionType;
  if (!ACTION_TYPES.includes(type)) return null;
  const id = Number(a.idea_id);
  const needId = type === "idea_star" || type === "idea_reject" || type === "idea_pick";
  if (needId && (!Number.isInteger(id) || !ideaIds.has(id))) return null;
  let out: Action = { type, status: "pending" };
  if (needId) out.idea_id = id;
  if (type === "idea_add") {
    const topic = String(a.topic ?? "").trim();
    if (topic.length < 3) return null;
    out.topic = topic.slice(0, 200);
    out.about = String(a.about ?? "").trim().slice(0, 1000);
    out.format = FORMATS.includes(String(a.format)) ? String(a.format) : "reels";
    if (a.series) out.series = String(a.series).slice(0, 80);
  }
  if (type === "idea_pick") {
    const k = String(a.hook_key ?? a.key ?? "").toUpperCase();
    if (!HOOK_KEYS.includes(k)) return null;
    out.hook_key = k;
  }
  if (type === "bank_refill") out.n = Math.min(Math.max(Number(a.n) || 10, 1), 30);
  if (type === "series_add") {
    const name = String(a.name ?? "").trim();
    if (name.length < 2) return null;
    out.name = name.slice(0, 80);
    out.rubric = String(a.rubric ?? "").trim().slice(0, 80);
    out.format = ["any", ...FORMATS].includes(String(a.format)) ? String(a.format) : "any";
    out.desc = String(a.desc ?? "").trim().slice(0, 500);
  }
  if (type === "week_approve" || type === "week_reject") {
    // Haftani tasdiqlash faqat Hafta tabida (C modul oqimi) — yordamchi havola beradi
    const w = Number(a.week_id);
    if (ctx.weekIds && !ctx.weekIds.has(w)) return null;
    out = { type: "open", status: "done", week_id: w, href: `/zavod?brand=${ctx.slug ?? ""}&tab=hafta`, label: type === "week_approve" ? "Haftani tasdiqlash (Hafta tabida)" : "Haftani ko'rib chiqish (Hafta tabida)" };
    return out;
  }
  if (type === "open") {
    const href = String(a.href ?? "");
    if (!/^\/[a-z0-9/?=&_.-]*$/i.test(href) || href.startsWith("//")) return null;
    out.href = href;
    out.status = "done";
  }
  out.label = String(a.label ?? "").trim().slice(0, 60) || labelOf(out);
  return out;
}

export function labelOf(a: Action) {
  switch (a.type) {
    case "idea_add": return `G'oya qo'shish: ${a.topic}`;
    case "idea_star": return `★ navbatga: #${a.idea_id}`;
    case "idea_reject": return `Rad etish: #${a.idea_id}`;
    case "idea_pick": return `Hook ${a.hook_key}: #${a.idea_id}`;
    case "bank_refill": return `Bankni to'ldirish (+${a.n ?? 10})`;
    case "analyst_run": return "Yangi tahlil";
    case "series_add": return `Seriya qo'shish: ${a.name}`;
    default: return "Ochish";
  }
}

/** Bitta amalni bajaradi (Sevara "Bajarish" bosganda). Natija matni qaytadi. */
export async function executeAction(brand: Pick<Brand, "id" | "slug">, a: Action, source: "assistant" | "voice" = "assistant", userId: number | null = null): Promise<string> {
  if (a.type === "setting") { // v2.7-port P6
    const { applySetting } = await import("@/lib/jamoa/service");
    return applySetting(userId, brand.id, String(a.key), String(a.value));
  }
  const idea = a.idea_id ? await db.cfIdea.findFirst({ where: { id: a.idea_id, brandId: brand.id } }) : null;
  if (["idea_star", "idea_reject", "idea_pick"].includes(a.type) && !idea) throw new Error("G'oya topilmadi (boshqa profilda yoki o'chirilgan)");
  switch (a.type) {
    case "idea_add": {
      const all = await db.cfIdea.findMany({ where: { brandId: brand.id }, select: { topic: true } });
      const rep = findRepeat(a.topic!, all.map((i) => i.topic));
      if (rep) throw new Error(`Bunday g'oya bor: «${rep}»`);
      const ser = a.series ? await db.cfSeries.findFirst({ where: { brandId: brand.id, name: a.series } }) : null;
      const format = ser && ser.format !== "any" ? ser.format : a.format ?? "reels";
      const r = await db.cfIdea.create({ data: { brandId: brand.id, topic: a.topic!, about: a.about ?? "", format, source, status: "bank", seriesId: ser?.id ?? null, rubric: ser?.rubric ?? null, taste: "liked" } });
      // B modul: egasi qo'shgan g'oyaga 5 hook + reja (zavod yoqiq bo'lsa)
      if ((await getSetting(brand.id)).enabled) await startHooksRun(brand.id, r.id);
      return `#${r.id} bankka qo'shildi — 5 hook yozilmoqda`;
    }
    case "series_add": {
      const dup = await db.cfSeries.findFirst({ where: { brandId: brand.id, name: a.name! } });
      if (dup) throw new Error("Bunday seriya bor");
      const r = await db.cfSeries.create({ data: { brandId: brand.id, name: a.name!, rubric: a.rubric || null, format: a.format ?? "any", desc: a.desc ?? "" } });
      return `"${r.name}" seriyasi qo'shildi`;
    }
    case "idea_star":
      await db.cfIdea.update({ where: { id: idea!.id }, data: { star: true } });
      return `#${idea!.id} ★ navbatga qo'yildi`;
    case "idea_reject":
      if (idea!.status !== "bank") throw new Error("Faqat bankdagi g'oyani rad etish mumkin");
      await db.cfIdea.update({ where: { id: idea!.id }, data: { status: "rejected" } });
      return `#${idea!.id} rad etildi`;
    case "idea_pick": {
      if (idea!.status !== "bank") throw new Error("Bu g'oya allaqachon ishlab chiqarishda");
      const h = parseJson<{ key: string; text: string }[]>(idea!.hooksJson, []).find((x) => x.key === a.hook_key);
      if (!h) throw new Error(`Bu g'oyada ${a.hook_key} hook yo'q`);
      await db.cfIdea.update({ where: { id: idea!.id }, data: { hookKey: h.key, hookText: h.text } });
      // integratsiya: ega tugmani bosdi = 1-tasdiq (g'oya + hook) → C modul ishlab chiqarishga beradi
      const { produceIdea } = await import("./ishlab");
      const itemId = await produceIdea(idea!.id, { hookKey: h.key });
      return `#${idea!.id}: ${h.key} hook tanlandi va ishlab chiqarishga berildi (kontent #${itemId})`;
    }
    case "bank_refill":
    case "analyst_run": {
      const purpose = a.type === "bank_refill" ? "cf-ideagen" : "cf-analyst";
      const { HANDLERS } = await import("./registry");
      if (!HANDLERS[purpose]) throw new Error("Bu bo'lim hali ulanmagan");
      await startFactoryRun(brand.id, purpose, a.type === "bank_refill" ? { n: a.n ?? 10, source: "assistant" } : { source: "assistant" });
      return a.type === "bank_refill" ? "Bank to'ldirish boshlandi" : "Tahlil boshlandi";
    }
    default:
      return "";
  }
}

/* ───────────── Suhbat ───────────── */

export function toMsg(m: { id: number; role: string; text: string; actionsJson: string; voice: boolean; createdAt: Date }): Msg {
  return { id: m.id, role: m.role, text: m.text, actions: parseJson<Action[]>(m.actionsJson, []), voice: m.voice, at: m.createdAt.toISOString() };
}

/** Joriy suhbat (oxirgi "yangi suhbat" belgisidan keyin) */
export async function conversation(brandId: number, take = 60) {
  const mark = await db.cfMessage.findFirst({ where: { brandId, role: "system", text: RESET_MARK }, orderBy: { id: "desc" } });
  const rows = await db.cfMessage.findMany({ where: { brandId, id: { gt: mark?.id ?? 0 }, role: { in: ["user", "assistant"] } }, orderBy: { id: "desc" }, take });
  return rows.reverse().map(toMsg);
}

export async function assistantBusy(brandId: number) {
  return !!(await db.agentRun.findFirst({ where: { brandId, purpose: "cf-assistant", status: { in: ["queued", "running"] } } }));
}

/* ───────────── cf-assistant agenti ───────────── */

/** v2.7-port P6: platforma xaritasi (agents-pack/config/platforma.md, qo'lda yangilanadi) */
export function readPlatform() {
  try { return fs.readFileSync(path.join(PACK_DIR, "config", "platforma.md"), "utf8").slice(0, 9000); } catch { return ""; }
}

/** Brend DNK (A modul: agents-pack/brands/<slug>/dnk.md) — yo'q bo'lsa bo'sh */
export function readDnk(slug: string) {
  try { return fs.readFileSync(path.join(PACK_DIR, "brands", slug, "dnk.md"), "utf8"); } catch { return ""; }
}

const assistant: FactoryHandler = {
  agent: "cf-assistant",
  label: "yordamchi javobi",
  link: (b) => `/zavod?brand=${b.slug}&tab=yordamchi`,
  silent: true,
  params: async ({ brand, params }) => {
    const msgId = Number(params.message_id);
    const m = await db.cfMessage.findFirst({ where: { id: msgId, brandId: brand.id } });
    const hist = (await conversation(brand.id, 14)).filter((x) => x.id < msgId).slice(-10).map((x) => ({ role: x.role, text: x.text.slice(0, 1500) }));
    const st = await snapshot(brand.id);
    const ins = await db.cfInsight.findFirst({ where: { brandId: brand.id }, orderBy: { id: "desc" } });
    const set = await getSetting(brand.id);
    // A modul kelishuvi (ZAVOD-MIYA §4): message, voice, history, bank, week, production, insight, results, series, settings, dnk
    return {
      message: m?.text ?? "",
      voice: !!m?.voice,
      history: hist,
      bank: st.bank, week: st.week, production: st.production, pending: st.pending, counts: st.counts,
      insight: ins ? parseJson<Json>(ins.json, {}) : null,
      results: parseJson<Json>(set.learnJson, {}),
      series: st.series,
      settings: st.factory,
      dnk: readDnk(brand.slug),
      state: st,
      // v2.7-port P6: platforma xaritasi + oynani ochish / sozlamani taklif qilish belgilari
      platform: readPlatform(),
      ui_marks: "To open a screen end the reply with [[OCH:/path]] (one per reply, only paths from params.platform). To propose a setting change add [[SOZ:key=value]] (only keys/values listed in params.platform, max 4). The owner presses Bajarish before a setting changes, so say you are proposing it, never that it is done.",
      allowed_actions: [...ACTION_TYPES],
      rules_ui: "Reply in the brand content language (Uzbek Latin by default), short and plain. Propose actions only; the owner confirms each one on the platform. Never claim an action is done. No publishing, no script or content approval.",
    };
  },
  verify: (out) => {
    const iss: string[] = [];
    if (typeof out.reply !== "string" || !out.reply.trim()) iss.push("reply must be a non-empty string");
    if (out.actions != null && !Array.isArray(out.actions)) iss.push("actions must be an array");
    for (const a of (out.actions as Json[] | undefined) ?? []) { const t = String(a?.type); if (!ACTION_TYPES.includes((ALIAS[t] ?? t) as ActionType)) iss.push(`unknown action type ${t}`); }
    return iss;
  },
  save: async ({ brand, params, out }) => {
    const ideas = await db.cfIdea.findMany({ where: { brandId: brand.id }, select: { id: true } });
    const ids = new Set(ideas.map((i) => i.id));
    const weeks = new Set((await db.cfWeek.findMany({ where: { brandId: brand.id }, select: { id: true } })).map((w) => w.id));
    const actions = ((out.actions as Json[] | undefined) ?? []).map((a) => cleanAction(a, ids, { slug: brand.slug, weekIds: weeks })).filter(Boolean).slice(0, 6) as Action[];
    // v2.7-port P6: [[OCH:...]] → ochish tugmasi, [[SOZ:...]] → tasdiqli sozlama kartasi (oq ro'yxatdan tashqarisi tashlanadi)
    const ui = parseUi(String(out.reply ?? ""));
    for (const o of ui.open) actions.push({ type: "open", href: o.href, label: o.label, status: "done" });
    for (const x of ui.set) actions.push({ type: "setting", key: x.key, value: x.value, label: x.label, status: "pending" });
    const text = ui.text.slice(0, 4000) || "Tushunmadim, qayta yozing.";
    await db.cfMessage.create({ data: { brandId: brand.id, role: "assistant", text, actionsJson: JSON.stringify(actions), voice: !!params.voice } });
  },
};

export const handlers: Record<string, FactoryHandler> = { "cf-assistant": assistant };

/** Yordamchi o'zi rejali ish qilmaydi (ertalabki xulosa — bildirishnoma orqali D modulda). */
export const jobs: FactoryJob[] = [];
