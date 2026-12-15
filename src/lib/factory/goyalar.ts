import fs from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { supportedFormat } from "@/lib/agent/chain";
import { PACK_DIR } from "@/lib/agent/paths";
import { pushNotification } from "@/lib/notify";
import { parseRubrics } from "@/lib/m11";
import {
  N_DAYS, N_TOPICS, MAX_SCRIPTS, SRC_HINT, SRC_TAG, nextLength331, parseScripts, passportText, power, rankTopics, seasonGuess, seasonNow, wordsOf,
  type IdeaScript, type LearnBy, type SrcMode,
} from "@/lib/goyalar";
import { brandDnk, nextMonday, parseJson, startFactoryRun, tashkentNow, type Brand, type FactoryHandler, type FactoryJob, type Json } from "./core";
import { HOOK_TYPES, checkHooks, latestInsight, markRecommended, tasteOf, acceptBatch, activeSeries, FORMATS } from "./bank";
import { LENGTHS, chooseHook, dayOf, pickDiverse, produceIdea } from "./ishlab";
import { readState } from "./learn";

/**
 * v2.7-port P1 — G'oyalar va Reja (zavod ustiga):
 *  cf-scripter          → g'oyaga 5 hook (yo'q bo'lsa) + ssenariy; izohli mukammallashtirish (manba writer.write improve/note)
 *  cf-ideagen-sources   → G'oya manbasi (meniki / raqobatchi / birlashtirish) → bankka yangi g'oyalar → 10 mavzuli reja
 *  cf-dnk               → savolnoma javoblaridan brend DNK qoralamasi (Sevara tasdiqlamaguncha dnk.md ga yozilmaydi)
 *  buildWeekRanked      → 10 mavzu ⚡ reyting, 7 tasi kunlarga, 3 tasi zaxira (manba weekly.plan_items)
 */

// ───────────── kutilayotgan kuch konteksti ─────────────
export async function powerCtx(brandId: number) {
  const ins = await latestInsight(brandId);
  const hot = new Set(((ins?.json.hot_topics ?? []) as { rubric?: string }[]).map((h) => h.rubric ?? "").filter(Boolean));
  const by = ((await readState(brandId)).stats?.by ?? {}) as LearnBy;
  const t = tashkentNow().date;
  return { hot, by, seasons: seasonNow(Number(t.slice(5, 7)), Number(t.slice(8, 10))) };
}
type PIdea = { rubric: string | null; format: string; length: string | null; funnel: string; season: string; star: boolean; signal: string; topic: string; about: string };
export const seasonOf = (i: Pick<PIdea, "season" | "topic" | "about">) => i.season || seasonGuess(`${i.topic} ${i.about}`);
export function powerOf(i: PIdea, c: Awaited<ReturnType<typeof powerCtx>>) {
  return power({ ...i, season: seasonOf(i) }, c.hot, c.by, c.seasons);
}

// ───────────── ssenariy (cf-scripter) ─────────────
const recentLens = async (brandId: number) =>
  (await db.cfIdea.findMany({ where: { brandId, format: "reels", status: { in: ["production", "done"] }, length: { not: null } }, orderBy: { updatedAt: "asc" }, select: { length: true } })).map((r) => r.length);

/** Avto davomiylik (3/3/1) — Sevara qo'lda tanlamagan bo'lsa */
export async function autoLength(idea: { brandId: number; format: string; length: string | null; lengthManual: boolean }) {
  if (idea.format !== "reels") return null;
  if (idea.lengthManual && idea.length) return idea.length;
  return nextLength331(await recentLens(idea.brandId), idea.length);
}

export async function startScriptRun(ideaId: number, opts: { note?: string; fresh?: boolean } = {}) {
  const i = await db.cfIdea.findUniqueOrThrow({ where: { id: ideaId } });
  const busy = await scriptBusy(ideaId);
  if (busy) return busy;
  return startFactoryRun(i.brandId, "cf-scripter", { ideaId, note: (opts.note ?? "").trim().slice(0, 1500), fresh: !!opts.fresh }, { dedupe: false });
}
/** shu g'oyaga ssenariy yozilyaptimi (run id) */
export async function scriptBusy(ideaId: number) {
  const r = await db.agentRun.findFirst({ where: { purpose: "cf-scripter", status: { in: ["queued", "running"] }, paramsJson: { startsWith: `{"ideaId":${ideaId},` } } });
  return r?.id ?? null;
}
/** brend bo'yicha: yozilayotgan g'oyalar va oxirgi urinishi xato bo'lganlar */
export async function scriptStates(brandIds: number[]) {
  const rows = await db.agentRun.findMany({ where: { purpose: "cf-scripter", brandId: { in: brandIds } }, orderBy: { id: "asc" }, select: { status: true, paramsJson: true } });
  const st = new Map<number, string>();
  for (const r of rows) { const id = Number(parseJson<Json>(r.paramsJson, {}).ideaId); if (id) st.set(id, r.status); }
  return st;
}

const scripter: FactoryHandler = {
  agent: "cf-scripter",
  label: "hook va ssenariy",
  link: (b) => `/studio/goyalar?brand=${b.slug}`,
  params: async ({ brand, params }) => {
    const i = await db.cfIdea.findFirstOrThrow({ where: { id: Number(params.ideaId), brandId: brand.id } });
    const hooks = parseJson<{ key: string; type: string; text: string }[]>(i.hooksJson, []);
    const prev = parseScripts(i.scriptsJson);
    const improve = prev.length && !params.fresh ? prev[prev.length - 1] : null;
    const length = await autoLength(i);
    const ser = i.seriesId ? await db.cfSeries.findUnique({ where: { id: i.seriesId } }) : null;
    return {
      mode: improve ? "improve" : "write",
      idea: { topic: i.topic, about: i.about, why: i.why, signal: i.signal, format: i.format, funnel: i.funnel, cta_type: i.ctaType, rubric: i.rubric, series: ser?.name ?? null, plan: parseJson<unknown[]>(i.planJson, []) },
      length: length ? { key: length, seconds: LENGTHS[length as keyof typeof LENGTHS].s, words: LENGTHS[length as keyof typeof LENGTHS].w } : null,
      want_hooks: hooks.length < 5,
      hooks, hook_types: HOOK_TYPES,
      hook: i.hookText || (i.hookKey ? hooks.find((h) => h.key === i.hookKey)?.text ?? "" : ""),
      improve: improve ? { approach: improve.approach, blocks: improve.blocks, manual: improve.manual } : null,
      note: String(params.note ?? ""),
      previous_angles: prev.slice(-4).map((p) => p.angle).filter(Boolean),
    };
  },
  verify: (out, { envParams }) => {
    const iss: string[] = [];
    const sc = (out.script ?? {}) as Json;
    const blocks = (Array.isArray(sc.blocks) ? sc.blocks : []) as Json[];
    if (blocks.filter((b) => String(b.voice ?? "").trim()).length < 2) iss.push("script.blocks needs at least 2 blocks with voice text");
    if (envParams.want_hooks) iss.push(...checkHooks(out.hooks).issues);
    const len = envParams.length as { words: [number, number] } | null;
    const w = wordsOf(blocks.map((b) => ({ voice: String(b.voice ?? "") })));
    if (len && (w < len.words[0] * 0.7 || w > len.words[1] * 1.3)) iss.push(`voice word count ${w} — keep it within ${len.words[0]}–${len.words[1]} words for this length`);
    return iss;
  },
  save: async ({ brand, params, envParams, out }) => {
    const i = await db.cfIdea.findFirstOrThrow({ where: { id: Number(params.ideaId), brandId: brand.id } });
    const sc = (out.script ?? {}) as Json;
    const blocks = ((Array.isArray(sc.blocks) ? sc.blocks : []) as Json[]).filter((b) => String(b.voice ?? "").trim()).slice(0, 12)
      .map((b) => ({ t: String(b.t ?? "").slice(0, 20), name: String(b.name ?? "").slice(0, 60), voice: String(b.voice).trim().slice(0, 2000), screen: String(b.screen ?? "").trim().slice(0, 400) }));
    const prev = parseScripts(i.scriptsJson);
    const v: IdeaScript = {
      v: (prev[prev.length - 1]?.v ?? 0) + 1, approach: String(sc.approach ?? "").slice(0, 80), angle: String(sc.angle ?? "").slice(0, 200), blocks,
      facts: (Array.isArray(sc.facts) ? sc.facts : []).map((f) => String(f).slice(0, 300)).slice(0, 8), words: wordsOf(blocks), manual: false, note: String(params.note ?? ""), at: new Date().toISOString(),
    };
    const hk = envParams.want_hooks ? checkHooks(out.hooks) : null;
    const len = (envParams.length as { key: string } | null)?.key ?? null;
    await db.cfIdea.update({
      where: { id: i.id },
      data: {
        scriptsJson: JSON.stringify([...prev, v].slice(-MAX_SCRIPTS)),
        ...(hk && hk.hooks.length === 5 ? { hooksJson: JSON.stringify(markRecommended(hk.hooks, out.hook_recommended)) } : {}),
        ...(len && i.status === "bank" ? { length: len } : {}),
      },
    });
    return `${brand.name}: «${i.topic}» — ssenariy v${v.v} tayyor`;
  },
};

// ───────────── G'oya manbasi (cf-ideagen, mode "sources") ─────────────
export async function profileOf(brandId: number) {
  return db.cfBrandProfile.upsert({ where: { brandId }, create: { brandId }, update: {} });
}
export async function sourcesRunning(brandId: number) {
  return db.agentRun.findFirst({ where: { brandId, purpose: "cf-ideagen-sources", status: { in: ["queued", "running"] } }, orderBy: { id: "desc" } });
}

const sources: FactoryHandler = {
  agent: "cf-ideagen",
  label: "g'oya manbasi → 10 mavzu",
  link: (b) => `/studio/reja?brand=${b.slug}`,
  webSearch: true,
  params: async ({ brand, params }) => {
    const mode = (["mine", "rival", "mix"].includes(String(params.mode)) ? params.mode : "mix") as SrcMode;
    const ideas = await db.cfIdea.findMany({ where: { brandId: brand.id }, orderBy: { id: "asc" } });
    const ins = await latestInsight(brand.id);
    const rivals = (params.rivals as string[] | undefined) ?? [];
    return {
      mode: "sources",
      n: N_TOPICS,
      source: { mode, hint: SRC_HINT[mode], note: mode === "rival" ? "" : String(params.note ?? ""), rivals: mode === "mine" ? [] : rivals,
        competitor_recent: mode === "mine" ? [] : ((ins?.json.competitor_recent ?? []) as unknown[]).slice(0, 12),
        tracked_accounts: mode === "mine" ? null : await (await import("@/lib/kuzatuv-data")).trackedBrief(brand.id, rivals.length ? rivals : null) }, // v2.7-port P5
      owner_hint: `${SRC_HINT[mode]} Give ${N_TOPICS} varied ideas.`,
      insight: ins ? { at: ins.at.slice(0, 10), ...ins.json } : null,
      series: (await activeSeries(brand.id)).map((x) => ({ name: x.name, rubric: x.rubric, format: x.format, desc: x.desc })),
      rubrics: parseRubrics(brand.rubricsJson),
      existing: ideas.map((i) => i.topic).slice(-200),
      taste: tasteOf(ideas),
      formats: [...FORMATS],
      hook_types: HOOK_TYPES,
      lengths_needed: { short: 3 / 7, medium: 3 / 7, long: 1 / 7 },
      seasons_now: seasonNow(Number(tashkentNow().date.slice(5, 7))),
    };
  },
  verify: async (out, { brand }) => {
    const { ideas, ctx } = await srcCtx(brand);
    const res = acceptBatch(ideas, (Array.isArray(out.ideas) ? out.ideas : []) as unknown[], ctx);
    return res.accepted.length < 5 ? [`only ${res.accepted.length}/${N_TOPICS} ideas passed code checks (${[...new Set(res.rejected.map((r) => r.reason))].slice(0, 4).join("; ")}) — write new topics that avoid these problems`] : [];
  },
  save: async ({ brand, params, out }) => {
    const mode = (["mine", "rival", "mix"].includes(String(params.mode)) ? params.mode : "mix") as SrcMode;
    const { ideas, ctx } = await srcCtx(brand);
    const raw = (Array.isArray(out.ideas) ? out.ideas : []) as Json[];
    const res = acceptBatch(ideas, raw, ctx);
    const ids: number[] = [];
    for (const i of res.accepted) {
      const season = String(raw.find((r) => String(r.topic ?? "").trim().slice(0, 140) === i.topic)?.season ?? "");
      const row = await db.cfIdea.create({
        data: {
          brandId: brand.id, seriesId: i.seriesId, topic: i.topic, rubric: i.rubric, format: i.format, length: i.length, funnel: i.funnel, ctaType: i.ctaType,
          about: i.about, why: i.audience ? `${i.why}${i.why ? " " : ""}(${i.audience})` : i.why, signal: i.signal || SRC_TAG[mode],
          planJson: JSON.stringify(i.plan), hooksJson: JSON.stringify(i.hooks), source: "sources", season: season in { qish: 1, bahor: 1, yoz: 1, kuz: 1, yangi_yil: 1, navruz: 1, ramazon: 1 } ? season : "",
        },
      });
      ids.push(row.id);
    }
    out.bank_result = { accepted: ids.length, rejected: res.rejected };
    const w = ids.length ? await buildWeekRanked(brand, `manba: ${SRC_TAG[mode]}`, ids) : null;
    return `${brand.name}: ${SRC_TAG[mode]} — ${ids.length} ta yangi g'oya bankka qo'shildi${w ? ", 10 mavzuli reja tuzildi" : ""}`;
  },
};
async function srcCtx(brand: Brand) {
  const all = await db.cfIdea.findMany({ where: { brandId: brand.id } });
  const recent = (await db.contentItem.findMany({ where: { brandId: brand.id }, orderBy: { id: "desc" }, take: 60, select: { title: true } })).map((r) => r.title);
  // manba rejimi egasi so'ragan alohida to'plam: bank chegarasi (rubrika ulushi) qo'llanmaydi — seriya rejimidagi kabi
  const ctx = { rubrics: parseRubrics(brand.rubricsJson), series: await activeSeries(brand.id), target: 1000, n: N_TOPICS, recentTitles: recent, seriesId: null };
  return { ideas: all.map((i) => ({ id: i.id, topic: i.topic, rubric: i.rubric, seriesId: i.seriesId, format: i.format, funnel: i.funnel, status: i.status, length: i.length })), ctx };
}

// ───────────── 10 mavzuli haftalik reja ─────────────
const SEL = { id: true, topic: true, about: true, format: true, length: true, lengthManual: true, seriesId: true, rubric: true, star: true, source: true, taste: true, signal: true, hooksJson: true, hookKey: true, planJson: true, funnel: true, season: true } as const;
const keyOf = (i: { seriesId: number | null; rubric: string | null; format: string }) => (i.seriesId ? `s${i.seriesId}` : i.rubric ?? i.format);

/** Keyingi hafta: 10 mavzu (prefer — manbadan kelgan g'oyalar birinchi), ⚡ reyting; eng yuqori 7 tasi kunlarga, qolgani zaxira. */
export async function buildWeekRanked(brand: Pick<Brand, "id" | "name" | "slug">, reason = "qo'lda", prefer: number[] = [], now = new Date()) {
  const weekStart = nextMonday(tashkentNow(now).date);
  const old = await db.cfWeek.findFirst({ where: { brandId: brand.id, weekStart, status: { in: ["draft", "approved"] } }, orderBy: { id: "desc" } });
  if (old?.status === "approved") return old;
  if (old) {
    await db.cfIdea.updateMany({ where: { weekId: old.id, status: "bank" }, data: { weekId: null } });
    await db.cfWeek.update({ where: { id: old.id }, data: { status: "rejected" } });
  }
  const bank = (await db.cfIdea.findMany({ where: { brandId: brand.id, status: "bank", weekId: null }, select: SEL })).filter((i) => supportedFormat(i.format) && i.taste !== "disliked");
  if (!bank.length) {
    await pushNotification({ brandId: brand.id, kind: "bad", text: `${brand.name}: haftalik reja tuzilmadi — bankda g'oya yo'q`, link: `/studio/reja?brand=${brand.slug}` });
    return null;
  }
  const pc = await powerCtx(brand.id);
  const pw = new Map(bank.map((i) => [i.id, powerOf(i, pc)]));
  const pref = new Set(prefer);
  const pool = bank.slice().sort((a, b) =>
    Number(pref.has(b.id)) - Number(pref.has(a.id)) || Number(b.star) - Number(a.star) || Number(b.source !== "agent") - Number(a.source !== "agent")
    || pw.get(b.id)!.power - pw.get(a.id)!.power || Number(!!b.signal) - Number(!!a.signal) || Number(b.planJson !== "[]") - Number(a.planJson !== "[]") || a.id - b.id);
  const picked = pickDiverse(pool.slice(0, Math.max(30, N_TOPICS * 4)), N_TOPICS, keyOf);
  const r = rankTopics(picked.map((i) => ({ id: i.id, power: pw.get(i.id)!.power, why: pw.get(i.id)!.why.length, signal: i.signal })));
  const days = pickDiverse(r.days.map((id) => picked.find((x) => x.id === id)!), N_DAYS, keyOf);
  const lens = await recentLens(brand.id);
  const w = await db.cfWeek.create({ data: { brandId: brand.id, weekStart, ideaIds: JSON.stringify(days.map((d) => d.id)), spareIds: JSON.stringify(r.spare), status: "draft" } });
  for (const i of [...days, ...r.spare.map((id) => picked.find((x) => x.id === id)!)]) {
    const length = i.format === "reels" ? (i.lengthManual && i.length ? i.length : nextLength331(lens, i.length)) : null;
    if (length) lens.push(length);
    const h = chooseHook(i.hooksJson, i.hookKey, "");
    await db.cfIdea.update({ where: { id: i.id }, data: { weekId: w.id, length: length ?? i.length, ...(h.text ? { hookKey: h.key, hookText: h.text } : {}) } });
  }
  await pushNotification({ brandId: brand.id, kind: "review", text: `${brand.name}: ${weekStart} haftasi rejasi tayyor — ${picked.length} ta mavzu reyting bilan, ${days.length} tasi kunlarda. Bitta tugma bilan tasdiqlang (${reason})`, link: `/studio/reja?brand=${brand.slug}` });
  return w;
}

/** Reja kartasi uchun: 10 mavzu, o'rin, kun yoki zaxira */
export async function weekView(brandId: number) {
  const w = await db.cfWeek.findFirst({ where: { brandId, status: { in: ["draft", "approved"] } }, orderBy: { id: "desc" } });
  if (!w) return null;
  const dayIds = parseJson<number[]>(w.ideaIds, []), spare = parseJson<number[]>(w.spareIds, []);
  const rows = await db.cfIdea.findMany({ where: { id: { in: [...dayIds, ...spare] } } });
  const pc = await powerCtx(brandId);
  const items = [...dayIds, ...spare].map((id) => rows.find((x) => x.id === id)).filter((x): x is NonNullable<typeof x> => !!x).map((i) => {
    const p = powerOf(i, pc);
    const k = dayIds.indexOf(i.id);
    return { id: i.id, topic: i.topic, about: i.about, why: i.why, rubric: i.rubric, format: i.format, length: i.length, hook: i.hookText, status: i.status, itemId: i.itemId, source: i.source,
      day: k >= 0 ? dayOf(w.weekStart, k) : null, idx: k, power: p.power, powerWhy: p.why, signal: i.signal };
  });
  const r = rankTopics(items.map((x) => ({ id: x.id, power: x.power, why: x.powerWhy.length, signal: x.signal })), Infinity);
  return { id: w.id, weekStart: w.weekStart, status: w.status, items: items.map((x) => ({ ...x, rank: r.rank.get(x.id)! })).sort((a, b) => a.rank - b.rank) };
}

/** Bitta bosishda: shu mavzudan video yoki karusel — darhol ishlab chiqarishga (ssenariy tasdig'i keyin, mavjud oqim) */
export async function makeFromWeek(ideaId: number, kind: "reels" | "carousel") {
  const i = await db.cfIdea.findUniqueOrThrow({ where: { id: ideaId } });
  if (i.status !== "bank") throw new Error("Bu mavzu allaqachon ishlab chiqarishda");
  const w = i.weekId ? await db.cfWeek.findUnique({ where: { id: i.weekId } }) : null;
  if (!w || w.status === "rejected") throw new Error("Mavzu haftalik rejada emas");
  if (i.format !== kind) {
    const length = kind === "reels" ? await autoLength({ ...i, format: "reels" }) : null;
    await db.cfIdea.update({ where: { id: i.id }, data: { format: kind, length } });
  }
  const k = parseJson<number[]>(w.ideaIds, []).indexOf(i.id);
  const t = tashkentNow().date;
  const tomorrow = new Date(Date.parse(t + "T00:00:00Z") + 864e5).toISOString().slice(0, 10);
  return produceIdea(i.id, { plannedDate: k >= 0 ? dayOf(w.weekStart, k) : tomorrow });
}

// ───────────── DNK (cf-dnk) ─────────────
export const dnkFile = (slug: string) => path.join(PACK_DIR, "brands", slug, "dnk.md");
const dnk: FactoryHandler = {
  agent: "cf-dnk",
  label: "brend DNK qoralamasi",
  link: (b) => `/studio/savolnoma?brand=${b.slug}`,
  params: async ({ brand }) => {
    const p = await profileOf(brand.id);
    const a = parseJson<Record<string, string>>(p.answersJson, {});
    const cur = brandDnk(brand.slug);
    const sample = cur || (fs.existsSync(path.join(PACK_DIR, "brands", "_shablon", "dnk.md")) ? fs.readFileSync(path.join(PACK_DIR, "brands", "_shablon", "dnk.md"), "utf8") : "");
    return {
      brand_name: brand.name, ig_handle: brand.igHandle || a.handle || null, content_lang: brand.contentLang,
      passport: passportText(a),
      current_dnk: cur.slice(0, 8000),
      sample_structure: cur ? "" : sample.slice(0, 4000),
      instruction: "Turn EVERY questionnaire answer into a concrete rule in the DNA (bans → its own «Taqiqlar» section, goal and CTA → «Chaqiriq», visual and colours → «Vizual»). Fill unanswered parts with best practice for the niche and mark them «(taklif)». Keep the existing DNA's useful rules unless an answer contradicts them.",
    };
  },
  verify: (out) => (String(out.dnk ?? "").trim().length < 400 ? ["dnk must be a full markdown document (at least 400 characters)"] : []),
  save: async ({ brand, out }) => {
    await db.cfBrandProfile.upsert({ where: { brandId: brand.id }, create: { brandId: brand.id, dnkDraft: String(out.dnk).trim() }, update: { dnkDraft: String(out.dnk).trim() } });
    return `${brand.name}: DNK qoralamasi tayyor — ko'rib chiqib saqlang`;
  },
};

/** Sevara tasdiqladi: qoralama → agents-pack/brands/<slug>/dnk.md (oldingisi dnkPrev da) */
export async function approveDnk(brandId: number) {
  const b = await db.brand.findUniqueOrThrow({ where: { id: brandId } });
  const p = await profileOf(brandId);
  if (!p.dnkDraft.trim()) throw new Error("DNK qoralamasi yo'q");
  const f = dnkFile(b.slug);
  const prev = fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "";
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, p.dnkDraft.endsWith("\n") ? p.dnkDraft : p.dnkDraft + "\n");
  await db.cfBrandProfile.update({ where: { brandId }, data: { dnkPrev: prev, dnkDraft: "", dnkAt: new Date() } });
}

export const handlers: Record<string, FactoryHandler> = { "cf-scripter": scripter, "cf-ideagen-sources": sources, "cf-dnk": dnk };
export const jobs: FactoryJob[] = [];
