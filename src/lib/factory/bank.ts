import { db } from "@/lib/db";
import { learnBrief } from "./learn";
import { parseRubrics, type Rubric } from "@/lib/m11";
import { getSetting, parseJson, startFactoryRun, type Brand, type CfSettingRow, type FactoryHandler, type FactoryJob, type Json } from "./core";

/**
 * Modul B (F72) — Tahlilchi + g'oyalar banki + 5 hook + seriyalar.
 * cf-analyst  → CfInsight (har kuni 07:00, avtopilot)
 * cf-ideagen  → CfIdea (bank maqsadga yetguncha; xilma-xillik KODDA tekshiriladi, agentga ishonilmaydi)
 * cf-ideagen-hooks → egasi qo'shgan g'oyaga 5 hook + reja (agent cf-ideagen, params.mode = "hooks")
 * Mantiq manbai: manba studiya app/ideagen.py, app/analyst.py (faqat o'qilgan; brend/kategoriyalar olinmagan).
 */

// ---------------- doimiylar ----------------
export const HOOK_KEYS = ["A", "B", "C", "D", "E"] as const;
export const HOOK_TYPES: Record<string, string> = { A: "provokatsiya / mif-flip", B: "shok raqam", C: "“siz” muammosi", D: "savol", E: "kinoya" };
export const HOOK_MAX_WORDS = 14;
export const FORMATS = ["reels", "carousel", "post", "stories"] as const;
export const FUNNELS = ["attention", "trust", "sale"] as const;
export const CTAS = ["save", "share", "dm", "follow", "partner"] as const;
export const LENGTHS = ["short", "medium", "long"] as const;
export const LENGTH_SEC: Record<string, string> = { short: "15–25 s", medium: "30–45 s", long: "55–65 s" };
/** bitta agent javobida ko'pi bilan */
export const BATCH_MAX = 15;
/** ketma-ket avtomatik to'ldirish raundlari (bitta bosish / bitta avtopilot tsikli) */
export const MAX_ROUNDS = 6;

export const FUNNEL_UZ: Record<string, string> = { attention: "E'tibor", trust: "Ishonch", sale: "Sotuv" };
export const CTA_UZ: Record<string, string> = { save: "Saqlash", share: "Ulashish", dm: "Direct", follow: "Obuna", partner: "Hamkorlik" };
export const FORMAT_UZ: Record<string, string> = { reels: "Reels", carousel: "Karusel", post: "Post", stories: "Stories", any: "Har qanday" };
export const LENGTH_UZ: Record<string, string> = { short: "Qisqa", medium: "O'rta", long: "Uzun" };
export const STATUS_UZ: Record<string, string> = { bank: "Bankda", production: "Ishlab chiqarishda", done: "Tayyor", rejected: "Rad etilgan" };

// ---------------- turlar ----------------
export type Hook = { key: string; type: string; text: string; recommended?: boolean };
export type PlanBeat = { t: string; text: string };
export type CleanIdea = {
  topic: string; seriesId: number | null; rubric: string | null; format: string; length: string | null;
  funnel: string; ctaType: string; about: string; why: string; signal: string; audience: string; plan: PlanBeat[]; hooks: Hook[];
};
export type IdeaLite = { id?: number; topic: string; rubric: string | null; seriesId: number | null; format: string; funnel: string; status: string; length?: string | null };
export type SeriesLite = { id: number; name: string; rubric: string | null; format: string; desc?: string; active: boolean };
export type BatchCtx = { rubrics: Rubric[]; series: SeriesLite[]; target: number; n: number; recentTitles?: string[]; seriesId?: number | null };
export type Rejected = { topic: string; reason: string };

// ---------------- matn yordamchilari ----------------
const AP = /['’ʻ`‘ʼ]/g;
const STOP = new Set(["va", "bilan", "uchun", "nima", "nimaga", "qanday", "nega", "bu", "shu", "bir", "eng", "har", "siz", "sizning", "biz", "men", "haqida", "yoki", "emas", "kerak", "ham", "edi", "deb", "the", "and", "как", "что", "это", "для"]);
export const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
export function normTopic(s: string) {
  return s.toLowerCase().replace(AP, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
/** ma'noli so'zlar (qisqa va yordamchi so'zlarsiz) */
export function tokens(s: string): Set<string> {
  return new Set(normTopic(s).split(" ").filter((w) => w.length > 2 && !STOP.has(w)));
}
/** o'zbekcha qo'shimchalar ko'p: bir so'z ikkinchisining boshi bo'lsa (≥3 harf) yoki boshidagi 4 harf bir xil — bitta o'zak */
const sameStem = (a: string, b: string) => {
  const [x, y] = a.length <= b.length ? [a, b] : [b, a];
  return y.startsWith(x) || (x.length >= 4 && x.slice(0, 4) === y.slice(0, 4));
};
export function similarity(a: string, b: string) {
  if (normTopic(a) === normTopic(b)) return 1;
  const A = [...tokens(a)], B = [...tokens(b)];
  if (!A.length || !B.length) return 0;
  const used = new Set<number>();
  let m = 0;
  for (const x of A) {
    const j = B.findIndex((y, k) => !used.has(k) && sameStem(x, y));
    if (j >= 0) { used.add(j); m++; }
  }
  return m / (A.length + B.length - m);
}
/** takror: bir xil yoki juda o'xshash mavzu (Jaccard ≥ 0.6, kamida 2 ta ma'noli so'z) */
export function findRepeat(topic: string, others: string[]): string | null {
  const t = tokens(topic);
  for (const o of others) {
    if (normTopic(o) === normTopic(topic)) return o;
    if (t.size >= 2 && tokens(o).size >= 2 && similarity(topic, o) >= 0.6) return o;
  }
  return null;
}

// ---------------- hook va g'oya tekshiruvi ----------------
export function checkHooks(raw: unknown): { hooks: Hook[]; issues: string[] } {
  const issues: string[] = [];
  const arr = Array.isArray(raw) ? raw : [];
  const by: Record<string, Hook> = {};
  for (const h of arr) {
    if (!h || typeof h !== "object") continue;
    const o = h as Record<string, unknown>;
    const key = String(o.key ?? "").trim().toUpperCase();
    const text = String(o.text ?? "").replace(/\s+/g, " ").trim();
    if (!HOOK_KEYS.includes(key as (typeof HOOK_KEYS)[number])) continue;
    if (by[key]) { issues.push(`hook ${key} takrorlangan`); continue; }
    by[key] = { key, type: String(o.type ?? "").trim() || HOOK_TYPES[key], text };
  }
  const hooks: Hook[] = [];
  const seen = new Set<string>();
  for (const k of HOOK_KEYS) {
    const h = by[k];
    if (!h || !h.text) { issues.push(`hook ${k} yo'q`); continue; }
    if (wordCount(h.text) > HOOK_MAX_WORDS) issues.push(`hook ${k} ${wordCount(h.text)} so'z (≤${HOOK_MAX_WORDS})`);
    const n = normTopic(h.text);
    if (seen.has(n)) issues.push(`hook ${k} boshqasi bilan bir xil`);
    seen.add(n);
    hooks.push(h);
  }
  return { hooks, issues };
}

/** hook_recommended: "B — sabab" → shu hookka belgi */
export function markRecommended(hooks: Hook[], rec: unknown): Hook[] {
  const k = String(rec ?? "").trim().toUpperCase().match(/^[A-E]\b/)?.[0];
  return hooks.map((h) => (k && h.key === k ? { ...h, recommended: true } : { key: h.key, type: h.type, text: h.text }));
}

export function cleanPlan(raw: unknown): PlanBeat[] {
  return (Array.isArray(raw) ? raw : [])
    .filter((b) => b && typeof b === "object" && String((b as Json).text ?? "").trim())
    .map((b) => ({ t: String((b as Json).t ?? "").slice(0, 20), text: String((b as Json).text).trim().slice(0, 400) }))
    .slice(0, 7);
}

const s = (v: unknown, max = 600) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Agent bergan bitta g'oyani tozalash. Yaroqsiz bo'lsa — sabab. */
export function cleanIdea(raw: unknown, ctx: Pick<BatchCtx, "rubrics" | "series">): { idea?: CleanIdea; reason?: string } {
  if (!raw || typeof raw !== "object") return { reason: "format buzilgan" };
  const x = raw as Json;
  const topic = s(x.topic, 140);
  if (topic.length < 3) return { reason: "mavzu yo'q" };
  const about = s(x.about, 900);
  if (about.length < 20) return { reason: "tavsif (about) juda qisqa" };
  const sname = typeof x.series === "string" ? x.series.trim().toLowerCase() : "";
  const sid = Number(x.series_id);
  const ser = ctx.series.find((z) => z.active && ((sname && z.name.trim().toLowerCase() === sname) || (Number.isInteger(sid) && z.id === sid)));
  let format = s(x.format, 20).toLowerCase();
  if (ser && ser.format !== "any") format = ser.format;
  if (!(FORMATS as readonly string[]).includes(format)) return { reason: `format noto'g'ri: ${format || "-"}` };
  let rubric: string | null = s(x.rubric, 30) || null;
  const keys = ctx.rubrics.map((r) => r.key);
  if (keys.length) {
    if (!rubric || !keys.includes(rubric)) rubric = ser?.rubric && keys.includes(ser.rubric) ? ser.rubric : null;
    if (!rubric) return { reason: "rubrika ko'rsatilmagan yoki noto'g'ri" };
  } else rubric = ser?.rubric ?? null;
  let length: string | null = null;
  if (format === "reels") {
    length = s(x.length, 10).toLowerCase();
    if (!(LENGTHS as readonly string[]).includes(length)) return { reason: "reels uzunligi (short/medium/long) yo'q" };
  }
  let funnel = s(x.funnel, 12).toLowerCase();
  if (!(FUNNELS as readonly string[]).includes(funnel)) funnel = "attention";
  if (ctx.rubrics.find((r) => r.key === rubric)?.offer) funnel = "sale";
  let ctaType = s(x.cta_type, 12).toLowerCase();
  if (!(CTAS as readonly string[]).includes(ctaType)) ctaType = funnel === "sale" ? "dm" : "save";
  const plan = cleanPlan(x.plan);
  if (plan.length < 2) return { reason: "reja (plan) 2 bo'lakdan kam" };
  const hk = checkHooks(x.hooks);
  if (hk.issues.length) return { reason: hk.issues.join(", ") };
  return { idea: { topic, seriesId: ser?.id ?? null, rubric, format, length, funnel, ctaType, about, why: s(x.why, 400), signal: s(x.signal, 400), audience: s(x.audience, 200), plan, hooks: markRecommended(hk.hooks, x.hook_recommended) } };
}

// ---------------- xilma-xillik (kodda) ----------------
/** rubrika bo'yicha bankdagi yuqori chegara: ulush × maqsad × 1.2 (kamida 2) */
export function rubricCaps(rubrics: Rubric[], target: number): Record<string, number> {
  return Object.fromEntries(rubrics.map((r) => [r.key, Math.max(2, Math.ceil((target * r.share) / 100 * 1.2))]));
}
export function seriesCap(activeSeries: number, target: number) {
  return activeSeries ? Math.max(4, Math.ceil((target / activeSeries) * 1.5)) : Infinity;
}

/**
 * Agent javobidagi g'oyalarni bankka qabul qilish. Qoidalar:
 * 1) maydonlar to'g'ri, 5 hook (A–E, ≤14 so'z), reja; 2) takror yo'q (bank, rad etilganlar, tayyor kontent, shu javob ichida);
 * 3) rubrika ulushi (bankdagi chegara + bitta javobda ≤40%); 4) sotuv ≤25%; 5) uzun reels ≤35%; 6) seriya chegarasi.
 * Seriya rejimida (egasi aniq seriya so'ragan) 3 va 6 qo'llanmaydi.
 */
export function acceptBatch(existing: IdeaLite[], candidates: unknown[], ctx: BatchCtx): { accepted: CleanIdea[]; rejected: Rejected[] } {
  const accepted: CleanIdea[] = [];
  const rejected: Rejected[] = [];
  const seriesMode = !!ctx.seriesId;
  const caps = rubricCaps(ctx.rubrics, ctx.target);
  const sCap = seriesCap(ctx.series.filter((x) => x.active).length, ctx.target);
  const inBank = (f: (i: IdeaLite) => boolean) => existing.filter((i) => i.status === "bank" && f(i)).length;
  const topics = [...existing.map((i) => i.topic), ...(ctx.recentTitles ?? [])];
  const n = Math.max(1, ctx.n);
  const perBatchRubric = Math.max(2, Math.ceil(n * 0.4));
  const saleMax = Math.max(1, Math.ceil(n * 0.25));
  const longMax = Math.max(1, Math.ceil(n * 0.35));
  for (const raw of candidates) {
    const name = raw && typeof raw === "object" ? String((raw as Json).topic ?? "?").slice(0, 80) : "?";
    if (accepted.length >= n) { rejected.push({ topic: name, reason: "so'ralganidan ortiq" }); continue; }
    const c = cleanIdea(raw, ctx);
    if (!c.idea) { rejected.push({ topic: name, reason: c.reason! }); continue; }
    const i = c.idea;
    if (seriesMode && !i.seriesId) {
      const ser = ctx.series.find((z) => z.id === ctx.seriesId);
      i.seriesId = ctx.seriesId!;
      if (ser && ser.format !== "any" && i.format !== ser.format) { rejected.push({ topic: i.topic, reason: `seriya formati ${ser.format}` }); continue; }
    }
    const rep = findRepeat(i.topic, [...topics, ...accepted.map((a) => a.topic)]);
    if (rep) { rejected.push({ topic: i.topic, reason: `takror: «${rep}» ga o'xshash` }); continue; }
    if (!seriesMode && i.rubric) {
      const cap = caps[i.rubric];
      const have = inBank((x) => x.rubric === i.rubric) + accepted.filter((a) => a.rubric === i.rubric).length;
      if (cap != null && have >= cap) { rejected.push({ topic: i.topic, reason: `rubrika «${i.rubric}» bankda to'lgan (${cap})` }); continue; }
      if (accepted.filter((a) => a.rubric === i.rubric).length >= perBatchRubric) { rejected.push({ topic: i.topic, reason: `bitta javobda «${i.rubric}» ko'p` }); continue; }
    }
    if (i.funnel === "sale" && accepted.filter((a) => a.funnel === "sale").length >= saleMax) { rejected.push({ topic: i.topic, reason: "sotuv g'oyalari ulushi oshdi" }); continue; }
    if (i.length === "long" && accepted.filter((a) => a.length === "long").length >= longMax) { rejected.push({ topic: i.topic, reason: "uzun reels ulushi oshdi" }); continue; }
    if (!seriesMode && i.seriesId && inBank((x) => x.seriesId === i.seriesId) + accepted.filter((a) => a.seriesId === i.seriesId).length >= sCap) {
      rejected.push({ topic: i.topic, reason: "seriya bankda to'lgan" }); continue;
    }
    accepted.push(i);
  }
  return { accepted, rejected };
}

/** Butun javob bo'yicha muammolar (verify) — bo'lsa agent bir marta feedback bilan qayta yozadi */
export function batchIssues(res: { accepted: CleanIdea[]; rejected: Rejected[] }, ctx: BatchCtx): string[] {
  const out: string[] = [];
  const n = Math.max(1, ctx.n);
  const a = res.accepted;
  if (a.length < Math.ceil(n * 0.6)) {
    const why = [...new Set(res.rejected.map((r) => r.reason))].slice(0, 5).join("; ");
    out.push(`only ${a.length}/${n} ideas passed code checks (${why}) — write NEW topics that avoid these problems`);
  }
  if (!ctx.seriesId && n >= 6) {
    if (new Set(a.map((x) => x.funnel)).size < 2) out.push("mix funnel stages: attention, trust and sale");
    if (new Set(a.map((x) => x.format)).size < 2 && ctx.series.every((z) => z.format === "any")) out.push("mix formats (reels, carousel, post, stories)");
    const need = Math.min(3, ctx.rubrics.length);
    if (need >= 2 && new Set(a.map((x) => x.rubric)).size < need) out.push(`cover at least ${need} different rubrics`);
  }
  return out;
}

/** Bank xilma-xilligi (UI): rubrika ulushi maqsadga nisbatan, format, funnel */
export function diversity(bank: IdeaLite[], rubrics: Rubric[], target: number) {
  const caps = rubricCaps(rubrics, target);
  const total = bank.length || 1;
  const rub = rubrics.map((r) => {
    const count = bank.filter((i) => i.rubric === r.key).length;
    const want = Math.round((target * r.share) / 100);
    return { key: r.key, name: r.name, share: r.share, count, want, cap: caps[r.key], pct: Math.round((count / total) * 100), state: count > caps[r.key] ? "over" : count < Math.ceil(want / 2) ? "low" : "ok" };
  });
  const by = (k: keyof IdeaLite) => bank.reduce<Record<string, number>>((m, i) => { const v = String(i[k] ?? "-"); m[v] = (m[v] ?? 0) + 1; return m; }, {});
  const warnings: string[] = [];
  for (const r of rub) {
    if (r.state === "over") warnings.push(`«${r.name}» rubrikasi ko'payib ketgan (${r.count} > ${r.cap})`);
    if (r.state === "low" && bank.length >= 10) warnings.push(`«${r.name}» rubrikasi kam (${r.count} / ${r.want})`);
  }
  const fm = by("format");
  if (bank.length >= 10 && Object.keys(fm).length < 2) warnings.push("Hamma g'oya bitta formatda");
  return { rubrics: rub, formats: fm, funnels: by("funnel"), warnings };
}

/** Sevaraning didi: yoqqan (★, 👍, o'zi qo'shgan, ishlab chiqarilgan) va yoqmagan (👎, rad etilgan) */
export function tasteOf(ideas: { topic: string; about: string; format: string; star: boolean; taste: string | null; status: string; source: string; rejectReason?: string }[], n = 12) {
  const liked = ideas.filter((i) => i.taste !== "disliked" && i.status !== "rejected" && (i.star || i.taste === "liked" || i.source === "owner" || i.status === "production" || i.status === "done"));
  const bad = ideas.filter((i) => i.taste === "disliked" || i.status === "rejected");
  return { liked: liked.slice(-n).map((i) => `[${i.format}] ${i.topic}: ${i.about.slice(0, 160)}`), disliked: bad.slice(-n).map((i) => i.topic + (i.rejectReason ? ` — sabab: ${i.rejectReason.slice(0, 150)}` : "")) };
}

type Insight = { notes?: string; works?: { pattern: string; evidence: string }[]; hot_topics?: { topic: string; series?: string | null; rubric?: string; audience?: string; funnel?: string; signal?: string }[]; mix_rule?: string; own_results?: string; avoid?: string[]; audience_notes?: string; seasonal?: { date: string; name: string; idea: string }[]; competitor_recent?: { profile: string; topic: string }[] };
/** tahlilchi xulosasi — g'oya beruvchiga qisqa matn */
export function insightBrief(ins: Insight | null, at?: string) {
  if (!ins) return "ANALYST: no insights yet.";
  const o = [`ANALYST (${at ?? "?"}): ${ins.notes ?? ""}`];
  for (const w of (ins.works ?? []).slice(0, 8)) o.push(`works: ${w.pattern} — ${w.evidence}`);
  for (const h of (ins.hot_topics ?? []).slice(0, 20)) o.push(`hot: ${h.topic} [${h.series ?? h.rubric ?? "-"}] ${h.audience ?? ""} — ${h.signal ?? ""}`);
  for (const x of (ins.seasonal ?? []).slice(0, 6)) o.push(`season: ${x.date} ${x.name} — ${x.idea}`);
  for (const c of (ins.competitor_recent ?? []).slice(0, 10)) o.push(`competitor did: ${c.profile}: ${c.topic}`);
  if (ins.avoid?.length) o.push(`avoid: ${ins.avoid.slice(0, 10).join("; ")}`);
  if (ins.audience_notes) o.push(`audience: ${ins.audience_notes}`);
  if (ins.mix_rule) o.push(`mix: ${ins.mix_rule}`);
  return o.join("\n").slice(0, 4000);
}

/** bank to'ldirish qarori (avtopilot har daqiqa) — sof funksiya, unit sinovda */
export function refillDecision(bankCount: number, target: number, last: { status: string; at: number; accepted: number | null } | null, now = Date.now()): { go: boolean; n: number; why: string } {
  const need = target - bankCount;
  if (need <= 0) return { go: false, n: 0, why: "bank to'la" };
  if (last && ["queued", "running"].includes(last.status)) return { go: false, n: 0, why: "ish ketyapti" };
  if (last?.status === "failed" && now - last.at < 30 * 60e3) return { go: false, n: 0, why: "xatodan keyin 30 daqiqa kutish" };
  if (last?.status === "succeeded" && last.accepted === 0 && now - last.at < 60 * 60e3) return { go: false, n: 0, why: "oxirgi javobda yangi g'oya bo'lmadi — 1 soat kutish" };
  return { go: true, n: Math.min(BATCH_MAX, need + 2), why: `${need} ta yetishmaydi` };
}

// ---------------- baza yordamchilari ----------------
export type AnalystConfig = { competitors: string[]; directQuestions: string[] };
/**
 * Tahlilchi sozlamasi (raqobatchilar, Direct savollari). Alohida maydon yo'q — CfInsight qatori json.kind="config".
 * (Integratorga so'rov: CfSetting.analystJson maydoni — keyin shu funksiya ichida ko'chiriladi.)
 */
export async function analystConfig(brandId: number): Promise<AnalystConfig & { id: number | null }> {
  const rows = await db.cfInsight.findMany({ where: { brandId, json: { startsWith: '{"kind":"config"' } }, orderBy: { id: "desc" }, take: 1 });
  const j = parseJson<Partial<AnalystConfig>>(rows[0]?.json, {});
  return { id: rows[0]?.id ?? null, competitors: j.competitors ?? [], directQuestions: j.directQuestions ?? [] };
}
export async function saveAnalystConfig(brandId: number, c: AnalystConfig) {
  const json = JSON.stringify({ kind: "config", ...c });
  const cur = await analystConfig(brandId);
  if (cur.id) await db.cfInsight.update({ where: { id: cur.id }, data: { json } });
  else await db.cfInsight.create({ data: { brandId, json } });
}
/** oxirgi tahlil (config qatorlari hisobga olinmaydi) */
export async function latestInsight(brandId: number) {
  const r = await db.cfInsight.findFirst({ where: { brandId, json: { startsWith: '{"kind":"insight"' } }, orderBy: { id: "desc" } });
  return r ? { id: r.id, at: r.createdAt.toISOString(), json: parseJson<Insight & Json>(r.json, {}) } : null;
}
export async function insightHistory(brandId: number, take = 8) {
  const rows = await db.cfInsight.findMany({ where: { brandId, json: { startsWith: '{"kind":"insight"' } }, orderBy: { id: "desc" }, take, select: { id: true, createdAt: true, json: true } });
  return rows.map((r) => { const j = parseJson<Insight>(r.json, {}); return { id: r.id, at: r.createdAt.toISOString(), topics: j.hot_topics?.length ?? 0, summary: (j.notes ?? "").slice(0, 160) }; });
}

export async function activeSeries(brandId: number): Promise<SeriesLite[]> {
  const rows = await db.cfSeries.findMany({ where: { brandId, active: true }, orderBy: { id: "asc" } });
  return rows.map((r) => ({ id: r.id, name: r.name, rubric: r.rubric, format: r.format, desc: r.desc, active: r.active }));
}
async function recentPieces(brandId: number) {
  const rows = await db.contentItem.findMany({ where: { brandId }, orderBy: { id: "desc" }, take: 20, select: { title: true, format: true, rubric: true, status: true } });
  return rows;
}
async function recentTitles(brandId: number) {
  const rows = await db.contentItem.findMany({ where: { brandId }, orderBy: { id: "desc" }, take: 60, select: { title: true } });
  return rows.map((r) => r.title).filter(Boolean) as string[];
}
async function allIdeas(brandId: number) {
  return db.cfIdea.findMany({ where: { brandId }, orderBy: { id: "asc" } });
}
const lite = (i: { id: number; topic: string; rubric: string | null; seriesId: number | null; format: string; funnel: string; status: string; length: string | null }): IdeaLite =>
  ({ id: i.id, topic: i.topic, rubric: i.rubric, seriesId: i.seriesId, format: i.format, funnel: i.funnel, status: i.status, length: i.length });

async function batchCtx(brand: Brand, params: Json) {
  const st = await getSetting(brand.id);
  const ideas = await allIdeas(brand.id);
  const series = await activeSeries(brand.id);
  const rubrics = parseRubrics(brand.rubricsJson);
  const seriesId = Number(params.seriesId) || null;
  const bankCount = ideas.filter((i) => i.status === "bank").length;
  const n = Math.min(BATCH_MAX, Math.max(1, Number(params.n) || (seriesId ? 5 : Math.max(5, st.bankTarget - bankCount + 2))));
  const ctx: BatchCtx = { rubrics, series, target: st.bankTarget, n, recentTitles: await recentTitles(brand.id), seriesId };
  return { st, ideas, series, rubrics, ctx, bankCount };
}

const ideasOf = (out: Json) => (Array.isArray(out.ideas) ? (out.ideas as unknown[]) : []);

/** hooks uchun ishni navbatga (bitta g'oyaga bitta) */
export async function startHooksRun(brandId: number, ideaId: number) {
  const p = JSON.stringify({ ideaId });
  const ex = await db.agentRun.findFirst({ where: { brandId, purpose: "cf-ideagen-hooks", paramsJson: p, status: { in: ["queued", "running"] } } });
  if (ex) return ex.id;
  return startFactoryRun(brandId, "cf-ideagen-hooks", { ideaId }, { dedupe: false });
}
/** seriya uchun g'oyalar (shu seriya bo'yicha ish ketayotgan bo'lsa — o'sha) */
export async function startSeriesRun(brandId: number, seriesId: number, n = 5) {
  const pend = await db.agentRun.findMany({ where: { brandId, purpose: "cf-ideagen", status: { in: ["queued", "running"] } } });
  const same = pend.find((r) => parseJson<Json>(r.paramsJson, {}).seriesId === seriesId);
  if (same) return same.id;
  return startFactoryRun(brandId, "cf-ideagen", { seriesId, n }, { dedupe: false });
}

// ---------------- handlerlar ----------------
export const handlers: Record<string, FactoryHandler> = {
  "cf-analyst": {
    agent: "cf-analyst",
    label: "tahlil (trend va raqobatchilar)",
    link: (b) => `/zavod?brand=${b.slug}&tab=tahlil`,
    webSearch: true,
    params: async ({ brand }) => {
      const cfg = await analystConfig(brand.id);
      const prev = await latestInsight(brand.id);
      const tools: Json = {};
      for (const a of ["trend-scout", "competitor-analyst"]) {
        const r = await db.agentRun.findFirst({ where: { brandId: brand.id, agent: a, status: "succeeded" }, orderBy: { id: "desc" } });
        if (r?.outputJson) tools[a] = { at: r.createdAt.toISOString().slice(0, 10), output: parseJson<Json>(r.outputJson, {}) };
      }
      return {
        previous: prev?.json ?? null,
        series: (await activeSeries(brand.id)).map((x) => ({ name: x.name, rubric: x.rubric, format: x.format, desc: x.desc })),
        rubrics: parseRubrics(brand.rubricsJson),
        recent: await recentPieces(brand.id),
        metrics: null,
        learn: await learnBrief(brand.id),
        watchlist: cfg.competitors,
        tracked_accounts: await (await import("@/lib/kuzatuv-data")).trackedBrief(brand.id), // v2.7-port P5: kuzatuv akkauntlari ma'lumoti (null — hali yo'q)
        ig_handle: brand.igHandle || null,
        direct_questions: cfg.directQuestions,
        empty_fields: [...(brand.igHandle ? [] : ["ig_handle"]), ...(cfg.directQuestions.length ? [] : ["direct_questions"])],
        tool_reports: tools,
      };
    },
    verify: (out, { brand }) => {
      const iss: string[] = [];
      const hot = Array.isArray(out.hot_topics) ? (out.hot_topics as Json[]) : [];
      if (hot.length < 6) iss.push(`give at least 10 hot_topics (got ${hot.length})`);
      if (hot.some((h) => !String(h.signal ?? "").trim())) iss.push("every hot topic needs a signal (evidence or 'guess')");
      const keys = parseRubrics(brand.rubricsJson).map((r) => r.key);
      const need = Math.min(3, keys.length);
      if (need >= 2 && new Set(hot.map((h) => String(h.rubric ?? "")).filter((k) => keys.includes(k))).size < need) iss.push(`hot_topics must cover at least ${need} rubrics: ${keys.join(", ")}`);
      return iss;
    },
    save: async ({ brand, run, out }) => {
      await db.cfInsight.create({ data: { brandId: brand.id, runId: run.id, json: JSON.stringify({ kind: "insight", ...out }) } });
      const n = Array.isArray(out.hot_topics) ? out.hot_topics.length : 0;
      return `${brand.name}: tahlil tayyor — ${n} ta issiq mavzu`;
    },
  },

  "cf-ideagen": {
    agent: "cf-ideagen",
    label: "g'oyalar banki",
    link: (b) => `/zavod?brand=${b.slug}&tab=bank`,
    params: async ({ brand, params }) => {
      const { st, ideas, series, rubrics, ctx, bankCount } = await batchCtx(brand, params);
      const caps = rubricCaps(rubrics, st.bankTarget);
      const bank = ideas.filter((i) => i.status === "bank");
      const ins = await latestInsight(brand.id);
      const focus = ctx.seriesId ? series.find((x) => x.id === ctx.seriesId) ?? null : null;
      const sv = (x: SeriesLite) => ({ name: x.name, rubric: x.rubric, format: x.format, desc: x.desc, in_bank: bank.filter((i) => i.seriesId === x.id).length, full: bank.filter((i) => i.seriesId === x.id).length >= seriesCap(series.length, st.bankTarget) });
      return {
        n: ctx.n,
        insight: ins ? { at: ins.at.slice(0, 10), ...ins.json } : null,
        series: focus ? [sv(focus)] : series.map(sv),
        rubrics: rubrics.map((r) => ({ ...r, in_bank: bank.filter((i) => i.rubric === r.key).length, cap: caps[r.key], full: bank.filter((i) => i.rubric === r.key).length >= caps[r.key] })),
        recent: await recentPieces(brand.id),
        existing: [...ideas.map((i) => i.topic), ...(ctx.recentTitles ?? [])].slice(-200),
        taste: tasteOf(ideas),
        lengths_needed: { short: 0.4, medium: 0.3, long: 0.3 },
        formats: focus && focus.format !== "any" ? [focus.format] : [...FORMATS],
        owner_hint: focus ? `All ${ctx.n} ideas belong to the owner's series «${focus.name}» (series field = this name). ${focus.desc ?? ""}`.trim() : "",
        bank_count: bankCount,
        target: st.bankTarget,
        learn: await learnBrief(brand.id),
        hook_types: HOOK_TYPES,
        mix: "funnel attention ≈50%, trust ≈30%, sale ≤20% (sale only for offer rubric); spread rubrics by share, skip full ones",
      };
    },
    verify: async (out, { brand, params }) => {
      const { ideas, ctx } = await batchCtx(brand, params);
      return batchIssues(acceptBatch(ideas.map(lite), ideasOf(out), ctx), ctx);
    },
    save: async ({ brand, params, out }) => {
      const { ideas, ctx } = await batchCtx(brand, params);
      const res = acceptBatch(ideas.map(lite), ideasOf(out), ctx);
      for (const i of res.accepted) {
        await db.cfIdea.create({
          data: {
            brandId: brand.id, seriesId: i.seriesId, topic: i.topic, rubric: i.rubric, format: i.format, length: i.length, funnel: i.funnel, ctaType: i.ctaType,
            about: i.about, why: i.audience ? `${i.why}${i.why ? " " : ""}(${i.audience})` : i.why, signal: i.signal,
            planJson: JSON.stringify(i.plan), hooksJson: JSON.stringify(i.hooks), source: "agent",
          },
        });
      }
      out.bank_result = { accepted: res.accepted.length, rejected: res.rejected };
      // bank maqsadga yetmagan bo'lsa — keyingi raund (bir necha soniyadan keyin, bu ish tugagach)
      const round = Number(params.round) || 1;
      const st = await getSetting(brand.id);
      const left = st.bankTarget - (await db.cfIdea.count({ where: { brandId: brand.id, status: "bank" } }));
      if (!ctx.seriesId && left > 0 && res.accepted.length > 0 && round < MAX_ROUNDS && st.enabled) {
        setTimeout(() => { void startFactoryRun(brand.id, "cf-ideagen", { round: round + 1 }).catch(() => {}); }, Number(process.env.CF_ROUND_DELAY_MS ?? 1500));
      }
      const focus = ctx.seriesId ? ctx.series.find((x) => x.id === ctx.seriesId)?.name : null;
      return `${brand.name}: ${focus ? `«${focus}» seriyasiga` : "bankka"} ${res.accepted.length} ta yangi g'oya qo'shildi${res.rejected.length ? ` (${res.rejected.length} tasi tekshiruvdan o'tmadi)` : ""}`;
    },
  },

  "cf-ideagen-hooks": {
    agent: "cf-ideagen",
    label: "5 hook",
    link: (b) => `/zavod?brand=${b.slug}&tab=bank`,
    params: async ({ brand, params }) => {
      const i = await db.cfIdea.findFirstOrThrow({ where: { id: Number(params.ideaId), brandId: brand.id } });
      const ser = i.seriesId ? await db.cfSeries.findUnique({ where: { id: i.seriesId } }) : null;
      return {
        n: 1,
        owner_hint: `The owner wrote this idea herself. Return exactly 1 idea with the SAME topic «${i.topic}»${i.about ? ` (owner note: ${i.about})` : ""}: plan, 5 hooks, about, why, signal. Keep format ${i.format}.`,
        series: ser ? [{ name: ser.name, rubric: ser.rubric, format: ser.format, desc: ser.desc }] : [],
        rubrics: parseRubrics(brand.rubricsJson),
        formats: [i.format],
        existing: [],
        hook_types: HOOK_TYPES,
      };
    },
    verify: (out) => {
      const x = ideasOf(out)[0] as Json | undefined;
      if (!x) return ["return exactly 1 idea in ideas[]"];
      const iss = checkHooks(x.hooks).issues;
      if (cleanPlan(x.plan).length < 2) iss.push("plan needs at least 2 beats");
      return iss;
    },
    save: async ({ brand, params, out }) => {
      const x = (ideasOf(out)[0] ?? {}) as Json;
      const i = await db.cfIdea.findFirstOrThrow({ where: { id: Number(params.ideaId), brandId: brand.id } });
      const hk = checkHooks(x.hooks);
      const plan = cleanPlan(x.plan);
      const len = String(x.length ?? "");
      await db.cfIdea.update({
        where: { id: i.id },
        data: {
          hooksJson: JSON.stringify(markRecommended(hk.hooks, x.hook_recommended)),
          ...(i.planJson === "[]" && plan.length ? { planJson: JSON.stringify(plan) } : {}),
          ...(i.about.length < 20 && s(x.about) ? { about: s(x.about, 900) } : {}),
          ...(!i.why && s(x.why) ? { why: s(x.why, 400) } : {}),
          ...(!i.signal && s(x.signal) ? { signal: s(x.signal, 400) } : {}),
          ...(i.format === "reels" && !i.length && (LENGTHS as readonly string[]).includes(len) ? { length: len } : {}),
        },
      });
      return `${brand.name}: «${i.topic}» uchun 5 hook tayyor`;
    },
  },
};

// ---------------- ichki jadval ----------------
async function refillJob(b: Brand, st: CfSettingRow) {
  const bankCount = await db.cfIdea.count({ where: { brandId: b.id, status: "bank" } });
  const r = await db.agentRun.findFirst({ where: { brandId: b.id, purpose: "cf-ideagen" }, orderBy: { id: "desc" } });
  const acc = r?.outputJson ? (parseJson<Json>(r.outputJson, {}).bank_result as { accepted?: number } | undefined)?.accepted ?? null : null;
  const d = refillDecision(bankCount, st.bankTarget, r ? { status: r.status, at: +(r.finishedAt ?? r.createdAt), accepted: acc } : null);
  if (d.go) await startFactoryRun(b.id, "cf-ideagen", { n: d.n });
  // egasi qo'shgan, hooksiz g'oya — 5 hook
  // v2.7-port P1: Sevara o'zi qo'shgan g'oyaga hook faqat tugma bilan yoziladi (avtomatik emas)
  const noHooks = await db.cfIdea.findFirst({ where: { brandId: b.id, status: "bank", hooksJson: "[]", source: { not: "owner" } }, orderBy: { id: "asc" } });
  if (noHooks) {
    const failed = await db.agentRun.findFirst({ where: { brandId: b.id, purpose: "cf-ideagen-hooks", paramsJson: JSON.stringify({ ideaId: noHooks.id }), status: "failed", createdAt: { gt: new Date(Date.now() - 30 * 60e3) } } });
    if (!failed) await startHooksRun(b.id, noHooks.id);
  }
}

export const jobs: FactoryJob[] = [
  { name: "bank-analyst", every: "daily", at: "07:00", autopilot: true, run: async (b) => { await startFactoryRun(b.id, "cf-analyst"); } },
  { name: "bank-refill", every: "minute", autopilot: true, run: refillJob },
  // integratsiya: tashqaridan (MCP, qo'lda bazaga) hooksiz qo'shilgan g'oyaga 5 hook — har g'oyaga bir marta
  { name: "bank-hookless", every: "minute", run: hooklessJob },
];

export async function hooklessJob(b: Brand) {
  const ideas = await db.cfIdea.findMany({ where: { brandId: b.id, status: "bank", hooksJson: "[]", source: { not: "owner" }, createdAt: { lt: new Date(Date.now() - 60_000) } }, orderBy: { id: "asc" }, take: 3 });
  for (const i of ideas) {
    const tried = await db.agentRun.findFirst({ where: { brandId: b.id, purpose: "cf-ideagen-hooks", paramsJson: JSON.stringify({ ideaId: i.id }) } });
    if (!tried) await startHooksRun(b.id, i.id);
  }
}
