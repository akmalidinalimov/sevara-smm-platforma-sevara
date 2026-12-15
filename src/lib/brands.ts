import { db } from "@/lib/db";

export const FONTS = ["Montserrat", "Inter", "Roboto", "Open Sans", "Raleway", "Nunito", "Manrope", "Rubik", "Work Sans", "Playfair Display", "Lora", "Merriweather", "PT Serif"];
export const STYLES = ["minimal", "bold", "editorial"] as const;
const HEX = /^#[0-9A-Fa-f]{6}$/;

export type Kit = {
  colors: { primary: string; secondary: string; accent: string; bg: string; text: string };
  fonts: { heading: string; body: string };
  carousel_style: string;
  logo: string;
  monogram: string;
  image_style: string;
  voice: string;
  voice_keywords: string[];
  banned_words: string[];
  needs_ai_video: boolean;
  needs_ai_avatar: boolean;
};

// R13 standart render ranglari
const DEF: Kit = {
  colors: { primary: "#1DBD10", secondary: "#A5D6A7", accent: "#F9A825", bg: "#FFFFFF", text: "#1B1B1B" },
  fonts: { heading: "Montserrat", body: "Inter" },
  carousel_style: "minimal",
  logo: "",
  monogram: "",
  image_style: "",
  voice: "",
  voice_keywords: [],
  banned_words: [],
  needs_ai_video: false,
  needs_ai_avatar: false,
};

export function monogramOf(name: string) {
  return name.split(/\s+/).filter(Boolean).map((x) => x[0]).join("").slice(0, 2).toUpperCase() || "B";
}

export function parseKit(json: string, name = ""): Kit {
  let k: Partial<Kit> & Record<string, unknown> = {};
  try { k = JSON.parse(json || "{}"); } catch { /* buzilgan bo'lsa standart */ }
  const colors = { ...DEF.colors, ...((k.colors as object) ?? {}) };
  const fonts = { ...DEF.fonts, ...((k.fonts as object) ?? {}) };
  return {
    ...DEF,
    ...k,
    colors,
    fonts,
    monogram: (k.monogram as string) || monogramOf(name),
    voice: (k.voice as string) ?? ((k.voice_keywords as string[]) ?? []).join(", "),
    voice_keywords: (k.voice_keywords as string[]) ?? [],
    banned_words: (k.banned_words as string[]) ?? [],
  } as Kit;
}

/** Brand Kit formadan (V6 — HEX, shriftlar ro'yxatdan) */
export function validateKit(inp: Record<string, unknown>, prev: Kit): { kit?: Kit; error?: string } {
  const c = (inp.colors ?? {}) as Record<string, string>;
  const colors = { ...prev.colors };
  for (const key of ["primary", "secondary", "accent", "bg", "text"] as const) {
    const v = String(c[key] ?? prev.colors[key]).trim();
    if (!HEX.test(v)) return { error: `Rang noto'g'ri: ${v || "(bo'sh)"} — #RRGGBB ko'rinishida yozing` };
    colors[key] = v.toUpperCase();
  }
  const f = (inp.fonts ?? {}) as Record<string, string>;
  const heading = String(f.heading ?? prev.fonts.heading);
  const body = String(f.body ?? prev.fonts.body);
  if (!FONTS.includes(heading) || !FONTS.includes(body)) return { error: "Shrift ro'yxatdan tanlanishi kerak" };
  const style = String(inp.carousel_style ?? prev.carousel_style);
  if (!STYLES.includes(style as (typeof STYLES)[number])) return { error: "Karusel uslubi noto'g'ri" };
  const list = (v: unknown) => String(v ?? "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 60);
  const voice = String(inp.voice ?? prev.voice).trim().slice(0, 500);
  return {
    kit: {
      ...prev,
      colors,
      fonts: { heading, body },
      carousel_style: style,
      image_style: String(inp.image_style ?? prev.image_style).trim().slice(0, 500),
      voice,
      voice_keywords: list(voice),
      banned_words: inp.banned_words === undefined ? prev.banned_words : list(inp.banned_words),
      needs_ai_video: Boolean(inp.needs_ai_video ?? prev.needs_ai_video),
      needs_ai_avatar: Boolean(inp.needs_ai_avatar ?? prev.needs_ai_avatar),
    },
  };
}

/** F5: slug nomdan (lotin, kichik harf, defis; takror bo'lsa -2, -3 …) */
const CYR: Record<string, string> = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "x", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "", ы: "i", ь: "", э: "e", ю: "yu", я: "ya", ў: "o", қ: "q", ғ: "g", ҳ: "h" };
export async function uniqueSlug(name: string) {
  const base =
    name.toLowerCase().split("").map((ch) => CYR[ch] ?? ch).join("")
      .normalize("NFKD").replace(/[̀-ͯ]/g, "")
      .replace(/[ʻʼ'‘’`]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "brend";
  let slug = base;
  for (let i = 2; await db.brand.findUnique({ where: { slug } }); i++) slug = `${base}-${i}`;
  return slug;
}

/** V4 pul maydonlari: butun son 0–10 000 000 000 */
export function money(v: unknown): number | null {
  const n = Number(String(v ?? "0").replace(/\s/g, ""));
  return Number.isInteger(n) && n >= 0 && n <= 10_000_000_000 ? n : null;
}
