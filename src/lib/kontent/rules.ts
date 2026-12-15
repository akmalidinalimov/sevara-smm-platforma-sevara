/**
 * v2.7-port P2 — Kontent oqimi: sof qoidalar (DB yo'q, unit sinov: tests/unit-bq-p2.ts).
 * Manba: manba app/flowd.py (hook baho, autotime, sifat balli, natija kartasi) va app/growth.py
 * (#2+5 sifat darvozasi, #3 retention, #6 kechki avtopilot, #7 xato-qo'riqchi, #8 zaxira, #12 seriya).
 */

export const GATE_PASS = 70;
export const BUFFER_DAYS = 3;
export const NIGHT_MAX = 3;
/** ovoz tezligi ~2,4 so'z/soniya (manba WPS) */
export const WPS = 2.4;

const TAG = /\[[^\]]{1,40}\]/g;
export const wordsOf = (s: string | null | undefined) => (s || "").replace(TAG, " ").split(/\s+/).filter(Boolean);
export const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const CONTRAST = /(^|[^\p{L}])(lekin|aslida|hech|yo[‘'’`]q|bitta|sir|xato|tuzoq|nega|mif|hech kim|to[‘'’`]xtang|bosmang)(?![\p{L}])/iu;
const SIZ = /(^|[^\p{L}])siz\p{L}*/iu;

// ───────────── 1. Hook baho (AI bo'lmasa — qoida) ─────────────
export type HookIn = { key: string; text: string; screen?: string };
export type HookScore = { key: string; score: number; why: string };
export type HookScores = { scores: HookScore[]; best: string; by: "ai" | "qoida"; at: string };

/** manba _hook_rule_score: so'z soni, raqam, «siz», savol, qarama-qarshilik */
export function hookRuleScore(h: HookIn): HookScore {
  const t = (h.text || "").trim();
  const w = wordsOf(t).length;
  let sc = 50;
  const why: string[] = [];
  if (w >= 3 && w <= 14) sc += 14;
  else if (w > 18) { sc -= 12; why.push("uzun"); }
  if (/\d/.test(t)) { sc += 9; why.push("aniq raqam"); }
  if (SIZ.test(t)) { sc += 8; why.push("«siz» bilan"); }
  if (t.includes("?")) { sc += 6; why.push("savol"); }
  if (CONTRAST.test(t)) { sc += 8; why.push("qarama-qarshilik"); }
  if (h.screen) sc += 4;
  return { key: h.key, score: clamp(sc, 25, 95), why: why.slice(0, 3).join(", ") || "oddiy hook" };
}

/** AI javobini tekshiradi: kalitlar mos, ball 0–100; kamida max(2, n-1) ta bo'lsa — AI, aks holda qoida. */
export function mergeHookScores(hooks: HookIn[], ai: { scores?: { key?: unknown; score?: unknown; why?: unknown }[] } | null, at = new Date().toISOString()): HookScores {
  const keys = new Set(hooks.map((h) => h.key));
  const sc: HookScore[] = (ai?.scores ?? [])
    .filter((x) => keys.has(String(x.key)) && Number.isFinite(Number(x.score)))
    .map((x) => ({ key: String(x.key), score: clamp(Math.round(Number(x.score)), 0, 100), why: String(x.why ?? "").slice(0, 90) }));
  const uniq = sc.filter((x, i) => sc.findIndex((y) => y.key === x.key) === i);
  const ok = uniq.length >= Math.max(2, hooks.length - 1);
  const res = ok ? uniq : hooks.map(hookRuleScore);
  const best = res.slice().sort((a, b) => b.score - a.score)[0]?.key ?? hooks[0]?.key ?? "A";
  return { scores: res, best, by: ok ? "ai" : "qoida", at };
}

// ───────────── 2. Caption variantlari ─────────────
export const CAPTION_LABELS = ["Qisqa va zarbali", "Hikoya ohangida", "Savol bilan"] as const;
export type Caption = { id: string; label: string; text: string; hashtags: string[]; first_comment: string; cta: string };
export function normCaptions(raw: unknown): Caption[] {
  const list = Array.isArray(raw) ? raw : [];
  return list.slice(0, 3).map((c: Record<string, unknown>, k) => ({
    id: `c${k + 1}`, label: CAPTION_LABELS[k],
    text: String(c?.text ?? "").trim().slice(0, 1200),
    hashtags: (Array.isArray(c?.hashtags) ? c.hashtags : []).map((h: unknown) => String(h).trim()).filter(Boolean).map((h: string) => (h.startsWith("#") ? h : `#${h}`)).slice(0, 10),
    first_comment: String(c?.first_comment ?? "").slice(0, 200),
    cta: String(c?.cta ?? "").slice(0, 20).toUpperCase(),
  })).filter((c) => c.text);
}
export const captionText = (c: Pick<Caption, "text" | "hashtags"> | null) => (c ? `${c.text.trim()}\n\n${c.hashtags.join(" ")}`.trim() : "");

// ───────────── 3. Sifat darvozasi: 3 soniya testi + fakt-tekshiruv ─────────────
export type Scene = { n?: number; start_s?: number; end_s?: number; voiceover?: string; on_screen_text?: string };
export type Script = { hook?: { spoken?: string; on_screen?: string; visual?: string }; scenes?: Scene[]; cta?: string; duration_s?: number; [k: string]: unknown };
export type Claim = { block: number; text: string; verdict: "ok" | "shubhali" | "xato"; source: string; fix: string; applied?: boolean };
export type Gate = { hash: string; versionId?: number; first3: string; score: number; why: string; by: "ai" | "qoida"; claims: Claim[]; new_first: string; new_score?: number; applied: string[]; at: string; err?: string; running?: boolean; runId?: number };

/** Ovoz matni (hook + sahnalar) — darvoza xeshi shundan */
export function voiceText(sc: Script | null | undefined) {
  if (!sc) return "";
  return [sc.hook?.spoken ?? "", ...(sc.scenes ?? []).map((s) => s.voiceover ?? "")].join(" ").replace(/\s+/g, " ").trim();
}
/** Barqaror qisqa xesh (FNV-1a) — ssenariy o'zgarsa darvoza qayta ishlaydi */
export function scriptHash(sc: Script | null | undefined) {
  const t = voiceText(sc);
  if (!t) return "";
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, "0");
}
/** Birinchi ~3 soniyada eshitiladigan so'zlar */
export function first3(sc: Script | null | undefined) {
  const t = [sc?.hook?.spoken ?? "", sc?.scenes?.[0]?.voiceover ?? ""].join(" ");
  return wordsOf(t).slice(0, Math.floor(3 * WPS) + 1).join(" ");
}
/** Tokensiz baho (manba rule3) */
export function rule3(text: string, screen = ""): { score: number; why: string[] } {
  const t = (text || "").trim();
  const w = wordsOf(t);
  let sc = 48;
  const why: string[] = [];
  const firstSentence = wordsOf(t.split(/[.!?…]/)[0] ?? "");
  if (firstSentence.length >= 2 && firstSentence.length <= 9) sc += 12;
  else if (firstSentence.length > 12) { sc -= 14; why.push("birinchi gap uzun"); }
  if (/\d/.test(t)) { sc += 9; why.push("aniq raqam"); }
  if (t.includes("?")) { sc += 7; why.push("savol"); }
  if (SIZ.test(t)) { sc += 6; why.push("«siz»"); }
  if (CONTRAST.test(t)) { sc += 10; why.push("qarama-qarshilik"); }
  if (/^(salom|assalomu|bugun|bu videoda|keling)/i.test(t)) { sc -= 18; why.push("salomlashuv bilan boshlanadi"); }
  if (screen) sc += 4;
  if (w.length < 3) sc -= 10;
  return { score: clamp(sc, 20, 92), why: why.slice(0, 3) };
}

/** Claude javobini darvoza natijasiga aylantiradi (manba _gate_sync qoidalari) */
export function normGate(sc: Script, out: Record<string, unknown> | null, at = new Date().toISOString()): Gate {
  const f3 = first3(sc);
  const r = rule3(f3, sc.hook?.on_screen ?? "");
  const g: Gate = { hash: scriptHash(sc), first3: f3, score: r.score, why: r.why.join(", ") || "oddiy ochilish", by: "qoida", claims: [], new_first: "", applied: [], at };
  if (!out || !Number.isFinite(Number(out.score))) return g;
  g.score = clamp(Math.round(Number(out.score)), 0, 100);
  g.why = String(out.why ?? "").slice(0, 120);
  g.by = "ai";
  const nf = String(out.new_first ?? "").trim();
  if (g.score < GATE_PASS && wordsOf(nf).length >= 3) {
    g.new_first = nf.slice(0, 600);
    const ns = Number(out.new_score);
    g.new_score = Number.isFinite(ns) ? clamp(Math.round(ns), 0, 100) : Math.max(GATE_PASS, rule3(nf).score);
  }
  g.claims = (Array.isArray(out.claims) ? out.claims : []).slice(0, 8).map((c: Record<string, unknown>) => {
    const v = String(c?.verdict ?? "ok").toLowerCase();
    return {
      block: Number.isInteger(Number(c?.block)) ? Number(c.block) : 0,
      text: String(c?.text ?? "").slice(0, 240),
      verdict: (["ok", "shubhali", "xato"].includes(v) ? v : "shubhali") as Claim["verdict"],
      source: /^https?:\/\//.test(String(c?.source ?? "")) ? String(c.source).slice(0, 300) : "",
      fix: String(c?.fix ?? "").slice(0, 400),
    };
  });
  return g;
}

/**
 * Darvoza tuzatishlarini ssenariyga qo'llaydi (yangi versiya bo'ladi — eski versiya "Versiyalar"da qoladi).
 * 3 s ochilishi: hook.spoken almashtiriladi. Fakt: xato/shubhali + fix bo'lsa, matn topilgan joyda almashtiriladi.
 */
export function applyGate(sc: Script, g: Gate): { script: Script; applied: string[]; claims: Claim[] } {
  const s: Script = JSON.parse(JSON.stringify(sc));
  const applied: string[] = [];
  if (g.new_first && s.hook) { s.hook.spoken = g.new_first; applied.push("3 s ochilishi"); }
  let n = 0;
  const claims = g.claims.map((c) => {
    if (c.verdict === "ok" || !c.fix || !c.text) return c;
    if (s.hook?.spoken?.includes(c.text)) { s.hook.spoken = s.hook.spoken.replace(c.text, c.fix); n++; return { ...c, applied: true }; }
    const sceneHit = (s.scenes ?? []).find((x) => (x.voiceover ?? "").includes(c.text));
    if (sceneHit) { sceneHit.voiceover = sceneHit.voiceover!.replace(c.text, c.fix); n++; return { ...c, applied: true }; }
    return c;
  });
  if (n) applied.push(`${n} fakt tuzatildi`);
  return { script: s, applied, claims };
}

/** Darvoza kerakmi: joriy ssenariy xeshi darvozadan o'tganidan farq qilsa */
export const gateDone = (g: Pick<Gate, "hash"> | null | undefined, sc: Script | null | undefined) => !!g && !!g.hash && g.hash === scriptHash(sc);

// ───────────── 4. Avto joylash vaqti (o'z natijalaridan) ─────────────
export type Posted = { at: Date; views: number; reach: number; saves: number; shares: number; format: string };
/** manba results._score: ko'rish + saqlash/ulashish og'irligi */
export function postScore(x: Pick<Posted, "views" | "reach" | "saves" | "shares">) {
  const v = x.views || x.reach;
  if (!v) return null;
  return v * (1 + (8 * ((x.saves || 0) + 2 * (x.shares || 0))) / v);
}
const median = (a: number[]) => { const s = a.slice().sort((x, y) => x - y); const m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0; };
export { median };
export const WD = ["du", "se", "ch", "pa", "ju", "sh", "ya"];
export type BestTimes = { reel: string; carousel: string; source: "natija" | "auditoriya"; n: number; best_days?: string[]; hour?: number; updated: string };

/**
 * ≥6 joylangan reel va ≥3 xil soat bo'lsa — soat bo'yicha median ball eng yuqori soat (kamida 2 ta reel bo'lgan soatlar).
 * Aks holda null (auditoriya odati — mavjud pickTime ishlaydi).
 */
export function autotime(rows: Posted[], fallback: { reel: string; carousel: string }, today: string): BestTimes {
  const reels = rows.filter((r) => r.format === "reels");
  const byh = new Map<number, number[]>(), byd = new Map<number, number[]>();
  for (const r of reels) {
    const sc = postScore(r);
    if (sc == null) continue;
    const t = new Date(r.at.getTime() + 5 * 3600e3); // Toshkent
    const h = t.getUTCHours(), d = (t.getUTCDay() + 6) % 7;
    byh.set(h, [...(byh.get(h) ?? []), sc]);
    byd.set(d, [...(byd.get(d) ?? []), sc]);
  }
  const n = [...byh.values()].reduce((a, v) => a + v.length, 0);
  const out: BestTimes = { ...fallback, source: "auditoriya", n, updated: today };
  if (n >= 6 && byh.size >= 3) {
    const med = [...byh].filter(([, v]) => v.length >= 2).map(([h, v]) => [h, median(v)] as const);
    if (med.length) {
      const [h] = med.sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
      out.reel = [12, 13, 19, 20, 21].includes(h) ? `${String(h).padStart(2, "0")}:30` : `${String(h).padStart(2, "0")}:00`;
      out.hour = h;
      out.source = "natija";
      const days = [...byd].filter(([, v]) => v.length >= 2).map(([d, v]) => [d, median(v)] as const).sort((a, b) => b[1] - a[1]);
      if (days.length) out.best_days = days.slice(0, 3).map(([d]) => WD[d]);
    }
  }
  return out;
}

// ───────────── 5. Zaxira navbat ─────────────
export type Ready = { plannedDate: string | null };
/** Bugundan boshlab ketma-ket nechta kun tayyor reel bilan yopilgan (sanasizlar bo'sh kunni to'ldiradi). */
export function bufferDays(ready: Ready[], today: string, every = 1, horizon = 30) {
  const days = new Set(ready.map((r) => r.plannedDate).filter((d): d is string => !!d && d >= today));
  let loose = ready.filter((r) => !r.plannedDate).length;
  let covered = 0;
  let d = today;
  for (let i = 0; i < horizon; i++) {
    if (days.has(d)) covered += every;
    else if (loose > 0) { loose--; covered += every; }
    else break;
    d = new Date(Date.parse(d + "T00:00:00Z") + every * 864e5).toISOString().slice(0, 10);
  }
  return covered;
}
export const fillNeed = (days: number, target = BUFFER_DAYS) => Math.max(0, Math.min(3, target - days));

// ───────────── 6. Kechki avtopilot ─────────────
export type NightState = { day: string; done: number[]; errors: { id: number; err: string }[]; reported: boolean };
/** Tun sanasi: 00–08 = kechagi sana (manba) */
export function nightDay(now: Date) {
  return new Date(now.getTime() + 5 * 3600e3 - 8 * 3600e3).toISOString().slice(0, 10);
}
/** Hozir g'oya olinsinmi: 00:00–06:00, kechasiga ≤3, zaxira yetarli bo'lmasa, oldingisi tugagan bo'lsa */
export function nightShouldRun(o: { on: boolean; scheduler: boolean; hour: number; done: number; bufferDays: number; inProgress: number; running: boolean }) {
  if (!o.on || !o.scheduler) return false;
  if (o.hour < 0 || o.hour >= 6) return false;
  if (o.done >= NIGHT_MAX) return false;
  if (o.bufferDays + o.inProgress >= BUFFER_DAYS + 2) return false;
  return !o.running;
}

// ───────────── 7. Xato-qo'riqchi ─────────────
export type Diag = { cause: string; fix: string; transient: boolean; delayS: number };
const DIAG: [RegExp, string, string, boolean, number][] = [
  [/limit|usage limit|rate.?limit|429|overloaded/i, "Claude obuna limiti yoki yuklama", "Limit tiklanishini kuting — taxminan 1 soatdan keyin qayta urining.", true, 3600],
  [/timeout|timed out|vaqt tugadi|javob bermadi|ECONNRESET|socket hang up|temporar/i, "Vaqtinchalik uzilish", "Bir daqiqadan keyin qayta urinib ko'ring.", true, 60],
  [/ENOENT.*claude|claude.*(topilmadi|not found)|credentials|oauth|not logged|login/i, "Claude ulanmagan", "Sozlamalar → Claude holatini tekshiring (kompyuterda Claude Code'ga kiring).", false, 0],
  [/ENOSPC|no space|joy yetmaydi/i, "Kompyuterda joy tugagan", "Eski video va fayllarni o'chirib joy bo'shating.", false, 0],
  [/Video render|chrome|chromium|playwright|browser/i, "Video render ishlamadi (brauzer)", "Qayta urinib ko'ring; takrorlansa Sozlamalarda Chrome yo'lini tekshiring.", false, 0],
  [/ffmpeg|ffprobe|moov atom|invalid data|codec|Video o'qilmadi|video oqimi/i, "Video fayl buzilgan yoki formati mos emas", "Manba videoni qayta yuklang (MP4, H.264) — fayl yarim yuklangan bo'lishi mumkin.", false, 0],
  [/json|sxema|schema|parse|structured/i, "Claude javobi noto'g'ri formatda", "Qayta urinish odatda yordam beradi.", true, 60],
  [/topilmadi|not found|no such file/i, "Kerakli fayl topilmadi", "Fayl o'chirilgan bo'lishi mumkin — qayta yuklang va qayta urining.", false, 0],
];
export function diagnose(err: string | null | undefined): Diag {
  const e = String(err ?? "");
  for (const [re, cause, fix, transient, delayS] of DIAG) if (re.test(e)) return { cause, fix, transient, delayS };
  return { cause: "Noma'lum xato", fix: "«Qayta urinish» tugmasini bosing; takrorlansa yordamchiga yozing.", transient: false, delayS: 0 };
}
/** Avto qayta urinish vaqti keldimi (1 marta, vaqtinchalik xato, oxirgi 6 soat ichida) */
export function shouldAutoRetry(o: { on: boolean; retried: number; err: string | null; failedAt: Date; now: Date }) {
  if (!o.on || o.retried > 0) return false;
  const d = diagnose(o.err);
  const age = (o.now.getTime() - o.failedAt.getTime()) / 1000;
  return d.transient && age >= d.delayS && age <= 6 * 3600;
}

/** ffprobe natijasi → muammolar (manba video_qa) */
export function videoProblems(p: { duration: number; width: number; height: number; hasAudio: boolean } | null, o: { expectAudio: boolean; scriptDur?: number | null }) {
  const out: string[] = [];
  if (!p || p.duration < 1 || !p.width) return ["video oqimi yo'q yoki fayl yarim yozilgan"];
  if (o.expectAudio && !p.hasAudio) out.push("ovoz yo'q");
  if (o.scriptDur && Math.abs(o.scriptDur - p.duration) > 3) out.push(`davomiylik mos emas (${p.duration.toFixed(1)} s, ssenariyda ${o.scriptDur} s)`);
  if (p.height && Math.abs(p.width / p.height - 9 / 16) > 0.03) out.push(`format 9:16 emas (${p.width}×${p.height})`);
  return out;
}

// ───────────── 8. Sifat balli /100 ─────────────
export const PARTS: [string, string, number][] = [["hook", "Hook", 25], ["ritm", "Ritm va motion", 20], ["ovoz", "Ovoz", 20], ["matn", "Matn", 15], ["texnik", "Texnika", 20]];
export function partOf(msg: string) {
  const m = msg.toLowerCase();
  if (m.includes("hook")) return "hook";
  if (/statik|harakat|motion/.test(m)) return "ritm";
  if (/lufs|peak|audio|ovoz/.test(m)) return "ovoz";
  if (/matn|safe|caption|kinoya|gap|so'z|sen'|ibora|kirill|chaqiruv|fakt/.test(m)) return "matn";
  return "texnik";
}
export type Quality = { total: number; parts: Record<string, { name: string; score: number | null; max: number; issues: string[] }>; tips: string[]; verdict: "tayyor" | "yaxshi" | "tuzatish kerak"; fails: number; warns: number; at: string };
/** fails: har biri qismning 50%, warns: 18% (manba); ovoz kutilmasa (motion) — qism baholanmaydi, jami 100 ga keltiriladi */
export function qualityScore(fails: string[], warns: string[], o: { audio: boolean; at?: string }): Quality {
  const parts: Quality["parts"] = {};
  let sum = 0, max = 0;
  for (const [k, name, mx] of PARTS) {
    const f = fails.filter((x) => partOf(x) === k), w = warns.filter((x) => partOf(x) === k);
    if (k === "ovoz" && !o.audio) { parts[k] = { name, score: null, max: mx, issues: ["Motion video ovozsiz — ovoz baholanmadi"] }; continue; }
    const val = Math.max(0, Math.round(mx - f.length * mx * 0.5 - w.length * mx * 0.18));
    parts[k] = { name, score: val, max: mx, issues: [...f, ...w].slice(0, 3) };
    sum += val; max += mx;
  }
  const total = max ? Math.round((sum / max) * 100) : 0;
  const tips = Object.values(parts).filter((p) => p.score !== null).flatMap((p) => p.issues).slice(0, 5);
  return { total, parts, tips, verdict: total >= 85 && !fails.length ? "tayyor" : fails.length ? "tuzatish kerak" : "yaxshi", fails: fails.length, warns: warns.length, at: o.at ?? new Date().toISOString() };
}

// ───────────── 9. Natija kartasi (48 soat) ─────────────
export type Card = { verdict: "ishladi" | "o'rtacha" | "sust"; ratio: number | null; views: number; retention: number | null; spv: number | null; good: string[]; bad: string[]; next: string };
export function resultCard(x: { views: number; reach: number; saves: number; shares: number }, o: { medianViews: number; durationS?: number | null; avgWatch?: number | null }): Card {
  const v = x.views || x.reach || 0;
  const ratio = o.medianViews ? v / o.medianViews : null;
  const ret = o.avgWatch && o.durationS ? Math.round((Math.min(o.avgWatch, o.durationS) / o.durationS) * 100) : null;
  const spv = v ? Math.round((((x.saves || 0) + (x.shares || 0)) / v) * 10000) / 10 : null;
  const verdict: Card["verdict"] = ratio != null && ratio >= 1.25 ? "ishladi" : ratio != null && ratio < 0.7 ? "sust" : "o'rtacha";
  const good: string[] = [], bad: string[] = [];
  if (ret != null) { if (ret >= 55) good.push(`oxirigacha ko'rish ${ret}%`); else if (ret < 35) bad.push(`oxirigacha ko'rish ${ret}%`); }
  if (spv != null) { if (spv >= 25) good.push(`1000 ko'rishga ${spv} saqlash+ulashish`); else if (spv < 8) bad.push(`1000 ko'rishga ${spv} saqlash+ulashish`); }
  const next = verdict === "ishladi" ? `Shu formulani saqlang: ${good[0] ?? "shu mavzu va uslub"} — o'xshash g'oyalar keyingi haftaga ustuvor.`
    : verdict === "sust" ? `Qaytarmang: ${bad[0] ?? "hook yoki mavzu zaif"}. Keyingi g'oyada hookni 3 soniyada aniqroq qiling.`
    : "O'rtacha: hook va ulashish chaqirig'ini kuchaytirib sinab ko'ring.";
  return { verdict, ratio: ratio != null ? Math.round(ratio * 100) / 100 : null, views: v, retention: ret, spv, good: good.slice(0, 3), bad: bad.slice(0, 3), next };
}
/** 48 soat o'tdimi */
export const cardDue = (publishedAt: Date | null, now: Date) => !!publishedAt && now.getTime() - publishedAt.getTime() >= 48 * 3600e3;

// ───────────── 10. Retention xaritasi ─────────────
export type Sent = { t: number; e: number; text: string };
/** Sahnalar vaqtidan jumla vaqt chizig'i (sahna ichida so'z soniga proporsional) */
export function timeline(sc: Script | null | undefined, duration?: number | null): Sent[] {
  const out: Sent[] = [];
  const scenes = (sc?.scenes ?? []).filter((s) => wordsOf(s.voiceover).length);
  const hook = sc?.hook?.spoken ?? "";
  const firstStart = Number(scenes[0]?.start_s ?? 0);
  if (wordsOf(hook).length) {
    const end = firstStart > 0 ? firstStart : Math.min(3, wordsOf(hook).length / WPS);
    out.push({ t: 0, e: round1(end), text: hook.trim() });
  }
  for (const s of scenes) {
    const st = Number(s.start_s ?? out[out.length - 1]?.e ?? 0), en = Number(s.end_s ?? st + wordsOf(s.voiceover).length / WPS);
    const parts = (s.voiceover ?? "").split(/(?<=[.!?…])\s+/).map((x) => x.trim()).filter(Boolean);
    const total = parts.reduce((a, p) => a + wordsOf(p).length, 0) || 1;
    let t = st;
    for (const p of parts) { const d = ((en - st) * wordsOf(p).length) / total; out.push({ t: round1(t), e: round1(t + d), text: p }); t += d; }
  }
  if (!scenes.length && duration && out.length === 1) out[0].e = duration;
  return out;
}
const round1 = (x: number) => Math.round(x * 10) / 10;
export type Retention = { avgWatch: number; duration: number; pct: number; zone: "hook" | "boshi" | "o'rtasi" | "oxiri"; tip: string; drop: Sent | null; dropAt: number };
const TIPS = {
  hook: "Tomoshabin 3 soniyada ketmoqda — ochilish (hook) zaif: birinchi gapni qisqartiring, raqam yoki ziddiyat bilan oching.",
  boshi: "Hookdan keyin tushmoqda — 2-gapda va'da qilingan javobga tez o'ting, kirishni qisqartiring.",
  "o'rtasi": "O'rtada zerikish — shu joyda yangi fakt/kinoya yoki vizual o'zgarish qo'shing.",
  oxiri: "Ko'pchilik oxirigacha ko'ryapti — formula ishlayapti, oxirgi chaqiriqni kuchaytiring.",
} as const;
export function retention(sents: Sent[], o: { avgWatch: number; duration: number; dropS?: number | null }): Retention | null {
  if (!o.avgWatch || !o.duration) return null;
  const at = o.dropS ?? o.avgWatch;
  const pct = Math.round((Math.min(o.avgWatch, o.duration) / o.duration) * 100);
  const drop = sents.find((s) => s.t <= at && at < s.e + 0.01) ?? (sents.length ? sents[sents.length - 1] : null);
  const zone: Retention["zone"] = at < 3.5 ? "hook" : at < o.duration * 0.35 ? "boshi" : at < o.duration * 0.7 ? "o'rtasi" : "oxiri";
  return { avgWatch: o.avgWatch, duration: o.duration, pct, zone, tip: TIPS[zone], drop, dropAt: at };
}
/** Ssenaristga dars (inglizcha prompt konteksti, misollar o'zbekcha) */
export function retentionBrief(rows: { title: string; r: Retention }[]) {
  if (!rows.length) return "";
  const zones = new Map<string, number>();
  for (const x of rows) zones.set(x.r.zone, (zones.get(x.r.zone) ?? 0) + 1);
  const main = [...zones].sort((a, b) => b[1] - a[1])[0][0];
  const avg = Math.round(rows.reduce((a, x) => a + x.r.pct, 0) / rows.length);
  const lines = rows.slice().sort((a, b) => a.r.pct - b.r.pct).slice(0, 4).filter((x) => x.r.drop)
    .map((x) => `- «${x.title.slice(0, 60)}»: viewers leave at ${x.r.dropAt}s («${x.r.drop!.text.slice(0, 60)}») — ${x.r.tip}`);
  return [`RETENTION MAP (${rows.length} reels, avg ${avg}% watched; most drop-offs in: ${main}):`, ...lines].join("\n");
}

// ───────────── 11. Seriya davomi ─────────────
export function seriesBrief(s: { name: string; part: number; total: number; prev?: string | null } | null) {
  if (!s) return "";
  const end = s.part < s.total
    ? "At the END add an open loop: promise in one sentence what the next part reveals and ask to follow."
    : "This is the LAST part: wrap the series up and invite viewers to watch the earlier parts on the profile.";
  return `SERIES: «${s.name}» part ${s.part}/${s.total}. Say/show «${s.part}/${s.total}» in the opening. `
    + (s.prev ? `Previous part: «${s.prev}» — recall it in one sentence, do not repeat it. ` : "") + end;
}

// ───────────── 12. Haftalik xulosa ─────────────
export type WeekRow = { id: number; title: string; views: number; date: string; posted: boolean };
export function weeklySummary(rows: WeekRow[], today: string) {
  const add = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
  const weekAgo = add(today, -7), nextEnd = add(today, 7);
  const posted = rows.filter((r) => r.posted && r.date > weekAgo && r.date <= today).sort((a, b) => b.views - a.views);
  const planned = rows.filter((r) => !r.posted && r.date > today && r.date <= nextEnd).sort((a, b) => a.date.localeCompare(b.date));
  const total = posted.reduce((a, r) => a + r.views, 0);
  const best = posted[0] ?? null;
  const worst = posted.length > 1 && posted[posted.length - 1].views && posted[posted.length - 1].id !== best?.id ? posted[posted.length - 1] : null;
  return { posted: posted.length, total, best, worst, planned: planned.slice(0, 7) };
}

// ───────────── 13. Qoralamalar ("Davom ettiring") ─────────────
export type DraftIn = { id: number; title: string; status: string; chainState: string; openNotes: number; t: number };
export function draftStep(d: Pick<DraftIn, "status" | "chainState" | "openNotes">): string | null {
  if (d.chainState === "awaiting_script") return "Ssenariy tayyor — tasdiqlang";
  if (d.chainState === "failed") return "Xato — qayta urining";
  if (d.chainState === "running") return "Tayyorlanmoqda";
  if (d.status === "changes_requested") return "Qayta ishlash kerak";
  if (d.openNotes > 0 && d.status !== "published") return "Kadr izohlari kutmoqda";
  if (d.status === "draft") return "Qoralama";
  return null;
}
