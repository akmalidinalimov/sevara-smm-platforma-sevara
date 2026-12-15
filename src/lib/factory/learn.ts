import { db } from "@/lib/db";
import type { Brand, FactoryHandler, FactoryJob, Json } from "./core";
import { getSetting, parseJson, startFactoryRun, tashkentNow } from "./core";

/**
 * Modul D — natijadan o'rganish (learn) + trener (cf-trainer). SPEC v2.4.
 *
 * Oqim: Sevara qo'lda kiritgan metrikalar (ContentMetric, IG API yo'q) → learnFrom() medianaga nisbatan "x" →
 * qoida takliflari (Sevara tasdiqlaydi) → CfRule → rulesFor() orqali g'oya beruvchi va tanqidchiga.
 * Trener (cf-trainer) natijalarni oddiy o'zbekchada tushuntiradi: nimani takrorlash, nimadan qochish.
 *
 * Profil ajratish: CfRule da brandId yo'q, shuning uchun source = "@<brandId>|<origin>|<key>|<sana>".
 * Asosdagi rulesFor(agent) hozir brendni ajratmaydi — integratorga diff taklifi yuborilgan (rulesFor(agent, brandId)).
 */

// ───────────── turlar ─────────────
export type LearnRow = {
  itemId: number; title: string; format: string; length: string | null; hook: string | null; funnel: string | null;
  series: string | null; pillar: string | null; views: number; reach: number; likes: number; comments: number;
  saves: number; shares: number; dms: number; follows: number; publishedAt: string | null;
};
export type LearnGroup = { key: string; n: number; x: number };
export type LearnStats = {
  n: number; median: number; medianViews: number;
  by: Record<string, LearnGroup[]>;
  top: { itemId: number; title: string; views: number; score: number; x: number }[];
  bottom: { itemId: number; title: string; views: number; score: number; x: number }[];
};
export type Proposal = { id: string; key: string; agent: string; text: string; why: string; from: "natija" | "trener"; at: string };
export type TrainerReport = {
  at: string; runId: number; summary: string; repeat: string[]; avoid: string[];
  items: { item_id: number; verdict: "repeat" | "avoid" | "neutral"; why: string }[]; next_step: string;
};
export type LearnState = {
  stats?: LearnStats | null; statsAt?: string; metricsSig?: string;
  proposals?: Proposal[]; dismissed?: string[]; trainer?: TrainerReport | null; trainerSig?: string;
};

export const DIMS: Record<string, string> = { format: "Format", length: "Uzunlik", hook: "Hook turi", funnel: "Maqsad", series: "Seriya", pillar: "Rukn" };
export const KEY_UZ: Record<string, string> = {
  reels: "Reels", carousel: "Karusel", post: "Post", stories: "Stories",
  short: "qisqa (15–25 s)", medium: "o'rta (30–45 s)", long: "uzun (55–65 s)",
  A: "A — provokatsiya / mif", B: "B — shok raqam", C: "C — \"siz\" muammosi", D: "D — savol", E: "E — kinoya",
  attention: "e'tibor", trust: "ishonch", sale: "sotuv",
};
export const RULE_AGENTS = ["cf-ideagen", "cf-critic", "cf-analyst", "all"] as const;
export const AGENT_UZ: Record<string, string> = { "cf-ideagen": "G'oya beruvchi", "cf-critic": "Tanqidchi", "cf-analyst": "Tahlilchi", "cf-assistant": "Yordamchi", all: "Hamma agentlar" };
const PURPOSE_FUNNEL: Record<string, string> = { awareness: "attention", engagement: "trust", conversion: "sale" };

/** O'rganish uchun eng kam natija soni (kamroq bo'lsa taklif berilmaydi — tasodif) */
export const MIN_ROWS = 3;
export const GOOD_X = 1.3;
export const BAD_X = 0.7;

// ───────────── sof mantiq (unit sinov) ─────────────
/** Bitta ball: ko'rish (yoki qamrov) + saqlash/ulashish og'irligi (IG algoritmining eng kuchli signali) */
export function score(r: Pick<LearnRow, "views" | "reach" | "saves" | "shares">): number | null {
  const v = r.views || r.reach;
  if (!v) return null;
  return v * (1 + (8 * (r.saves + 2 * r.shares)) / v);
}

export function median(a: number[]): number {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Davomiylikdan uzunlik (zavod g'oyasida length bo'lmasa) */
export function lengthOf(durationS: number | null | undefined): string | null {
  if (!durationS) return null;
  return durationS <= 28 ? "short" : durationS <= 48 ? "medium" : "long";
}

export function learnFrom(rows: LearnRow[]): LearnStats | null {
  const sc = rows.map((r) => ({ r, s: score(r) })).filter((z): z is { r: LearnRow; s: number } => z.s != null);
  if (!sc.length) return null;
  const med = median(sc.map((z) => z.s));
  const by: Record<string, LearnGroup[]> = {};
  for (const dim of Object.keys(DIMS)) {
    const g = new Map<string, number[]>();
    for (const { r, s } of sc) {
      const k = r[dim as keyof LearnRow];
      if (k == null || k === "") continue;
      const arr = g.get(String(k)) ?? [];
      arr.push(s);
      g.set(String(k), arr);
    }
    by[dim] = [...g.entries()]
      .map(([key, v]) => ({ key, n: v.length, x: med ? Math.round((median(v) / med) * 100) / 100 : 1 }))
      .sort((a, b) => b.x - a.x || b.n - a.n);
  }
  const ranked = sc.sort((a, b) => b.s - a.s).map(({ r, s }) => ({ itemId: r.itemId, title: r.title, views: r.views || r.reach, score: Math.round(s), x: med ? Math.round((s / med) * 100) / 100 : 1 }));
  return {
    n: sc.length, median: Math.round(med), medianViews: Math.round(median(sc.map((z) => z.r.views || z.r.reach))), by,
    top: ranked.slice(0, 3), bottom: ranked.length > 3 ? ranked.slice(-3).reverse() : [],
  };
}

export function keyLabel(dim: string, key: string, seriesNames: Record<string, string> = {}) {
  if (dim === "series") return seriesNames[key] ?? key;
  return KEY_UZ[key] ?? key;
}

/** Statistikadan qoida takliflari (deterministik, LLM kerak emas). Guruhda kamida 2 ta natija, jami ≥ MIN_ROWS. */
export function proposalsFrom(st: LearnStats | null, today: string): Omit<Proposal, "id">[] {
  if (!st || st.n < MIN_ROWS) return [];
  const out: Omit<Proposal, "id">[] = [];
  for (const [dim, groups] of Object.entries(st.by)) {
    if (groups.length < 2) continue; // taqqoslash uchun kamida 2 xil qiymat
    for (const g of groups) {
      if (g.n < 2) continue;
      const name = `${DIMS[dim].toLowerCase()} «${keyLabel(dim, g.key)}»`;
      const why = `${g.n} ta joylangan kontent, natija medianadan ${g.x}x`;
      if (g.x >= GOOD_X) {
        out.push({ key: `${dim}:${g.key}:up`, agent: "cf-ideagen", from: "natija", at: today, why,
          text: `Bu profilda ${name} medianadan ${g.x}x yaxshi ishlagan — haftalik g'oyalarda uni ko'proq tanlang (har 7 tadan kamida 2–3 ta).` });
        if (dim === "hook") out.push({ key: `${dim}:${g.key}:critic-up`, agent: "cf-critic", from: "natija", at: today, why,
          text: `Hook turi «${keyLabel(dim, g.key)}» bu profilda eng kuchli (${g.x}x) — ssenariyda hook zaif bo'lsa, shu turga yaqinlashtirishni talab qiling.` });
      } else if (g.x <= BAD_X) {
        out.push({ key: `${dim}:${g.key}:down`, agent: "cf-ideagen", from: "natija", at: today, why,
          text: `Bu profilda ${name} sust ishlagan (${g.x}x) — kamroq tanlang yoki kuchliroq hook bilan bering.` });
        if (dim === "hook" || dim === "length") out.push({ key: `${dim}:${g.key}:critic-down`, agent: "cf-critic", from: "natija", at: today, why,
          text: `${name[0].toUpperCase() + name.slice(1)} bu profilda sust (${g.x}x) — shunday ssenariyda retention va hook kuchini qattiqroq tekshiring.` });
      }
    }
  }
  return out;
}

/** CfRule.source: brendga bog'lash (jadvalda brandId yo'q) */
export const ruleTag = (brandId: number) => `@${brandId}|`;
export const ruleSource = (brandId: number, origin: string, key: string, date: string) => `@${brandId}|${origin}|${key}|${date}`;
export function parseSource(src: string): { brandId: number | null; origin: string; key: string; date: string } {
  const m = /^@(\d+)\|([^|]*)\|([^|]*)\|(.*)$/.exec(src);
  return m ? { brandId: +m[1], origin: m[2], key: m[3], date: m[4] } : { brandId: null, origin: src, key: "", date: "" };
}

/** Metrikalar o'zgardimi — imzo (soni + oxirgi yangilanish) */
export const sigOf = (rows: { itemId: number; updatedAt: Date }[]) =>
  `${rows.length}:${rows.reduce((m, r) => Math.max(m, +r.updatedAt), 0)}`;

// ───────────── baza ─────────────
export async function readState(brandId: number): Promise<LearnState> {
  const s = await getSetting(brandId);
  return parseJson<LearnState>(s.learnJson, {});
}
async function writeState(brandId: number, patch: Partial<LearnState>) {
  const cur = await readState(brandId);
  const next = { ...cur, ...patch };
  await db.cfSetting.update({ where: { brandId }, data: { learnJson: JSON.stringify(next) } });
  return next;
}

/** Joylangan va metrikasi kiritilgan kontent — zavod g'oyasi bo'lsa hook/uzunlik/seriya undan */
export async function loadRows(brandId: number): Promise<{ rows: LearnRow[]; sig: string; seriesNames: Record<string, string> }> {
  const items = await db.contentItem.findMany({
    where: { brandId, status: "published", metric: { isNot: null } },
    include: { metric: true }, orderBy: { id: "asc" },
  });
  const ideaIds = items.map((i) => /^\[zavod:g(\d+)\]/.exec(i.ideaText)?.[1]).filter(Boolean).map(Number);
  const ideas = ideaIds.length ? await db.cfIdea.findMany({ where: { OR: [{ id: { in: ideaIds } }, { itemId: { in: items.map((i) => i.id) } }] } }) : await db.cfIdea.findMany({ where: { itemId: { in: items.map((i) => i.id) } } });
  const series = await db.cfSeries.findMany({ where: { brandId } });
  const seriesNames = Object.fromEntries(series.map((s) => [String(s.id), s.name]));
  const rows: LearnRow[] = items.map((it) => {
    const gid = Number(/^\[zavod:g(\d+)\]/.exec(it.ideaText)?.[1] ?? 0);
    const idea = ideas.find((x) => x.id === gid) ?? ideas.find((x) => x.itemId === it.id);
    const m = it.metric!;
    return {
      itemId: it.id, title: it.title, format: it.format,
      length: idea?.length ?? (it.format === "reels" ? lengthOf(it.durationS) : null),
      hook: idea?.hookKey ?? null,
      funnel: idea?.funnel ?? (it.purpose ? PURPOSE_FUNNEL[it.purpose] ?? null : null),
      series: idea?.seriesId ? String(idea.seriesId) : null,
      pillar: it.pillar || it.rubric || null,
      views: m.views, reach: m.reach, likes: m.likes, comments: m.comments, saves: m.saves, shares: m.shares, dms: m.dms, follows: m.follows,
      publishedAt: it.publishedAt ? it.publishedAt.toISOString().slice(0, 10) : null,
    };
  });
  return { rows, sig: sigOf(items.map((i) => ({ itemId: i.id, updatedAt: i.metric!.updatedAt }))), seriesNames };
}

/** Brend qoidalari (faol + arxiv) */
export async function brandRules(brandId: number, opts: { archived?: boolean } = {}) {
  return db.cfRule.findMany({
    where: { source: { startsWith: ruleTag(brandId) }, ...(opts.archived === undefined ? {} : { archived: opts.archived }) },
    orderBy: { id: "desc" },
  });
}

/** Takliflarni yangilash: mavjud faol qoida, kutilayotgan taklif yoki rad etilgan kalit takrorlanmaydi */
export async function mergeProposals(brandId: number, fresh: Omit<Proposal, "id">[], st?: LearnState) {
  const state = st ?? (await readState(brandId));
  const active = new Set((await brandRules(brandId, { archived: false })).map((r) => parseSource(r.source).key).filter(Boolean));
  const dismissed = new Set(state.dismissed ?? []);
  const cur = state.proposals ?? [];
  const have = new Set(cur.map((p) => p.key));
  // natija takliflari: statistikada endi yo'q bo'lsa — eskirgan, olib tashlanadi; trener takliflari qoladi
  const freshKeys = new Set(fresh.map((p) => p.key));
  const kept = cur.filter((p) => p.from === "trener" || freshKeys.has(p.key));
  let seq = Date.now();
  for (const p of fresh) {
    if (active.has(p.key) || dismissed.has(p.key) || have.has(p.key)) continue;
    kept.push({ ...p, id: (seq++).toString(36) });
  }
  return kept.slice(-30);
}

/** Natijalarni qayta hisoblash + takliflar. Metrika o'zgarmagan bo'lsa ham xavfsiz. */
export async function recompute(brandId: number) {
  const { rows, sig } = await loadRows(brandId);
  const stats = learnFrom(rows);
  const today = tashkentNow().date;
  const state = await readState(brandId);
  const proposals = await mergeProposals(brandId, proposalsFrom(stats, today), state);
  return writeState(brandId, { stats, statsAt: new Date().toISOString(), metricsSig: sig, proposals });
}

/** Boshqa modullar uchun: g'oya beruvchi/tahlilchi promptiga qisqa natija xulosasi (inglizcha emas — ma'lumot) */
export async function learnBrief(brandId: number, limit = 1200): Promise<string> {
  const st = (await readState(brandId)).stats;
  if (!st || !st.n) return "";
  const { seriesNames } = await loadRows(brandId);
  const out = [`O'Z NATIJALARIMIZ (${st.n} ta kontent; x = medianaga nisbatan):`];
  for (const [dim, gs] of Object.entries(st.by)) {
    const g = gs.slice(0, 4).map((r) => `${keyLabel(dim, r.key, seriesNames)} ${r.x}x`);
    if (g.length) out.push(`- ${DIMS[dim]}: ${g.join(", ")}`);
  }
  for (const t of st.top) out.push(`- ENG YAXSHI: ${t.title} (${t.views} ko'rish, ${t.x}x)`);
  for (const t of st.bottom) out.push(`- SUST: ${t.title} (${t.views} ko'rish, ${t.x}x) — shu yo'ldan qoching`);
  return out.join("\n").slice(0, limit);
}

// ───────────── trener (cf-trainer) ─────────────
const TRAINER = "cf-trainer";

export async function trainerParams(brand: Brand): Promise<Json> {
  const { rows, seriesNames } = await loadRows(brand.id);
  const state = await readState(brand.id);
  const stats = learnFrom(rows);
  const rules = await brandRules(brand.id, { archived: false });
  const byScore = rows.map((r) => ({ r, s: score(r) ?? 0 })).sort((a, b) => b.s - a.s);
  const pick = byScore.length > 16 ? [...byScore.slice(0, 8), ...byScore.slice(-8)] : byScore;
  return {
    profile: { name: brand.name, slug: brand.slug },
    min_rows: MIN_ROWS,
    stats: stats ? { ...stats, by: Object.fromEntries(Object.entries(stats.by).map(([d, gs]) => [d, gs.map((g) => ({ ...g, label: keyLabel(d, g.key, seriesNames) }))])) } : null,
    items: pick.map(({ r, s }) => ({
      item_id: r.itemId, title: r.title, format: r.format, length: r.length, hook_type: r.hook, funnel: r.funnel,
      series: r.series ? seriesNames[r.series] ?? r.series : null, published: r.publishedAt,
      metrics: { views: r.views, reach: r.reach, likes: r.likes, comments: r.comments, saves: r.saves, shares: r.shares, dms: r.dms, follows: r.follows },
      score: Math.round(s),
    })),
    active_rules: rules.map((r) => ({ agent: r.agent, text: r.text })),
    previous_summary: state.trainer?.summary ?? null,
    rule_agents: RULE_AGENTS,
  };
}

export function verifyTrainer(out: Json, itemIds: number[]): string[] {
  const iss: string[] = [];
  const o = out as Partial<{ summary: string; repeat: string[]; avoid: string[]; items: TrainerReport["items"]; rules: { agent: string; text: string; why: string }[] }>;
  if (!o.summary || String(o.summary).trim().length < 10) iss.push("summary is empty");
  if (!Array.isArray(o.repeat) || !Array.isArray(o.avoid)) iss.push("repeat/avoid must be arrays");
  if ((o.rules ?? []).length > 6) iss.push("at most 6 rules");
  for (const r of o.rules ?? []) {
    if (!(RULE_AGENTS as readonly string[]).includes(r.agent)) iss.push(`unknown agent ${r.agent}`);
    if (!r.text || r.text.length > 300) iss.push("rule text must be 1–300 chars");
  }
  const known = new Set(itemIds);
  for (const it of o.items ?? []) if (!known.has(Number(it.item_id))) iss.push(`unknown item_id ${it.item_id}`);
  return [...new Set(iss)];
}

export const handlers: Record<string, FactoryHandler> = {
  [TRAINER]: {
    agent: TRAINER,
    label: "trener xulosasi",
    webSearch: true, // integratsiya: manba trener kabi yangi vosita/usullarni ham qidiradi (cf-trainer.md §News)
    link: (b) => `/zavod?brand=${b.slug}&tab=trener`,
    params: async ({ brand }) => trainerParams(brand),
    verify: (out, { envParams }) => verifyTrainer(out, ((envParams.items as { item_id: number }[]) ?? []).map((i) => i.item_id)),
    save: async ({ brand, run, out, issues }) => {
      const o = out as { summary: string; repeat?: string[]; avoid?: string[]; items?: TrainerReport["items"]; next_step?: string; rules?: { agent: string; text: string; why?: string }[] };
      const today = tashkentNow().date;
      const trainer: TrainerReport = {
        at: new Date().toISOString(), runId: run.id, summary: String(o.summary ?? "").slice(0, 1500),
        repeat: (o.repeat ?? []).map((s) => String(s).slice(0, 300)).slice(0, 6),
        avoid: (o.avoid ?? []).map((s) => String(s).slice(0, 300)).slice(0, 6),
        items: (o.items ?? []).slice(0, 20).map((i) => ({ item_id: Number(i.item_id), verdict: i.verdict, why: String(i.why ?? "").slice(0, 300) })),
        next_step: String(o.next_step ?? "").slice(0, 300),
      };
      const fresh: Omit<Proposal, "id">[] = issues.length ? [] : (o.rules ?? [])
        .filter((r) => (RULE_AGENTS as readonly string[]).includes(r.agent) && r.text)
        .slice(0, 6)
        .map((r, i) => ({ key: `trener:${run.id}:${i}`, agent: r.agent, text: r.text.slice(0, 300), why: String(r.why ?? "trener tavsiyasi").slice(0, 200), from: "trener" as const, at: today }));
      const state = await readState(brand.id);
      const proposals = await mergeProposals(brand.id, fresh, state);
      // natija takliflarini ham saqlab qolamiz (mergeProposals faqat yangi kalitlarni qo'shadi)
      await writeState(brand.id, { trainer, trainerSig: state.metricsSig, proposals });
      return `${brand.name}: trener xulosasi tayyor${fresh.length ? ` — ${fresh.length} ta yangi qoida taklifi tasdiqingizni kutmoqda` : ""}`;
    },
  },
};

export const jobs: FactoryJob[] = [
  {
    // Har kuni ertalab (tahlilchidan oldin) natijalarni qayta hisoblash — LLM yo'q, bepul
    name: "learn", every: "daily", at: "06:40",
    run: async (b) => { await recompute(b.id); },
  },
  {
    // Har dushanba 08:00 — yangi natija kiritilgan bo'lsa trener xulosasi (Claude obunasi)
    name: "trainer", every: "weekly", weekday: 1, at: "08:00", autopilot: true,
    run: async (b) => {
      const st = await recompute(b.id);
      if (!st.stats || st.stats.n < MIN_ROWS) return;
      if (st.trainerSig && st.trainerSig === st.metricsSig) return; // yangi natija yo'q
      await startFactoryRun(b.id, TRAINER, { auto: true });
    },
  },
];
