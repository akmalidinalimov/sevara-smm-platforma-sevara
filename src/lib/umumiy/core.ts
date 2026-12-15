/** v2.7-port P7: Umumiy studiya — sof mantiq (DB va fayl yo'q, unit testlar bilan qulflangan).
 *  Vositalar katalogi, ish holatlari, sozlamalar, brend-kit, shablon parametrlari, uslub kartasi,
 *  taqdimot (PowerPoint/PDF) maketi, muqova maketi, formatlar filtri. */

// ---------------- Vositalar ----------------
export type UsTool = "deck" | "post" | "style" | "export";
export const US_TOOLS: UsTool[] = ["deck", "post", "style", "export"];
export const isUsTool = (t: unknown): t is UsTool => typeof t === "string" && (US_TOOLS as string[]).includes(t);

/** Yaratish to'ri (manba TOOLS/APPS): mavjud vositalar Videomontaj markaziga, yangilari shu studiya formasiga */
export type AppDef = { id: string; name: string; short: string; desc: string; ic: string; href?: string; tool?: UsTool };
export const APPS: AppDef[] = [
  { id: "video", name: "Videomontaj", short: "Montaj", desc: "Avto, Expert, Montaj, Caption, Format, Motion — hammasi bitta joyda", ic: "play", href: "/studio/videomontaj?tool=auto" },
  { id: "karusel", name: "Karusel post", short: "Karusel", desc: "Uslub va janr bilan karusel", ic: "layers", href: "/studio/videomontaj?tool=karusel" },
  { id: "deck", name: "PowerPoint", short: "Slaydlar", desc: "Taqdimot .pptx + PDF", ic: "chart", tool: "deck" },
  { id: "post", name: "Post matni + muqova", short: "Post matni", desc: "Caption, hashtag, hooklar, 6 muqova", ic: "text", tool: "post" },
  { id: "style", name: "Uslub olish", short: "Uslub", desc: "Havola yoki fayldan uslub", ic: "spark", tool: "style" },
  { id: "export", name: "Formatlar", short: "Format", desc: "9:16 · 1:1 · 4:5 · 16:9", ic: "size", tool: "export" },
  { id: "kb", name: "Uslub o'rgatish", short: "O'rgatish", desc: "Namuna bering — uslubini o'rganib shablon va skill qiladi", ic: "star", href: "/studio/uslub" },
];
/** Videomontaj rejimlari (manba VMODES) — Bosh "Videomontaj" kartasidagi tugmalar */
export const VMODES: [string, string][] = [["auto", "Avto"], ["expert", "Expert"], ["montaj", "Montaj"], ["caption", "Caption"], ["format", "Format"], ["motion", "Motion"]];
/** Ish turi nomi (Navbat va natija) */
export const TOOL_NAME: Record<string, string> = {
  auto: "Avtomontaj", expert: "Expert video", montaj: "Video montaj", caption: "Caption", format: "Format", motion: "Motion video", karusel: "Karusel post",
  deck: "PowerPoint", post: "Post matni + muqova", style: "Uslub olish", export: "Formatlar",
};

// ---------------- Holatlar ----------------
export type UsStatus = "queued" | "running" | "done" | "failed" | "waiting";
/** MjJob holati → Navbat chipi (manba STATUS) */
export function statusOf(s: string): UsStatus {
  if (s === "queued") return "queued";
  if (s === "running") return "running";
  if (s === "done") return "done";
  if (s === "failed") return "failed";
  return "waiting"; // awaiting_plan va boshqa kutish holatlari
}
export const STATUS_LABEL: Record<UsStatus, string> = { queued: "Navbatda", running: "Ishlayapti", done: "Tayyor", failed: "Xato", waiting: "Kutilmoqda" };
export const isActive = (s: string) => s === "queued" || s === "running";
export const JOB_FILTERS: [string, string][] = [["all", "Hammasi"], ["active", "Jarayonda"], ["done", "Tayyor"], ["failed", "Xato"]];
export function matchFilter(f: string, status: string) {
  const s = statusOf(status);
  if (f === "active") return s === "queued" || s === "running" || s === "waiting";
  if (f === "done" || f === "failed") return s === f;
  return true;
}
export const CANCEL_MSG = "To'xtatildi";
/** Xato matni foydalanuvchiga tushunarli ko'rinishda (manba niceErr) */
export function niceErr(e: string | null | undefined): string {
  const s = String(e ?? "");
  if (!s) return "";
  if (s === CANCEL_MSG) return CANCEL_MSG;
  if (/limiti/i.test(s)) return "Claude limiti tugadi — keyinroq «Qayta» bosing.";
  if (/qayta urinib|topilmadi —/i.test(s)) return s.slice(0, 120); // o'zimizning tushunarli matnlarimiz
  if (/claude|oauth|401|ENOENT/i.test(s)) return "Claude ulanmagan. Ulangach «Qayta» bosing.";
  if (/huggingface|whisper/i.test(s)) return "Nutqni aniqlash modeli yuklanmadi. Birozdan keyin qayta urinib ko'ring.";
  if (/topilmadi/i.test(s)) return s.slice(0, 120);
  return s.slice(0, 120);
}

// ---------------- Sozlamalar ----------------
export type UsSettings = { defaultBrand: number | null; caption: string; music: string; lastBrand: number | null };
export const SETTINGS_DEF: UsSettings = { defaultBrand: null, caption: "bold", music: "none", lastBrand: null };
export function cleanSettings(raw: unknown, ctx: { brandIds: number[]; captions: string[]; moods: string[] }): UsSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const bid = (v: unknown) => (ctx.brandIds.includes(Number(v)) ? Number(v) : null);
  return {
    defaultBrand: bid(r.defaultBrand),
    caption: typeof r.caption === "string" && (ctx.captions.includes(r.caption) || r.caption === "none") ? r.caption : SETTINGS_DEF.caption,
    music: typeof r.music === "string" && (ctx.moods.includes(r.music) || r.music === "none") ? r.music : SETTINGS_DEF.music,
    lastBrand: bid(r.lastBrand),
  };
}
/** Brend tanlash: so'ralgan → oxirgi ishlatilgan → standart → birinchi */
export function pickBrand<B extends { id: number; slug: string }>(brands: B[], s: UsSettings, wanted?: string | number | null): B | null {
  const by = (v: unknown) => brands.find((b) => b.slug === v || b.id === Number(v)) ?? null;
  return (wanted !== undefined && wanted !== null && wanted !== "" ? by(wanted) : null) ?? by(s.lastBrand) ?? by(s.defaultBrand) ?? brands[0] ?? null;
}

// ---------------- Brend-kit ----------------
export type Kit = { handle: string; bg: string; text: string; accent: string; accent2: string; muted: string; fontHead: string; fontBody: string; logoAssetId: number | null };
const HEX = /^#[0-9A-F]{6}$/i;
/** Saqlangan kit bo'lmasa — Brend profilidagi kitJson (colors/fonts) dan */
export function kitFrom(kitJson: string | null | undefined, row?: Partial<Kit> | null, fonts: string[] = []): Kit {
  let k: { colors?: Record<string, string>; fonts?: Record<string, string> } = {};
  try { k = JSON.parse(kitJson || "{}"); } catch { k = {}; }
  const c = k.colors ?? {};
  const f = (v: string | undefined, d: string) => (v && (!fonts.length || fonts.includes(v)) ? v : d);
  const h = (v: string | undefined, d: string) => (v && HEX.test(v) ? v.toUpperCase() : d);
  const base: Kit = {
    handle: "", bg: h(c.bg, "#FFFFFF"), text: h(c.text ?? c.primary, "#1B1B1B"), accent: h(c.accent ?? c.primary, "#1DBD10"), accent2: h(c.secondary, "#0E8A0A"),
    muted: "#8A8A8A", fontHead: f(k.fonts?.heading, "Montserrat"), fontBody: f(k.fonts?.body, "Inter"), logoAssetId: null,
  };
  if (!row) return base;
  return {
    handle: typeof row.handle === "string" ? row.handle : base.handle,
    bg: h(row.bg, base.bg), text: h(row.text, base.text), accent: h(row.accent, base.accent), accent2: h(row.accent2, base.accent2), muted: h(row.muted, base.muted),
    fontHead: f(row.fontHead, base.fontHead), fontBody: f(row.fontBody, base.fontBody), logoAssetId: row.logoAssetId ? Number(row.logoAssetId) : null,
  };
}
export function validateKit(inp: Record<string, unknown>, fonts: string[]): { kit?: Omit<Kit, "logoAssetId"> & { logoAssetId: number | null }; error?: string } {
  const out: Record<string, string> = {};
  for (const k of ["bg", "text", "accent", "accent2", "muted"] as const) {
    const v = String(inp[k] ?? "").trim();
    if (!HEX.test(v)) return { error: `Rang noto'g'ri: ${v || "(bo'sh)"} — #RRGGBB ko'rinishida yozing` };
    out[k] = v.toUpperCase();
  }
  const fh = String(inp.fontHead ?? ""), fb = String(inp.fontBody ?? "");
  if (!fonts.includes(fh) || !fonts.includes(fb)) return { error: "Shrift ro'yxatdan tanlanishi kerak" };
  const logo = Number(inp.logoAssetId) || null;
  return { kit: { handle: String(inp.handle ?? "").trim().slice(0, 60), bg: out.bg, text: out.text, accent: out.accent, accent2: out.accent2, muted: out.muted, fontHead: fh, fontBody: fb, logoAssetId: logo } };
}

// ---------------- Vosita parametrlari va shablonlar ----------------
export const DECK_THEMES: Record<string, { label: string; bg: string; bg2: string; tx: string; mut: string; acc: string; head: string; body: string }> = {
  lux: { label: "Lux qora + oltin", bg: "#0F0F12", bg2: "#1A1A1F", tx: "#F4F1EA", mut: "#9C978D", acc: "#C8A96A", head: "Playfair Display", body: "Inter" },
  oq: { label: "Oq minimal", bg: "#FAFAF7", bg2: "#EFEDE7", tx: "#141414", mut: "#6B6B6B", acc: "#1DBD10", head: "Montserrat", body: "Inter" },
  krem: { label: "Krem premium", bg: "#F6F1EA", bg2: "#ECE4D8", tx: "#3B2A24", mut: "#8A7F78", acc: "#5E7D2E", head: "Lora", body: "Manrope" },
  kok: { label: "Korporativ ko'k", bg: "#0B1B33", bg2: "#12284A", tx: "#F2F6FC", mut: "#93A4BF", acc: "#4DA3FF", head: "Montserrat", body: "Inter" },
};
export const DECK_THEME_OPTS: [string, string][] = [...Object.entries(DECK_THEMES).map(([k, v]) => [k, v.label] as [string, string]), ["brend", "Brend-kit"]];
export const DECK_COUNTS = [6, 8, 10, 12, 15];
export const DECK_LANGS: [string, string][] = [["o'zbek", "O'zbek"], ["rus", "Rus"], ["ingliz", "Ingliz"]];
export const FORMATS: Record<string, [number, number]> = { "9:16": [1080, 1920], "1:1": [1080, 1080], "4:5": [1080, 1350], "16:9": [1920, 1080] };
export const FITS: [string, string][] = [["blur", "Xira fon bilan"], ["crop", "Kesib to'ldirish"]];

export type Params = Record<string, unknown>;
export const DEF: Record<UsTool, () => Params> = {
  deck: () => ({ topic: "", text: "", count: 10, theme: "lux", audience: "tadbirkorlar", lang: "o'zbek" }),
  post: () => ({ asset: null, text: "", note: "" }),
  style: () => ({ url: "", asset: null, name: "", mode: "inspired", note: "" }),
  export: () => ({ asset: null, formats: ["9:16", "1:1", "16:9"], fit: "blur" }),
};
const str = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
/** Forma/shablon parametrlarini tozalash — faqat ma'lum kalitlar, chegaralar bilan */
export function cleanParams(tool: UsTool, p: Params): Params {
  const d = DEF[tool]();
  const asset = Number(p.asset) || null;
  if (tool === "deck") {
    const count = DECK_COUNTS.includes(Number(p.count)) ? Number(p.count) : (d.count as number);
    const theme = DECK_THEME_OPTS.some(([k]) => k === p.theme) ? String(p.theme) : (d.theme as string);
    const lang = DECK_LANGS.some(([k]) => k === p.lang) ? String(p.lang) : (d.lang as string);
    return { topic: str(p.topic, 200), text: str(p.text, 4000), count, theme, audience: str(p.audience, 120) || (d.audience as string), lang };
  }
  if (tool === "post") return { asset, text: str(p.text, 8000), note: str(p.note, 400) };
  if (tool === "style") return { url: str(p.url, 500), asset, name: str(p.name, 60), mode: p.mode === "copy" ? "copy" : "inspired", note: str(p.note, 600) };
  const formats = Array.isArray(p.formats) ? [...new Set(p.formats.filter((f): f is string => typeof f === "string" && f in FORMATS))] : [];
  return { asset, formats: formats.length ? formats : (d.formats as string[]), fit: p.fit === "crop" ? "crop" : "blur" };
}
/** Ishni boshlashdan oldingi tekshiruv: xato matni yoki null */
export function checkParams(tool: UsTool, p: Params): string | null {
  if (tool === "deck" && String(p.topic ?? "").length < 3) return "Taqdimot mavzusini yozing";
  if (tool === "post" && !p.asset && String(p.text ?? "").length < 5) return "Video/rasm tanlang yoki matn yozing";
  if (tool === "style" && !p.asset && !/^https?:\/\/\S+\.\S+/i.test(String(p.url ?? ""))) return "Havola yozing yoki fayl tanlang";
  if (tool === "export" && !p.asset) return "Videoni tanlang";
  return null;
}
/** Shablon sifatida saqlanadigan qism: fayl tanlovi saqlanmaydi (manba tplsave) */
export function templateParams(tool: UsTool, p: Params): Params {
  const c = cleanParams(tool, p);
  delete c.asset;
  return c;
}
export function autoTitle(tool: UsTool, p: Params, assetName?: string | null): string {
  const t = tool === "deck" ? String(p.topic ?? "") : tool === "post" ? String(assetName ?? p.text ?? "") : tool === "style" ? String(p.name || assetName || p.url || "") : String(assetName ?? "");
  const base = t.replace(/\s+/g, " ").trim().slice(0, 60);
  return base ? `${TOOL_NAME[tool]}: ${base}` : TOOL_NAME[tool];
}

// ---------------- Post matni ----------------
export function cleanHashtags(v: unknown): string[] {
  const arr = Array.isArray(v) ? v : typeof v === "string" ? v.split(/[\s,]+/) : [];
  const out: string[] = [];
  for (const x of arr) {
    const t = String(x).trim().replace(/^#+/, "").replace(/[^\p{L}\p{N}_]/gu, "");
    if (t && !out.some((o) => o.toLowerCase() === `#${t}`.toLowerCase())) out.push(`#${t}`);
  }
  return out.slice(0, 15);
}
export function postText(r: { title?: string; caption?: string; hashtags?: string[] }) {
  return [r.title ?? "", r.caption ?? "", (r.hashtags ?? []).join(" ")].map((s) => s.trim()).filter(Boolean).join("\n\n");
}
/** "*kalit* so'z" → bo'laklar (urg'u aksent rangida) */
export function runs(s: string): { t: string; acc: boolean }[] {
  const out: { t: string; acc: boolean }[] = [];
  String(s ?? "").split(/(\*[^*]+\*)/).forEach((x) => { if (!x) return; const a = /^\*[^*]+\*$/.test(x); out.push({ t: a ? x.slice(1, -1) : x, acc: a }); });
  return out;
}
export const plain = (s: string) => runs(s).map((r) => r.t).join("");

// ---------------- Muqovalar (manba cover_images): 2 o'lcham × 3 kompozitsiya ----------------
export type CoverSpec = { id: string; w: number; h: number; tag: string; style: 0 | 1 | 2; label: string };
export const COVERS: CoverSpec[] = ([[1080, 1920, "9x16"], [1080, 1350, "4x5"]] as const).flatMap(([w, h, tag]) =>
  ([0, 1, 2] as const).map((style) => ({ id: `${tag}_${style + 1}`, w, h, tag, style, label: `Muqova ${tag.replace("x", ":")} · ${["Gradient", "Plashka", "Karta"][style]}` })));
/** Sarlavha shrift o'lchami (px): uzun matn kichrayadi, chegaralar bilan */
export function fitSize(text: string, maxW: number, maxLines: number, max: number, min: number, k = 0.55): number {
  const n = Math.max(1, plain(text).length);
  for (let s = max; s >= min; s -= 2) {
    const perLine = Math.max(1, Math.floor(maxW / (s * k)));
    if (Math.ceil(n / perLine) <= maxLines) return s;
  }
  return min;
}

// ---------------- Formatlar ----------------
/** ffmpeg filter_complex: crop (to'ldirib kesish) yoki blur (xira fon ustida to'liq kadr). Chiqish yorlig'i [v] */
export function exportFilter(fmt: string, fit: string): string {
  const [W, H] = FORMATS[fmt] ?? FORMATS["9:16"];
  if (fit === "crop") return `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,fps=30,format=yuv420p[v]`;
  return `[0:v]split=2[a][b];[a]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=24:2[bg];[b]scale=${W}:${H}:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1,fps=30,format=yuv420p[v]`;
}

// ---------------- Uslub kartasi (manba style.py) ----------------
export type PalEntry = { hex: string; role?: string; share?: number };
export type StyleMetrics = { kind?: string; dur?: number; w?: number; h?: number; cuts?: number; avg_shot?: number; cuts_per_10s?: number; motion?: number; wpm?: number; brightness?: number; saturation?: number; palette?: PalEntry[]; speech_words?: number };
export type StyleCard = {
  name: string; summary: string; palette: PalEntry[]; typography: string; layout: string; motion: string; pacing: string; subtitles: string; audio: string; hook: string;
  do: string[]; dont: string[]; params: { copy: Params; inspired: Params }; by: "claude" | "heuristic"; note?: string;
};
const hx = (r: number, g: number, b: number) => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("").toUpperCase();
/** RGB baytlari (bir nechta kadr) → eng ko'p uchragan k rang (32 darajaga kvantlash) + yorug'lik/to'yinganlik */
export function paletteOf(frames: Uint8Array[], k = 6): { palette: PalEntry[]; brightness: number | null; saturation: number | null } {
  const counts = new Map<string, number>();
  let lum = 0, sat = 0, px = 0;
  for (const rgb of frames) for (let i = 0; i + 2 < rgb.length; i += 3) {
    const [r, g, b] = [rgb[i], rgb[i + 1], rgb[i + 2]];
    const q = (v: number) => Math.min(224, Math.floor(v / 32) * 32) + 16;
    const key = hx(q(r), q(g), q(b));
    counts.set(key, (counts.get(key) ?? 0) + 1);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    lum += mx / 255; sat += mx ? (mx - mn) / mx : 0; px++;
  }
  const total = [...counts.values()].reduce((a, b) => a + b, 0) || 1;
  const palette = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, k).map(([hex, c]) => ({ hex, share: +(c / total).toFixed(3) }));
  return { palette, brightness: px ? +(lum / px).toFixed(2) : null, saturation: px ? +(sat / px).toFixed(2) : null };
}
export function satOf(h: string) {
  const n = parseInt(h.replace("#", ""), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  return mx ? (mx - mn) / mx : 0;
}
/** Claude ishlamasa — faqat o'lchovlardan halol qoralama (manba heuristic) */
export function heuristicStyle(m: StyleMetrics): StyleCard {
  const pal = m.palette?.length ? m.palette : [];
  const bright = m.brightness ?? 0.6, sat = m.saturation ?? 0.3;
  const fast = (m.cuts_per_10s ?? 3) >= 4;
  const acc = pal.length ? pal.reduce((a, p) => (satOf(p.hex) > satOf(a.hex) ? p : a), pal[0]).hex : null;
  const copy: Params = {
    sub_preset: fast ? "bold" : "klassik", sub_active: acc, font_head: "Barlow Condensed", theme: bright < 0.35 ? "dark" : "light",
    bg: pal[0]?.hex ?? null, text: bright < 0.4 ? "#FFFFFF" : "#1D1D1F", accent: acc, zoom: fast ? 0.14 : 0.08, pause: fast ? 0.3 : 0.5,
    music: fast ? "energetic" : bright < 0.35 ? "luxury" : "corporate", sfx: fast ? 0.7 : 0.4, grade: bright < 0.4 ? "kino" : sat > 0.45 ? "yorqin" : "", progress: true,
  };
  const inspired: Params = { ...copy, bg: null, text: null, accent: null, sub_active: null };
  return {
    name: "Referens uslub", summary: `${fast ? "Tez" : "Sokin"} ritm, ${bright < 0.4 ? "to'q" : "och"} palitra.`,
    palette: pal.map((p) => ({ hex: p.hex, role: "" })), typography: "", layout: "", motion: m.motion !== undefined ? `Harakat intensivligi: ${m.motion}` : "",
    pacing: m.cuts_per_10s !== undefined ? `${m.cuts_per_10s} kesim / 10 s` : "", subtitles: "", audio: "", hook: "", do: [], dont: [], params: { copy, inspired }, by: "heuristic",
  };
}
const sArr = (v: unknown, n: number) => (Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()).map((x) => String(x).slice(0, 200)).slice(0, n) : []);
const sTxt = (v: unknown, n = 600) => (typeof v === "string" ? v.trim().slice(0, n) : "");
/** Claude kartasi + o'lchovlar → toza karta (manba describe: params copy/inspired heuristic bilan to'ldiriladi) */
export function normalizeCard(raw: Record<string, unknown> | null, m: StyleMetrics): StyleCard {
  const base = heuristicStyle(m);
  if (!raw) return base;
  const pal = (Array.isArray(raw.palette) ? raw.palette : []).map((p) => (typeof p === "string" ? { hex: p } : (p as PalEntry)))
    .filter((p) => p && HEX.test(String(p.hex))).map((p) => ({ hex: String(p.hex).toUpperCase(), role: sTxt(p.role, 30) })).slice(0, 8);
  const rp = (raw.params && typeof raw.params === "object" ? raw.params : {}) as Record<string, Params>;
  const clean = (o: unknown) => Object.fromEntries(Object.entries((o && typeof o === "object" ? o : {}) as Params).filter(([, v]) => v !== null && v !== "" && v !== undefined));
  const copy = { ...base.params.copy, ...clean(rp.copy) };
  const inspired = { ...base.params.inspired, ...clean(rp.inspired), bg: null, text: null, accent: null, sub_active: null };
  return {
    name: sTxt(raw.name, 60) || base.name, summary: sTxt(raw.summary) || base.summary, palette: pal.length ? pal : base.palette,
    typography: sTxt(raw.typography), layout: sTxt(raw.layout), motion: sTxt(raw.motion) || base.motion, pacing: sTxt(raw.pacing) || base.pacing,
    subtitles: sTxt(raw.subtitles), audio: sTxt(raw.audio), hook: sTxt(raw.hook), do: sArr(raw.do, 6), dont: sArr(raw.dont, 4), params: { copy, inspired }, by: "claude",
  };
}
/** Uslub parametrlari: copy = referens ranglari ham; inspired = brend ranglari saqlanadi (manba apply) */
export function applyStyle(card: Pick<StyleCard, "params"> | null, mode: string): Params {
  if (!card) return {};
  const p = { ...((mode === "copy" ? card.params.copy : card.params.inspired) ?? {}) };
  if (mode !== "copy") for (const k of ["bg", "text", "accent", "sub_active"]) p[k] = null;
  return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== null && v !== "" && v !== undefined));
}

// ---------------- Taqdimot maketi (PowerPoint va PDF bir xil chiziladi) ----------------
export type DeckTheme = { bg: string; bg2: string; tx: string; mut: string; acc: string; head: string; body: string };
export function deckTheme(name: string, kit: Kit): DeckTheme {
  if (name === "brend") return { bg: kit.bg, bg2: mix(kit.bg, "#000000", 0.06), tx: kit.text, mut: kit.muted, acc: kit.accent, head: kit.fontHead, body: kit.fontBody };
  const t = DECK_THEMES[name] ?? DECK_THEMES.lux;
  return { bg: t.bg, bg2: t.bg2, tx: t.tx, mut: t.mut, acc: t.acc, head: t.head, body: t.body };
}
export function mix(a: string, b: string, k: number) {
  const p = (h: string) => { const n = parseInt(h.replace("#", ""), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const [x, y] = [p(a), p(b)];
  return hx(x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k);
}
export type Slide = Record<string, unknown> & { layout?: string; title?: string };
export const DECK_LAYOUTS = ["cover", "section", "bullets", "two_col", "stats", "timeline", "quote", "closing"] as const;
/** Claude slaydlari → toza ro'yxat (noma'lum maket → bullets, bo'sh sarlavha tashlanadi), 1-cover, oxirgisi closing */
export function cleanSlides(v: unknown, max = 15): Slide[] {
  const arr = (Array.isArray(v) ? v : []).filter((s): s is Slide => !!s && typeof s === "object").map((s) => {
    const layout = (DECK_LAYOUTS as readonly string[]).includes(String(s.layout)) ? String(s.layout) : "bullets";
    // sxemada stats → stat_items, timeline → steps (maket esa items o'qiydi)
    const its = layout === "stats" && Array.isArray(s.stat_items) ? s.stat_items : layout === "timeline" && Array.isArray(s.steps) ? s.steps : s.items;
    return { ...s, layout, title: sTxt(s.title, 160), items: its };
  })
    .filter((s) => s.title).slice(0, max);
  return arr;
}
export const W_IN = 13.333, H_IN = 7.5;
export type Prim =
  | { t: "rect"; x: number; y: number; w: number; h: number; fill: string; r?: number }
  | { t: "text"; x: number; y: number; w: number; h: number; text: string; size: number; color: string; font: string; bold?: boolean; italic?: boolean; align?: "left" | "center" | "right"; valign?: "top" | "middle" | "bottom"; acc?: string };
type TextPrim = Extract<Prim, { t: "text" }>;
const items = (v: unknown, n = 8): string[] => (Array.isArray(v) ? v.map((x) => (typeof x === "string" ? x : x && typeof x === "object" ? Object.values(x as object).filter((y) => typeof y === "string").join(" — ") : "")).filter(Boolean).slice(0, n) : []);
/** Bitta slayd → oddiy shakllar ro'yxati (dyuymda, 16:9). Har ikki chiqish (pptx, html) shuni chizadi. */
export function slidePrims(s: Slide, i: number, total: number, t: DeckTheme): Prim[] {
  const M = 0.75, P: Prim[] = [];
  const title = (y: number, size = 34, w = W_IN - 2 * M): TextPrim => ({ t: "text", x: M, y, w, h: 1.4, text: String(s.title ?? ""), size, color: t.tx, font: t.head, bold: true, acc: t.acc });
  const kicker = (y: number): Prim | null => (s.kicker ? { t: "text", x: M, y, w: W_IN - 2 * M, h: 0.4, text: String(s.kicker).toUpperCase(), size: 12, color: t.acc, font: t.body, bold: true } : null);
  const push = (...x: (Prim | null)[]) => x.forEach((p) => p && P.push(p));
  const L = s.layout ?? "bullets";
  if (L === "cover") {
    push({ t: "rect", x: 0, y: 0, w: 0.18, h: H_IN, fill: t.acc }, kicker(1.9), { ...title(2.4, 48), h: 2.2 },
      s.subtitle ? { t: "text", x: M, y: 4.8, w: W_IN - 2 * M, h: 1, text: String(s.subtitle), size: 18, color: t.mut, font: t.body } : null);
  } else if (L === "section") {
    push({ t: "rect", x: 0, y: 0, w: W_IN, h: H_IN, fill: t.bg2 },
      { t: "text", x: M, y: 1.6, w: 4, h: 1.6, text: String(s.num ?? String(i).padStart(2, "0")), size: 96, color: t.acc, font: t.head, bold: true },
      { ...title(3.4, 40), h: 1.6 }, s.text ? { t: "text", x: M, y: 5.0, w: 9, h: 1.2, text: String(s.text), size: 18, color: t.mut, font: t.body } : null);
  } else if (L === "two_col") {
    push(kicker(0.6), title(1.0, 30));
    (["left", "right"] as const).forEach((side, k) => {
      const c = (s[side] ?? {}) as { title?: string; items?: unknown };
      const x = M + k * ((W_IN - 2 * M) / 2 + 0.15), w = (W_IN - 2 * M) / 2 - 0.15;
      push({ t: "rect", x, y: 2.5, w, h: 4.2, fill: t.bg2, r: 0.12 },
        { t: "text", x: x + 0.3, y: 2.7, w: w - 0.6, h: 0.6, text: String(c.title ?? ""), size: 20, color: t.acc, font: t.head, bold: true },
        { t: "text", x: x + 0.3, y: 3.4, w: w - 0.6, h: 3.1, text: items(c.items, 6).map((x) => "• " + x).join("\n"), size: 16, color: t.tx, font: t.body });
    });
  } else if (L === "stats") {
    push(kicker(0.6), title(1.0, 30));
    const st = (Array.isArray(s.items) ? s.items : []).slice(0, 4) as { value?: string; label?: string }[];
    const n = Math.max(1, st.length), w = (W_IN - 2 * M - (n - 1) * 0.3) / n;
    st.forEach((x, k) => {
      const X = M + k * (w + 0.3);
      push({ t: "rect", x: X, y: 2.8, w, h: 3.2, fill: t.bg2, r: 0.12 },
        { t: "text", x: X + 0.2, y: 3.1, w: w - 0.4, h: 1.5, text: String(x?.value ?? ""), size: 54, color: t.acc, font: t.head, bold: true, align: "center" },
        { t: "text", x: X + 0.2, y: 4.7, w: w - 0.4, h: 1.1, text: String(x?.label ?? ""), size: 15, color: t.tx, font: t.body, align: "center" });
    });
  } else if (L === "timeline") {
    push(kicker(0.6), title(1.0, 30));
    const st = (Array.isArray(s.items) ? s.items : []).slice(0, 5) as { label?: string; text?: string }[];
    const n = Math.max(1, st.length), w = (W_IN - 2 * M) / n;
    push({ t: "rect", x: M, y: 3.35, w: W_IN - 2 * M, h: 0.04, fill: t.mut });
    st.forEach((x, k) => {
      const X = M + k * w;
      push({ t: "rect", x: X, y: 3.2, w: 0.34, h: 0.34, fill: t.acc, r: 0.17 },
        { t: "text", x: X, y: 3.8, w: w - 0.2, h: 0.5, text: String(x?.label ?? ""), size: 16, color: t.acc, font: t.head, bold: true },
        { t: "text", x: X, y: 4.35, w: w - 0.2, h: 2, text: String(x?.text ?? ""), size: 14, color: t.tx, font: t.body });
    });
  } else if (L === "quote") {
    push({ t: "text", x: M, y: 0.8, w: 2, h: 1.6, text: "“", size: 120, color: t.acc, font: t.head, bold: true },
      { ...title(2.2, 36), h: 2.6, italic: true }, s.text ? { t: "text", x: M, y: 5.2, w: 9, h: 0.6, text: "— " + String(s.text), size: 16, color: t.mut, font: t.body } : null);
  } else if (L === "closing") {
    push({ t: "rect", x: 0, y: H_IN - 0.18, w: W_IN, h: 0.18, fill: t.acc }, { ...title(2.2, 44), h: 1.8, align: "center" },
      s.text ? { t: "text", x: M, y: 4.1, w: W_IN - 2 * M, h: 1, text: String(s.text), size: 18, color: t.mut, font: t.body, align: "center" } : null,
      s.contact ? { t: "text", x: M, y: 5.2, w: W_IN - 2 * M, h: 0.6, text: String(s.contact), size: 16, color: t.acc, font: t.body, bold: true, align: "center" } : null);
  } else {
    push(kicker(0.6), title(1.0, 30));
    const its = items(s.items, 7);
    its.forEach((x, k) => {
      const [h, ...rest] = x.split(/:\s+/);
      const y = 2.5 + k * (4.4 / Math.max(its.length, 4));
      push({ t: "rect", x: M, y: y + 0.08, w: 0.1, h: 0.36, fill: t.acc },
        { t: "text", x: M + 0.35, y, w: W_IN - 2 * M - 0.35, h: 0.55, text: rest.length ? `*${h}:* ${rest.join(": ")}` : x, size: 18, color: t.tx, font: t.body, acc: t.acc });
    });
  }
  // pastki satr: raqam
  if (L !== "cover") push({ t: "text", x: W_IN - M - 1.5, y: H_IN - 0.55, w: 1.5, h: 0.3, text: `${i + 1} / ${total}`, size: 10, color: t.mut, font: t.body, align: "right" });
  return P;
}
