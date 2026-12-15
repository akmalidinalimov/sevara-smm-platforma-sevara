import fs from "node:fs";
import path from "node:path";
import { PACK_DIR, ensureDir } from "@/lib/agent/paths";
import { ff, extractFrames, probe } from "./ffmpeg";
// v2.7-port P3: FX qatlami, 20 shriftli bank, ekranda tinish belgisiz subtitr
import { FONT_BANK } from "@/lib/montaj/fonts";
import { DEFAULT_FACE, captionBox, captionHidden, fxDialogues, normFx, placeFx, type FxItem } from "@/lib/montaj/fx";
import { displayWord } from "@/lib/montaj/speech";

/** F54: montaj rejasi — vaqtlar MANBA video bo'yicha (soniya) */
export type Caption = { start: number; end: number; text: string; emphasis?: string[] };
export type EditPlan = {
  kind?: "edit";
  mode?: "style" | "expert";
  title?: string;
  summary?: string;
  hook_text?: string | null;
  cta_text?: string | null;
  segments: { start: number; end: number; reason?: string }[];
  captions: Caption[];
  zooms?: { start: number; end: number; scale: number }[];
  overlays?: { start: number; end: number; text: string; position?: "top" | "center" | "bottom"; style?: "title" | "label" | "number" }[];
  grade?: { preset?: string; brightness?: number; contrast?: number; saturation?: number; warmth?: number; grain?: boolean };
  /** reel-motion-director: organik reel yoki pullik Meta reklama (muhim kontent y ≤ 1248) */
  placement?: "organic" | "ad";
  /** kesim joyida: "scale" = yumshoq scale-through (qattiq kesim yo'q), "cut" = oddiy */
  transition?: "scale" | "cut";
  caption_style?: CaptionStyle;
  music?: { mood?: string; volume?: number } | null;
  notes?: string;
  duration_s?: number;
  source_duration_s?: number;
  /** v2.7-port P3 (ixtiyoriy): FX qatlami, yuz chizig'i (kadr balandligi ulushi), SFX (mahalliy kutubxonadan) */
  fx?: FxItem[];
  face_band?: [number, number] | null;
  sfx?: { t: number; file: string; vol?: number }[];
  /** P3: B-roll ustqo'yish (yakuniy vaqt bo'yicha) — faqat o'z galereyasi/yuklangan fayl; motion B-roll = fx */
  broll?: { start: number; end: number; file: string; kind?: "image" | "video" }[];
};
export type CaptionStyle = {
  font?: string;
  size?: number;
  color?: string;
  highlight?: string;
  outline_color?: string;
  outline?: number;
  box?: boolean;
  position?: "bottom" | "center" | "lower_third";
  uppercase?: boolean;
  animation?: "pop" | "karaoke" | "fade" | "none";
  max_words?: number;
  /** urg'u so'z 100 %, qolganlari 62 % shaffoflik (reel-motion-director) */
  dim_others?: boolean;
  /** v2.7-port P3 (ixtiyoriy): plashka rangi/shaffofligi (ASS alfa 0=to'liq), asosiy chiziq y ulushi, urg'u so'z */
  box_color?: string;
  box_alpha?: number;
  y?: number;
  kw_scale?: number;
  kw_color?: string;
  kw_font?: string;
  kw_box?: string;
};

/** D60: ruxsat etilgan shriftlar (agents-pack/fonts, OFL) → ASS nomi + qalinlik */
export const FONTS: Record<string, { name: string; bold: boolean }> = {
  "Montserrat Black": { name: "Montserrat Black", bold: false },
  "Montserrat ExtraBold": { name: "Montserrat ExtraBold", bold: false },
  "Montserrat Bold": { name: "Montserrat", bold: true },
  Anton: { name: "Anton", bold: false },
  "Bebas Neue": { name: "Bebas Neue", bold: false },
  "Oswald Bold": { name: "Oswald", bold: true },
  "Oswald SemiBold": { name: "Oswald SemiBold", bold: false },
  "Poppins ExtraBold": { name: "Poppins ExtraBold", bold: false },
  "Poppins Bold": { name: "Poppins", bold: true },
  "Playfair Display Black": { name: "Playfair Display Black", bold: false },
  "Playfair Display Bold": { name: "Playfair Display", bold: true },
  "Inter Black": { name: "Inter Black", bold: false },
  "Inter ExtraBold": { name: "Inter ExtraBold", bold: false },
  "Inter Bold": { name: "Inter", bold: true },
};
for (const f of FONT_BANK) FONTS[f.name] ??= { name: f.ass, bold: false };
export const FONT_NAMES = Object.keys(FONTS);

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const num = (x: unknown, d: number) => (typeof x === "number" && Number.isFinite(x) ? x : d);
const hex = (x: unknown, d: string) => (typeof x === "string" && /^#[0-9a-f]{6}$/i.test(x) ? x : d);

/** Agent natijasini xavfsiz shaklga keltiradi: vaqtlar video ichida, bo'laklar tartibli va kesishmaydi */
export function normalizePlan(p: EditPlan, sourceDuration: number): EditPlan {
  const D = sourceDuration;
  let segs = (p.segments ?? [])
    .map((s) => ({ start: clamp(num(s.start, 0), 0, D), end: clamp(num(s.end, D), 0, D), reason: s.reason }))
    .filter((s) => s.end - s.start >= 0.15)
    .sort((a, b) => a.start - b.start);
  const merged: typeof segs = [];
  for (const s of segs) {
    const last = merged[merged.length - 1];
    if (last && s.start <= last.end + 0.02) last.end = Math.max(last.end, s.end);
    else merged.push({ ...s });
  }
  segs = merged.length ? merged : [{ start: 0, end: D, reason: "to'liq" }];
  const cs = p.caption_style ?? {};
  const font = FONTS[cs.font ?? ""] ? cs.font! : "Montserrat ExtraBold";
  const plan: EditPlan = {
    ...p,
    kind: "edit",
    segments: segs.map((s) => ({ start: +s.start.toFixed(2), end: +s.end.toFixed(2), reason: s.reason })),
    captions: (p.captions ?? [])
      .map((c) => ({ start: clamp(num(c.start, 0), 0, D), end: clamp(num(c.end, 0), 0, D), text: String(c.text ?? "").trim(), emphasis: (c.emphasis ?? []).map(String) }))
      .filter((c) => c.text && c.end > c.start),
    zooms: (p.zooms ?? []).map((z) => ({ start: clamp(num(z.start, 0), 0, D), end: clamp(num(z.end, 0), 0, D), scale: clamp(num(z.scale, 1.12), 1, 1.6) })).filter((z) => z.end > z.start),
    overlays: (p.overlays ?? []).map((o) => ({ ...o, start: clamp(num(o.start, 0), 0, D), end: clamp(num(o.end, 0), 0, D), text: String(o.text ?? "").trim() })).filter((o) => o.text && o.end > o.start),
    grade: {
      preset: p.grade?.preset ?? "natural",
      brightness: clamp(num(p.grade?.brightness, 0), -0.2, 0.2),
      contrast: clamp(num(p.grade?.contrast, 1), 0.7, 1.4),
      saturation: clamp(num(p.grade?.saturation, 1), 0, 1.8),
      warmth: clamp(num(p.grade?.warmth, 0), -0.3, 0.3),
      grain: !!p.grade?.grain,
    },
    placement: p.placement === "ad" ? "ad" : "organic",
    transition: p.transition === "scale" ? "scale" : "cut",
    caption_style: {
      font,
      size: clamp(num(cs.size, 74), 40, 130),
      color: hex(cs.color, "#FFFFFF"),
      highlight: hex(cs.highlight, "#FFD400"),
      outline_color: hex(cs.outline_color, "#000000"),
      outline: clamp(num(cs.outline, 5), 0, 12),
      box: !!cs.box,
      position: (["bottom", "center", "lower_third"] as const).includes(cs.position as "bottom") ? cs.position : "lower_third",
      uppercase: !!cs.uppercase,
      animation: (["pop", "karaoke", "fade", "none"] as const).includes(cs.animation as "pop") ? cs.animation : "pop",
      max_words: clamp(Math.round(num(cs.max_words, 3)), 1, 8),
      dim_others: !!cs.dim_others,
      ...(cs.box_color ? { box_color: hex(cs.box_color, "#000000"), box_alpha: clamp(Math.round(num(cs.box_alpha, 0x10)), 0, 255) } : {}),
      ...(typeof cs.y === "number" ? { y: clamp(cs.y, 0.2, 0.9) } : {}),
      ...(cs.kw_scale ? { kw_scale: clamp(num(cs.kw_scale, 1), 1, 3.2) } : {}),
      ...(cs.kw_color ? { kw_color: hex(cs.kw_color, "#FFFFFF") } : {}),
      ...(cs.kw_font && FONTS[cs.kw_font] ? { kw_font: cs.kw_font } : {}),
      ...(cs.kw_box ? { kw_box: hex(cs.kw_box, "#000000") } : {}),
    },
    fx: normFx(p.fx, D),
    face_band: Array.isArray(p.face_band) && p.face_band.length === 2 ? [clamp(num(p.face_band[0], 0.14), 0, 0.8), clamp(num(p.face_band[1], 0.5), 0.1, 0.9)] : null,
    sfx: (p.sfx ?? []).filter((x) => x && typeof x.file === "string" && Number.isFinite(x.t)).slice(0, 40).map((x) => ({ t: clamp(x.t, 0, D), file: x.file, vol: clamp(num(x.vol, 0.6), 0, 1) })),
    music: p.music ? { mood: p.music.mood, volume: clamp(num(p.music.volume, 0.18), 0, 0.6) } : null,
    source_duration_s: +D.toFixed(2),
  };
  plan.duration_s = +segs.reduce((a, s) => a + (s.end - s.start), 0).toFixed(2);
  return plan;
}

/** Manba vaqti → yakuniy video vaqti (kesilgan joyda bo'lsa null) */
export function mapTime(segs: { start: number; end: number }[], t: number): number | null {
  let acc = 0;
  for (const s of segs) {
    if (t >= s.start && t <= s.end) return acc + (t - s.start);
    acc += s.end - s.start;
  }
  return null;
}

/** Interval → yakuniy vaqtdagi eng katta bo'lagi */
export function mapInterval(segs: { start: number; end: number }[], a: number, b: number): [number, number] | null {
  let acc = 0;
  let best: [number, number] | null = null;
  for (const s of segs) {
    const x = Math.max(a, s.start), y = Math.min(b, s.end);
    if (y - x > 0.05) {
      const r: [number, number] = [acc + x - s.start, acc + y - s.start];
      if (!best || r[1] - r[0] > best[1] - best[0]) best = r;
    }
    acc += s.end - s.start;
  }
  return best;
}

/** #RRGGBB → ASS &H00BBGGRR */
export function assColor(h: string, alpha = 0) {
  const m = h.replace("#", "");
  return `&H${alpha.toString(16).padStart(2, "0").toUpperCase()}${m.slice(4, 6)}${m.slice(2, 4)}${m.slice(0, 2)}`.toUpperCase();
}
const assTime = (t: number) => {
  const cs = Math.max(0, Math.round(t * 100));
  const h = Math.floor(cs / 360000), m = Math.floor((cs % 360000) / 6000), s = Math.floor((cs % 6000) / 100), c = cs % 100;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(c).padStart(2, "0")}`;
};
const esc = (t: string) => t.replace(/[{}]/g, "").replace(/\\/g, "／").replace(/\n/g, "\\N");
const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}ʻʼ'’-]/gu, "");

/** Uzun subtitrni max_words bo'yicha vaqtga mutanosib bo'lish */
export function chunkCaptions(caps: Caption[], maxWords: number): Caption[] {
  const out: Caption[] = [];
  for (const c of caps) {
    const ws = c.text.split(/\s+/).filter(Boolean);
    if (ws.length <= maxWords) { out.push(c); continue; }
    const parts = Math.ceil(ws.length / maxWords);
    const per = Math.ceil(ws.length / parts);
    const total = ws.reduce((a, w) => a + w.length + 1, 0);
    let t = c.start, i = 0;
    while (i < ws.length) {
      const g = ws.slice(i, i + per);
      const d = ((c.end - c.start) * g.reduce((a, w) => a + w.length + 1, 0)) / total;
      out.push({ start: t, end: t + d, text: g.join(" "), emphasis: c.emphasis });
      t += d;
      i += per;
    }
  }
  return out;
}

/** F55: ASS subtitr + matn bloklari (1080×1920) */
export function buildAss(plan: EditPlan): string {
  const cs = plan.caption_style!;
  const f = FONTS[cs.font!] ?? FONTS["Montserrat ExtraBold"];
  const segs = plan.segments;
  const align = cs.position === "center" ? 5 : 2;
  // Xavfsiz zona 9:16: matn y 285…1635 oralig'ida; reklamada muhim kontent y ≤ 1248 (Meta matni + tugma)
  const ad = plan.placement === "ad";
  const marginV0 = cs.position === "center" ? 0 : ad ? 800 : cs.position === "bottom" ? 330 : 560;
  // P3: aniq asosiy chiziq (y) berilsa — pastdan hisoblanadi (reklamada ham y ≤ 1248 qoladi)
  const marginV = typeof cs.y === "number" ? Math.max(ad ? 672 : 0, Math.round(1920 * (1 - cs.y))) : marginV0;
  const alignCap = typeof cs.y === "number" ? 2 : align;
  const ctaV = ad ? 690 : 300;
  const box = cs.box ? 3 : 1;
  const capOutline = cs.box && cs.box_color ? assColor(cs.box_color, cs.box_alpha ?? 0x10) : assColor(cs.outline_color!);
  const capBord = cs.box && cs.box_color ? 14 : cs.outline;
  const head = `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,${f.name},${cs.size},${assColor(cs.color!)},${assColor(cs.highlight!)},${capOutline},${assColor(cs.outline_color!, 0x40)},${f.bold ? -1 : 0},0,0,0,100,100,0,0,${box},${capBord},${cs.box && cs.box_color ? 0 : 2},${alignCap},90,90,${marginV},1
Style: Hook,${f.name},${Math.round(cs.size! * 1.15)},${assColor("#FFFFFF")},${assColor(cs.highlight!)},${assColor("#000000")},${assColor("#000000", 0x30)},${f.bold ? -1 : 0},0,0,0,100,100,0,0,3,18,0,8,80,80,300,1
Style: Label,${f.name},${Math.round(cs.size! * 0.8)},${assColor("#FFFFFF")},${assColor(cs.highlight!)},${assColor("#000000")},${assColor(cs.highlight!, 0x10)},${f.bold ? -1 : 0},0,0,0,100,100,0,0,3,14,0,8,80,80,300,1
Style: Num,${f.name},${Math.round(cs.size! * 2.2)},${assColor(cs.highlight!)},${assColor("#FFFFFF")},${assColor("#000000")},${assColor("#000000", 0x60)},${f.bold ? -1 : 0},0,0,0,100,100,0,0,1,8,3,5,80,80,0,1
Style: Fx,${f.name},80,${assColor("#FFFFFF")},${assColor("#FFFFFF")},${assColor("#000000")},${assColor("#000000", 0x80)},0,0,0,0,100,100,0,0,1,0,0,5,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const ev: string[] = [];
  const hl = `{\\c${assColor(cs.highlight!)}}`;
  const base = `{\\c${assColor(cs.color!)}}`;
  const up = (t: string) => (cs.uppercase ? t.toLocaleUpperCase("uz") : t);
  const dimOn = cs.dim_others ? "{\\1a&H61&}" : "", dimOff = cs.dim_others ? "{\\1a&H00&}" : "";
  // P3: FX qatlami — yuz chizig'idan tashqarida; subtitr faqat >50% qoplansa yashiriladi
  const band = plan.face_band ?? DEFAULT_FACE;
  const capY = typeof cs.y === "number" ? cs.y : cs.position === "center" ? 0.55 : (1920 - marginV) / 1920;
  const capB = captionBox(capY, cs.size!);
  const fxPlaced: { a: number; b: number; box: ReturnType<typeof placeFx> }[] = [];
  for (const it of plan.fx ?? []) {
    const m = mapInterval(segs, it.start, it.end);
    if (!m) continue;
    const box = placeFx(it, band, capB);
    fxPlaced.push({ a: m[0], b: m[1], box });
    ev.push(...fxDialogues(it, box, m[0], m[1], assTime));
  }
  const kwOn = cs.kw_scale || cs.kw_color || cs.kw_font || cs.kw_box;
  const kwFont = cs.kw_font ? (FONTS[cs.kw_font] ?? f).name : "";
  const kw = (w: string) => !kwOn ? w : `{${cs.kw_scale ? `\\fscx${Math.round(cs.kw_scale * 100)}\\fscy${Math.round(cs.kw_scale * 100)}` : ""}${cs.kw_color ? `\\c${assColor(cs.kw_color)}` : ""}${kwFont ? `\\fn${kwFont}` : ""}${cs.kw_box ? `\\3c${assColor(cs.kw_box)}\\bord12` : ""}}${w}{\\fscx100\\fscy100${kwFont ? `\\fn${f.name}` : ""}${cs.kw_box ? `\\3c${capOutline}\\bord${capBord}` : ""}}`;
  const chunks = chunkCaptions(plan.captions, cs.max_words!);
  chunks.forEach((c, ci) => {
    const m = mapInterval(segs, c.start, c.end);
    if (!m) return;
    if (fxPlaced.some((x) => x.a < m[1] && x.b > m[0] && captionHidden(capB, [x.box]))) return;
    const words = c.text.split(/\s+/).map(displayWord).filter(Boolean);
    if (!words.length) return;
    const emph = new Set((c.emphasis ?? []).flatMap((e) => e.split(/\s+/)).map(norm));
    // urg'u so'zi yo'q bo'lakda hamma so'z 100 % (hammasi xira bo'lib qolmasin)
    const dim = words.some((w) => emph.has(norm(w)));
    const render = (active: number) =>
      words.map((w, i) => { const e = emph.has(norm(w)); const t = e ? kw(esc(up(w))) : esc(up(w)); return i === active || (active < 0 && e) ? `${hl}${t}${base}` : dim || active >= 0 ? `${dimOn}${t}${dimOff}` : t; }).join(" ");
    // keyingi subtitr darhol kelmasa — 0.18 s da so'nadi (bir kadrda yo'qolmaydi)
    const next = chunks[ci + 1];
    const nm = next ? mapInterval(segs, next.start, next.end) : null;
    const fadeOut = !nm || nm[0] - m[1] > 0.1 ? "{\\fad(0,180)}" : "";
    if (cs.animation === "karaoke") {
      const total = words.reduce((a, w) => a + w.length + 1, 0) || 1;
      let t = m[0];
      words.forEach((w, i) => {
        const d = ((m[1] - m[0]) * (w.length + 1)) / total;
        ev.push(`Dialogue: 1,${assTime(t)},${assTime(t + d)},Cap,,0,0,0,,${i === words.length - 1 ? fadeOut : ""}${render(i)}`);
        t += d;
      });
    } else {
      const fx = cs.animation === "pop" ? "{\\fscx72\\fscy72\\t(0,110,\\fscx106\\fscy106)\\t(110,190,\\fscx100\\fscy100)}" + fadeOut : cs.animation === "fade" ? "{\\fad(120,180)}" : fadeOut;
      ev.push(`Dialogue: 1,${assTime(m[0])},${assTime(m[1])},Cap,,0,0,0,,${fx}${render(-1)}`);
    }
  });
  const D = plan.duration_s ?? 0;
  if (plan.hook_text) ev.push(`Dialogue: 2,${assTime(0)},${assTime(Math.min(2.6, D))},Hook,,0,0,0,,{\\fad(80,200)\\fscx80\\fscy80\\t(0,150,\\fscx100\\fscy100)}${esc(up(plan.hook_text))}`);
  for (const o of plan.overlays ?? []) {
    const m = mapInterval(segs, o.start, o.end);
    if (!m) continue;
    const st = o.style === "number" ? "Num" : o.style === "title" ? "Hook" : "Label";
    const pos = o.position === "center" ? "{\\an5}" : o.position === "bottom" ? "{\\an2}" : "";
    ev.push(`Dialogue: 3,${assTime(m[0])},${assTime(m[1])},${st},,0,0,0,,${pos}{\\fad(100,120)}${esc(up(o.text))}`);
  }
  if (plan.cta_text && D > 3) ev.push(`Dialogue: 2,${assTime(Math.max(0, D - 2.8))},${assTime(D)},Label,,0,0,${ctaV},,{\\an2\\fad(150,0)}${esc(up(plan.cta_text))}`);
  return head + ev.join("\n") + "\n";
}

/** zoompan ifodasi: urg'u joylarida tez (0.2 s) kattalashish */
export function zoomExpr(plan: EditPlan): string {
  let e = "1";
  for (const z of plan.zooms ?? []) {
    const m = mapInterval(plan.segments, z.start, z.end);
    if (!m) continue;
    const a = m[0].toFixed(2), b = m[1].toFixed(2), s = (z.scale - 1).toFixed(3);
    e = `if(between(it,${a},${b}),1+${s}*min(1,(it-${a})/0.2),${e})`;
  }
  if (plan.transition === "scale") {
    // har kesimda 0.25 s scale-through: 1.05 → 1 (qattiq kesim sezilmaydi)
    let acc = 0;
    const cuts: string[] = [];
    plan.segments.slice(0, -1).forEach((s) => {
      acc += s.end - s.start;
      const c = acc.toFixed(2);
      cuts.push(`if(between(it,${c},${c}+0.25),0.05*(1-(it-${c})/0.25),0)`);
    });
    if (cuts.length) e = `(${e})+${cuts.join("+")}`;
  }
  return e;
}

export function filterGraph(plan: EditPlan, opts: { hasAudio: boolean; music: boolean; sfx?: number; broll?: number }): string {
  const parts: string[] = [];
  const n = plan.segments.length;
  plan.segments.forEach((s, i) => {
    parts.push(`[0:v]trim=start=${s.start}:end=${s.end},setpts=PTS-STARTPTS[v${i}]`);
    parts.push(opts.hasAudio ? `[0:a]atrim=start=${s.start}:end=${s.end},asetpts=PTS-STARTPTS[a${i}]` : `anullsrc=r=48000:cl=stereo,atrim=0:${(s.end - s.start).toFixed(3)}[a${i}]`);
  });
  parts.push(`${plan.segments.map((_, i) => `[v${i}][a${i}]`).join("")}concat=n=${n}:v=1:a=1[vc][ac]`);
  const g = plan.grade!;
  const w = g.warmth ?? 0;
  const zoom = zoomExpr(plan);
  const ln = plan.mode === "expert" ? "loudnorm=I=-14:TP=-1.2:LRA=11" : "loudnorm=I=-16:TP=-1.5:LRA=11";
  const vchain = [
    "fps=30",
    "scale=1080:1920:force_original_aspect_ratio=increase",
    "crop=1080:1920",
    "setsar=1",
    zoom === "1" ? null : `zoompan=z='${zoom}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1080x1920:fps=30`,
    `eq=brightness=${g.brightness}:contrast=${g.contrast}:saturation=${g.saturation}`,
    g.grain ? "noise=c0s=6:c0f=t+u" : null,
    w ? `colorbalance=rm=${(w * 0.5).toFixed(3)}:bm=${(-w * 0.5).toFixed(3)}:rh=${(w * 0.3).toFixed(3)}:bh=${(-w * 0.3).toFixed(3)}` : null,
  ].filter(Boolean);
  // P3: B-roll — subtitr va FX ostida, kadrni to'liq qoplaydi
  const br = (plan.broll ?? []).slice(0, opts.broll ?? 0);
  if (br.length) {
    parts.push(`[vc]${vchain.join(",")}[vg0]`);
    const base = 1 + (opts.music ? 1 : 0) + (opts.sfx ?? 0);
    br.forEach((b, i) => {
      parts.push(`[${base + i}:v]fps=30,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,format=yuv420p,setpts=PTS-STARTPTS+${b.start.toFixed(3)}/TB[br${i}]`);
      parts.push(`[vg${i}][br${i}]overlay=0:0:eof_action=pass:enable='between(t,${b.start.toFixed(3)},${b.end.toFixed(3)})'[vg${i + 1}]`);
    });
    parts.push(`[vg${br.length}]subtitles=subs.ass:fontsdir=fonts,format=yuv420p[vout]`);
  } else {
    parts.push(`[vc]${[...vchain, "subtitles=subs.ass:fontsdir=fonts", "format=yuv420p"].join(",")}[vout]`);
  }
  if (opts.music) {
    const vol = plan.music?.volume ?? 0.18;
    parts.push(`[ac]${ln},asplit=2[voice][sc]`);
    parts.push(`[1:a]volume=${vol},atrim=0:${(plan.duration_s ?? 0).toFixed(2)},afade=t=out:st=${Math.max(0, (plan.duration_s ?? 0) - 1.5).toFixed(2)}:d=1.5[mus]`);
    parts.push(`[mus][sc]sidechaincompress=threshold=0.04:ratio=8:attack=20:release=350[duck]`);
    parts.push(`[voice][duck]amix=inputs=2:duration=first:normalize=0[${opts.sfx ? "amain" : "aout"}]`);
  } else {
    parts.push(`[ac]${ln}[${opts.sfx ? "amain" : "aout"}]`);
  }
  // P3: SFX (faqat mahalliy kutubxonadan) — yakuniy vaqt bo'yicha
  if (opts.sfx) {
    const base = opts.music ? 2 : 1;
    const fx = (plan.sfx ?? []).slice(0, opts.sfx);
    fx.forEach((x, i) => {
      const ms = Math.round(x.t * 1000);
      parts.push(`[${base + i}:a]aresample=48000,adelay=${ms}|${ms},volume=${(x.vol ?? 0.6).toFixed(2)}[sx${i}]`);
    });
    parts.push(`[amain]${fx.map((_, i) => `[sx${i}]`).join("")}amix=inputs=${fx.length + 1}:duration=first:normalize=0[aout]`);
  }
  return parts.join(";");
}

/** F55: render — natija {mp4, poster, duration_s, qa_frames} */
export async function renderMontage(opts: {
  source: string;
  plan: EditPlan;
  workDir: string;
  outMp4: string;
  poster: string;
  music?: string | null;
  onProgress?: (p: number) => void;
}) {
  opts = { ...opts, source: path.resolve(opts.source), outMp4: path.resolve(opts.outMp4), poster: path.resolve(opts.poster), music: opts.music ? path.resolve(opts.music) : null };
  const pr = await probe(opts.source);
  const plan = normalizePlan(opts.plan, pr.duration);
  ensureDir(opts.workDir);
  fs.writeFileSync(path.join(opts.workDir, "subs.ass"), buildAss(plan));
  const fontsDir = path.join(opts.workDir, "fonts");
  if (!fs.existsSync(fontsDir)) fs.cpSync(path.join(PACK_DIR, "fonts"), fontsDir, { recursive: true });
  const music = opts.music && fs.existsSync(opts.music) ? opts.music : null;
  plan.sfx = (plan.sfx ?? []).filter((x) => fs.existsSync(x.file));
  plan.broll = (plan.broll ?? []).filter((b) => fs.existsSync(b.file));
  const graph = filterGraph(plan, { hasAudio: pr.hasAudio, music: !!music, sfx: plan.sfx.length, broll: plan.broll.length });
  fs.writeFileSync(path.join(opts.workDir, "graph.txt"), graph);
  ensureDir(path.dirname(opts.outMp4));
  const total = plan.duration_s || 1;
  await ff(
    [
      "-y", "-v", "error", "-stats",
      "-i", opts.source,
      ...(music ? ["-stream_loop", "-1", "-i", music] : []),
      ...(plan.sfx ?? []).flatMap((x) => ["-i", x.file]),
      ...(plan.broll ?? []).flatMap((b) => (b.kind === "image" ? ["-loop", "1", "-t", (b.end - b.start + 0.1).toFixed(2), "-i", b.file] : ["-i", b.file])),
      "-filter_complex_script", "graph.txt",
      "-map", "[vout]", "-map", "[aout]",
      "-c:v", "libx264", "-preset", process.env.MONTAGE_PRESET || "veryfast", "-crf", "20", "-r", "30",
      "-c:a", "aac", "-b:a", "160k", "-ar", "48000",
      "-movflags", "+faststart",
      "-t", total.toFixed(2),
      opts.outMp4,
    ],
    {
      cwd: opts.workDir,
      timeoutMs: 30 * 60_000,
      onLine: (l) => {
        const m = l.match(/time=(\d+):(\d+):([\d.]+)/);
        if (m && opts.onProgress) opts.onProgress(Math.min(99, Math.round(((Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])) / total) * 100)));
      },
    },
  );
  await ff(["-y", "-v", "error", "-ss", Math.min(1, total / 2).toFixed(2), "-i", opts.outMp4, "-frames:v", "1", "-q:v", "3", opts.poster]);
  const qaFrames = await extractFrames(opts.outMp4, total, path.join(opts.workDir, "qa-frames"), 6, 540);
  const measured = await measureVideo(opts.outMp4, total, plan, opts.workDir);
  // P3: 720p ko'rish nusxasi (bosganda qotmaydi, tez ochiladi)
  const preview = opts.outMp4.replace(/\.mp4$/, "-720.mp4");
  await ff(["-y", "-v", "error", "-i", opts.outMp4, "-vf", "scale=720:-2", "-c:v", "libx264", "-preset", "veryfast", "-crf", "26", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", preview]).catch(() => null);
  return { plan, duration_s: +total.toFixed(1), qaFrames, measured, preview: fs.existsSync(preview) ? preview : null };
}

/** reel-motion-director §5: o'lchangan tekshiruv — kadr soni, loudness, xavfsiz zona varag'i */
export async function measureVideo(mp4: string, duration: number, plan: EditPlan, workDir: string) {
  const err = await ff(["-nostats", "-i", mp4, "-map", "0:v:0", "-map", "0:a:0?", "-af", "ebur128=peak=true", "-f", "null", "-"]).catch((e: Error) => String(e.message));
  const frames = Number([...err.matchAll(/frame=\s*(\d+)/g)].pop()?.[1] ?? NaN);
  const sum = err.slice(err.lastIndexOf("Summary:"));
  const lufs = Number(sum.match(/I:\s*(-?[\d.]+)\s*LUFS/)?.[1] ?? NaN);
  const peak = Number(sum.match(/Peak:\s*(-?[\d.]+)\s*dBFS/)?.[1] ?? NaN);
  const expected = Math.round(duration * 30);
  // xavfsiz zona varag'i: har 1 s kadr, taqiqlangan polosalar qizil (y<285, y>1635; reklamada y>1248 sariq)
  const sheet = path.join(workDir, "qa-frames", "safe-zone.jpg");
  ensureDir(path.dirname(sheet));
  const n = Math.max(1, Math.min(64, Math.ceil(duration)));
  const cols = 8, rows = Math.ceil(n / cols);
  const k = 320 / 1920;
  const boxes = [
    `drawbox=x=0:y=0:w=180:h=${Math.round(285 * k)}:color=red@0.35:t=fill`,
    `drawbox=x=0:y=${Math.round(1635 * k)}:w=180:h=${Math.round(285 * k)}:color=red@0.35:t=fill`,
    plan.placement === "ad" ? `drawbox=x=0:y=${Math.round(1248 * k)}:w=180:h=${Math.round((1635 - 1248) * k)}:color=yellow@0.25:t=fill` : null,
  ].filter(Boolean).join(",");
  await ff(["-y", "-v", "error", "-i", mp4, "-vf", `fps=1,scale=180:320,${boxes},tile=${cols}x${rows}`, "-frames:v", "1", "-q:v", "4", sheet]).catch(() => null);
  const ad = plan.placement === "ad";
  const captionBaseline = plan.caption_style?.position === "center" ? 960 : 1920 - (ad ? 800 : plan.caption_style?.position === "bottom" ? 330 : 560);
  return {
    frames: Number.isFinite(frames) ? frames : null,
    expected_frames: expected,
    frames_ok: Number.isFinite(frames) ? Math.abs(frames - expected) <= 2 : null,
    lufs: Number.isFinite(lufs) ? lufs : null,
    true_peak_db: Number.isFinite(peak) ? peak : null,
    loudness_target: plan.mode === "expert" ? "-14 LUFS, <= -1 dBTP" : "-16 LUFS, <= -1.5 dBTP",
    placement: plan.placement,
    caption_baseline_y: captionBaseline,
    safe_zone_ok: captionBaseline >= 285 && captionBaseline <= (ad ? 1248 : 1635),
    safe_zone_sheet: fs.existsSync(sheet) ? sheet : null,
  };
}
