/** v2.7-port P3: FX qatlami (manba fx.py g'oyasi, TS/ASS'da qayta yozilgan).
 *  Turlari: ulkan so'z, spiker ortidagi so'z (segmentatsiya bo'lsa), shisha karta, 3D-poster, qog'oz raqam kartasi, badge, qadamlar.
 *  Qoidalar: FX hech qachon yuz chizig'ini (face band) yopmaydi; subtitr FX ostida faqat >50% ustma-ust tushsa yashiriladi. */
import { bankFont } from "./fonts";

export const W = 1080, H = 1920;
export type Box = { x: number; y: number; w: number; h: number };
export type FxKind = "giant_word" | "behind_word" | "glass_card" | "poster" | "paper_number" | "badge" | "steps";
export const FX_KINDS: FxKind[] = ["giant_word", "behind_word", "glass_card", "poster", "paper_number", "badge", "steps"];
export type FxItem = { kind: FxKind; start: number; end: number; text: string; sub?: string; items?: string[]; color?: string; bg?: string; font?: string; glow?: string; y?: number };
/** Shablon FX sozlamasi (manba expert_templates.fx) */
export type FxConfig = {
  words?: { every_s?: number; behind?: boolean; font?: string; size?: number; color?: string; glow?: string; y?: number; upper?: boolean; dur?: number; panel?: string };
  glass?: { every_s?: number; first_s?: number; dur?: number; tint?: string; tint_a?: number; accent?: string; title_color?: string };
  poster?: { every_s?: number; first_s?: number; dur?: number; bg?: string; font?: string; size?: number; rot?: number };
  badge?: { bg?: string; color?: string; size?: number; dur?: number };
  steps?: { color?: string };
  num3d?: { color?: string; bg?: string; sub_color?: string; size?: number; font?: string };
  broll?: { every_s?: number; dur?: number };
};

/** Standart yuz chizig'i (9:16 talking head, kadr balandligi ulushi) — segmentatsiya/aniqlash bo'lmasa */
export const DEFAULT_FACE: [number, number] = [0.14, 0.5];
const SAFE_TOP = 0.06, SAFE_BOTTOM = 0.86;

export function faceBox(band: [number, number]): Box {
  return { x: W * 0.16, y: band[0] * H, w: W * 0.68, h: (band[1] - band[0]) * H };
}
const inter = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
/** a ning qancha qismi b bilan qoplangan (0..1) */
export function overlapFrac(a: Box, b: Box): number {
  const area = a.w * a.h;
  return area > 0 ? inter(a, b) / area : 0;
}

/** FX o'lchami (1080×1920 px) */
function sizeOf(it: FxItem): { w: number; h: number } {
  switch (it.kind) {
    case "badge": return { w: 210, h: 210 };
    case "glass_card": return { w: W * 0.78, h: 330 };
    case "poster": return { w: W * 0.7, h: 400 };
    case "paper_number": return { w: W * 0.62, h: 420 };
    case "steps": return { w: W * 0.8, h: 96 * Math.max(1, it.items?.length ?? 1) + 24 };
    default: return { w: W * 0.88, h: 300 };
  }
}

/** Subtitr qutisi (taxminiy): asosiy chiziq y, shrift o'lchami, 2 qator */
export function captionBox(y: number, size: number): Box {
  const h = size * 2.5;
  return { x: 90, y: y * H - h, w: W - 180, h };
}

/** FX joyi: yuz chizig'idan tashqarida, iloji bo'lsa subtitr zonasidan ham tashqarida; sig'masa kichraytiriladi */
export function placeFx(it: FxItem, band: [number, number], cap?: Box | null): Box & { scale: number } {
  const s = sizeOf(it);
  const face = faceBox(band);
  if (it.kind === "badge") {
    // chap-tepa burchak; yuz bilan to'qnashsa — pastki chap
    const b = { x: 60, y: SAFE_TOP * H, ...s };
    if (overlapFrac(b, face) === 0) return { ...b, scale: 1 };
    return { x: 60, y: band[1] * H + 30, ...s, scale: 1 };
  }
  const zones = [
    { y0: SAFE_TOP * H, y1: band[0] * H - 16 },
    { y0: band[1] * H + 16, y1: SAFE_BOTTOM * H },
  ].filter((z) => z.y1 - z.y0 > 80);
  if (zones.length === 0) zones.push({ y0: SAFE_BOTTOM * H - s.h, y1: SAFE_BOTTOM * H });
  // shablon y (markaz ulushi) berilgan va yuzga tegmasa — o'sha joy
  if (typeof it.y === "number") {
    const b = { x: (W - s.w) / 2, y: Math.min(SAFE_BOTTOM * H - s.h, Math.max(SAFE_TOP * H, it.y * H - s.h / 2)), ...s };
    if (overlapFrac(b, face) === 0 && (!cap || overlapFrac(cap, b) <= 0.5)) return { ...b, scale: 1 };
  }
  const score = (z: { y0: number; y1: number }) => {
    const room = z.y1 - z.y0;
    const capHit = cap && cap.y < z.y1 && cap.y + cap.h > z.y0 ? 1 : 0;
    return (room >= s.h ? 2 : room / s.h) - capHit * 0.9;
  };
  const z = zones.slice().sort((a, b) => score(b) - score(a))[0];
  const room = z.y1 - z.y0;
  const scale = Math.min(1, room / s.h);
  const w = s.w * scale, h = s.h * scale;
  // subtitr shu zonada bo'lsa — FX zonaning subtitrdan uzoq tomoniga
  let y = z.y0 + (room - h) / 2;
  if (cap && cap.y < z.y1 && cap.y + cap.h > z.y0) y = cap.y + cap.h / 2 > z.y0 + room / 2 ? z.y0 : z.y1 - h;
  return { x: (W - w) / 2, y, w, h, scale };
}

/** Subtitr bo'lagi shu FX ostida yashirinadimi (faqat >50% qoplansa) */
export function captionHidden(cap: Box, fxBoxes: Box[]): boolean {
  return fxBoxes.some((b) => overlapFrac(cap, b) > 0.5);
}

// ---------- avtomatik FX (shablon sozlamasidan, transkript so'zlari bo'yicha) ----------
type Word = { w: string; s: number; e: number };
const STOP = new Set("va bu u shu ham lekin bilan uchun endi juda yana bir siz biz men ular nima qanday qachon agar keyin emas bor yoq yo'q ekan edi dedi ki da de".split(" "));
const ORD = /^(birinchi|ikkinchi|uchinchi|to[‘’'ʻ]?rtinchi|beshinchi|1-|2-|3-|4-|5-)/i;
const clean = (w: string) => w.replace(/[^\p{L}\p{N}‘’ʻʼ'%$+-]/gu, "");
const isNum = (w: string) => /\d/.test(w);

/** Shablon FX sozlamasi + so'zlar → FX ro'yxati (manba vaqtida). Bir-biri bilan vaqtda to'qnashmaydi. */
export function autoFx(words: Word[], cfg: FxConfig | null | undefined, duration: number): FxItem[] {
  if (!cfg || words.length === 0) return [];
  const out: FxItem[] = [];
  const busy = (a: number, b: number) => out.some((f) => a < f.end + 0.4 && b > f.start - 0.4);
  const push = (f: FxItem) => { if (f.end - f.start >= 0.5 && f.end <= duration + 0.01 && !busy(f.start, f.end)) out.push(f); };
  // 1) raqamlar → qog'oz raqam kartasi / badge / poster
  for (const w of words) {
    const t = clean(w.w);
    if (!isNum(t)) continue;
    if (cfg.num3d) push({ kind: "paper_number", start: w.s, end: Math.min(duration, w.s + 2.2), text: t, color: cfg.num3d.color, bg: cfg.num3d.bg, font: cfg.num3d.font });
    else if (cfg.poster) push({ kind: "poster", start: w.s, end: Math.min(duration, w.s + (cfg.poster.dur ?? 2.4)), text: t, bg: cfg.poster.bg, font: cfg.poster.font });
    else if (cfg.badge) push({ kind: "badge", start: w.s, end: Math.min(duration, w.s + (cfg.badge.dur ?? 2)), text: t, bg: cfg.badge.bg, color: cfg.badge.color });
  }
  // 2) qadamlar (birinchi/ikkinchi…) → o'sib boruvchi ro'yxat
  if (cfg.steps) {
    const ords = words.filter((w) => ORD.test(clean(w.w)));
    ords.forEach((w, i) => {
      const next = words.slice(words.indexOf(w) + 1, words.indexOf(w) + 4).map((x) => clean(x.w)).join(" ");
      push({ kind: "steps", start: w.s, end: Math.min(duration, w.s + 2.4), text: next, items: ords.slice(0, i + 1).map((_, k) => String(k + 1)), color: cfg.steps!.color });
    });
  }
  // 3) shisha karta — har every_s da, gapning birinchi 4 so'zi
  if (cfg.glass) {
    const every = Math.max(4, cfg.glass.every_s ?? 10);
    for (let t = cfg.glass.first_s ?? 4; t < duration - 1; t += every) {
      const ws = words.filter((w) => w.s >= t).slice(0, 4);
      if (ws.length < 2) break;
      push({ kind: "glass_card", start: ws[0].s, end: Math.min(duration, ws[0].s + (cfg.glass.dur ?? 2.6)), text: ws.map((w) => clean(w.w)).join(" "), bg: cfg.glass.tint, color: cfg.glass.title_color });
    }
  }
  // 4) ulkan kalit so'z — har every_s oynasida eng uzun ma'noli so'z
  if (cfg.words) {
    const every = Math.max(1.2, cfg.words.every_s ?? 3);
    for (let t = 0; t < duration; t += every) {
      const cand = words.filter((w) => w.s >= t && w.s < t + every).map((w) => ({ w, t: clean(w.w) })).filter((x) => x.t.length >= 4 && !STOP.has(x.t.toLowerCase()));
      if (!cand.length) continue;
      const best = cand.sort((a, b) => b.t.length - a.t.length)[0];
      const txt = cfg.words.upper ? best.t.toLocaleUpperCase("uz") : best.t;
      push({ kind: cfg.words.behind ? "behind_word" : "giant_word", start: best.w.s, end: Math.min(duration, best.w.s + (cfg.words.dur ?? 1.4)), text: txt, color: cfg.words.color, glow: cfg.words.glow, font: cfg.words.font, y: cfg.words.y });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Agent/plan FX ni xavfsiz shaklga keltirish */
export function normFx(list: unknown, duration: number): FxItem[] {
  if (!Array.isArray(list)) return [];
  const hx = (v: unknown) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : undefined);
  return list
    .map((x: Record<string, unknown>) => ({
      kind: (FX_KINDS.includes(x?.kind as FxKind) ? x.kind : "giant_word") as FxKind,
      start: Math.max(0, Math.min(duration, Number(x?.start) || 0)),
      end: Math.max(0, Math.min(duration, Number(x?.end) || 0)),
      text: String(x?.text ?? "").trim().slice(0, 60),
      sub: x?.sub ? String(x.sub).slice(0, 60) : undefined,
      items: Array.isArray(x?.items) ? (x.items as unknown[]).map(String).slice(0, 6) : undefined,
      color: hx(x?.color), bg: hx(x?.bg), glow: hx(x?.glow),
      font: x?.font ? String(x.font) : undefined,
      y: typeof x?.y === "number" ? Math.min(0.9, Math.max(0.05, x.y as number)) : undefined,
    }))
    .filter((f) => f.text && f.end - f.start >= 0.3);
}

// ---------- ASS ----------
const ac = (h: string, a = 0) => { const m = h.replace("#", ""); return `&H${a.toString(16).padStart(2, "0")}${m.slice(4, 6)}${m.slice(2, 4)}${m.slice(0, 2)}&`.toUpperCase(); };
const fnt = (f: string | undefined, d: string) => bankFont(f)?.ass ?? bankFont(d)!.ass;
const esc = (t: string) => t.replace(/[{}\\]/g, "").replace(/\n/g, " ");
const r = Math.round;
/** yumaloq to'rtburchak (ASS \p1 chizma) */
export function roundRect(w: number, h: number, rad: number): string {
  const q = Math.max(0, Math.min(rad, w / 2, h / 2)), c = q * 0.45;
  return `m ${r(q)} 0 l ${r(w - q)} 0 b ${r(w - c)} 0 ${r(w)} ${r(c)} ${r(w)} ${r(q)} l ${r(w)} ${r(h - q)} b ${r(w)} ${r(h - c)} ${r(w - c)} ${r(h)} ${r(w - q)} ${r(h)} l ${r(q)} ${r(h)} b ${r(c)} ${r(h)} 0 ${r(h - c)} 0 ${r(h - q)} l 0 ${r(q)} b 0 ${r(c)} ${r(c)} 0 ${r(q)} 0`;
}

/** Bitta FX → ASS Dialogue qatorlari (yakuniy vaqtda: a..b) */
export function fxDialogues(it: FxItem, box: Box & { scale: number }, a: number, b: number, t: (x: number) => string): string[] {
  const L: string[] = [];
  const st = `${t(a)},${t(b)}`;
  const cx = r(box.x + box.w / 2), cy = r(box.y + box.h / 2);
  const pop = "\\fscx70\\fscy70\\t(0,140,\\fscx104\\fscy104)\\t(140,220,\\fscx100\\fscy100)";
  const fade = "\\fad(120,160)";
  const rect = (layer: number, x: number, y: number, w: number, h: number, color: string, alpha: number, extra = "") =>
    L.push(`Dialogue: ${layer},${st},Fx,,0,0,0,,{\\an7\\pos(${r(x)},${r(y)})\\bord0\\shad0\\1c${ac(color)}\\1a${ac("#000000", alpha).slice(0, 4)}&${fade}${extra}\\p1}${roundRect(w, h, Math.min(48, h / 4))}`);
  const text = (layer: number, x: number, y: number, s: string, size: number, color: string, font: string, extra = "") =>
    L.push(`Dialogue: ${layer},${st},Fx,,0,0,0,,{\\an5\\pos(${r(x)},${r(y)})\\fn${font}\\fs${r(size)}\\1c${ac(color)}${fade}${extra}}${esc(s)}`);
  const sc = box.scale;
  switch (it.kind) {
    case "giant_word":
    case "behind_word": {
      // segmentatsiya yo'q: "ortidagi so'z" ham yuzdan tashqarida ulkan so'z sifatida (MINOR, DECISIONS)
      const size = Math.min(300, (box.w / Math.max(3, it.text.length)) * 1.7) * sc;
      if (it.glow) text(4, cx, cy, it.text, size, it.glow, fnt(it.font, "Barlow Condensed"), `\\bord6\\3c${ac(it.glow)}\\blur10\\1a&H60&`);
      text(5, cx, cy, it.text, size, it.color ?? "#FFFFFF", fnt(it.font, "Barlow Condensed"), `\\bord3\\3c&H000000&\\shad4\\4a&H80&${pop}`);
      break;
    }
    case "glass_card": {
      rect(4, box.x, box.y, box.w, box.h, it.bg ?? "#FFFFFF", 0xb0, "\\blur2");
      L.push(`Dialogue: 4,${st},Fx,,0,0,0,,{\\an7\\pos(${r(box.x)},${r(box.y)})\\bord2\\3c&HFFFFFF&\\3a&H40&\\1a&HFF&\\shad0${fade}\\p1}${roundRect(box.w, box.h, Math.min(48, box.h / 4))}`);
      text(5, cx, cy, it.text, 64 * sc, it.color ?? "#FFFFFF", fnt(it.font, "Manrope"), "\\bord0\\shad2\\4a&HA0&");
      break;
    }
    case "poster": {
      // 3D-ish: to'q "ekstruziya" qatlami + qiya plakat
      const rot = "\\frz-4\\fax-0.04";
      rect(4, box.x + 16, box.y + 16, box.w, box.h, "#000000", 0x70, rot);
      rect(5, box.x, box.y, box.w, box.h, it.bg ?? "#7CF03A", 0, rot);
      text(6, cx, cy, it.text, Math.min(260, (box.w / Math.max(2, it.text.length)) * 1.6) * sc, it.color ?? "#111111", fnt(it.font, "Barlow Condensed"), `\\bord0${rot}${pop}`);
      break;
    }
    case "paper_number": {
      rect(4, box.x + 10, box.y + 14, box.w, box.h, "#000000", 0x90, "\\frz-2\\blur6");
      rect(5, box.x, box.y, box.w, box.h, it.bg ?? "#F5F3F2", 0, "\\frz-2");
      text(6, cx, cy - (it.sub ? 30 * sc : 0), it.text, Math.min(280, (box.w / Math.max(2, it.text.length)) * 1.5) * sc, it.color ?? "#C8102E", fnt(it.font, "Montserrat"), `\\bord0\\frz-2${pop}`);
      if (it.sub) text(6, cx, box.y + box.h - 60 * sc, it.sub, 44 * sc, "#2A1A1A", fnt("Manrope", "Manrope"), "\\bord0\\frz-2");
      break;
    }
    case "badge": {
      rect(5, box.x, box.y, box.w, box.h, it.bg ?? "#8E1B2E", 0);
      text(6, cx, cy, it.text, Math.min(150, (box.w / Math.max(1, it.text.length)) * 1.4), it.color ?? "#FFFFFF", fnt(it.font, "Bebas Neue"), `\\bord0${pop}`);
      break;
    }
    case "steps": {
      const items = it.items?.length ? it.items : ["1"];
      const rowH = (box.h - 24) / items.length;
      items.forEach((n, i) => {
        const y = box.y + 12 + i * rowH;
        const last = i === items.length - 1;
        L.push(`Dialogue: 5,${st},Fx,,0,0,0,,{\\an7\\pos(${r(box.x)},${r(y)})\\bord0\\shad0\\1c${ac(it.color ?? "#B6F23A")}\\1a&H${last ? "00" : "60"}&${fade}\\p1}${roundRect(rowH * 0.8, rowH * 0.8, rowH * 0.4)}`);
        text(6, box.x + rowH * 0.4, y + rowH * 0.4, n, rowH * 0.55, "#111111", fnt("Unbounded", "Unbounded"), "\\bord0");
        if (last && it.text) L.push(`Dialogue: 6,${st},Fx,,0,0,0,,{\\an4\\pos(${r(box.x + rowH)},${r(y + rowH * 0.4)})\\fn${fnt("Manrope", "Manrope")}\\fs${r(rowH * 0.42)}\\1c&HFFFFFF&\\bord3\\3c&H000000&${fade}}${esc(it.text)}`);
      });
      break;
    }
  }
  return L;
}
