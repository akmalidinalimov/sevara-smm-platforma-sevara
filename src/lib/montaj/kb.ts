/** v2.7-port P3: «Uslub o'rgatish» (manba Bilim bazasi v2) — sof qoidalar.
 *  Namuna → o'lchov (dossier) → uslub-organuvchi agenti (savollar, qoralama) → ega javoblari → yakuniy shablon + SKILL.md. */
import { normCap } from "./captions";
import { BANK_NAMES, bankFont } from "./fonts";
import { CAROUSEL_GENRES, GRADES, HOOK_STYLES, MUSIC_MOODS } from "./library";
import type { FxConfig } from "./fx";

export type KbKind = "montaj" | "expert" | "caption" | "karusel" | "uslub";
export const KB_KINDS: Record<KbKind, { n: string; d: string; lib: string }> = {
  montaj: { n: "Avtomontaj", d: "Tayyor montaj qilingan video: ritm, kesim, o‘tish, musiqa", lib: "Montaj uslublari" },
  expert: { n: "Expert", d: "Gapiruvchi video: hook, subtitr, kalit so‘z, grafika", lib: "Expert shablonlari" },
  caption: { n: "Caption", d: "Subtitr ko‘rinishi: shrift, rang, plashka, joy", lib: "Caption uslublari" },
  karusel: { n: "Karusel", d: "Slaydlar: ranglar, sarlavha shrifti, kompozitsiya, janr", lib: "Karusel uslublari" },
  uslub: { n: "Uslub", d: "Istalgan video/rasm: palitra, shrift, kompozitsiya, kayfiyat", lib: "Uslub kartalari" },
};
export const isKbKind = (k: unknown): k is KbKind => typeof k === "string" && k in KB_KINDS;

const HINTS: [KbKind, RegExp][] = [["expert", /ekspert|expert|gapiruvchi|talking|spiker/i], ["karusel", /karusel|carousel|slayd/i], ["caption", /caption|subtitr|titr/i], ["montaj", /avtomontaj|montaj/i], ["uslub", /uslub|stil/i]];
/** Izohda tur aniq aytilgan bo'lsa — tanlangan tugmadan ustun (manba guess_kind) */
export function guessKind(kind: KbKind, note: string): KbKind {
  for (const [k, rx] of HINTS) if (rx.test(note || "")) return k;
  return kind;
}
/** "to'liq ko'chir", "aynan", "xuddi" — savolsiz to'liq nusxa (manba COPY_RE) */
export const wantsCopy = (note: string) => /to.?liq|toliq|ko.?chir|kochir|xuddi|aynan|bir xil|nusxa|copy/i.test(note || "");

export type Question = { id: string; q: string; options: string[] };
export function defaultQuestions(kind: KbKind): Question[] {
  const q: Question[] = [
    { id: "qism", q: "Namunaning qaysi qismini olamiz?", options: ["Butun ritm va uslub", "Faqat hook (0–3 s)", "Faqat o‘tishlar va harakat"] },
    { id: "rang", q: "Ranglar va shriftlar namunadan olinadi. Biror rangni almashtiraymi?", options: ["Yo‘q, hammasi namunadek", "Ha, izohda yozaman"] },
  ];
  if (kind === "montaj" || kind === "expert") q.push({ id: "qayerda", q: "Bu uslub qaysi videolarga?", options: ["Expert / gapiruvchi", "Backstage / jarayon", "Mahsulot reklama", "Hammasiga"] });
  return q;
}

const HEX = /^#[0-9a-f]{6}$/i;
const hx = (v: unknown, d: string) => (typeof v === "string" && HEX.test(v) ? v.toUpperCase() : d);
const num = (v: unknown, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const pick = <T extends string>(v: unknown, ok: readonly T[], d: T): T => (ok.includes(v as T) ? (v as T) : d);
const font = (v: unknown, d: string) => bankFont(String(v ?? ""))?.name ?? d;
const GRADE_KEYS = ["", ...Object.keys(GRADES)] as const;
const MOOD_KEYS = Object.keys(MUSIC_MOODS);

/** Agent qoralamasini ruxsat etilgan qiymatlarga keltirish (generatorlar buzilmasin) — manba clamp_draft */
export function clampDraft(kind: KbKind, d: Record<string, unknown> | null | undefined): Record<string, unknown> {
  const x = (d && typeof d === "object" ? d : {}) as Record<string, unknown>;
  const p = (x.params && typeof x.params === "object" ? x.params : {}) as Record<string, unknown>;
  if (kind === "caption") return normCap({ ...x, id: "", name: String(x.name ?? "") }) as unknown as Record<string, unknown>;
  if (kind === "karusel") {
    return {
      bg: hx(x.bg, "#F6F1EA"), bg2: hx(x.bg2, hx(x.bg, "#ECE4D8")), tx: hx(x.tx, "#1D1D1F"), mut: hx(x.mut, "#8A7F78"),
      acc: hx(x.acc, hx(x.tx, "#111111")), line: hx(x.line, "#DDD3C5"), head: font(x.head, "Manrope"),
      genre: pick(x.genre, Object.keys(CAROUSEL_GENRES), "talim"), layout: String(x.layout ?? "").slice(0, 300),
    };
  }
  if (kind === "montaj") {
    return {
      rules: String(x.rules ?? "").slice(0, 1200),
      params: {
        music_mood: pick(p.music_mood, MOOD_KEYS, "corporate"), music_vol: num(p.music_vol, 0, 1, 0.18), grade: pick(p.grade, GRADE_KEYS, ""),
        zoom: pick(p.zoom, ["punch", "in", "out", "drift", "none"] as const, "none"), zoom_core: !!p.zoom_core,
        shot_min: num(p.shot_min, 0.4, 6, 1.2), shot_max: num(p.shot_max, 0.6, 10, 2.8), text: pick(p.text, ["clean", "hook", "full"] as const, "clean"),
        accent: hx(p.accent, ""),
      },
    };
  }
  if (kind === "expert") {
    const c = (x.cards && typeof x.cards === "object" ? x.cards : {}) as Record<string, unknown>;
    const cards = {
      on: !!c.on, font: font(c.font, "Barlow Condensed"), color: hx(c.color, ""), size: Math.round(num(c.size, 120, 420, 260)), bg: hx(c.bg, ""),
      sub_color: hx(c.sub_color, ""), every_s: num(c.every_s, 3, 30, 8), style: pick(c.style, ["center", "ghost", "badge", "vertical", "title"] as const, "center"),
      dur: num(c.dur, 0.8, 4, 2), what: String(c.what ?? "").slice(0, 200),
    };
    return {
      desc: String(x.desc ?? "").slice(0, 160), rules: String(x.rules ?? "").slice(0, 1800),
      params: {
        sub_pos: pick(p.sub_pos, ["past", "orta", "tepa"] as const, "past"), hook_style: pick(p.hook_style, [...Object.keys(HOOK_STYLES), "none"], "plashka"),
        grade: pick(p.grade, GRADE_KEYS, ""), zoom: num(p.zoom, 0, 0.2, 0), zoom_core: !!p.zoom_core, pause: num(p.pause, 0.2, 0.8, 0.35),
        music: pick(p.music, [...MOOD_KEYS, "none"], "corporate"), music_vol: num(p.music_vol, 0, 1, 0.14), sfx_level: num(p.sfx_level, 0, 1, 0.5), progress: !!p.progress,
      },
      caption: x.caption && typeof x.caption === "object" ? normCap(x.caption as Record<string, unknown>) : null,
      cards: cards.on ? cards : null,
      fx: cardsToFx(cards),
    };
  }
  // uslub — mavjud StyleRef uslub kartasi shakliga yaqin (montage-editor style_card)
  const cp = (x.caption && typeof x.caption === "object" ? x.caption : {}) as Record<string, unknown>;
  return {
    summary: String(x.summary ?? x.typography ?? "").slice(0, 600),
    palette: Array.isArray(x.palette) ? (x.palette as Record<string, unknown>[]).slice(0, 6).map((c) => ({ hex: hx(c?.hex, "#000000"), role: String(c?.role ?? "").slice(0, 20) })) : [],
    caption: { font: font(cp.font, "Montserrat"), uppercase: !!cp.uppercase, highlight: hx(cp.highlight, "#FFD400"), animation: pick(cp.animation, ["pop", "karaoke", "fade", "none"] as const, "pop"), max_words: Math.round(num(cp.max_words, 1, 8, 3)) },
    pace: { cuts_per_10s: num((x.pace as Record<string, unknown>)?.cuts_per_10s, 0, 30, 2) },
    grade: pick(x.grade, GRADE_KEYS, ""),
    do: Array.isArray(x.do) ? (x.do as unknown[]).map(String).slice(0, 8) : [],
    dont: Array.isArray(x.dont) ? (x.dont as unknown[]).map(String).slice(0, 8) : [],
  };
}

/** Expert "cards" → FX sozlamasi (badge / qog'oz raqam / ulkan so'z) */
export function cardsToFx(c: { on: boolean; style: string; color: string; bg: string; font: string; every_s: number; dur: number; sub_color: string }): FxConfig {
  if (!c.on) return {};
  if (c.style === "badge") return { badge: { bg: c.bg || "#8E1B2E", color: c.color || "#FFFFFF", dur: c.dur } };
  if (c.style === "vertical" || c.style === "title") return { words: { every_s: c.every_s, font: c.font, color: c.color || "#FFFFFF", dur: c.dur } };
  return { num3d: { color: c.color || "#C8102E", bg: c.bg || "#F5F3F2", sub_color: c.sub_color || "#2A1A1A", font: c.font } };
}

/** Agent tahlilisiz (Claude ishlamasa) — faqat o'lchovlardan halol qoralama */
export function heuristicAnalysis(kind: KbKind, m: { cuts_per_10s?: number; palette?: string[]; brightness?: number }) {
  const fast = (m.cuts_per_10s ?? 0) >= 4;
  const pal = m.palette?.length ? m.palette : ["#111111", "#FFFFFF"];
  const drafts: Record<KbKind, Record<string, unknown>> = {
    montaj: { rules: fast ? "Shot 1,0–1,8 s, tez ritm" : "Shot 2–3,5 s, sokin ritm", params: { shot_min: fast ? 1 : 2, shot_max: fast ? 1.8 : 3.5, text: "clean" } },
    expert: { desc: "O‘lchovlardan qoralama", params: { pause: fast ? 0.3 : 0.45 } },
    caption: { font: "Manrope", size: 66, upper: fast, color: "#FFFFFF", active: pal[0], box: true, box_color: "#000000", box_opacity: 0.5, words: 3 },
    karusel: { bg: pal[0], bg2: pal[1] ?? pal[0], tx: (m.brightness ?? 0.6) > 0.45 ? "#1D1D1F" : "#FFFFFF", acc: pal[pal.length - 1] },
    uslub: { summary: `${m.cuts_per_10s ?? 0} kesim / 10 s`, palette: pal.map((hex) => ({ hex, role: "" })) },
  };
  return {
    name: `${KB_KINDS[kind].n} namuna`, alt_names: [], essence: "", summary: "Claude ishlamadi — faqat o‘lchovlar asosida.",
    aspects: [{ id: "ritm", label: "Ritm", value: `${m.cuts_per_10s ?? 0} kesim / 10 s` }, { id: "rang", label: "Rang", value: pal.slice(0, 4).join(", ") }],
    questions: defaultQuestions(kind), tips: [], segments: [], timeline: [], skill: { when: "", steps: [], checks: [] }, draft: clampDraft(kind, drafts[kind]), by: "heuristic",
  };
}

/** Takrorlanmas nom (bazadagi nomlar bilan solishtiriladi) */
export function uniqueName(name: string, taken: string[]): string {
  const base = (name || "Yangi uslub").trim().slice(0, 50);
  const set = new Set(taken.map((t) => t.toLowerCase()));
  if (!set.has(base.toLowerCase())) return base;
  for (let i = 2; i < 100; i++) if (!set.has(`${base} ${i}`.toLowerCase())) return `${base} ${i}`;
  return `${base} ${Date.now() % 1000}`;
}

/** O'rganilgan shablonning o'z SKILL.md fayli (agents-pack/.claude/skills/learned-<id>/) */
export function skillMd(t: { slug: string; name: string; kind: KbKind; summary: string; skill?: { when?: string; steps?: string[]; checks?: string[] }; draft: Record<string, unknown>; note?: string }) {
  const s = t.skill ?? {};
  const list = (a?: string[]) => (a?.length ? a.map((x, i) => `${i + 1}. ${x}`).join("\n") : "—");
  return `---
name: ${t.slug}
description: O'rganilgan ${KB_KINDS[t.kind].n.toLowerCase()} uslubi «${t.name.replace(/[\n:]/g, " ")}» — Uslub o'rgatish bo'limida egasi bergan namunadan. ${String(s.when ?? "").replace(/\n/g, " ").slice(0, 200)}
---

# ${t.name}

Tur: ${t.kind} (${KB_KINDS[t.kind].lib}). ${t.summary}
${t.note ? `\nEga izohi: ${t.note}\n` : ""}
## Qachon ishlatiladi
${s.when || "Shu uslub tanlanganda."}

## Qadamlar
${list(s.steps)}

## Tekshiruv
${list(s.checks)}

## Parametrlar (platforma shu qiymatlarni ishlatadi)
\`\`\`json
${JSON.stringify(t.draft, null, 1)}
\`\`\`

Qoidalar: ranglar va shriftlar namunadan (shablonning o'zi); shriftlar faqat bankdan (${BANK_NAMES.slice(0, 6).join(", ")}…). Namunaning matni, odami, logotipi ko'chirilmaydi.
`;
}
