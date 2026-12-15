/**
 * v2.7-port P5 — Kuzatuv akkauntlari: sof mantiq (bazasiz, unit sinovda — tests/unit-bq-p5.ts).
 * manba manbasi: app/sources.py (norm_handle, _num, _derive, rival_brief, report_view).
 * Ma'lumot hozir faqat qo'lda / matn-JSON / skrinshot (Claude o'qiydi) orqali kiradi — IG Graph API yo'q (PORT-V27 4-qoida).
 */

export type KzPost = { url: string; title: string; views: number | null; likes: number | null; comments: number | null; date: string; format: string; why: string };
export type KzAnalysis = { summary: string; formats: string[]; topics: string[]; structure: string; take: string[]; at: string };
export type KzRaw = {
  handle: string; name: string; followers: number | null; postsTotal: number | null; avgViews: number | null; lang: string; note: string; source: string;
  posts: KzPost[]; analysis: KzAnalysis | null; scannedAt: string | null;
};
export type KzDerived = Omit<KzRaw, "posts"> & { top: (KzPost & { x: number | null }) | null; posts: (KzPost & { x: number | null })[]; avg: number | null; ageDays: number | null; stale: boolean; status: "tayyor" | "kutilmoqda" };

export const MAX_ACCOUNTS = 20; // Tahlilchi sozlamasidagi raqobatchilar chegarasi bilan bir xil (zavod-bank-actions)
export const MAX_POSTS = 20;
const RESERVED = new Set(["p", "reel", "reels", "explore", "stories", "tv", "accounts"]);

/** manba norm_handle: "@Raqib.uz", "instagram.com/raqib.uz/", "https://www.instagram.com/raqib.uz?igsh=…" → "raqib.uz"; noto'g'ri bo'lsa "" */
export function normHandle(s: string): string {
  let x = (s || "").trim().toLowerCase();
  const m = x.match(/instagram\.com\/([a-z0-9._]+)/);
  if (m) x = m[1];
  x = x.replace(/^@/, "").replace(/[/\s]+$/g, "").replace(/^[/\s]+/g, "");
  return /^[a-z0-9._]{1,30}$/.test(x) && !RESERVED.has(x) ? x : "";
}

const MULT: [RegExp, number][] = [
  [/^(k|к|тыс\.?|ming|thousand)$/i, 1e3],
  [/^(m|м|mln|млн\.?|million|milliard)$/i, 1e6],
  [/^(b|mlrd|млрд\.?|billion)$/i, 1e9],
];
/**
 * Instagram raqamlari: "12.5K", "12,5K", "1,2 mln", "3 ming", "1 234", "12,345", "1.234.567", "980" → butun son.
 * Topilmasa null. ("milliard" — 1e9 emas, faqat "mlrd" deb yoziladi; "milliard" kamdan-kam, 1e6 xatosi bo'lmasin)
 */
export function parseNum(input: unknown): number | null {
  if (typeof input === "number") return Number.isFinite(input) && input >= 0 ? Math.round(input) : null;
  const s = String(input ?? "").replace(/ | /g, " ").trim();
  const m = s.match(/^(\d[\d\s.,']*)\s*([a-zа-яё.]*)/i);
  if (!m) return null;
  let num = m[1].trim();
  const suf = m[2].replace(/\.$/, "");
  let mult = 1;
  if (suf) {
    const f = MULT.find(([re]) => re.test(suf) || re.test(suf + "."));
    if (f) mult = suf.toLowerCase() === "milliard" ? 1e9 : f[1];
  }
  if (mult > 1) {
    // qisqartma bilan: kasr ajratgich . yoki , ; ming ajratgich bo'sh joy
    num = num.replace(/[\s']/g, "").replace(",", ".");
    if ((num.match(/\./g) ?? []).length > 1) return null;
    const v = Number(num);
    return Number.isFinite(v) ? Math.round(v * mult) : null;
  }
  // qisqartmasiz: ajratgichlar (bo'sh joy, ', 3 xonali guruhli . va ,) olib tashlanadi; "12,5" kabi kasr — butun qismi
  const compact = num.replace(/[\s']/g, "");
  if (/^\d{1,3}([.,]\d{3})+$/.test(compact)) return Number(compact.replace(/[.,]/g, ""));
  const v = Number(compact.replace(",", "."));
  return Number.isFinite(v) ? Math.round(Math.floor(v)) : null;
}

const str = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const intOrNull = (v: unknown) => { const n = parseNum(v); return n === null || n > 5e10 ? null : n; };
const urlOk = (u: unknown) => { const s = str(u, 300); return /^https?:\/\/[^\s]+$/i.test(s) ? s : ""; };
const LANGS = ["UZ", "RU", "EN"];

/** bitta video yozuvini tozalash (Claude, JSON yoki qo'lda kiritilgan) */
export function cleanPost(p: Record<string, unknown>): KzPost | null {
  const post: KzPost = {
    url: urlOk(p.url ?? p.link),
    title: str(p.title ?? p.topic ?? p.caption, 200),
    views: intOrNull(p.views ?? p.plays ?? p.ko_rish),
    likes: intOrNull(p.likes ?? p.like),
    comments: intOrNull(p.comments ?? p.izoh),
    date: /^\d{4}-\d{2}-\d{2}/.test(String(p.date ?? "")) ? String(p.date).slice(0, 10) : "",
    format: str(p.format, 60),
    why: str(p.why ?? p.structure, 300),
  };
  return post.url || post.title || post.views !== null ? post : null;
}

/** eski va yangi videolarni birlashtirish: havola (yoki sarlavha) bo'yicha takror yo'q, yangisi ustun; ko'p ko'rilgan 20 tasi */
export function mergePosts(old: KzPost[], add: KzPost[]): KzPost[] {
  const key = (p: KzPost) => (p.url ? p.url.replace(/[?#].*$/, "").replace(/\/+$/, "").toLowerCase() : "t:" + p.title.toLowerCase());
  const m = new Map<string, KzPost>();
  for (const p of old) m.set(key(p), p);
  for (const p of add) m.set(key(p), { ...m.get(key(p)), ...p });
  return [...m.values()].sort((a, b) => (b.views ?? -1) - (a.views ?? -1)).slice(0, MAX_POSTS);
}

export type Parsed = { profile: { name?: string; followers?: number; postsTotal?: number; avgViews?: number; lang?: string }; posts: KzPost[] };

/** profil + videolar obyekti (JSON yoki Claude natijasi) */
export function fromObject(o: Record<string, unknown>): Parsed {
  const profile: Parsed["profile"] = {};
  const name = str(o.name ?? o.full_name, 60); if (name) profile.name = name;
  const f = intOrNull(o.followers ?? o.obunachi); if (f !== null) profile.followers = f;
  const pt = intOrNull(o.posts_total ?? o.postsTotal ?? (typeof o.posts === "number" || typeof o.posts === "string" ? o.posts : undefined)); if (pt !== null) profile.postsTotal = pt;
  const av = intOrNull(o.avg_views ?? o.avgViews ?? o.median); if (av !== null) profile.avgViews = av;
  const lg = str(o.lang, 4).toUpperCase(); if (LANGS.includes(lg)) profile.lang = lg;
  const list = [o.videos, o.posts, o.top, o.items].find(Array.isArray) as unknown[] | undefined;
  const posts = (list ?? []).filter((x): x is Record<string, unknown> => !!x && typeof x === "object").map(cleanPost).filter((x): x is KzPost => !!x).slice(0, MAX_POSTS);
  return { profile, posts };
}

const N = String.raw`(\d[\d\s.,']*\s*(?:k|к|m|м|mln|млн|ming|тыс)?)`;
const grab = (line: string, words: string) => {
  const a = line.match(new RegExp(N + String.raw`\.?\s*(?:${words})`, "i"));
  if (a) return parseNum(a[1]);
  const b = line.match(new RegExp(String.raw`(?:${words})\s*[:\-–]?\s*` + N, "i"));
  return b ? parseNum(b[1]) : null;
};
const W_FOL = "followers|follower|obunachi|подписчик\\S*";
const W_POSTS = "posts|post|публикаци\\S*|nashr\\S*";
const W_VIEWS = "views|view|plays|ko[‘'`’]?rish\\S*|просмотр\\S*|▶️?|👁";
const W_LIKES = "likes|like|layk\\S*|лайк\\S*|❤️?|♥";
const W_COMM = "comments|comment|izoh\\S*|коммент\\S*|💬";

/**
 * Nusxa qilingan matn yoki JSON → profil + videolar (manba tools/rival_import.py formati ham).
 * Matnda har qatorda bitta video: havola, "120K views", "3,4K likes", "56 izoh", qolgani — sarlavha.
 */
export function parsePaste(text: string): Parsed {
  const t = (text || "").trim();
  if (!t) return { profile: {}, posts: [] };
  if (/^[[{]/.test(t)) {
    try {
      const j = JSON.parse(t) as unknown;
      if (Array.isArray(j)) return fromObject({ videos: j });
      if (j && typeof j === "object") return fromObject(j as Record<string, unknown>);
    } catch { /* oddiy matn sifatida */ }
  }
  const profile: Parsed["profile"] = {};
  const posts: KzPost[] = [];
  for (const raw of t.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const url = (line.match(/https?:\/\/\S+/) ?? [""])[0].replace(/[),.;]+$/, "");
    const views = grab(line, W_VIEWS), likes = grab(line, W_LIKES), comments = grab(line, W_COMM);
    if (!url && views === null && likes === null) {
      const f = grab(line, W_FOL); if (f !== null && profile.followers === undefined) profile.followers = f;
      const p = grab(line, W_POSTS); if (p !== null && profile.postsTotal === undefined) profile.postsTotal = p;
      continue;
    }
    const title = line
      .replace(/https?:\/\/\S+/g, " ")
      .replace(new RegExp(N + String.raw`\.?\s*(?:${[W_VIEWS, W_LIKES, W_COMM].join("|")})`, "gi"), " ")
      .replace(new RegExp(String.raw`(?:${[W_VIEWS, W_LIKES, W_COMM].join("|")})\s*[:\-–]?\s*` + N, "gi"), " ")
      .replace(/[▶👁❤♥💬]\uFE0F?/gu, " ").replace(/^[\s\-–—•*·|,;:]+|[\s\-–—•*·|,;:]+$/g, "").replace(/\s{2,}/g, " ").replace(/\s*[·|]\s*[·|]\s*/g, " · ");
    const p = cleanPost({ url, title, views, likes, comments });
    if (p) posts.push(p);
  }
  return { profile, posts: posts.slice(0, MAX_POSTS) };
}

export function median(xs: number[]): number | null {
  const a = xs.filter((x) => Number.isFinite(x)).sort((p, q) => p - q);
  if (!a.length) return null;
  const k = Math.floor(a.length / 2);
  return a.length % 2 ? a[k] : Math.round((a[k - 1] + a[k]) / 2);
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a.slice(0, 10) + "T00:00:00Z")) / 864e5);

/** manba _derive: ko'p ko'rilganlar tepada, o'rtacha (median) ko'rish, "x" — median'ga nisbatan, eskirgan (>10 kun) */
export function derive(a: KzRaw, today: string): KzDerived {
  const sorted = [...a.posts].sort((p, q) => (q.views ?? -1) - (p.views ?? -1));
  const vs = sorted.map((p) => p.views).filter((v): v is number => v !== null);
  const med = vs.length ? median(vs) : null;
  const avg = med ?? a.avgViews ?? null;
  const posts = sorted.map((p) => ({ ...p, x: vs.length >= 3 && med && p.views !== null ? Math.round((p.views / med) * 10) / 10 : null }));
  const ageDays = a.scannedAt && /^\d{4}-\d{2}-\d{2}/.test(a.scannedAt) ? Math.max(0, daysBetween(a.scannedAt, today)) : null;
  return { ...a, posts, top: posts[0] ?? null, avg, ageDays, stale: ageDays === null || ageDays > 10, status: posts.length || a.followers !== null || a.avgViews !== null ? "tayyor" : "kutilmoqda" };
}

const fmtN = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
/** manba rival_brief: tahlilchi, g'oya beruvchi va hisobot uchun qisqa matn. Ma'lumot yo'q bo'lsa "" */
export function rivalBrief(accs: KzDerived[], handles?: string[] | null, limit = 3500): string {
  const out: string[] = [];
  for (const a of accs) {
    if (handles && !handles.includes(a.handle)) continue;
    if (!a.posts.length && !a.analysis && a.followers === null && a.avg === null) continue;
    out.push(`@${a.handle}` + (a.lang ? ` (${a.lang})` : "") + (a.followers !== null ? `, ${fmtN(a.followers)} obunachi` : "") +
      (a.avg !== null ? `, o'rtacha ${fmtN(a.avg)} ko'rish` : "") + (a.note ? ` — ${a.note}` : ""));
    for (const p of a.posts.slice(0, 4)) {
      out.push(`  • ${p.views !== null ? fmtN(p.views) + " ko'rish" : "ko'rish noma'lum"}` + (p.x ? ` (${p.x}x o'rtachaga)` : "") + (p.likes !== null ? `, ${fmtN(p.likes)} like` : "") +
        (p.title ? `: ${p.title}` : "") + (p.why ? ` — ${p.why}` : "") + (p.format ? ` [format: ${p.format}]` : ""));
    }
    if (a.analysis?.summary) out.push("  TAHLIL: " + a.analysis.summary);
  }
  return out.join("\n").slice(0, limit);
}

/** manba report_view stats + eng kuchli 5 video */
export function reportStats(accs: KzDerived[]) {
  const posts = accs.flatMap((a) => a.posts.map((p) => ({ handle: a.handle, ...p })));
  const top = [...posts].sort((p, q) => (q.views ?? -1) - (p.views ?? -1)).filter((p) => p.views !== null).slice(0, 5);
  return {
    accounts: accs.length,
    scanned: accs.filter((a) => a.status === "tayyor").length,
    posts: posts.length,
    bestX: Math.max(0, ...posts.map((p) => p.x ?? 0)),
    bestViews: Math.max(0, ...posts.map((p) => p.views ?? 0)),
    top,
  };
}

/** taqqoslash chizig'i: o'rtacha ko'rish bo'yicha log-shkala, 0–100 */
export function compareBars(accs: KzDerived[]) {
  const mx = Math.max(1, ...accs.map((a) => a.avg ?? 0));
  return accs.map((a) => ({ handle: a.handle, avg: a.avg, followers: a.followers, topX: a.top?.x ?? null, pct: a.avg ? Math.round((Math.log1p(a.avg) / Math.log1p(mx)) * 100) : 0 }));
}

/** ixcham son: 12 500 → "12.5K" (manba nf) */
export function nf(v: number | null | undefined): string {
  if (v === null || v === undefined) return "—";
  if (v >= 1e6) return (v / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
  if (v >= 1e3) return (v / 1e3).toFixed(1).replace(/\.0$/, "") + "K";
  return String(v);
}

// ───────── o'z natijalarimiz (ContentMetric) — manba Analitika KPI kartalari ─────────
export type OwnRow = { format: string; plannedTime: string | null; publishedAt: Date | string | null; metric: { reach: number; views: number; likes: number; comments: number; saves: number; shares: number } | null };
const erOf = (m: NonNullable<OwnRow["metric"]>) => (m.reach ? ((m.likes + m.comments + m.saves + m.shares) / m.reach) * 100 : null);
const hourOf = (r: OwnRow) => {
  if (r.plannedTime && /^\d{2}:\d{2}/.test(r.plannedTime)) return Number(r.plannedTime.slice(0, 2));
  if (!r.publishedAt) return null;
  return new Date(new Date(r.publishedAt).getTime() + 5 * 3600e3).getUTCHours(); // Toshkent
};
/** joylangan kontent natijalari: jami qamrov/ko'rish/saqlash, o'rtacha ER, eng yaxshi format va vaqt (kamida 2 ta natija bo'lsa) */
export function ownKpis(rows: OwnRow[]) {
  const withM = rows.filter((r) => r.metric && (r.metric.reach > 0 || r.metric.views > 0));
  const sum = (k: "reach" | "views" | "saves" | "shares") => withM.reduce((a, r) => a + (r.metric![k] ?? 0), 0);
  const ers = withM.map((r) => erOf(r.metric!)).filter((x): x is number => x !== null);
  const avgEr = ers.length ? Math.round((ers.reduce((a, b) => a + b, 0) / ers.length) * 10) / 10 : null;
  const group = <K extends string | number>(key: (r: OwnRow) => K | null, val: (r: OwnRow) => number | null) => {
    const m = new Map<K, number[]>();
    for (const r of withM) { const k = key(r); const v = val(r); if (k === null || v === null) continue; m.set(k, [...(m.get(k) ?? []), v]); }
    return [...m.entries()].map(([k, vs]) => ({ k, n: vs.length, avg: vs.reduce((a, b) => a + b, 0) / vs.length })).sort((a, b) => b.avg - a.avg || b.n - a.n);
  };
  const fm = withM.length >= 2 ? group((r) => r.format, (r) => erOf(r.metric!))[0] : undefined;
  const tm = withM.length >= 2 ? group(hourOf, (r) => r.metric!.reach || r.metric!.views)[0] : undefined;
  return {
    published: rows.length,
    measured: withM.length,
    reach: sum("reach"), views: sum("views"), saves: sum("saves"), shares: sum("shares"),
    er: avgEr,
    bestFormat: fm ? { format: fm.k, er: Math.round(fm.avg * 10) / 10, n: fm.n } : null,
    bestTime: tm ? { hour: tm.k, label: `${String(tm.k).padStart(2, "0")}:00–${String((tm.k + 1) % 24).padStart(2, "0")}:00`, reach: Math.round(tm.avg), n: tm.n } : null,
  };
}
export type OwnKpis = ReturnType<typeof ownKpis>;

/** hisobot uchun o'z natijalarimiz qisqa matni */
export function ownBrief(k: OwnKpis, formatName: (f: string) => string = (f) => f): string {
  if (!k.measured) return "";
  return [`BIZNING NATIJALAR (${k.measured} ta joylangan kontent, qo'lda kiritilgan): qamrov ${fmtN(k.reach)}, ko'rish ${fmtN(k.views)}, saqlash ${fmtN(k.saves)}` + (k.er !== null ? `, o'rtacha ER ${k.er}%` : ""),
    k.bestFormat ? `eng yaxshi format: ${formatName(k.bestFormat.format)} (ER ${k.bestFormat.er}%, ${k.bestFormat.n} ta)` : "",
    k.bestTime ? `eng yaxshi vaqt: ${k.bestTime.label} (o'rtacha qamrov ${fmtN(k.bestTime.reach)})` : ""].filter(Boolean).join("\n");
}

/** qo'lda kiritish formasi tekshiruvi */
export function checkManual(v: { followers?: string; postsTotal?: string; avgViews?: string }) {
  const out: { followers: number | null; postsTotal: number | null; avgViews: number | null } = { followers: null, postsTotal: null, avgViews: null };
  for (const k of ["followers", "postsTotal", "avgViews"] as const) {
    const s = String(v[k] ?? "").trim();
    if (!s) continue;
    const n = parseNum(s);
    if (n === null) return { error: "Raqam noto'g'ri: masalan 12 500, 12.5K yoki 1,2 mln" } as const;
    out[k] = n;
  }
  return { ok: out } as const;
}
