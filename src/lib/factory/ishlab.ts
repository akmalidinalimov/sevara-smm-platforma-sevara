import fs from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { PACK_DIR } from "@/lib/agent/paths";
import { startChain, startChatEdit, supportedFormat } from "@/lib/agent/chain";
import { pushNotification } from "@/lib/notify";
import { scriptBrief } from "@/lib/goyalar";
import { nextMonday, parseJson, startFactoryRun, tashkentNow, type Brand, type FactoryHandler, type FactoryJob, type Json } from "./core";

/**
 * Modul C — Ishlab chiqarish (SPEC v2.4):
 *  1) Ko'prik: tanlangan g'oya + hook → ContentItem → MAVJUD zanjir (startChain; ssenariy tasdig'i, montaj, render, mijoz havolasi o'zgarmaydi).
 *  2) Tanqidchi sikli: ssenariy → cf-critic (+ avtomatik tekshiruv), tayyor kontent → qa-reviewer hukmi.
 *     Har bosqichda ≤2 avtomatik tuzatish (mavjud startChatEdit), keyin Sevaraga "siz ko'ring".
 *  3) Haftalik avtopilot: yakshanba 10:00 (Toshkent) bankdan 7 g'oyalik reja → Sevara bitta tugma bilan tasdiqlaydi.
 * Holat CfIdea.criticJson da (CriticState). Tashqi cron yo'q — asosning ichki jadvali (scheduler.ts).
 */

// ───────────────────────── sof qoidalar (unit sinov) ─────────────────────────

export const MAX_FIX_ROUNDS = 2;
export const PASS_SCORE = 85;
export const WEEK_SIZE = 7;
const RECENT_WINDOW = 3;

export type Length = "short" | "medium" | "long";
export const LENGTHS: Record<Length, { s: [number, number]; w: [number, number]; dur: number; name: string }> = {
  short: { s: [15, 25], w: [40, 55], dur: 20, name: "Qisqa 15–25 s" },
  medium: { s: [30, 45], w: [70, 95], dur: 40, name: "O‘rta 30–45 s" },
  long: { s: [55, 65], w: [110, 125], dur: 60, name: "Uzun 55–65 s" },
};
const LENGTH_MIX: Record<Length, number> = { short: 3, medium: 2, long: 2 };
const isLen = (x: unknown): x is Length => x === "short" || x === "medium" || x === "long";

/** Uzunlik aralashmasi: oxirgi 7 tada 3/2/2 ga yaqinlashadi, ketma-ket ikki "long" yo'q (manba chain.next_length). */
export function nextLength(recent: (string | null | undefined)[], prefer?: string | null): Length {
  const last7 = recent.filter(isLen).slice(-7);
  const lastOne = last7[last7.length - 1];
  const need = Object.fromEntries((Object.keys(LENGTHS) as Length[]).map((k) => [k, LENGTH_MIX[k] - last7.filter((x) => x === k).length])) as Record<Length, number>;
  if (isLen(prefer) && need[prefer] > 0 && !(prefer === "long" && lastOne === "long")) return prefer;
  const order: Length[] = ["short", "medium", "long"];
  const cand = order.slice().sort((a, b) => need[b] - need[a] || Number(a === lastOne) - Number(b === lastOne) || order.indexOf(a) - order.indexOf(b));
  if (cand[0] === "long" && lastOne === "long") return cand[1];
  return cand[0];
}

/** n ta tanlaydi: ketma-ket bir xil kalit (seriya) bo'lmasin, kalitlar aylanib chiqsin (manba chain.pick_diverse). */
export function pickDiverse<T>(items: T[], n: number, key: (x: T) => string): T[] {
  const pool = items.slice();
  const out: T[] = [];
  while (pool.length && out.length < n) {
    const used = out.map(key);
    const last = used.slice(-RECENT_WINDOW);
    let best: { s: [number, number]; x: T } | null = null;
    for (const x of pool) {
      const c = key(x);
      const s: [number, number] = [c && last.includes(c) ? 1 : 0, used.filter((u) => u === c).length];
      if (!best || s[0] < best.s[0] || (s[0] === best.s[0] && s[1] < best.s[1])) best = { s, x };
    }
    out.push(best!.x);
    pool.splice(pool.indexOf(best!.x), 1);
  }
  return out;
}

export const FUNNEL_PURPOSE: Record<string, string> = { attention: "awareness", trust: "engagement", sale: "conversion" };

export type Hook = { key: string; type?: string; text: string };
export function chooseHook(hooksJson: string, wanted?: string | null, fallback = ""): Hook {
  const hooks = parseJson<Hook[]>(hooksJson, []).filter((h) => h && typeof h.text === "string" && h.text.trim());
  return hooks.find((h) => h.key === wanted) ?? hooks[0] ?? { key: wanted || "A", text: fallback };
}

type Script = { hook?: { spoken?: string; on_screen?: string }; scenes?: { voiceover?: string; on_screen_text?: string }[]; cta?: string; duration_s?: number };
const TAG = /\[[^\]]{1,30}\]/g;
export const words = (s: string) => (s || "").replace(TAG, " ").match(/[\p{L}\p{N}‘’'ʻʼ-]+/gu) ?? [];

const CTA_RE: Record<string, RegExp> = {
  save: /saqla|сохран|save/i,
  share: /yubor|ulash|belgila|отправ|поделит|отмет|share|send/i,
  dm: /direct|yoz|директ|напиш|dm/i,
  follow: /obuna|kuzat|подпиш|follow/i,
  partner: /direct|yoz|jamoa|qo‘shil|qo'shil|напиш|команд/i,
};

/** Ssenariyning o'lchab bo'ladigan tekshiruvlari (manba critic_check.py script + weekly.check_script). */
/** Brend DNK (A modul: agents-pack/brands/<slug>/dnk.md) — yo'q bo'lsa bo'sh */
export function readDnk(slug: string) {
  try { return fs.readFileSync(path.join(PACK_DIR, "brands", slug, "dnk.md"), "utf8"); } catch { return ""; }
}
/** dnk.md: "Taqiqlangan iboralar:" qatoridagi `...` lar (A modul check.mjs bilan bir xil) */
export function dnkBans(md: string) {
  const line = md.split("\n").find((l) => /taqiqlangan iboralar\s*:/i.test(l)) ?? "";
  return [...line.matchAll(/`([^`]+)`/g)].map((m) => m[1].trim()).filter(Boolean);
}
export function dnkAddress(md: string): "siz" | "sen" {
  const m = md.match(/murojaat\s*:\s*\**\s*(siz|sen)/i);
  return m ? (m[1].toLowerCase() as "siz" | "sen") : "siz";
}
const DEFAULT_BANS = ["davolaydi", "kasallikni yo'qotadi", "100% kafolat", "kafolatlangan natija", "kafolatlangan daromad", "mo'jiza"];
const INCOME_PROMISE = /(oyiga|kuniga|haftasiga)\s+\d[\d\s.,]*\s*(mln|million|ming|so'm|so‘m|\$|dollar)/iu;
const normQ = (x: string) => x.toLowerCase().replace(/[’‘ʻ`´]/g, "'");

export function scriptChecks(script: Script | null, o: { length?: string | null; ctaType?: string | null; lang?: string | null; bans?: string[]; address?: "siz" | "sen" }) {
  const fails: string[] = [], warns: string[] = [];
  const hook = script?.hook?.spoken ?? "";
  const scenes = (script?.scenes ?? []).filter((s) => words(s.voiceover ?? "").length);
  if (!script || !words(hook).length || !scenes.length) return { fails: ["Ssenariy tuzilmasi to'liq emas (hook yoki sahnalar yo'q)"], warns, metrics: { words: 0, hook_words: 0, scenes: scenes.length } };
  const hookW = words(hook).length;
  const all = [hook, ...scenes.map((s) => s.voiceover ?? "")];
  const total = all.reduce((a, s) => a + words(s).length, 0);
  if (hookW > 14) fails.push(`Hook ${hookW} so'z (≤14 bo'lishi kerak)`);
  const L = isLen(o.length) ? LENGTHS[o.length] : null;
  if (L) {
    if (total < L.w[0] - 8 || total > L.w[1] + 5) fails.push(`Ovoz ${total} so'z — ${L.name} uchun ${L.w[0]}–${L.w[1]} so'z kerak`);
    else if (total < L.w[0] || total > L.w[1]) warns.push(`Ovoz ${total} so'z — chegaraga yaqin (${L.w[0]}–${L.w[1]})`);
  }
  const text = all.join(" ").replace(TAG, " ");
  if ((o.lang ?? "uz") === "uz" && (o.address ?? "siz") === "siz" && /(^|[^\p{L}])(sen|seni|senga|sening|sendan|senda)(?![\p{L}])/iu.test(text)) fails.push("'sen' bor — doim 'siz'");
  const t = normQ(text);
  const hits = [...new Set([...DEFAULT_BANS, ...(o.bans ?? [])].filter((b) => b && t.includes(normQ(b))))];
  if (INCOME_PROMISE.test(text)) hits.push("daromad va'dasi (summa)");
  if (hits.length) fails.push("Taqiqlangan ibora: " + hits.join(", "));
  if ((o.lang ?? "uz") === "uz" && /[\u0400-\u04FF]/.test(text)) fails.push("O'zbek lotin matnida kirill harflari bor");
  const tail = `${scenes[scenes.length - 1]?.voiceover ?? ""} ${script.cta ?? ""}`;
  const re = CTA_RE[o.ctaType ?? "share"] ?? CTA_RE.share;
  if (!re.test(tail)) fails.push(`Oxirida aniq chaqiruv yo'q (${o.ctaType ?? "share"}: ${o.ctaType === "dm" ? "Direct'ga yozing" : o.ctaType === "save" ? "saqlab qo'ying" : o.ctaType === "follow" ? "obuna bo'ling" : "yaqiningizga yuboring"})`);
  const longS = text.split(/[.!?…]/).filter((s) => words(s).length > 12);
  if (longS.length) warns.push(`${longS.length} ta gap 12 so'zdan uzun (oddiy til)`);
  const noFact = scenes.map((s, i) => (/\d/.test(s.voiceover ?? "") ? 0 : i + 1)).filter(Boolean);
  if (noFact.length === scenes.length) warns.push("Birorta sahnada raqam/aniq fakt yo'q");
  return { fails, warns, metrics: { words: total, hook_words: hookW, scenes: scenes.length } };
}

export type QaIssue = { severity?: string; check?: string; location?: string; problem?: string; fix?: string };
export type Qa = { verdict?: string; score?: number; issues?: QaIssue[] };
export const qaBad = (q: Qa | null) => !!q && (q.verdict === "fail" || (q.issues ?? []).some((i) => i.severity === "critical" || i.severity === "major"));

/** Qaysi qismni tuzatish (mavjud tahrirlash chati turlari): matn muammosi bo'lsa caption, aks holda asosiy vizual. */
export function fixKind(format: string, issues: QaIssue[]): string {
  const serious = issues.filter((i) => i.severity !== "minor");
  const list = serious.length ? serious : issues;
  const isCap = (i: QaIssue) => /caption|hashtag|izoh|matn\b|telegram|copy/i.test(`${i.check ?? ""} ${i.location ?? ""}`);
  if (list.length && list.every(isCap)) return "caption";
  return format === "reels" ? "video" : "slides";
}

export type CriticStage = { rounds: number; last?: number; verdict?: string; score?: number; fixes?: string[]; autoFails?: string[]; at?: string; pending?: number };
export type CriticState = {
  state: "writing" | "critic" | "fixing" | "await_script" | "producing" | "await_final" | "human" | "failed" | "client" | "done";
  script: CriticStage;
  final: CriticStage;
  note?: string;
  log?: string[];
};
export const freshCritic = (): CriticState => ({ state: "writing", script: { rounds: 0 }, final: { rounds: 0 }, log: [] });
export const readCritic = (s: string | null | undefined): CriticState => {
  const c = parseJson<Partial<CriticState>>(s, {});
  return { ...freshCritic(), ...c, script: { rounds: 0, ...(c.script ?? {}) }, final: { rounds: 0, ...(c.final ?? {}) } };
};

/** Bosqich bo'yicha qaror: o'tdi / tuzatish (rounds < 2) / odamga. */
export function decide(passed: boolean, rounds: number): "pass" | "fix" | "human" {
  if (passed) return "pass";
  return rounds < MAX_FIX_ROUNDS ? "fix" : "human";
}

export const STATE_LABEL: Record<CriticState["state"], [string, string]> = {
  writing: ["Ssenariy/kontent yozilmoqda", "run"],
  critic: ["Tanqidchi tekshirmoqda", "run"],
  fixing: ["Tanqidchi izohi bo'yicha tuzatilmoqda", "run"],
  await_script: ["Ssenariy tasdig'ingizni kutmoqda", "warn"],
  producing: ["Video/dizayn tayyorlanmoqda", "run"],
  await_final: ["Tayyor — tasdig'ingizni kutmoqda", "warn"],
  human: ["2 marta tuzatildi — siz ko'ring", "bad"],
  failed: ["Xato — kontent sahifasida qayta urinish", "bad"],
  client: ["Mijoz/tasdiq bosqichida", "ok"],
  done: ["Tasdiqlandi", "ok"],
};

// ───────────────────────── 1. Ko'prik ─────────────────────────

const g = globalThis as unknown as { __cfIshlab?: Map<number, Promise<unknown>> };
const locks = (g.__cfIshlab ??= new Map<number, Promise<unknown>>());
/** Bitta g'oya bo'yicha ketma-ketlik: sync band bo'lsa o'tkazib yuboradi (skip), tanqidchi natijasi navbat kutadi (wait). */
async function withLock<T>(id: number, fn: () => Promise<T>, mode: "skip" | "wait" = "skip"): Promise<T | undefined> {
  const prev = locks.get(id);
  if (prev && mode === "skip") return undefined;
  const run = (async () => { if (prev) await prev.catch(() => {}); return fn(); })();
  const tail = run.catch(() => {});
  locks.set(id, tail);
  try { return await run; } finally { if (locks.get(id) === tail) locks.delete(id); }
}

const link = (b: { slug: string }, tab = "ishlab") => `/zavod?brand=${b.slug}&tab=${tab}`;
const stamp = () => { const t = tashkentNow(); return `${t.date.slice(8, 10)}.${t.date.slice(5, 7)} ${t.hm}`; };
const pushLog = (c: CriticState, s: string) => { c.log = [...(c.log ?? []), `${stamp()} ${s}`].slice(-12); };

async function recentLengths(brandId: number) {
  const rows = await db.cfIdea.findMany({ where: { brandId, format: "reels", status: { in: ["production", "done"] }, length: { not: null } }, orderBy: { updatedAt: "asc" }, select: { length: true } });
  return rows.map((r) => r.length);
}

/** G'oya → ContentItem → mavjud zanjir. Idempotent: allaqachon ishlab chiqarishda bo'lsa o'sha itemId. */
export async function produceIdea(ideaId: number, opts: { hookKey?: string | null; plannedDate?: string | null } = {}): Promise<number> {
  const idea = await db.cfIdea.findUniqueOrThrow({ where: { id: ideaId } });
  if (idea.status === "production" && idea.itemId) return idea.itemId;
  if (idea.status !== "bank") throw new Error("Bu g'oya bankda emas (allaqachon ishlangan yoki rad etilgan)");
  if (!supportedFormat(idea.format)) throw new Error(`Format qo'llanmaydi: ${idea.format}`);
  const hook = chooseHook(idea.hooksJson, opts.hookKey ?? idea.hookKey, idea.hookText || idea.topic);
  const series = idea.seriesId ? await db.cfSeries.findUnique({ where: { id: idea.seriesId } }) : null;
  const length = idea.format === "reels" ? (isLen(idea.length) ? idea.length : nextLength(await recentLengths(idea.brandId))) : null;
  const plan = parseJson<{ t?: string; text?: string }[]>(idea.planJson, []).filter((x) => x?.text);
  const ideaText = [
    `[zavod:g${idea.id}] ${idea.topic}`,
    idea.about && `Nima haqida: ${idea.about}`,
    idea.why && `Nega ishlaydi: ${idea.why}`,
    series && `Seriya: ${series.name}${series.desc ? ` — ${series.desc}` : ""}`,
    plan.length ? `Reja:\n${plan.map((p) => `- ${p.t ? `${p.t}: ` : ""}${p.text}`).join("\n")}` : "",
    `Tanlangan hook (${hook.key}): ${hook.text}`,
    scriptBrief(idea.scriptsJson), // v2.7-port P1: G'oyalarda yozilgan ssenariy
    length ? `Uzunlik: ${LENGTHS[length].name}, ovoz ${LENGTHS[length].w[0]}–${LENGTHS[length].w[1]} so'z` : "",
    `Chaqiruv turi: ${idea.ctaType}. Doim "siz" bilan.`,
  ].filter(Boolean).join("\n");
  const item = await db.contentItem.create({
    data: {
      brandId: idea.brandId, format: idea.format, title: idea.topic.slice(0, 140), ideaText, hook: hook.text,
      source: "agency", pillar: series?.name ?? idea.rubric ?? "", rubric: idea.rubric ?? null,
      purpose: FUNNEL_PURPOSE[idea.funnel] ?? "awareness", status: "idea",
      production: idea.format === "reels" ? "motion" : null,
      durationS: length ? LENGTHS[length].dur : null,
      slides: idea.format === "carousel" ? 8 : idea.format === "stories" ? 4 : null,
      plannedDate: opts.plannedDate ?? null,
    },
  });
  const c = freshCritic();
  pushLog(c, `ishlab chiqarishga berildi (hook ${hook.key})`);
  await db.cfIdea.update({ where: { id: idea.id }, data: { status: "production", itemId: item.id, hookKey: hook.key, hookText: hook.text, length: length ?? idea.length, criticJson: JSON.stringify(c), taste: idea.taste ?? "liked" } });
  try {
    await startChain(item.id);
  } catch (e) {
    c.state = "failed"; pushLog(c, `zanjir boshlanmadi: ${e instanceof Error ? e.message : e}`);
    await db.cfIdea.update({ where: { id: idea.id }, data: { criticJson: JSON.stringify(c) } });
  }
  return item.id;
}

// ───────────────────────── 2. Tanqidchi sikli ─────────────────────────

async function current(itemId: number, kind: string) {
  return db.contentVersion.findFirst({ where: { itemId, kind, isCurrent: true }, orderBy: { id: "desc" } });
}
const fixMsg = (round: number, list: string[]) => `🔎 Tanqidchi (${round}/${MAX_FIX_ROUNDS}-tuzatish): quyidagilarni tuzating, qolganini o'zgartirmang.\n${list.map((x) => `• ${x}`).join("\n")}`;

async function saveCritic(ideaId: number, c: CriticState, fixes?: number) {
  await db.cfIdea.update({ where: { id: ideaId }, data: { criticJson: JSON.stringify(c), ...(fixes != null ? { fixes } : {}) } });
}

/** Bitta g'oya holatini zanjir bilan moslaydi (idempotent; ichki jadval har daqiqa va tab ochilganda chaqiradi). */
export async function syncIdea(ideaId: number) {
  return withLock(ideaId, async () => {
    const idea = await db.cfIdea.findUnique({ where: { id: ideaId } });
    if (!idea || idea.status !== "production" || !idea.itemId) return;
    const brand = await db.brand.findUnique({ where: { id: idea.brandId } });
    const item = await db.contentItem.findUnique({ where: { id: idea.itemId } });
    const c = readCritic(idea.criticJson);
    if (!brand) return;
    if (!item) {
      // kontent o'chirilgan — g'oya bankka qaytadi
      await db.cfIdea.update({ where: { id: idea.id }, data: { status: "bank", itemId: null, criticJson: null, fixes: 0 } });
      return;
    }
    const prev = c.state;
    if (["approved", "published"].includes(item.status)) {
      c.state = "done";
      await db.cfIdea.update({ where: { id: idea.id }, data: { status: "done", criticJson: JSON.stringify(c) } });
      return;
    }
    if (item.status === "client_review" || item.status === "changes_requested") c.state = "client";
    else if (item.chainState === "running") {
      if (c.state !== "fixing") c.state = (await current(item.id, "script")) && item.format === "reels" ? "producing" : "writing";
    } else if (item.chainState === "failed") c.state = "failed";
    else if (item.chainState === "awaiting_script") {
      const sv = await current(item.id, "script");
      if (sv && sv.id !== c.script.last && sv.createdBy === "kf-gate") {
        // P2: sifat darvozasi tasdiqlangan ssenariyni yaxshiladi — tanqidchi qayta ishlamaydi, Sevara qayta tasdiqlaydi
        c.script = { ...c.script, last: sv.id, pending: undefined, at: stamp() };
        c.state = "await_script";
        pushLog(c, "sifat darvozasi ssenariyni yaxshiladi — qayta tasdig'ingizga");
        await saveCritic(idea.id, c);
        return;
      }
      if (sv && sv.id !== c.script.last) {
        const lastRun = await db.agentRun.findFirst({ where: { purpose: "cf-critic", paramsJson: { contains: `"versionId":${sv.id}}` } }, orderBy: { id: "desc" } });
        if (lastRun?.status === "failed" && c.script.pending === sv.id) {
          // tanqidchi ishlamadi — ssenariy baribir Sevaraga (bloklamaymiz)
          c.script = { ...c.script, last: sv.id, pending: undefined, verdict: "error", at: stamp() };
          c.state = "await_script";
          pushLog(c, `tanqidchi ishlamadi: ${(lastRun.errorMessage ?? "").slice(0, 80)} — ssenariy tasdig'ingizga`);
          await saveCritic(idea.id, c);
          await pushNotification({ brandId: brand.id, itemId: item.id, kind: "review", text: `${brand.name}: «${item.title}» ssenariysi tayyor (tanqidchi ishlamadi) — tasdiqlang`, link: `/kontent/${item.id}` });
          return;
        }
        if (c.script.pending !== sv.id || !(await criticRunning(idea.id))) {
          c.script.pending = sv.id;
          c.state = "critic";
          pushLog(c, "tanqidchi ssenariyni tekshirmoqda");
          await saveCritic(idea.id, c);
          await startFactoryRun(idea.brandId, "cf-critic", { ideaId: idea.id, itemId: item.id, versionId: sv.id }, { dedupe: false });
          return;
        }
        c.state = "critic";
      } else if (sv) c.state = c.script.verdict === "pass" ? "await_script" : c.state === "human" ? "human" : c.state;
    } else if (item.chainState === "done") {
      const qv = await current(item.id, "qa");
      if (qv && qv.id !== c.final.last) {
        const q = parseJson<Qa>(qv.payloadJson, {});
        const bad = qaBad(q);
        const issues = (q.issues ?? []).filter((i) => !bad || i.severity !== "minor");
        const d = decide(!bad, c.final.rounds);
        c.final = { ...c.final, last: qv.id, verdict: q.verdict, score: q.score, fixes: issues.map((i) => `${i.location ? `${i.location}: ` : ""}${i.problem ?? ""}${i.fix ? ` → ${i.fix}` : ""}`).slice(0, 8), at: stamp() };
        if (d === "pass") {
          c.state = "await_final";
          pushLog(c, `QA: ${q.verdict} ${q.score ?? ""}`);
          if (c.final.rounds > 0) await pushNotification({ brandId: brand.id, itemId: item.id, kind: "review", text: `${brand.name}: «${item.title}» tuzatildi (QA ${q.score ?? "—"}) — tasdig'ingizni kutmoqda`, link: `/kontent/${item.id}` });
        } else if (d === "fix") {
          c.final.rounds += 1;
          c.state = "fixing";
          pushLog(c, `QA ${q.verdict} ${q.score ?? ""} — ${c.final.rounds}-tuzatish`);
          await saveCritic(idea.id, c, idea.fixes + 1);
          await startChatEdit(item.id, fixKind(item.format, issues), fixMsg(c.final.rounds, c.final.fixes ?? []));
          return;
        } else {
          c.state = "human";
          pushLog(c, `QA ${MAX_FIX_ROUNDS} tuzatishdan keyin ham o'tmadi — Sevaraga`);
          await pushNotification({ brandId: brand.id, itemId: item.id, kind: "bad", text: `${brand.name}: «${item.title}» ${MAX_FIX_ROUNDS} marta tuzatildi, QA hali ham o'tmadi (${q.score ?? "—"}) — ko'rib chiqing`, link: `/kontent/${item.id}` });
        }
      } else if (qv) c.state = c.state === "human" ? "human" : "await_final";
    }
    if (c.state !== prev || JSON.stringify(c) !== idea.criticJson) await saveCritic(idea.id, c);
  });
}

async function criticRunning(ideaId: number) {
  return !!(await db.agentRun.findFirst({ where: { purpose: "cf-critic", status: { in: ["queued", "running"] }, paramsJson: { contains: `"ideaId":${ideaId},` } } }));
}

export async function syncBrand(brandId: number) {
  const ideas = await db.cfIdea.findMany({ where: { brandId, status: "production", itemId: { not: null } }, select: { id: true } });
  for (const i of ideas) {
    try { await syncIdea(i.id); } catch (e) { console.error("[zavod ishlab] sync", i.id, e); }
  }
}

/** Sevara: "yana bir urinish" — joriy bosqich hisoblagichi 1 ga tushadi va tanqidchi qayta ishlaydi */
export async function retryCritic(ideaId: number) {
  const idea = await db.cfIdea.findUniqueOrThrow({ where: { id: ideaId } });
  const c = readCritic(idea.criticJson);
  if (c.state !== "human") throw new Error("Bu kontent hozir tanqidchi navbatida emas");
  const item = idea.itemId ? await db.contentItem.findUnique({ where: { id: idea.itemId } }) : null;
  if (!item) throw new Error("Kontent topilmadi");
  if (item.chainState === "awaiting_script") c.script = { ...c.script, rounds: MAX_FIX_ROUNDS - 1, last: undefined, pending: undefined, verdict: undefined };
  else c.final = { ...c.final, rounds: MAX_FIX_ROUNDS - 1, last: undefined, verdict: undefined };
  c.state = "critic";
  pushLog(c, "Sevara yana bir urinish so'radi");
  await saveCritic(idea.id, c);
  await syncIdea(idea.id);
}

const STANDARD = [
  "Hook in 0–3 s: picture + on-screen text + voice start together; hook ≤14 words; clear question or punch.",
  "Open loop in 3–7 s that is closed at the end.",
  "Every block: one checkable fact (number or name) and one light irony (never mocking people, nations or jobs). No unsourced numbers on screen.",
  "Plain language: sentences ≤12 words, no jargon, no bookish phrases. Always address the viewer with polite 'siz' (never 'sen').",
  "Motion density in the shot list: visual change every 1–1.5 s, no static part >1.5 s, every still image animated.",
  "Typography: Uzbek o‘/g‘ use U+2018; on-screen text inside safe zone y 285–1635 (1080×1920).",
  "Ending: clear CTA matching cta_type (share to a specific person / save / Direct / follow) + loop back to the hook.",
  "Word budget must match the length (short 40–55, medium 70–95, long 110–125 spoken words).",
  "Score out of 100: hook 20, fact+irony 20, plain language 10, motion 20, style 10, safe zone & typography 10, voice & ending 10. pass = score ≥85 AND no automatic fails.",
  "Every fix must say WHERE (block/second), WHAT is wrong and HOW to fix it. 'Make it better' is not accepted.",
];

const criticHandler: FactoryHandler = {
  agent: "cf-critic",
  label: "tanqidchi",
  silent: true,
  link: (b) => link(b),
  params: async ({ brand, params }) => {
    const idea = await db.cfIdea.findUniqueOrThrow({ where: { id: Number(params.ideaId) } });
    const sv = await db.contentVersion.findUniqueOrThrow({ where: { id: Number(params.versionId) } });
    const script = parseJson<Script & Json>(sv.payloadJson, {});
    const c = readCritic(idea.criticJson);
    const series = idea.seriesId ? await db.cfSeries.findUnique({ where: { id: idea.seriesId } }) : null;
    const dnk = readDnk(brand.slug);
    const recent = await db.cfIdea.findMany({ where: { brandId: idea.brandId, status: { in: ["production", "done"] }, id: { not: idea.id } }, orderBy: { updatedAt: "desc" }, take: 3, select: { topic: true, hookText: true, format: true } });
    return {
      kind: "script",
      round: c.script.rounds,
      max_rounds: MAX_FIX_ROUNDS,
      idea: { topic: idea.topic, about: idea.about, why: idea.why, funnel: idea.funnel, cta_type: idea.ctaType, length: idea.length, hook_key: idea.hookKey, hook_text: idea.hookText, series: series?.name ?? null },
      length_rule: isLen(idea.length) ? `${LENGTHS[idea.length].s[0]}–${LENGTHS[idea.length].s[1]} s, ${LENGTHS[idea.length].w[0]}–${LENGTHS[idea.length].w[1]} spoken words` : null,
      piece: script,
      auto: scriptChecks(script, { length: idea.length, ctaType: idea.ctaType, lang: brand.contentLang, bans: dnkBans(dnk), address: dnkAddress(dnk) }),
      previous: c.script.fixes?.length ? { score: c.script.score, fixes: c.script.fixes } : null,
      recent,
      standard: STANDARD,
      pass_score: PASS_SCORE,
    };
  },
  verify: (out) => {
    const o = out as { verdict?: string; score?: number; fixes?: unknown[] };
    const iss: string[] = [];
    if (!["pass", "fix"].includes(String(o.verdict))) iss.push("verdict must be pass or fix");
    if (typeof o.score !== "number" || o.score < 0 || o.score > 100) iss.push("score 0–100");
    if (o.verdict === "fix" && !(o.fixes ?? []).length) iss.push("verdict fix needs at least one concrete fix");
    return iss;
  },
  save: async (ctx) => withLock(Number(ctx.params.ideaId), () => saveCriticResult(ctx), "wait"),
};

async function saveCriticResult({ brand, params, envParams, out }: { brand: Brand; params: Json; envParams: Json; out: Json }): Promise<string | void> {
    const ideaId = Number(params.ideaId), versionId = Number(params.versionId);
    const idea = await db.cfIdea.findUnique({ where: { id: ideaId } });
    if (!idea || idea.status !== "production" || idea.itemId !== Number(params.itemId)) return;
    const item = await db.contentItem.findUnique({ where: { id: idea.itemId } });
    const sv = item ? await current(item.id, "script") : null;
    if (!item || item.chainState !== "awaiting_script" || sv?.id !== versionId) return; // eskirgan — sync qayta boshlaydi
    const o = out as { verdict: string; score: number; fixes: { where: string; what: string; how: string }[]; strong?: string[] };
    const auto = envParams.auto as { fails: string[] };
    const passed = o.verdict === "pass" && o.score >= PASS_SCORE && !auto.fails.length;
    const c = readCritic(idea.criticJson);
    const list = [...auto.fails, ...(o.fixes ?? []).map((f) => `${f.where}: ${f.what} → ${f.how}`)].slice(0, 10);
    const d = decide(passed, c.script.rounds);
    c.script = { ...c.script, last: versionId, pending: undefined, verdict: passed ? "pass" : "fix", score: o.score, fixes: list, autoFails: auto.fails, at: stamp() };
    if (d === "pass") {
      c.state = "await_script";
      pushLog(c, `tanqidchi: PASS ${o.score}/100`);
      await saveCritic(idea.id, c);
      await pushNotification({ brandId: brand.id, itemId: item.id, kind: "review", text: `${brand.name}: «${item.title}» ssenariysi tayyor (tanqidchi ${o.score}/100) — tasdiqlang`, link: `/kontent/${item.id}` });
      return `PASS ${o.score}`;
    }
    if (d === "fix") {
      c.script.rounds += 1;
      c.state = "fixing";
      pushLog(c, `tanqidchi: FIX ${o.score}/100 — ${c.script.rounds}-tuzatish`);
      await saveCritic(idea.id, c, idea.fixes + 1);
      await startChatEdit(item.id, "script", fixMsg(c.script.rounds, list));
      return `FIX ${o.score}`;
    }
    c.state = "human";
    pushLog(c, `tanqidchi: ${MAX_FIX_ROUNDS} tuzatishdan keyin ham ${o.score}/100 — Sevaraga`);
    await saveCritic(idea.id, c);
    await pushNotification({ brandId: brand.id, itemId: item.id, kind: "bad", text: `${brand.name}: «${item.title}» ssenariysi ${MAX_FIX_ROUNDS} marta tuzatildi, tanqidchi hali ${o.score}/100 — siz ko'ring`, link: `/kontent/${item.id}` });
    return `HUMAN ${o.score}`;
}

// ───────────────────────── 3. Haftalik avtopilot ─────────────────────────

export type WeekRow = { id: number; topic: string; format: string; length: string | null; seriesId: number | null; rubric: string | null; star: boolean; source: string; taste: string | null; signal: string; hooksJson: string; hookKey: string | null };

/** Bankdan haftalik tanlov: did (★, o'zi qo'shgan, yoqdi), dalil (signal), keyin seriya xilma-xilligi. */
export function chooseWeek(bank: WeekRow[], n = WEEK_SIZE, recentLens: (string | null)[] = []) {
  const pool = bank.filter((i) => i.taste !== "disliked");
  pool.sort((a, b) =>
    Number(b.star) - Number(a.star)
    || Number(b.source !== "agent") - Number(a.source !== "agent")
    || Number(b.taste === "liked") - Number(a.taste === "liked")
    || Number(!!b.signal) - Number(!!a.signal)
    || Number(parseJson<unknown[]>(b.hooksJson, []).length > 0) - Number(parseJson<unknown[]>(a.hooksJson, []).length > 0)
    || a.id - b.id);
  const picked = pickDiverse(pool.slice(0, Math.max(28, n * 4)), n, (i) => (i.seriesId ? `s${i.seriesId}` : i.rubric ?? i.format));
  const lens = recentLens.slice();
  return picked.map((i) => {
    const length = i.format === "reels" ? nextLength(lens, i.length) : null;
    if (length) lens.push(length);
    return { id: i.id, length, hookKey: chooseHook(i.hooksJson, i.hookKey).key };
  });
}

export const dayOf = (weekStart: string, i: number) => { const d = new Date(weekStart + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10); };

const BANK_SELECT = { id: true, topic: true, format: true, length: true, seriesId: true, rubric: true, star: true, source: true, taste: true, signal: true, hooksJson: true, hookKey: true } as const;

/** Keyingi hafta (dushanba) rejasini tuzadi. Mavjud qoralama qayta tuziladi; tasdiqlangani tegilmaydi. */
export async function buildWeek(brand: Pick<Brand, "id" | "name" | "slug">, reason = "avto", now = new Date()) {
  const weekStart = nextMonday(tashkentNow(now).date);
  const old = await db.cfWeek.findFirst({ where: { brandId: brand.id, weekStart, status: { in: ["draft", "approved"] } }, orderBy: { id: "desc" } });
  if (old?.status === "approved") return old;
  if (old) {
    await db.cfIdea.updateMany({ where: { weekId: old.id, status: "bank" }, data: { weekId: null } });
    await db.cfWeek.update({ where: { id: old.id }, data: { status: "rejected" } });
  }
  const bank = await db.cfIdea.findMany({ where: { brandId: brand.id, status: "bank", weekId: null }, select: BANK_SELECT });
  const sel = chooseWeek(bank.filter((i) => supportedFormat(i.format)), WEEK_SIZE, await recentLengths(brand.id));
  if (!sel.length) {
    await pushNotification({ brandId: brand.id, kind: "bad", text: `${brand.name}: haftalik reja tuzilmadi — bankda g'oya yo'q`, link: link(brand, "hafta") });
    return null;
  }
  const w = await db.cfWeek.create({ data: { brandId: brand.id, weekStart, ideaIds: JSON.stringify(sel.map((s) => s.id)), status: "draft" } });
  for (const s of sel) {
    const i = bank.find((x) => x.id === s.id)!;
    const h = chooseHook(i.hooksJson, s.hookKey, "");
    await db.cfIdea.update({ where: { id: s.id }, data: { weekId: w.id, length: s.length ?? i.length, ...(h.text ? { hookKey: h.key, hookText: h.text } : {}) } });
  }
  await pushNotification({ brandId: brand.id, kind: "review", text: `${brand.name}: ${weekStart} haftasi rejasi tayyor — ${sel.length} ta g'oya. Bitta tugma bilan tasdiqlang (${reason})`, link: link(brand, "hafta") });
  return w;
}

export async function weekIdeas(weekId: number) {
  const w = await db.cfWeek.findUniqueOrThrow({ where: { id: weekId } });
  const ids = parseJson<number[]>(w.ideaIds, []);
  const rows = await db.cfIdea.findMany({ where: { id: { in: ids } } });
  return { week: w, ideas: ids.map((id) => rows.find((r) => r.id === id)).filter((x): x is NonNullable<typeof x> => !!x) };
}

/** Sevara "Haftani tasdiqlash": har g'oya o'z kuniga → ko'prik → zanjir (ssenariy tasdig'i keyin alohida). */
export async function approveWeek(weekId: number) {
  const { week, ideas } = await weekIdeas(weekId);
  if (week.status !== "draft") throw new Error("Bu hafta allaqachon ko'rib chiqilgan");
  const ids = parseJson<number[]>(week.ideaIds, []);
  let n = 0;
  const errors: string[] = [];
  for (const idea of ideas) {
    if (idea.status !== "bank") continue;
    try { await produceIdea(idea.id, { plannedDate: dayOf(week.weekStart, ids.indexOf(idea.id)) }); n++; } catch (e) { errors.push(`${idea.topic}: ${e instanceof Error ? e.message : e}`); }
  }
  await db.cfWeek.update({ where: { id: week.id }, data: { status: "approved", approvedAt: new Date() } });
  return { n, errors };
}

/** Bitta o'rinni bankdagi boshqa g'oyaga almashtirish (qo'shni seriya takrorlanmasin) */
export async function swapWeekItem(weekId: number, idx: number) {
  const { week } = await weekIdeas(weekId);
  if (week.status !== "draft") throw new Error("Faqat tasdiqlanmagan haftada almashtiriladi");
  const ids = parseJson<number[]>(week.ideaIds, []);
  if (idx < 0 || idx >= ids.length) throw new Error("Noto'g'ri o'rin");
  const all = await db.cfIdea.findMany({ where: { id: { in: ids } }, select: BANK_SELECT });
  const key = (i: { seriesId: number | null; rubric: string | null; format: string } | undefined) => (i ? (i.seriesId ? `s${i.seriesId}` : i.rubric ?? i.format) : "");
  const neigh = [ids[idx - 1], ids[idx + 1]].map((id) => key(all.find((x) => x.id === id)));
  const bank = await db.cfIdea.findMany({ where: { brandId: week.brandId, status: "bank", weekId: null, id: { notIn: ids } }, select: BANK_SELECT });
  const cand = chooseWeek(bank.filter((i) => supportedFormat(i.format)), 30);
  const pick = cand.find((c) => !neigh.includes(key(bank.find((b) => b.id === c.id)))) ?? cand[0];
  if (!pick) throw new Error("Almashtirish uchun bankda boshqa g'oya yo'q");
  const old = all.find((x) => x.id === ids[idx]);
  const nb = bank.find((b) => b.id === pick.id)!;
  const lens = all.filter((x, j) => j < idx && x.format === "reels").map((x) => x.length);
  const length = nb.format === "reels" ? nextLength(lens, nb.length ?? old?.length) : null;
  const h = chooseHook(nb.hooksJson, nb.hookKey, "");
  await db.cfIdea.update({ where: { id: ids[idx] }, data: { weekId: null } });
  await db.cfIdea.update({ where: { id: nb.id }, data: { weekId: week.id, length: length ?? nb.length, ...(h.text ? { hookKey: h.key, hookText: h.text } : {}) } });
  ids[idx] = nb.id;
  await db.cfWeek.update({ where: { id: week.id }, data: { ideaIds: JSON.stringify(ids) } });
  return nb.id;
}

export async function rejectWeek(weekId: number) {
  const w = await db.cfWeek.findUniqueOrThrow({ where: { id: weekId } });
  if (w.status !== "draft") throw new Error("Bu hafta allaqachon ko'rib chiqilgan");
  await db.cfIdea.updateMany({ where: { weekId, status: "bank" }, data: { weekId: null } });
  await db.cfWeek.update({ where: { id: weekId }, data: { status: "rejected" } });
}

/** Rejadagi g'oyaning hookini almashtirish (A–E) */
export async function setIdeaHook(ideaId: number, key: string) {
  const idea = await db.cfIdea.findUniqueOrThrow({ where: { id: ideaId } });
  if (idea.status !== "bank") throw new Error("Hook faqat ishlab chiqarishdan oldin o'zgaradi");
  const h = chooseHook(idea.hooksJson, key, "");
  if (h.key !== key || !h.text) throw new Error("Bunday hook yo'q");
  await db.cfIdea.update({ where: { id: ideaId }, data: { hookKey: h.key, hookText: h.text } });
}

// ───────────────────────── asosga ulanish ─────────────────────────

export const handlers: Record<string, FactoryHandler> = { "cf-critic": criticHandler };

export const jobs: FactoryJob[] = [
  // tanqidchi sikli va holatlar: har daqiqa (avtopilotdan qat'i nazar — zavod yoqilgan brendlarda)
  { name: "ishlab-sync", every: "minute", run: async (b) => syncBrand(b.id) },
  // yakshanba 10:00 — keyingi hafta rejasi (allaqachon bo'lsa tegilmaydi)
  {
    name: "ishlab-weekly", every: "weekly", weekday: 0, at: "10:00", autopilot: true,
    run: async (b) => {
      const ws = nextMonday(tashkentNow().date);
      const has = await db.cfWeek.findFirst({ where: { brandId: b.id, weekStart: ws, status: { in: ["draft", "approved"] } } });
      // v2.7-port P1: 10 mavzu ⚡ reyting (7 tasi kunlarga, 3 tasi zaxira)
      if (!has) await (await import("./goyalar")).buildWeekRanked(b, "yakshanba avtopilot");
    },
  },
  // har kuni 10:00 — boshlangan hafta hali tasdiqlanmagan bo'lsa eslatma
  {
    name: "ishlab-remind", every: "daily", at: "10:00", autopilot: true,
    run: async (b) => {
      const today = tashkentNow().date;
      const w = await db.cfWeek.findFirst({ where: { brandId: b.id, status: "draft", weekStart: { lte: today } }, orderBy: { id: "desc" } });
      if (w && dayOf(w.weekStart, 6) >= today) await pushNotification({ brandId: b.id, kind: "review", text: `${b.name}: ${w.weekStart} haftasi rejasi hali tasdiqlanmagan — bitta tugma kifoya`, link: link(b, "hafta") });
    },
  },
];
