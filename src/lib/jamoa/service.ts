import fs from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { PACK_DIR, ensureDir } from "@/lib/agent/paths";
import { AGENT_OVERRIDES } from "@/lib/agent/workdir";
import { getSetting, setSetting } from "@/lib/finance";
import { AGENT_LABEL } from "@/lib/items";
import { parseJson, tashkentNow } from "@/lib/factory/core";
import {
  TEAM, applyEdit, chainLinks, checkEdit, cleanSetting, hrIssues, memberOf, mergeFeed, runEvent, weeklyHealth,
  type ChainInput, type FeedItem, type HrIssue, type RunRow,
} from "./rules";

/**
 * v2.7-port P6 — Jamoa: DB qatlami (yagona lenta, Zanjir kartasi, trener holati va prompt tahrirlari, Nazoratchi).
 * Claude faqat mavjud zavod navbati orqali (src/lib/factory/jamoa.ts). Nazoratchi tokensiz.
 */

export const TRAINER_PURPOSE = "cf-jamoa-trener";
const K_WEEKLY = "jamoa_trainer_weekly";
const K_SEEN = "jamoa_trainer_seen";
const K_HR = "jamoa_hr";

// ───────────── Jamoa hodisasi (lenta) ─────────────
export async function note(agent: string, event: "start" | "done" | "error", text: string, o: { link?: string; json?: unknown; brandId?: number | null } = {}) {
  try {
    await db.jmEvent.create({ data: { agent, event, text: text.slice(0, 500), link: o.link ?? null, json: o.json ? JSON.stringify(o.json) : "", brandId: o.brandId ?? null } });
  } catch (e) { console.error("[jamoa] note", e); } // jurnal hech qachon ishni to'xtatmaydi (manba agentlog)
}

/** Yagona lenta: hamma AgentRun (zanjir, zavod, kf-*, P1/P2/P3/P5 agentlari) + Jamoa hodisalari */
export async function feed(brandIds: number[] | null, n = 60): Promise<FeedItem[]> {
  const bw = brandIds ? { brandId: { in: brandIds } } : {};
  const [runs, evs] = await Promise.all([
    db.agentRun.findMany({ where: bw, orderBy: { id: "desc" }, take: n, include: { item: { select: { title: true } } } }),
    db.jmEvent.findMany({ where: brandIds ? { OR: [{ brandId: null }, { brandId: { in: brandIds } }] } : {}, orderBy: { id: "desc" }, take: n }),
  ]);
  const { HANDLERS } = await import("@/lib/factory/registry");
  const rows: RunRow[] = runs.map((r) => ({ ...r, itemTitle: r.item?.title ?? null, label: HANDLERS[r.purpose]?.label ?? (r.item ? null : AGENT_LABEL[r.agent] ?? null) }));
  return mergeFeed(rows.map(runEvent), evs.map((e) => ({ key: `e${e.id}`, t: e.createdAt.getTime(), agent: e.agent, member: memberOf(e.agent), event: e.event as FeedItem["event"], text: e.text, link: e.link })), n);
}

// ───────────── Zanjir kartasi ─────────────
export async function chainData(brandIds: number[]) {
  const bw = { brandId: { in: brandIds } };
  const now = Date.now();
  const [fd, rules, trainer, styles, ins, bank, settings, ideas, critics, items, kf, metrics, hr] = await Promise.all([
    feed(brandIds, 200),
    db.cfRule.count({ where: { archived: false, OR: [{ NOT: { source: { startsWith: "@" } } }, ...brandIds.map((id) => ({ source: { startsWith: `@${id}|` } }))] } }),
    db.agentRun.findFirst({ where: { agent: "cf-trainer", status: "succeeded", ...bw }, orderBy: { id: "desc" }, select: { finishedAt: true } }),
    db.styleRef.count({ where: { ...bw, status: "ready" } }),
    db.cfInsight.findFirst({ where: bw, orderBy: { id: "desc" } }),
    db.cfIdea.findMany({ where: { ...bw, status: "bank" }, select: { rubric: true, hooksJson: true, hookKey: true } }),
    db.cfSetting.findMany({ where: bw }),
    db.cfIdea.count({ where: { ...bw, scriptsJson: { not: "[]" } } }),
    db.cfIdea.findMany({ where: { ...bw, criticJson: { not: null } }, select: { criticJson: true } }),
    db.contentItem.findMany({ where: bw, select: { status: true, chainState: true, format: true, versions: { where: { isCurrent: true, kind: "script" }, select: { id: true } } } }),
    db.kfItem.findMany({ where: { qualityJson: { not: "" } }, select: { qualityJson: true } }),
    db.contentMetric.findMany({ where: { item: bw }, select: { updatedAt: true } }),
    lastHr(),
  ]);
  const last: ChainInput["last"] = {};
  for (const e of [...fd].reverse()) if (e.event !== "start") last[e.member] = { t: e.t, event: e.event, text: e.text };
  const hot = ins ? (parseJson<{ hot_topics?: unknown[] }>(ins.json, {}).hot_topics ?? []).length : 0;
  const target = settings.length ? settings.reduce((a, s) => a + s.bankTarget, 0) : 50 * brandIds.length;
  const crit = critics.map((c) => c.criticJson ?? "");
  const q = kf.map((k) => parseJson<{ total?: number }>(k.qualityJson, {}).total).filter((x): x is number => typeof x === "number");
  const input: ChainInput = {
    now, last, rules, trainerAt: trainer?.finishedAt?.getTime() ?? null, styles,
    insightAt: ins?.createdAt.getTime() ?? null, hot,
    bank: bank.length, bankTarget: target, rubrics: new Set(bank.map((i) => i.rubric).filter(Boolean)).size,
    scripts: ideas + items.filter((i) => i.versions.length).length,
    critic: { pass: crit.filter((s) => /"verdict"\s*:\s*"pass/.test(s)).length, total: crit.filter((s) => /"verdict"/.test(s)).length },
    quality: q.length ? Math.round(q.reduce((a, b) => a + b, 0) / q.length) : null,
    waitHook: bank.filter((i) => !i.hookKey && parseJson<unknown[]>(i.hooksJson, []).length > 0).length,
    waitContent: items.filter((i) => i.status === "in_review" || i.chainState === "awaiting_script").length,
    producing: items.filter((i) => i.chainState === "running").length,
    ready: items.filter((i) => i.status === "approved").length,
    carousels: items.filter((i) => (i.format === "carousel" || i.format === "stories") && i.status !== "idea").length,
    published: items.filter((i) => i.status === "published").length,
    results: metrics.length, resultsAt: metrics.length ? Math.max(...metrics.map((m) => +m.updatedAt)) : null,
    hr: { open: hr?.issues.length ?? 0, at: hr?.at ?? null, down: !!hr?.issues.some((i) => i.kind === "ishlamayapti") },
  };
  return chainLinks(input);
}

// ───────────── Trener: sozlama, holat, prompt tahrirlari ─────────────
export const trainerWeekly = async () => (await getSetting(K_WEEKLY, "0")) === "1"; // Claude sarflaydi — standart O'CHIQ
export const setTrainerWeekly = (on: boolean) => setSetting(K_WEEKLY, on ? "1" : "0");
export const seenTitles = async () => parseJson<string[]>(await getSetting(K_SEEN, "[]"), []);
export const addSeen = async (t: string[]) => setSetting(K_SEEN, JSON.stringify([...(await seenTitles()), ...t].slice(-300)));

const packFile = (agent: string) => path.join(PACK_DIR, ".claude", "agents", `${agent}.md`);
const ovFile = (agent: string) => path.join(AGENT_OVERRIDES, `${agent}.md`);
export const hasPrompt = (agent: string) => /^[a-z0-9-]{2,40}$/.test(agent) && fs.existsSync(packFile(agent));
/** Agentning amaldagi prompt matni (tasdiqlangan tahrir bo'lsa — o'sha) */
export function currentPrompt(agent: string): string {
  if (!hasPrompt(agent)) return "";
  return fs.existsSync(ovFile(agent)) ? fs.readFileSync(ovFile(agent), "utf8") : fs.readFileSync(packFile(agent), "utf8");
}
function writePrompt(agent: string, text: string) {
  if (text === fs.readFileSync(packFile(agent), "utf8")) { fs.rmSync(ovFile(agent), { force: true }); return; }
  ensureDir(AGENT_OVERRIDES);
  fs.writeFileSync(ovFile(agent), text);
}

/** Sevara tasdig'i: tahrir qo'llanadi (oldingi to'liq matn arxivga — JmEdit.before) yoki rad etiladi */
export async function decideEdit(id: number, approve: boolean, actor: string) {
  const e = await db.jmEdit.findUnique({ where: { id } });
  if (!e) throw new Error("Tahrir topilmadi");
  if (e.status !== "proposed") throw new Error("Bu tahrir allaqachon ko'rib chiqilgan");
  if (!approve) {
    await db.jmEdit.update({ where: { id }, data: { status: "rejected", decidedAt: new Date() } });
    await note("cf-trainer", "done", `Prompt tahriri rad etildi: ${e.agent}`);
    return "Rad etildi";
  }
  const before = currentPrompt(e.agent);
  const err = checkEdit(before, e.oldText, e.newText);
  if (err) {
    await db.jmEdit.update({ where: { id }, data: { status: "failed", note: err, decidedAt: new Date() } });
    throw new Error(err);
  }
  const after = applyEdit(before, e.oldText, e.newText);
  writePrompt(e.agent, after);
  await db.jmEdit.update({ where: { id }, data: { status: "applied", before, after, decidedAt: new Date(), note: `tasdiqladi: ${actor}` } });
  await note("cf-trainer", "done", `${actor} tasdiqladi: ${e.agent} prompti yangilandi — ${e.why}`.slice(0, 500));
  return `${e.agent} prompti yangilandi`;
}
/** Qaytarish: qo'llangan tahrirdan oldingi holat (keyin qo'llangan tahrirlar bo'lsa — avval ular qaytariladi) */
export async function revertEdit(id: number, actor: string) {
  const e = await db.jmEdit.findUnique({ where: { id } });
  if (!e || e.status !== "applied") throw new Error("Qaytaradigan tahrir yo'q");
  const later = await db.jmEdit.findMany({ where: { agent: e.agent, status: "applied", decidedAt: { gt: e.decidedAt ?? new Date(0) } } });
  if (later.length) throw new Error("Bu agentga keyinroq ham tahrir qo'llangan — avval o'shani qaytaring");
  writePrompt(e.agent, e.before);
  await db.jmEdit.update({ where: { id }, data: { status: "reverted", note: `${e.note}; qaytardi: ${actor}` } });
  await note("cf-trainer", "done", `${actor}: ${e.agent} prompti oldingi holatga qaytdi`);
  return `${e.agent} prompti oldingi holatga qaytdi`;
}
/** Trener siklidagi darslarni qaytarish: shu ish yozgan qoidalar arxivga */
export async function revertLessons(runId: number, actor: string) {
  const r = await db.cfRule.updateMany({ where: { source: { startsWith: `jamoa|trener|${runId}:` }, archived: false }, data: { archived: true } });
  if (!r.count) throw new Error("Qaytaradigan dars yo'q");
  await note("cf-trainer", "done", `${actor}: trener darslari (${r.count} ta) qaytarildi`);
  return `${r.count} ta dars qaytarildi`;
}

export async function trainerView() {
  const runs = await db.agentRun.findMany({ where: { purpose: TRAINER_PURPOSE }, orderBy: { id: "desc" }, take: 6 });
  const ids = runs.map((r) => r.id);
  const [edits, lessons] = await Promise.all([
    db.jmEdit.findMany({ where: { OR: [{ status: "proposed" }, { runId: { in: ids } }] }, orderBy: { id: "desc" }, take: 30 }),
    db.cfRule.findMany({ where: { source: { startsWith: "jamoa|trener|" } }, orderBy: { id: "desc" }, take: 60 }),
  ]);
  const busy = runs.some((r) => r.status === "queued" || r.status === "running");
  return {
    weekly: await trainerWeekly(), scheduler: process.env.FACTORY_SCHEDULER !== "0", busy,
    runs: runs.map((r) => {
      const o = parseJson<{ summary?: string; updates?: unknown[] }>(r.outputJson, {});
      const ls = lessons.filter((l) => l.source.startsWith(`jamoa|trener|${r.id}:`));
      return { id: r.id, status: r.status, at: (r.finishedAt ?? r.createdAt).toISOString(), error: r.errorMessage, summary: o.summary ?? "", note: parseJson<{ note?: string }>(r.paramsJson, {}).note ?? "",
        lessons: ls.map((l) => ({ id: l.id, agent: l.agent, text: l.text, archived: l.archived })) };
    }),
    edits: edits.map((e) => ({ id: e.id, runId: e.runId, agent: e.agent, oldText: e.oldText, newText: e.newText, why: e.why, status: e.status, note: e.note, at: e.createdAt.toISOString() })),
  };
}
export type TrainerView = Awaited<ReturnType<typeof trainerView>>;

// ───────────── Nazoratchi (tokensiz) ─────────────
export type HrReport = { at: number; issues: HrIssue[]; health: ReturnType<typeof weeklyHealth> };
export async function lastHr(): Promise<HrReport | null> {
  const r = parseJson<HrReport | null>(await getSetting(K_HR, ""), null);
  return r && Array.isArray(r.issues) ? r : null;
}
/** Bitta tekshiruv: holatni o'qiydi, hisobot yozadi. Hech narsani o'zgartirmaydi. Yangi holat bo'lsa — lentaga. */
export async function runHr(): Promise<HrReport> {
  const now = Date.now();
  const since = new Date(now - 7 * 864e5);
  const [runs, brands, models, trainer] = await Promise.all([
    db.agentRun.findMany({ where: { createdAt: { gte: since } }, select: { id: true, agent: true, status: true, createdAt: true, startedAt: true, finishedAt: true, errorMessage: true } }),
    db.brand.findMany({ where: { status: "active" }, select: { id: true, name: true } }),
    getSetting("agent_models", "{}").then((s) => parseJson<Record<string, string>>(s, {})),
    db.agentRun.findFirst({ where: { purpose: TRAINER_PURPOSE, status: "succeeded" }, orderBy: { id: "desc" }, select: { finishedAt: true } }),
  ]);
  const { readAgentsConfig } = await import("@/lib/agent/paths");
  const cfg = readAgentsConfig().agents;
  const bs = await Promise.all(brands.map(async (b) => {
    const s = await db.cfSetting.findUnique({ where: { brandId: b.id } });
    const ins = await db.cfInsight.findFirst({ where: { brandId: b.id }, orderBy: { id: "desc" }, select: { createdAt: true } });
    const bank = await db.cfIdea.count({ where: { brandId: b.id, status: "bank" } });
    return { id: b.id, name: b.name, enabled: !!s?.enabled, insightAt: ins?.createdAt.getTime() ?? null, bank, bankTarget: s?.bankTarget ?? 50 };
  }));
  const t = tashkentNow(new Date(now - 2 * 3600e3)); // 2 soat oldingi Toshkent vaqti
  const due = await db.contentItem.findMany({ where: { status: "approved", plannedDate: { not: null, lte: t.date } }, select: { id: true, title: true, plannedDate: true, plannedTime: true }, take: 50 });
  const overdue = due.filter((d) => d.plannedDate! < t.date || (d.plannedTime ?? "23:59") <= t.hm).map((d) => ({ id: d.id, title: d.title, at: `${d.plannedDate} ${d.plannedTime ?? ""}`.trim() }));
  const m: Record<string, string> = Object.fromEntries(Object.entries(cfg).map(([k, v]) => [k, models[k] ?? v.model]));
  const issues = hrIssues({ now, runs: runs.filter((r) => now - +r.createdAt < 2 * 864e5), brands: bs, trainerOn: await trainerWeekly(), trainerAt: trainer?.finishedAt?.getTime() ?? null, overdue, models: m });
  const prev = await lastHr();
  const rep: HrReport = { at: now, issues, health: weeklyHealth(runs) };
  await setSetting(K_HR, JSON.stringify(rep));
  const old = new Set(prev?.issues.map((i) => i.key) ?? []);
  const fresh = issues.filter((i) => !old.has(i.key));
  if (fresh.length) await note("nazoratchi", fresh.some((i) => i.kind === "ishlamayapti") ? "error" : "done", `${fresh.length} ta yangi holat: ${fresh.map((i) => i.text).join("; ")}`.slice(0, 500), { json: { keys: fresh.map((i) => i.key) } });
  return rep;
}
/** Davriy tekshiruv (ichki jadval, har daqiqa chaqiriladi): 10 daqiqada bir marta */
export async function hrTick() {
  const r = await lastHr();
  if (r && Date.now() - r.at < 10 * 60e3) return;
  await runHr();
}

/** Jamoa a'zolari bo'yicha model (agents.json + Sozlamalar → Tizim o'zgartirgani) */
export async function memberModels() {
  const { agentModels } = await import("@/lib/settings");
  const list = await agentModels();
  const by = new Map(list.map((a) => [a.agent, a.model]));
  return Object.fromEntries(TEAM.map((m) => [m.id, m.agents.filter((a) => by.has(a)).map((a) => ({ agent: a, model: by.get(a)! }))]));
}

// ───────────── Yordamchi: [[SOZ:...]] — Sevara «Bajarish» bosgandan keyingina (oq ro'yxat) ─────────────
const BRAND_AUTO: Record<string, "gateOn" | "nightOn" | "bestOn" | "autoRetry"> = { gate: "gateOn", night: "nightOn", best: "bestOn", retry: "autoRetry" };
export async function applySetting(userId: number | null, brandId: number, key: string, value: string): Promise<string> {
  const s = cleanSetting(key, value);
  if (!s) throw new Error("Bu sozlamani yordamchi o'zgartira olmaydi");
  const on = s.value === "on";
  if (s.scope === "user") {
    if (!userId) throw new Error("Foydalanuvchi aniqlanmadi");
    await db.userPrefs.upsert({ where: { userId }, create: { userId }, update: {} });
    await db.userPrefs.update({ where: { userId }, data: s.key === "motion" ? { motion: on } : { [s.key]: s.value } });
  } else if (s.scope === "global") {
    await setTrainerWeekly(on);
  } else if (BRAND_AUTO[s.key]) {
    const { setAuto } = await import("@/lib/kontent/flow");
    await setAuto(brandId, BRAND_AUTO[s.key], on);
  } else {
    const { getSetting: cfSetting } = await import("@/lib/factory/core");
    await cfSetting(brandId);
    await db.cfSetting.update({ where: { brandId }, data: s.key === "bank" ? { bankTarget: Number(s.value) } : s.key === "zavod" ? { enabled: on } : { autopilot: on } });
  }
  return `O'zgartirildi — ${s.label}`;
}
