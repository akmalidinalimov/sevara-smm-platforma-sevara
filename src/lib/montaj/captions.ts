/** v2.7-port P3: caption (subtitr) uslubi — manba sub_spec modeli. Tayyor 9 uslub + o'z/o'rganilgan shablonlar (MjTemplate kind=caption).
 *  Bir xil spec UI ko'rinishi (CSS) va renderga (montage.ts CaptionStyle) beriladi. */
import type { CaptionStyle } from "@/lib/media/montage";
import { bankFont } from "./fonts";

export type CapPos = "past" | "orta" | "tepa";
export type CapSpec = {
  id: string;
  name: string;
  font: string;
  size: number; // 1080 kenglikka px
  upper: boolean;
  color: string;
  active: string; // faol (aytilayotgan) so'z rangi
  outline: number;
  outline_color: string;
  box: boolean; // plashka
  box_color: string;
  box_opacity: number; // 0..1 (1 = to'liq qoplagan)
  words: number;
  pos: CapPos;
  anim: "pop" | "fade" | "none";
  karaoke: boolean; // faol so'z ketma-ket yonadi
  kw_scale: number; // urg'u so'z kattaligi (1 = oddiy)
  kw_color: string; // "" = active
  kw_font: string;
  kw_box: string; // urg'u so'z ortidagi lenta rangi ("" = yo'q)
  custom?: boolean;
};

const HEX = /^#[0-9a-f]{6}$/i;
const hex = (v: unknown, d: string) => (typeof v === "string" && HEX.test(v) ? v.toUpperCase() : d);
const num = (v: unknown, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

const P = (id: string, name: string, o: Partial<CapSpec>): CapSpec => normCap({ id, name, ...o });

/** manba SUB_PRESETS (9 ta): nomlar neytral. "accent" o'rniga uslubning o'z rangi; brend-kit rangi — ixtiyoriy tugma */
export const CAPTION_PRESETS: CapSpec[] = [
  P("bold", "Bold", { font: "Barlow Condensed", size: 104, upper: true, color: "#FFFFFF", active: "#B5E24A", outline: 6, words: 3, karaoke: true }),
  P("klassik", "Klassik", { font: "Manrope", size: 70, color: "#FFFFFF", active: "#FFD60A", outline: 5, words: 4, karaoke: true }),
  P("plashka", "Plashka", { font: "Manrope", size: 64, color: "#1D1D1F", active: "#0E8A0A", outline: 0, box: true, box_color: "#FFFFFF", box_opacity: 0.94, words: 4, karaoke: true }),
  P("minimal", "Minimal", { font: "Montserrat Light", size: 58, color: "#FFFFFF", active: "#FFFFFF", outline: 0, words: 6, anim: "fade" }),
  P("keng", "Keng", { font: "Unbounded", size: 66, upper: true, color: "#FFFFFF", active: "#7CF0FF", outline: 4, words: 2, karaoke: true }),
  P("serif", "Serif", { font: "Playfair Display", size: 78, color: "#FFFFFF", active: "#FFC85C", outline: 4, words: 3, karaoke: true }),
  P("shisha", "Shisha (shaffof)", { font: "Manrope", size: 62, color: "#FFFFFF", active: "#FFD60A", outline: 0, box: true, box_color: "#000000", box_opacity: 0.53, words: 4, karaoke: true }),
  P("oyna", "Oyna (och shaffof)", { font: "Manrope", size: 62, color: "#1D1D1F", active: "#0E8A0A", outline: 0, box: true, box_color: "#FFFFFF", box_opacity: 0.67, words: 4, karaoke: true }),
  P("sariq", "Sariq zarb", { font: "Barlow Condensed", size: 112, upper: true, color: "#FFFFFF", active: "#FFD60A", outline: 7, words: 2, karaoke: true }),
];

/** Har qanday kirish (agent, forma, manba JSON) → toza spec */
export function normCap(x: Partial<CapSpec> & Record<string, unknown>): CapSpec {
  const f = bankFont(String(x.font ?? "")) ?? bankFont("Manrope")!;
  const kwf = x.kw_font ? bankFont(String(x.kw_font)) : null;
  const pos = (["past", "orta", "tepa"] as const).includes(x.pos as CapPos) ? (x.pos as CapPos) : "past";
  const anim = x.anim === "fade" || x.anim === "none" ? x.anim : "pop";
  const color = hex(x.color, "#FFFFFF");
  return {
    id: String(x.id ?? "").slice(0, 60),
    name: String(x.name ?? "Shablon").trim().slice(0, 60) || "Shablon",
    font: f.name,
    size: Math.round(num(x.size, 30, 160, 66)),
    upper: !!x.upper,
    color,
    active: hex(x.active, color),
    outline: Math.round(num(x.outline, 0, 12, 0)),
    outline_color: hex(x.outline_color, "#000000"),
    box: !!x.box,
    box_color: hex(x.box_color, "#000000"),
    box_opacity: num(x.box_opacity, 0, 1, 0.55),
    words: Math.round(num(x.words, 1, 7, 3)),
    pos,
    anim,
    karaoke: x.karaoke !== false && x.karaoke !== undefined ? true : false,
    kw_scale: num(x.kw_scale, 1, 3.2, 1),
    kw_color: hex(x.kw_color, ""),
    kw_font: kwf?.name ?? "",
    kw_box: hex(x.kw_box, ""),
    custom: !!x.custom,
  };
}

/** Joy → asosiy chiziq (y ulushi, 1920 balandlikda). Yuz chizig'i berilsa — subtitr iyakdan pastda. */
export function captionY(pos: CapPos, faceBand?: [number, number] | null): number {
  const base = pos === "tepa" ? 0.3 : pos === "orta" ? 0.56 : 0.74;
  if (!faceBand) return base;
  const [top, bottom] = faceBand;
  const capH = 0.07; // ~2 qator
  const overlaps = base - capH < bottom && base > top;
  if (!overlaps) return base;
  return Math.min(0.85, Math.max(base, bottom + capH + 0.03));
}

/** spec → montage.ts CaptionStyle (renderga). brandAccent berilsa — faol so'z brend rangida (ixtiyoriy). */
export function capToStyle(s: CapSpec, opts: { faceBand?: [number, number] | null; brandAccent?: string | null; pos?: CapPos } = {}): CaptionStyle {
  const pos = opts.pos ?? s.pos;
  const active = opts.brandAccent && HEX.test(opts.brandAccent) ? opts.brandAccent : s.active;
  return {
    font: s.font,
    size: s.size,
    color: s.color,
    highlight: active,
    outline_color: s.outline_color,
    outline: s.outline,
    box: s.box,
    box_color: s.box ? s.box_color : undefined,
    box_alpha: s.box ? Math.round(255 * (1 - s.box_opacity)) : undefined,
    position: pos === "orta" ? "center" : "lower_third",
    y: captionY(pos, opts.faceBand),
    uppercase: s.upper,
    animation: s.karaoke ? "karaoke" : s.anim,
    max_words: s.words,
    kw_scale: s.kw_scale > 1 ? s.kw_scale : undefined,
    kw_color: s.kw_color || undefined,
    kw_font: s.kw_font || undefined,
    kw_box: s.kw_box || undefined,
  };
}
