// v2.7-port P2 — Kontent oqimi: sof qoidalar (hook baho, sifat darvozasi, autotime, zaxira, kechki avtopilot, xato-qo'riqchi, sifat balli, natija kartasi, retention)
import {
  applyGate, autotime, bufferDays, captionText, cardDue, diagnose, draftStep, fillNeed, first3, gateDone, GATE_PASS, hookRuleScore, mergeHookScores, mmss, nightDay, nightShouldRun,
  normCaptions, normGate, postScore, qualityScore, resultCard, retention, retentionBrief, rule3, scriptHash, shouldAutoRetry, timeline, videoProblems, weeklySummary, type Posted, type Script,
} from "../src/lib/kontent/rules.ts";
let p = 0, t = 0; const ok = (n: string, c: boolean, x: unknown = "") => { t++; if (c) p++; console.log(`${c ? "PASS" : "FAIL"} | ${n}${c ? "" : " | " + JSON.stringify(x)}`); };

// ── 1. Hook baho ──
const hooks = [{ key: "A", text: "Salom hammaga bugun gaplashamiz" }, { key: "B", text: "90% ayollar shu xatoni qiladi — siz ham?" }, { key: "C", text: "Bu juda uzun hook bo'lib hech qanday aniq va'da bermaydi va tomoshabin uni tinglab o'tirmaydi chunki zerikarli" }];
const rB = hookRuleScore(hooks[1]), rC = hookRuleScore(hooks[2]);
ok("qoida: raqam+siz+savol hook kuchli", rB.score > hookRuleScore(hooks[0]).score && rB.score > rC.score, [rB, rC]);
ok("qoida: ball 25–95 oralig'ida", [rB, rC].every((x) => x.score >= 25 && x.score <= 95));
const ai = mergeHookScores(hooks, { scores: [{ key: "A", score: 40, why: "x" }, { key: "B", score: 120, why: "y" }, { key: "Z", score: 99 }] });
ok("AI: noma'lum kalit tashlanadi, ball 100 ga qisiladi, eng kuchli B", ai.by === "ai" && ai.best === "B" && ai.scores.find((x) => x.key === "B")?.score === 100 && !ai.scores.some((x) => x.key === "Z"), ai);
const weak = mergeHookScores(hooks, { scores: [{ key: "A", score: 80 }] });
ok("AI javobi yetarli emas → qoida", weak.by === "qoida" && weak.scores.length === 3 && weak.best === "B", weak);

// ── 2. Caption ──
const cs = normCaptions([{ text: " Bir ", hashtags: ["reels", "#a"], first_comment: "?", cta: "SAQLANG" }, { text: "Ikki", hashtags: [] }, { text: "Uch" }, { text: "To'rt" }]);
ok("3 variant, yorliqlar, # qo'shiladi", cs.length === 3 && cs[0].label === "Qisqa va zarbali" && cs[2].label === "Savol bilan" && cs[0].hashtags[0] === "#reels" && cs[0].text === "Bir", cs);
ok("caption matni + hashtaglar", captionText(cs[0]).includes("Bir") && captionText(cs[0]).includes("#reels"));

// ── 3. Sifat darvozasi ──
const sc: Script = { hook: { spoken: "Salom ZAIF3S bugun gaplashamiz", on_screen: "" }, scenes: [{ voiceover: "Bu FAKTXATO haqida gap.", start_s: 3, end_s: 10 }, { voiceover: "Yaqiningizga yuboring.", start_s: 10, end_s: 15 }], duration_s: 15 };
ok("first3 ~3 s (≤8 so'z)", first3(sc).split(" ").length <= 8 && first3(sc).startsWith("Salom"), first3(sc));
ok("rule3: salomlashuv bilan boshlash jazolanadi", rule3("Salom hammaga bugun").score < rule3("90% ayollar shu xatoni qiladi?").score);
const g = normGate(sc, { score: 55, why: "zaif", new_first: "90% ayollar shu xatoni qiladi — siz ham?", new_score: 82, claims: [{ block: 1, text: "FAKTXATO", verdict: "xato", source: "s", fix: "to'g'ri fakt" }, { block: 2, text: "x", verdict: "ok" }] });
ok(`darvoza: ${GATE_PASS} dan past → yangi ochilish olinadi`, g.score === 55 && g.by === "ai" && g.new_first.startsWith("90%") && g.new_score === 82, g);
const gPass = normGate(sc, { score: 84, new_first: "boshqa ochilish uch soz", claims: [] });
ok("darvoza: o'tsa yangi ochilish qo'llanmaydi", gPass.new_first === "", gPass);
const a = applyGate(sc, g);
ok("applyGate: hook almashdi + fakt tuzatildi", a.script.hook?.spoken === g.new_first && a.script.scenes?.[0].voiceover === "Bu to'g'ri fakt haqida gap." && a.applied.length === 2 && a.claims[0].applied === true, a);
ok("applyGate: asl ssenariy o'zgarmaydi", sc.hook?.spoken?.includes("ZAIF3S") === true);
ok("gateDone: bir versiyaga bitta tekshiruv (xesh)", gateDone({ hash: scriptHash(sc) }, sc) && !gateDone({ hash: scriptHash(sc) }, a.script) && !gateDone(null, sc));
ok("normGate AI'siz → qoida", normGate(sc, null).by === "qoida");

// ── 4. Avto joylash vaqti ──
const at = (d: string, h: number) => new Date(Date.parse(`${d}T00:00:00Z`) + (h - 5) * 3600e3);
const mk = (d: string, h: number, v: number): Posted => ({ at: at(d, h), views: v, reach: 0, saves: 0, shares: 0, format: "reels" });
const fb = { reel: "19:30", carousel: "12:30" };
ok("≥6 reel bo'lmasa — auditoriya odati", autotime([mk("2026-12-01", 9, 900)], fb, "2026-12-14").source === "auditoriya" && autotime([mk("2026-12-01", 9, 900)], fb, "2026-12-14").reel === "19:30");
const rows = [mk("2026-12-01", 9, 500), mk("2026-12-02", 9, 600), mk("2026-12-03", 20, 3000), mk("2026-12-04", 20, 2500), mk("2026-12-05", 14, 900), mk("2026-12-06", 14, 1000), mk("2026-12-07", 14, 1100)];
const bt = autotime(rows, fb, "2026-12-14");
ok("natijadan: eng yaxshi soat 20 → 20:30", bt.source === "natija" && bt.reel === "20:30" && bt.hour === 20 && bt.n === 7, bt);
ok("karusel vaqti o'zgarmaydi", bt.carousel === "12:30");
ok("postScore: saqlash/ulashish og'irligi", postScore({ views: 100, reach: 0, saves: 1, shares: 1 }) === 100 * (1 + 24 / 100) && postScore({ views: 0, reach: 0, saves: 0, shares: 0 }) === null);

// ── 5. Zaxira navbat ──
const today = "2026-12-14";
ok("zaxira: 3 ketma-ket kun", bufferDays([{ plannedDate: "2026-12-14" }, { plannedDate: "2026-12-15" }, { plannedDate: "2026-12-16" }], today) === 3);
ok("zaxira: bo'sh kun uzadi", bufferDays([{ plannedDate: "2026-12-14" }, { plannedDate: "2026-12-16" }], today) === 1);
ok("zaxira: sanasiz tayyor reel bo'sh kunni to'ldiradi", bufferDays([{ plannedDate: "2026-12-14" }, { plannedDate: null }, { plannedDate: "2026-12-16" }], today) === 3);
ok("zaxira: o'tgan sana hisoblanmaydi", bufferDays([{ plannedDate: "2026-12-10" }], today) === 0);
ok("to'ldirish soni 0–3", fillNeed(0) === 3 && fillNeed(2) === 1 && fillNeed(5) === 0);

// ── 6. Kechki avtopilot ──
const base = { on: true, scheduler: true, hour: 2, done: 0, bufferDays: 0, inProgress: 0, running: false };
ok("avtopilot: 00–06 da, yoqilgan bo'lsa ishlaydi", nightShouldRun(base));
ok("avtopilot: standart o'chiq / FACTORY_SCHEDULER=0", !nightShouldRun({ ...base, on: false }) && !nightShouldRun({ ...base, scheduler: false }));
ok("avtopilot: 06:00 dan keyin yo'q", !nightShouldRun({ ...base, hour: 6 }) && !nightShouldRun({ ...base, hour: 23 }));
ok("avtopilot: kechasiga ≤3", nightShouldRun({ ...base, done: 2 }) && !nightShouldRun({ ...base, done: 3 }));
ok("avtopilot: oldingisi ishlayotganda kutadi, zaxira to'la bo'lsa yo'q", !nightShouldRun({ ...base, running: true }) && !nightShouldRun({ ...base, bufferDays: 3, inProgress: 2 }));
ok("tun sanasi: 03:00 Toshkent = kechagi kun", nightDay(new Date("2026-12-14T22:00:00Z")) === "2026-12-14" && nightDay(new Date("2026-12-13T19:30:00Z")) === "2026-12-13");

// ── 7. Xato-qo'riqchi ──
ok("tashxis: limit — vaqtinchalik", diagnose("Claude usage limit reached").transient && diagnose("429 Too Many").cause.includes("limit"));
ok("tashxis: disk to'lgan — doimiy", !diagnose("ENOSPC: no space left").transient && diagnose("ENOSPC").cause.includes("joy"));
ok("tashxis: noma'lum", diagnose("qandaydir").cause === "Noma'lum xato");
const now = new Date("2026-12-14T10:00:00Z");
ok("avto qayta urinish: 1 marta, vaqtinchalik, kechikishdan keyin", shouldAutoRetry({ on: true, retried: 0, err: "timeout", failedAt: new Date(now.getTime() - 120e3), now })
  && !shouldAutoRetry({ on: true, retried: 1, err: "timeout", failedAt: new Date(now.getTime() - 120e3), now })
  && !shouldAutoRetry({ on: true, retried: 0, err: "timeout", failedAt: new Date(now.getTime() - 10e3), now })
  && !shouldAutoRetry({ on: false, retried: 0, err: "timeout", failedAt: new Date(now.getTime() - 120e3), now })
  && !shouldAutoRetry({ on: true, retried: 0, err: "ENOSPC", failedAt: new Date(now.getTime() - 120e3), now }));
ok("ffprobe: yarim fayl", videoProblems(null, { expectAudio: false })[0].includes("oqimi yo'q"));
ok("ffprobe: 9:16 va ovoz", videoProblems({ duration: 15, width: 1080, height: 1080, hasAudio: false }, { expectAudio: true }).length === 2 && videoProblems({ duration: 15, width: 1080, height: 1920, hasAudio: false }, { expectAudio: false }).length === 0);

// ── 8. Sifat balli ──
const q0 = qualityScore([], [], { audio: true });
ok("muammosiz — 100, tayyor", q0.total === 100 && q0.verdict === "tayyor", q0);
const q1 = qualityScore(["Hook 3 soniyadan uzun"], ["Statik joy 2.0 s (harakat yo'q)"], { audio: false });
ok("ovozsiz (motion) — Ovoz baholanmaydi, jami 100 ga keltiriladi", q1.parts.ovoz.score === null && q1.total < 100 && q1.total > 50 && q1.parts.hook.score === Math.round(25 * 0.5), q1);

// ── 9. Natija kartasi (48 soat) ──
ok("karta 48 soatdan keyin", cardDue(new Date(now.getTime() - 49 * 3600e3), now) && !cardDue(new Date(now.getTime() - 47 * 3600e3), now) && !cardDue(null, now));
const c1 = resultCard({ views: 5000, reach: 0, saves: 40, shares: 20 }, { medianViews: 2000, durationS: 20, avgWatch: 12 });
ok("karta: 2.5× median — ishladi", c1.verdict === "ishladi" && c1.ratio === 2.5 && c1.retention === 60 && !!c1.next, c1);
ok("karta: 0.5× — sust", resultCard({ views: 1000, reach: 0, saves: 0, shares: 0 }, { medianViews: 2000 }).verdict === "sust");

// ── 10. Retention xaritasi ──
const tl = timeline(sc, 15);
ok("vaqt chizig'i: hook 0 s dan, sahnalar ketma-ket", tl.length >= 3 && tl[0].t === 0 && tl.every((s, i) => i === 0 || s.t >= tl[i - 1].t), tl);
const r1 = retention(tl, { avgWatch: 2, duration: 15, dropS: 2 });
ok("2 s da ketish → hook zonasi", r1?.zone === "hook" && r1.pct === 13 && !!r1.drop, r1);
const r2 = retention(tl, { avgWatch: 13, duration: 15 });
ok("13 s → oxiri", r2?.zone === "oxiri");
ok("ssenariy yozuvchiga saboq (inglizcha)", retentionBrief([{ title: "a", r: r1! }]).length > 10);
ok("mm:ss", mmss(65) === "1:05" && mmss(2.5) === "0:02");

// ── 11. Haftalik xulosa va qoralamalar ──
const w = weeklySummary([{ id: 1, title: "a", views: 100, date: "2026-12-12", posted: true }, { id: 2, title: "b", views: 900, date: "2026-12-13", posted: true }, { id: 3, title: "c", views: 0, date: "2026-12-16", posted: false }, { id: 4, title: "d", views: 50, date: "2026-11-01", posted: true }], today);
ok("hafta: 2 joylandi, eng yaxshisi b, 1 reja", w.posted === 2 && w.total === 1000 && w.best?.id === 2 && w.worst?.id === 1 && w.planned.length === 1, w);
ok("qoralama bosqichi", draftStep({ status: "draft", chainState: "awaiting_script", openNotes: 0 })?.includes("Ssenariy") === true && draftStep({ status: "approved", chainState: "done", openNotes: 0 }) === null && draftStep({ status: "approved", chainState: "done", openNotes: 2 })?.includes("izoh") === true);

console.log(`${p}/${t} o'tdi`);
