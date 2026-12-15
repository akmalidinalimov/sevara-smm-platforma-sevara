/** v2.7-port P3: tayyor kutubxonalar — Expert shablonlari (15), Karusel uslublari (10) va janrlar (6), rang (grade) tanlovlari.
 *  Shablon ranglari shablonning o'zidan; Sevara brend-kiti — ixtiyoriy tugma (UI). */
import EXPERT_RAW from "./data/expert.json";
import { normCap, type CapSpec } from "./captions";
import type { FxConfig } from "./fx";

export type ExpertTpl = {
  id: string;
  name: string;
  desc: string;
  rules: string;
  params: { sub_pos?: string; hook_style?: string; label_style?: string; grade?: string; zoom: number; zoom_core: boolean; pause?: number; music?: string; music_vol?: number; sfx_level?: number; progress: boolean };
  caption: CapSpec | null;
  cards: Record<string, unknown> | null;
  fx: FxConfig;
  source?: "builtin" | "learned";
  skill?: string | null;
};

export const EXPERT_TEMPLATES: ExpertTpl[] = (EXPERT_RAW as unknown as (Omit<ExpertTpl, "caption"> & { caption: Record<string, unknown> | null })[]).map((t) => ({
  ...t,
  caption: t.caption ? normCap({ ...t.caption, id: `tpl:${t.id}`, name: t.name }) : null,
  source: "builtin",
}));

/** Shablon zoom'ni talab qiladimi (standart: zoom/punch-in O'CHIQ) */
export const tplNeedsZoom = (t: Pick<ExpertTpl, "params"> | null | undefined) => !!t && (t.params.zoom_core || t.params.zoom > 0);

/** Rang (manba GRADES) → montage.ts grade */
export const GRADES: Record<string, { name: string; grade: { preset: string; brightness: number; contrast: number; saturation: number; warmth: number; grain?: boolean }; css: string }> = {
  issiq: { name: "Issiq", grade: { preset: "issiq", brightness: 0.01, contrast: 1.04, saturation: 1.12, warmth: 0.12 }, css: "saturate(1.15) sepia(.2)" },
  sovuq: { name: "Sovuq", grade: { preset: "sovuq", brightness: 0.02, contrast: 1.03, saturation: 1.02, warmth: -0.12 }, css: "saturate(1.05) hue-rotate(-10deg) brightness(1.03)" },
  kino: { name: "Kino", grade: { preset: "kino", brightness: -0.02, contrast: 1.16, saturation: 0.82, warmth: 0.04, grain: true }, css: "contrast(1.16) saturate(.82)" },
  yorqin: { name: "Yorqin", grade: { preset: "yorqin", brightness: 0.05, contrast: 1.05, saturation: 1.3, warmth: 0.02 }, css: "brightness(1.07) saturate(1.3)" },
  premium: { name: "Premium", grade: { preset: "premium", brightness: -0.03, contrast: 1.08, saturation: 0.88, warmth: 0.03 }, css: "contrast(1.08) saturate(.88) brightness(.95)" },
  "oq-qora": { name: "Oq-qora", grade: { preset: "oq-qora", brightness: 0, contrast: 1.15, saturation: 0, warmth: 0 }, css: "grayscale(1) contrast(1.15)" },
};

/** Karusel: 6 janr (manba CGENRES) */
export const CAROUSEL_GENRES: Record<string, string> = { talim: "Ta’limiy", fakt: "Qiziq faktlar", qadam: "Qadam-baqadam", mif: "Mif va haqiqat", hikoya: "Hikoya", sotuv: "Sotuv" };

export type CarouselStyle = { id: string; name: string; bg: string; bg2: string; tx: string; mut: string; acc: string; line: string; head: string; layout?: string; genre?: string; source?: "builtin" | "learned" };
/** Karusel: 10 tayyor uslub (manba design.theme_list: light/dark/bold + 7 palitra) */
export const CAROUSEL_STYLES: CarouselStyle[] = [
  { id: "light", name: "Och", bg: "#F6F6F4", bg2: "#ECECE8", tx: "#141414", mut: "#7A7A76", acc: "#1DBD10", line: "#DEDED8", head: "Barlow Condensed" },
  { id: "dark", name: "Premium qora", bg: "#0F0F10", bg2: "#1B1B1D", tx: "#F5F5F2", mut: "#9A9A96", acc: "#B5E24A", line: "#2A2A2C", head: "Barlow Condensed" },
  { id: "bold", name: "Rangli", bg: "#FFD60A", bg2: "#F5C800", tx: "#141414", mut: "#4A4100", acc: "#141414", line: "#E8BE00", head: "Unbounded" },
  { id: "oq", name: "Oq minimal", bg: "#FFFFFF", bg2: "#F1F1F3", tx: "#111113", mut: "#8A8A90", acc: "#111113", line: "#E3E3E8", head: "Manrope" },
  { id: "oltin", name: "Qora + oltin", bg: "#0B0B0C", bg2: "#17161A", tx: "#F4F1EA", mut: "#9C968A", acc: "#D4AF37", line: "#2A2722", head: "Playfair Display" },
  { id: "tungi", name: "Tungi ko‘k", bg: "#0B1530", bg2: "#132046", tx: "#EEF3FF", mut: "#8FA0C8", acc: "#5CC8FF", line: "#22315E", head: "Unbounded" },
  { id: "pastel", name: "Pastel", bg: "#F3EAF6", bg2: "#E8DCEE", tx: "#2B2340", mut: "#8B7FA3", acc: "#7C4DFF", line: "#DCCDE6", head: "Manrope" },
  { id: "gazeta", name: "Gazeta", bg: "#EFE8DA", bg2: "#E4DCCB", tx: "#1A1A1A", mut: "#7A7264", acc: "#B3261E", line: "#D2C8B4", head: "Playfair Display" },
  { id: "neon", name: "Neon", bg: "#0A0A0A", bg2: "#161616", tx: "#FFFFFF", mut: "#8E8E93", acc: "#C6FF3D", line: "#262626", head: "Unbounded" },
  { id: "tabiat", name: "Tabiat", bg: "#E9EFE3", bg2: "#DCE5D3", tx: "#1F2A1C", mut: "#6F7D69", acc: "#3F7D3A", line: "#CBD7C1", head: "Barlow Condensed" },
].map((s) => ({ ...s, source: "builtin" as const }));

export const MUSIC_MOODS: Record<string, string> = { calm: "Sokin", corporate: "Korporativ", energetic: "Energik", dramatic: "Drama", lofi: "Lo-fi", luxury: "Lyuks" };
export const HOOK_STYLES: Record<string, string> = { plashka: "Plashka", kontur: "Kontur", oq: "Oq", qora: "Qora shisha", sariq: "Sariq" };
/** Ritm: pauza chegarasi (s) — kesishda */
export const PACES: Record<string, { name: string; pause: number }> = { slow: { name: "Sokin", pause: 0.6 }, mid: { name: "O‘rta", pause: 0.45 }, fast: { name: "Tez", pause: 0.28 } };
