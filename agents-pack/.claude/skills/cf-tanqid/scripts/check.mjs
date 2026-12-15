// Content factory critic — automatic, measurable checks (brand-neutral).
// Ported logic: word budget by length, hook ≤14 words, address form, share CTA in the last block,
// fact presence per block, long sentences, open loop, banned phrases, carousel structure.
// No dependencies. Import from TS/JS:  import { checkScript, checkCarousel, fromReelsWriter, parseDnkBans } from ".../check.mjs"
// CLI:  node check.mjs script <reels-writer.json> [--len short|medium|long] [--dnk dnk.md]
//       node check.mjs carousel <carousel-designer.json> [--caption caption.txt] [--dnk dnk.md]
// Result: { kind, verdict: "pass"|"fix", fails[], warns[], metrics{} } — any fail → "fix".

import fs from "node:fs";

export const LENGTHS = { short: [40, 55], medium: [70, 95], long: [110, 125] };
const TAG = /\[[^\]]{1,30}\]/g; // voice tags like [warmly]
const NUM_WORDS = ["bir", "ikki", "uch", "to'rt", "besh", "olti", "yetti", "sakkiz", "to'qqiz", "o'n", "yigirma", "o'ttiz", "qirq", "ellik", "yuz", "ming", "million", "milliard", "foiz", "soniya", "daqiqa", "soat", "kun", "hafta", "oy", "yil", "marta", "baravar", "kilo", "gramm", "litr", "metr", "so'm"];
const SEN = /(^|[^\p{L}])(sen|seni|senga|sening|sendan|senda)(?=$|[^\p{L}])/iu;
const SHARE = /yubor|belgila|ulash|ulashing|jo'nat|jo‘nat|отправ|перешл|отметь/iu;
const SAVE_FOLLOW = /saqla|obuna|сохран|подпиш/iu;
const DM = /direct|direkt|yozing|izohga|izohda|xabar|напиш|директ/iu;
const LOOP = /oxirida|spoyler|va'da|va’da|va‘da|hozir ko'r|hozir ko‘r|в конце|спойлер|обещ/iu;
const CYR = /[Ѐ-ӿ]/;

/** Always-on bans (CLAUDE.md §5.2 + guaranteed-result language). Brand DNA adds its own. */
export const DEFAULT_BANS = [
  "davolaydi", "kasallikni yo'qotadi", "100% kafolat", "kafolatlangan natija", "kafolatlangan daromad",
  "mo'jiza", "mo''jiza",
];
const INCOME_PROMISE = /(oyiga|kuniga|haftasiga)\s+\d[\d\s.,]*\s*(mln|million|ming|so'm|so‘m|\$|dollar)/iu;

export function words(s = "") {
  return (String(s).replace(TAG, " ").match(/[\p{L}\p{N}'’‘ʻ-]+/gu) || []);
}
const sentences = (s = "") => String(s).replace(TAG, "").split(/[.!?…]+/).map((x) => x.trim()).filter(Boolean);
const norm = (s = "") => String(s).toLowerCase().replace(/[’‘ʻ`´]/g, "'");

/** dnk.md → banned phrases. Reads the line starting with "Taqiqlangan iboralar:" — items in `backticks`. */
export function parseDnkBans(md = "") {
  const line = String(md).split("\n").find((l) => /taqiqlangan iboralar\s*:/i.test(l)) || "";
  return [...line.matchAll(/`([^`]+)`/g)].map((m) => m[1].trim()).filter(Boolean);
}

/** dnk.md → address form ("siz" | "sen"); default "siz". */
export function parseDnkAddress(md = "") {
  const m = String(md).match(/murojaat\s*:\s*\**\s*(siz|sen)/i);
  return m ? m[1].toLowerCase() : "siz";
}

function banHits(text, bans) {
  const t = norm(text);
  const hits = [...new Set([...DEFAULT_BANS, ...(bans || [])].filter((b) => b && t.includes(norm(b))))];
  if (INCOME_PROMISE.test(text)) hits.push("daromad va'dasi (summa)");
  return hits;
}

/** reels-writer output → blocks [{t, name, voice}] (hook first). */
export function fromReelsWriter(out = {}) {
  const scenes = Array.isArray(out.scenes) ? out.scenes : [];
  const blocks = scenes.map((s, i) => ({ t: `${s.start_s ?? ""}–${s.end_s ?? ""} s`, name: s.purpose || `scene ${i + 1}`, voice: s.voiceover || "", screen: s.on_screen_text || "" }));
  const spoken = out.hook?.spoken || "";
  const inFirst = blocks[0] && norm(blocks[0].voice).includes(norm(spoken).slice(0, 25));
  if (spoken && !inFirst) blocks.unshift({ t: "0–3 s", name: "HOOK", voice: spoken, screen: out.hook?.on_screen || "" });
  return blocks;
}

/**
 * @param {{blocks:{t?:string,name?:string,voice:string}[], length?:string, address?:"siz"|"sen", bans?:string[], funnel?:string, lang?:string, hookText?:string}} p
 */
export function checkScript(p) {
  const fails = [], warns = [];
  const length = LENGTHS[p.length] ? p.length : "long";
  const blocks = (p.blocks || []).filter((b) => words(b.voice).length);
  if (!blocks.length) return result("script", ["Ovoz matni topilmadi (bloklar bo'sh)"], [], {});
  const total = blocks.reduce((a, b) => a + words(b.voice).length, 0);
  const hookW = words(p.hookText || blocks[0].voice).length;
  if (hookW > 14) fails.push(`Hook ${hookW} so'z (≤14 bo'lishi kerak)`);
  const [w1, w2] = LENGTHS[length];
  if (total < w1 - 8 || total > w2 + 5) fails.push(`Ovoz ${total} so'z (${length}: ${w1}–${w2} kerak; ovoz tezlashtirilmaydi — matnni qisqartiring)`);
  else if (total < w1 || total > w2) warns.push(`Ovoz ${total} so'z — chegaraga yaqin (${length}: ${w1}–${w2})`);
  const all = blocks.map((b) => b.voice).join(" ");
  if ((p.address || "siz") === "siz" && SEN.test(all.replace(TAG, ""))) fails.push("Auditoriyaga 'sen' deyilgan — brend murojaati 'siz'");
  const last = blocks[blocks.length - 1].voice;
  const sale = p.funnel === "sale";
  if (!SHARE.test(last) && !(sale && DM.test(last))) fails.push("Oxirgi blokda aniq odamga ulashish chaqirig'i yo'q ('… ga yuboring')");
  if (!SAVE_FOLLOW.test(last) && !(sale && DM.test(last))) warns.push("Oxirgi blokda saqlash yoki obuna chaqirig'i yo'q");
  const nofact = blocks.map((b, i) => ({ i: i + 1, w: words(b.voice) })).filter(({ w }) => !w.some((x) => /\d/.test(x) || NUM_WORDS.includes(norm(x)))).map(({ i }) => i);
  if (nofact.length) warns.push(`Raqam/aniq fakt ko'rinmadi: blok ${nofact.join(", ")} — nom yoki raqamli fakt bormi, qo'lda tekshiring`);
  const longS = blocks.flatMap((b) => sentences(b.voice)).filter((s) => words(s).length > 12);
  if (longS.length) warns.push(`${longS.length} ta gap 12 so'zdan uzun (oddiy til): ${longS.slice(0, 2).map((s) => s.slice(0, 60)).join(" | ")}`);
  if (length !== "short" && blocks.length > 1 && !LOOP.test(blocks[0].voice + " " + blocks[1].voice)) warns.push("Ochiq halqa (3–7 s) ko'rinmadi: 'Oxirida aytaman: …' turidagi va'da bormi?");
  const hits = banHits(all, p.bans);
  if (hits.length) fails.push("Taqiqlangan ibora: " + hits.join(", "));
  if ((p.lang || "uz") === "uz" && CYR.test(all)) fails.push("O'zbek lotin matnida kirill harflari bor");
  return result("script", fails, warns, { blocks: blocks.length, words: total, hook_words: hookW, length });
}

/**
 * @param {{slides:{role?:string,headline?:string,body?:string}[], caption?:string, address?:string, bans?:string[], lang?:string}} p
 */
export function checkCarousel(p) {
  const fails = [], warns = [];
  const slides = p.slides || [];
  if (slides.length < 3 || slides.length > 10) fails.push(`${slides.length} slayd (3–10 bo'lishi kerak)`);
  else if (slides.length < 5) warns.push(`${slides.length} slayd — standart 5–8`);
  const cover = slides[0] || {};
  const coverW = words(cover.headline).length;
  if (coverW > 8) warns.push(`1-slayd sarlavhasi ${coverW} so'z (hook ≤8 so'z)`);
  const lastS = slides[slides.length - 1] || {};
  const lastT = `${lastS.headline || ""} ${lastS.body || ""}`;
  if (!SHARE.test(lastT) && !SAVE_FOLLOW.test(lastT) && !DM.test(lastT)) fails.push("Oxirgi slaydda CTA yo'q (saqlang / yuboring / yozing)");
  const heavy = slides.map((s, i) => ({ i: i + 1, w: words(`${s.headline || ""} ${s.body || ""}`).length })).filter((x) => x.w > 35).map((x) => x.i);
  if (heavy.length) warns.push(`Slayd ${heavy.join(", ")}: 35 so'zdan ko'p`);
  const all = slides.map((s) => `${s.headline || ""} ${s.body || ""}`).join(" ") + " " + (p.caption || "");
  if ((p.address || "siz") === "siz" && SEN.test(all)) fails.push("Auditoriyaga 'sen' deyilgan — brend murojaati 'siz'");
  const hits = banHits(all, p.bans);
  if (hits.length) fails.push("Taqiqlangan ibora: " + hits.join(", "));
  if ((p.lang || "uz") === "uz" && CYR.test(all)) fails.push("O'zbek lotin matnida kirill harflari bor");
  if (p.caption !== undefined) {
    if (!p.caption.trim()) fails.push("Caption bo'sh");
    else if (!/\?|izoh|saqla|yubor|yozing/i.test(p.caption)) warns.push("Caption'da CTA (savol / saqlang / yuboring) ko'rinmadi");
  }
  return result("carousel", fails, warns, { slides: slides.length, cover_words: coverW });
}

function result(kind, fails, warns, metrics) {
  return { kind, verdict: fails.length ? "fix" : "pass", fails, warns, metrics };
}

// ---- CLI ----
const isMain = typeof process !== "undefined" && process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop());
if (isMain) {
  const a = process.argv.slice(2);
  const opt = (k) => (a.includes(k) ? a[a.indexOf(k) + 1] : undefined);
  const dnk = opt("--dnk") ? fs.readFileSync(opt("--dnk"), "utf8") : "";
  const data = JSON.parse(fs.readFileSync(a[1], "utf8"));
  const common = { bans: parseDnkBans(dnk), address: parseDnkAddress(dnk) };
  const r = a[0] === "script"
    ? checkScript({ ...common, blocks: data.scenes ? fromReelsWriter(data) : data.blocks, length: opt("--len"), hookText: data.hook?.spoken })
    : checkCarousel({ ...common, slides: data.slides, caption: opt("--caption") ? fs.readFileSync(opt("--caption"), "utf8") : undefined });
  console.log(JSON.stringify(r, null, 1));
  process.exit(r.verdict === "pass" ? 0 : 1);
}
