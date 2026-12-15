/**
 * v2.7-port P1 — G'oyalar va Reja: sof mantiq (bazasiz, unit sinovda).
 * Manba (faqat o'qilgan): manba studiya webapp/index.html (ideas, itab, ideaCard), app/chain.py (season_guess, season_now, power, next_length 3/3/1),
 * app/weekly.py (10 mavzu reyting), app/sources.py (manba rejimlari), webapp/projects.js (7 qadamli savolnoma), webapp/growth.js (seriya qismlari).
 */

// ---------------- G'oyalar tablari ----------------
export type ITab = "new" | "sel" | "scr" | "made" | "rad";
export const ITABS: [ITab, string][] = [["new", "Yangi"], ["sel", "Tanlanganlar"], ["scr", "Ssenariyli"], ["made", "Tayyor"], ["rad", "O'chirilgan"]];
export const ITAB_EMPTY: Record<ITab, string> = {
  new: "Bank bo'sh — Zavod g'oyalar bankini to'ldiradi yoki o'z g'oyangizni qo'shing.",
  sel: "Hali tanlanmagan. G'oyadagi ★ ni bosing — shu yerga tushadi.",
  scr: "Ssenariy yozilgan, lekin hali tanlanmagan g'oyalar shu yerda turadi.",
  made: "Tayyor kontent hali yo'q",
  rad: "O'chirilgan g'oya yo'q",
};
/** manba itabOf: o'chirilgan → Tayyor → (★ yoki ishlab chiqarishda) → ssenariyli → yangi */
export function itabOf(i: { status: string; star: boolean; scripts: number }): ITab {
  if (i.status === "rejected") return "rad";
  if (i.status === "done") return "made";
  if (i.star || i.status === "production") return "sel";
  return i.scripts > 0 ? "scr" : "new";
}
/** eski ?f= havolalari (Bosh, e2e) yangi tablarga */
export function tabFromParam(f: string | undefined): ITab | "series" {
  if (f === "series") return "series";
  if (ITABS.some(([k]) => k === f)) return f as ITab;
  return ({ bank: "new", hook: "new", all: "new", star: "sel", prod: "sel", rej: "rad" } as Record<string, ITab>)[f ?? ""] ?? "new";
}

// ---------------- mavsum (token sarflamaydi) ----------------
export const SEASONS: Record<string, string> = { qish: "Qish", bahor: "Bahor", yoz: "Yoz", kuz: "Kuz", yangi_yil: "Yangi yil", navruz: "Navro‘z", ramazon: "Ramazon" };
const SKW: [string, string][] = [
  ["yangi_yil", "yangi yil|archa|qorbobo|31 dekabr"],
  ["navruz", "navro.z\\p{L}*|sumalak\\p{L}*"],
  ["ramazon", "ramazon\\p{L}*|iftor\\p{L}*|saharlik\\p{L}*"],
  ["qish", "qish\\p{L}*|sovuq\\p{L}*|ayoz\\p{L}*|qor|qorda|qorli|muz|muzda|muzli|muzni|muzlab|isitish\\p{L}*|shamollash\\p{L}*|gripp\\p{L}*"],
  ["yoz", "yoz|yozda|yozgi|jazirama\\p{L}*|issiqda|plyaj\\p{L}*|ta.til\\p{L}*"],
  ["bahor", "bahor\\p{L}*|gullash\\p{L}*|allergiya\\p{L}*"],
  ["kuz", "kuz|kuzda|kuzgi|maktabga"],
];
const SKW_RE = SKW.map(([k, p]) => [k, new RegExp(`(?<![\\p{L}\\p{N}‘’'ʻ])(?:${p})(?![\\p{L}\\p{N}‘’'ʻ])`, "u")] as const);
export function seasonGuess(text: string): string {
  const t = (text || "").toLowerCase();
  for (const [k, re] of SKW_RE) if (re.test(t)) return k;
  return "";
}
export function seasonNow(month: number, day = 15): string[] {
  const s = ({ 12: "qish", 1: "qish", 2: "qish", 3: "bahor", 4: "bahor", 5: "bahor", 6: "yoz", 7: "yoz", 8: "yoz" } as Record<number, string>)[month] ?? "kuz";
  const out = [s];
  if (month === 12 || (month === 1 && day <= 7)) out.push("yangi_yil");
  if (month === 3 || (month === 2 && day >= 20)) out.push("navruz");
  if (month === 2 || month === 3) out.push("ramazon"); // 2027: fevral–mart
  return out;
}

// ---------------- kutilayotgan kuch (1–5) ----------------
export type LearnBy = Record<string, { key: string; x: number }[]>;
/** Python round() kabi (yarim — juftga): manba bilan bir xil baho */
export const roundHalfEven = (x: number) => { const f = Math.floor(x); const d = x - f; return d > 0.5 ? f + 1 : d < 0.5 ? f : f % 2 === 0 ? f : f + 1; };
/** manba chain.power: tahlildagi issiq rubrika, o'z natijalarimiz (format/uzunlik/maqsad), mavsum, Sevara tanlovi (★). */
export function power(i: { rubric: string | null; format: string; length: string | null; funnel: string; season: string; star: boolean; signal: string }, hot: Set<string>, by: LearnBy, nowSeasons: string[]): { power: number; why: string[] } {
  let sc = 2.5;
  const why: string[] = [];
  if (i.rubric && hot.has(i.rubric)) { sc += 1; why.push("tahlilda issiq mavzu"); }
  for (const [dim, key, name] of [["format", i.format, "format"], ["length", i.length, "davomiylik"], ["funnel", i.funnel, "maqsad"]] as const) {
    const x = (by[dim] ?? []).find((r) => r.key === key)?.x;
    if (x == null) continue;
    if (x >= 1.2) { sc += 0.5; why.push(`bu ${name} profilda yaxshi ishlagan (${x}x)`); }
    else if (x <= 0.8) { sc -= 0.5; why.push(`bu ${name} profilda sust (${x}x)`); }
  }
  if (i.season && nowSeasons.includes(i.season)) { sc += 0.5; why.push("mavsumga mos — hozir chiqarish kerak"); }
  if (i.star) { sc += 0.5; why.push("siz tanlagansiz"); }
  if (i.signal && !why.length) why.push("tahlil dalili bor");
  return { power: Math.max(1, Math.min(5, roundHalfEven(sc))), why: why.slice(0, 3) };
}

// ---------------- davomiylik 3/3/1 (manba 8584941) ----------------
export type Len = "short" | "medium" | "long";
export const LEN_MIX: Record<Len, number> = { short: 3, medium: 3, long: 1 };
export const LEN_UZ: Record<Len, [string, string]> = { short: ["Qisqa", "15–25 s"], medium: ["O‘rta", "30–45 s"], long: ["Uzun", "55–65 s"] };
const isLen = (x: unknown): x is Len => x === "short" || x === "medium" || x === "long";
/** oxirgi 7 tada 3 qisqa · 3 o'rta · 1 uzun ga yaqinlashadi, ketma-ket ikki uzun yo'q; prefer (g'oya maqsadi) kvota bo'lsa hurmat qilinadi */
export function nextLength331(recent: (string | null | undefined)[], prefer?: string | null): Len {
  const last7 = recent.filter(isLen).slice(-7);
  const lastOne = last7[last7.length - 1];
  const need = { short: LEN_MIX.short - last7.filter((x) => x === "short").length, medium: LEN_MIX.medium - last7.filter((x) => x === "medium").length, long: LEN_MIX.long - last7.filter((x) => x === "long").length };
  if (isLen(prefer) && need[prefer] > 0 && !(prefer === "long" && lastOne === "long")) return prefer;
  const order: Len[] = ["short", "medium", "long"];
  const cand = order.slice().sort((a, b) => need[b] - need[a] || Number(a === lastOne) - Number(b === lastOne) || order.indexOf(a) - order.indexOf(b));
  return cand[0] === "long" && lastOne === "long" ? cand[1] : cand[0];
}

// ---------------- haftalik reja: 10 mavzu reyting ----------------
export const N_TOPICS = 10;
export const N_DAYS = 7;
export type RankIn = { id: number; power: number; why: number; signal: string };
/** manba weekly.plan_items: ⚡ baho, sabablar soni, dalil bo'yicha 1, 2, 3-o'rin… ; eng yuqori N_DAYS tasi kunlarga */
export function rankTopics(items: RankIn[], nDays = N_DAYS): { rank: Map<number, number>; days: number[]; spare: number[] } {
  const order = items.map((x, k) => ({ x, k })).sort((a, b) => b.x.power - a.x.power || b.x.why - a.x.why || Number(!a.x.signal) - Number(!b.x.signal) || a.k - b.k);
  const rank = new Map(order.map((o, r) => [o.x.id, r + 1]));
  return { rank, days: order.slice(0, nDays).map((o) => o.x.id), spare: order.slice(nDays).map((o) => o.x.id) };
}

// ---------------- seriya qismlari (N/M) ----------------
export type SeriesPart = { ideaId: number; part: number; total: number };
/** seriya ichidagi g'oyalar (o'chirilganlarsiz) yaratilish tartibida: 1/3, 2/3, 3/3 */
export function seriesParts(ideas: { id: number; seriesId: number | null; status: string }[]): Map<number, SeriesPart> {
  const by = new Map<number, number[]>();
  for (const i of ideas.filter((x) => x.seriesId && x.status !== "rejected").sort((a, b) => a.id - b.id)) by.set(i.seriesId!, [...(by.get(i.seriesId!) ?? []), i.id]);
  const out = new Map<number, SeriesPart>();
  for (const ids of by.values()) ids.forEach((id, k) => out.set(id, { ideaId: id, part: k + 1, total: ids.length }));
  return out;
}

// ---------------- o'chirish sababi ----------------
export const REASONS = ["Zerikarli", "Mavzu takror", "Auditoriyamizga emas", "Juda murakkab", "Fakti shubhali"];
export function cleanReason(chips: string[], own: string) {
  const c = chips.filter((x) => REASONS.includes(x));
  return [...c, own.replace(/\s+/g, " ").trim()].filter(Boolean).join("; ").slice(0, 500);
}

// ---------------- ssenariy ----------------
export type ScriptBlock = { t: string; name: string; voice: string; screen: string };
export type IdeaScript = { v: number; approach: string; angle: string; blocks: ScriptBlock[]; facts: string[]; words: number; manual: boolean; note: string; at: string };
export const MAX_SCRIPTS = 8;
export const wordsOf = (blocks: { voice: string }[]) => blocks.reduce((n, b) => n + (b.voice || "").trim().split(/\s+/).filter(Boolean).length, 0);
export function parseScripts(s: string | null | undefined): IdeaScript[] {
  try { const a = JSON.parse(s || "[]"); return Array.isArray(a) ? a : []; } catch { return []; }
}
/** qo'lda tahrir: bloklar matni almashadi, yangi versiya "Qo‘lda tahrir" (manba script_edit) */
export function manualEdit(list: IdeaScript[], voices: string[], at: string): IdeaScript[] | null {
  const cur = list[list.length - 1];
  if (!cur) return null;
  const blocks = cur.blocks.map((b, k) => ({ ...b, voice: (voices[k] ?? "").trim() ? String(voices[k]).trim().slice(0, 2000) : b.voice }));
  const nv: IdeaScript = { ...cur, v: cur.v + 1, blocks, words: wordsOf(blocks), approach: "Qo‘lda tahrir", manual: true, note: "", at };
  return [...list, nv].slice(-MAX_SCRIPTS);
}
/** ishlab chiqarishga beriladigan matn (ko'prik ideaText ga qo'shiladi) */
export function scriptBrief(scriptsJson: string | null | undefined): string {
  const cur = parseScripts(scriptsJson).slice(-1)[0];
  if (!cur?.blocks?.length) return "";
  return `Sevara ko'rgan ssenariy (v${cur.v}, shu asosida yozing):\n${cur.blocks.map((b) => `- [${b.t}${b.name ? ` · ${b.name}` : ""}] ${b.voice}${b.screen ? ` (ekranda: ${b.screen})` : ""}`).join("\n")}`.slice(0, 4000);
}

// ---------------- g'oya manbasi ----------------
export type SrcMode = "mine" | "rival" | "mix";
export const SRC_MODES: Record<SrcMode, [string, string]> = { mine: ["Meniki", "Oylik fikringiz"], rival: ["Raqobatchi", "Kuzatuv akkauntlari"], mix: ["Birlashtirish", "Ikkalasi aralash"] };
export const SRC_TAG: Record<SrcMode, string> = { mine: "Reja: meniki", rival: "Reja: raqobatchi", mix: "Reja: birlashtirish" };
/** agentga (inglizcha) — manba sources.SRC_EXTRA */
export const SRC_HINT: Record<SrcMode, string> = {
  mine: "SOURCE = THE OWNER'S OWN IDEA. Base the ideas on the owner's monthly note below. Do not use competitor material.",
  rival: "SOURCE = COMPETITORS. Study what the listed competitor accounts post and what works for them (topic, format, hook type, structure) and apply the same mechanics to NEW topics/angles for our audience. Never copy. Put the competitor you relied on into each idea's signal.",
  mix: "SOURCE = MIX. Half of the ideas from the owner's monthly note, half from the competitors' working mechanics (hook/format/structure). Put the source you relied on into signal (\"meniki\" or \"@account\").",
};
export function checkSource(mode: string, note: string, rivals: string[]): string | null {
  if (!(mode in SRC_MODES)) return "Noto'g'ri manba";
  if (note.length > 2000) return "Izoh 2000 belgigacha";
  if (mode === "mine" && !note.trim()) return "«Meniki» uchun shu oy nima qilmoqchi ekaningizni yozing";
  if (mode !== "mine" && !rivals.length) return "Avval kuzatuv akkaunti qo'shing";
  return null;
}

// ---------------- 7 qadamli savolnoma (manba 28537fc) ----------------
export type QField = { k: string; l: string; t: "text" | "ta" | "one" | "many"; ph?: string; o?: string[]; req?: boolean };
export type QStep = { t: string; n: string; f: QField[] };
export const STEPS: QStep[] = [
  { t: "Asosiy", n: "Brend va akkaunt. Faqat shu qadam majburiy.", f: [
    { k: "name", l: "Brend nomi", t: "text", ph: "Masalan: Bahor kafesi", req: true },
    { k: "handle", l: "Instagram akkaunt", t: "text", ph: "@akkaunt (keyin ham kiritsa bo‘ladi)" },
    { k: "niche", l: "Soha", t: "one", o: ["Klinika / tibbiyot", "Ta’lim / kurs", "Do‘kon / savdo", "Restoran / kafe", "Go‘zallik / salon", "Qurilish / ta’mir", "Avto", "Ko‘chmas mulk", "Shaxsiy brend / ekspert", "Ko‘ngilochar / faktlar"] },
    { k: "about", l: "Profil nima haqida?", t: "ta", ph: "Masalan: oilaviy kafe. Taomlar, oshxona sirlari, mehmonlar hikoyasi va aksiyalar haqida foydali va qiziq videolar.", req: true },
  ] },
  { t: "Maqsad", n: "Profil nima uchun ishlaydi — zanjir g‘oya va chaqiriqni shunga moslaydi.", f: [
    { k: "goal", l: "Asosiy maqsad", t: "many", o: ["Obunachi va qamrov", "Mijoz / sotuv", "Brend ishonchi", "Shaxsiy brend", "Kursga yozilish", "Do‘konga tashrif"] },
    { k: "offer", l: "Nima sotiladi yoki taklif qilinadi?", t: "ta", ph: "Masalan: tushlik to‘plami, bayram uchun buyurtma, yetkazib berish." },
    { k: "cta", l: "Video oxirida tomoshabin nima qilsin?", t: "many", o: ["Obuna bo‘lsin", "Saqlasin", "Do‘stiga yuborsin", "Direktga yozsin", "Qo‘ng‘iroq qilsin", "Havola orqali o‘tsin", "Izohda kalit so‘z yozsin"] },
  ] },
  { t: "Auditoriya", n: "Kim ko‘radi va nima qiynaydi — g‘oyalar shu og‘riqdan chiqadi.", f: [
    { k: "audience", l: "Kim ko‘radi?", t: "text", ph: "Masalan: 25–45 yosh ota-onalar, ko‘proq ayollar" },
    { k: "region", l: "Hudud", t: "one", o: ["Toshkent", "Butun O‘zbekiston", "Viloyat (yozing)", "MDH", "Xalqaro"] },
    { k: "pain", l: "Ular nimadan qo‘rqadi, nimani so‘raydi?", t: "ta", ph: "Masalan: vaqt yetmaydi, narx qimmat deb o‘ylashadi, “qayerdan boshlash kerak” deb so‘rashadi." },
  ] },
  { t: "Ovoz va til", n: "Videoda qanday gapiramiz.", f: [
    { k: "tone", l: "Ohang", t: "many", o: ["Samimiy", "Ekspert / jiddiy", "Hazil-mutoyiba", "Premium", "Ilhomlantiruvchi", "Qisqa va tez"] },
    { k: "humor", l: "Hazil qancha bo‘lsin?", t: "one", o: ["Ko‘p", "O‘rtacha", "Kam", "Umuman yo‘q"] },
    { k: "address", l: "Tomoshabinga murojaat", t: "one", o: ["Siz", "Sen"] },
    { k: "lang", l: "Til", t: "one", o: ["O‘zbek (lotin)", "O‘zbek (kirill)", "Rus", "O‘zbek + rus aralash"] },
    { k: "voice", l: "Diktor", t: "one", o: ["AI ovoz", "Egasining o‘z ovozi", "Yuz bilan (talking head)", "Ovozsiz, faqat matn"] },
  ] },
  { t: "Kontent", n: "Qanday videolar va qancha tez-tez.", f: [
    { k: "formats", l: "Formatlar", t: "many", o: ["Qanday ishlaydi", "Mif va haqiqat", "Maslahat / lifehack", "Hayotiy sahna", "Tuzoqni fosh qilish", "Oldin–keyin", "Mijoz hikoyasi", "Savol-javob", "Top-5 ro‘yxat", "Sahna ortidan"] },
    { k: "length_mix", l: "Video uzunligi", t: "one", o: ["Aralash (qisqa/o‘rta/uzun)", "Asosan qisqa 15–25 s", "Asosan o‘rta 30–45 s", "Asosan uzun 55–65 s"] },
    { k: "frequency", l: "Qancha joylansin?", t: "one", o: ["Kuniga 1", "Kunora", "Haftasiga 3", "Haftasiga 2", "Haftasiga 1"] },
    { k: "post_time", l: "Reel vaqti", t: "one", o: ["09:00", "12:30", "18:00", "19:00", "21:00"] },
    { k: "carousel", l: "Karusel ham kerakmi?", t: "one", o: ["Ha — har reelga", "Haftasiga 2–3", "Yo‘q"] },
  ] },
  { t: "Vizual", n: "Videolar va posterlar qanday ko‘rinsin.", f: [
    { k: "visual", l: "Uslub", t: "many", o: ["Premium qora", "Och va toza", "Yorqin rangli", "Kino", "Minimal", "3D realistik", "Kollaj", "Brend ranglarida"] },
    { k: "colors", l: "Brend ranglari", t: "text", ph: "Masalan: oq, yashil #1DBD10, kulrang" },
    { k: "brandkit", l: "Logotip / brend-kit", t: "text", ph: "Havola yoki “yo‘q”" },
  ] },
  { t: "Chegaralar", n: "Nima mumkin emas va kimga o‘xshash bo‘lsin.", f: [
    { k: "banned", l: "Taqiqlangan mavzular va so‘zlar", t: "ta", ph: "Masalan: raqobatchi nomi, siyosat, din, narxni aytmaslik, “arzon” so‘zi" },
    { k: "competitors", l: "Raqobatchi yoki namuna akkauntlar", t: "text", ph: "@profil1, @profil2" },
    { k: "refs", l: "Yoqqan videolar (havola)", t: "ta", ph: "Instagram/YouTube havolalari, har biri yangi qatorda" },
    { k: "extra", l: "Yana nimani bilishimiz kerak?", t: "ta", ph: "Masalan: 2018-yildan ishlaymiz, 5 kishilik jamoa, Chilonzorda" },
  ] },
];
export const ALL_FIELDS = STEPS.flatMap((s) => s.f);
/** DNK uchun pasport tartibi va nomlari (manba projects.PASSPORT) */
export const PASSPORT: [string, string][] = [["niche", "Soha"], ["about", "Yo'nalish"], ["goal", "Profil maqsadi"], ["offer", "Mahsulot/xizmat (nima sotiladi)"], ["cta", "Asosiy chaqiriq (CTA)"],
  ["audience", "Auditoriya"], ["region", "Hudud"], ["pain", "Auditoriya muammolari va savollari"], ["tone", "Ohang"], ["humor", "Hazil darajasi"], ["address", "Murojaat"], ["lang", "Til"], ["voice", "Diktor/ovoz"],
  ["formats", "Formatlar"], ["length_mix", "Video uzunligi"], ["frequency", "Joylash chastotasi"], ["post_time", "Joylash vaqti"], ["carousel", "Karusel"], ["visual", "Vizual uslub"], ["colors", "Brend ranglari"],
  ["brandkit", "Brend-kit/logotip"], ["competitors", "Raqobatchilar/namuna akkauntlar"], ["refs", "Yoqqan videolar/namunalar"], ["banned", "TAQIQLANGAN mavzular va so'zlar (hech qachon ishlatilmaydi)"], ["extra", "Qo'shimcha"]];
const LIMIT: Record<string, number> = { name: 60, handle: 60, niche: 200, about: 1500, goal: 300, offer: 600, cta: 300, audience: 600, region: 200, pain: 800, tone: 600, humor: 120, address: 40, lang: 60,
  voice: 300, formats: 400, length_mix: 120, frequency: 80, post_time: 40, carousel: 80, visual: 400, colors: 200, brandkit: 400, banned: 800, competitors: 600, refs: 800, extra: 1500 };
/** javoblarni tozalash: faqat ma'lum kalitlar, chegaralangan uzunlik; majburiy: name, about */
export function cleanAnswers(raw: Record<string, unknown>): { answers?: Record<string, string>; error?: string } {
  const a: Record<string, string> = {};
  for (const f of ALL_FIELDS) {
    const v = String(raw?.[f.k] ?? "").replace(/\r/g, "").trim();
    if (v.length > LIMIT[f.k]) return { error: `«${f.l}» ${LIMIT[f.k]} belgigacha` };
    if (v) a[f.k] = v;
  }
  if ((a.name ?? "").length < 2) return { error: "Brend nomi — yozing" };
  if ((a.about ?? "").length < 2) return { error: "Profil nima haqida? — yozing" };
  return { answers: a };
}
export const answeredCount = (a: Record<string, string>) => ALL_FIELDS.filter((f) => (a[f.k] ?? "").trim()).length;
export function passportText(a: Record<string, string>) {
  return PASSPORT.filter(([k]) => a[k]).map(([k, t]) => `${t}: ${a[k]}`).join("\n");
}
export const normHandle = (s: string) => {
  let x = (s || "").trim().toLowerCase();
  const m = x.match(/instagram\.com\/([a-z0-9._]+)/);
  if (m) x = m[1];
  x = x.replace(/^@/, "").replace(/\/+$/, "");
  return /^[a-z0-9._]{1,30}$/.test(x) ? x : "";
};
