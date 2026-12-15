// Modul C (ishlab chiqarish) — sof qoidalar: uzunlik aralashmasi, xilma-xillik, hook, ssenariy tekshiruvi, QA hukmi, haftalik tanlov
import { dnkAddress, dnkBans, chooseHook, chooseWeek, dayOf, decide, fixKind, FUNNEL_PURPOSE, nextLength, pickDiverse, qaBad, readCritic, scriptChecks, words, type WeekRow } from "../src/lib/factory/ishlab.ts";
let p = 0, t = 0; const ok = (n: string, c: boolean, x = "") => { t++; if (c) p++; console.log(`${c ? "PASS" : "FAIL"} | ${n}${c ? "" : " | " + x}`); };

// uzunlik 3/2/2, ketma-ket ikki long yo'q
const seq: string[] = []; for (let i = 0; i < 14; i++) seq.push(nextLength(seq));
const w7 = seq.slice(0, 7);
ok("7 tada 3 qisqa / 2 o'rta / 2 uzun", w7.filter((x) => x === "short").length === 3 && w7.filter((x) => x === "medium").length === 2 && w7.filter((x) => x === "long").length === 2, w7.join(","));
ok("ketma-ket ikki long yo'q", !seq.some((x, i) => x === "long" && seq[i - 1] === "long"), seq.join(","));
ok("prefer hurmat qilinadi", nextLength(["short"], "long") === "long");
ok("prefer long, oldingisi long — boshqasi", nextLength(["short", "long"], "long") !== "long");
ok("kvota to'lgan prefer o'tkaziladi", nextLength(["short", "short", "short"], "short") !== "short");

// xilma-xillik
const items = ["a", "a", "a", "b", "b", "c", "d"].map((k, i) => ({ k, i }));
const pk = pickDiverse(items, 5, (x) => x.k).map((x) => x.k);
ok("ketma-ket bir xil seriya yo'q", !pk.some((x, i) => x === pk[i - 1]), pk.join(""));
ok("4 xil seriya aylanib chiqadi", new Set(pk.slice(0, 4)).size === 4, pk.join(""));

// hook
const hj = JSON.stringify([{ key: "A", text: "Mif: ..." }, { key: "B", text: "90% ayollar" }, { key: "C", text: "" }]);
ok("tanlangan hook B", chooseHook(hj, "B").text === "90% ayollar");
ok("yo'q kalit — birinchisi", chooseHook(hj, "Z").key === "A");
ok("bo'sh matnli hook tashlanadi", chooseHook(hj, "C").key === "A");
ok("hook yo'q — zaxira matn", chooseHook("[]", null, "Mavzu").text === "Mavzu");
ok("funnel → purpose", FUNNEL_PURPOSE.attention === "awareness" && FUNNEL_PURPOSE.trust === "engagement" && FUNNEL_PURPOSE.sale === "conversion");

// ssenariy tekshiruvi
const sc = (hook: string, voices: string[], cta = "") => ({ hook: { spoken: hook }, scenes: voices.map((v) => ({ voiceover: v })), cta });
const filler = (n: number) => Array.from({ length: n }, (_, i) => `so‘z${i}`).join(" ");
const good = sc("Siz ham shu xatoni qilasizmi?", [filler(15) + " 3 ta sabab.", filler(14), "Buni yaqiningizga yuboring."], "Yaqiningizga yuboring");
const r1 = scriptChecks(good, { length: "short", ctaType: "share", lang: "uz" });
ok("yaxshi qisqa ssenariy o'tadi", r1.fails.length === 0, r1.fails.join("; ") + ` (${r1.metrics.words})`);
ok("hook > 14 so'z — fail", scriptChecks(sc(filler(16), [filler(40), "yuboring"]), { length: "short", ctaType: "share" }).fails.some((f) => f.startsWith("Hook")));
ok("so'z soni uzunlikka mos emas — fail", scriptChecks(good, { length: "long", ctaType: "share" }).fails.some((f) => f.includes("so'z")));
ok("'sen' — fail", scriptChecks(sc("Sen bilasanmi?", [filler(40), "yuboring"]), { length: "short", ctaType: "share", lang: "uz" }).fails.some((f) => f.includes("siz")));
ok("ruscha kontentda 'sen' tekshirilmaydi", !scriptChecks(sc("Sen?", [filler(40), "отправьте"]), { length: "short", ctaType: "share", lang: "ru" }).fails.some((f) => f.includes("siz")));
ok("dm chaqiruvi yo'q — fail", scriptChecks(good, { length: "short", ctaType: "dm" }).fails.some((f) => f.includes("chaqiruv")));
ok("bo'sh ssenariy — fail", scriptChecks(null, { length: "short" }).fails.length === 1);
ok("tag so'z hisoblanmaydi", words("[pauza] salom do‘stlar").length === 2);

const dnk = "Murojaat: **siz**\nTaqiqlangan iboralar: `tez boyish`, `sehrli`";
ok("DNK taqiqlari o'qildi", dnkBans(dnk).join("|") === "tez boyish|sehrli" && dnkAddress(dnk) === "siz" && dnkBans("").length === 0);
ok("DNK taqiqlangan ibora — fail", scriptChecks(sc("Siz?", [filler(38) + " sehrli usul", "yuboring"]), { length: "short", ctaType: "share", bans: dnkBans(dnk) }).fails.some((f) => f.includes("sehrli")));
ok("daromad va'dasi — fail", scriptChecks(sc("Siz?", [filler(38) + " oyiga 5 mln so'm", "yuboring"]), { length: "short", ctaType: "share" }).fails.some((f) => f.includes("daromad")));
ok("lotinda kirill — fail", scriptChecks(sc("Siz?", [filler(38) + " привет", "yuboring"]), { length: "short", ctaType: "share", lang: "uz" }).fails.some((f) => f.includes("kirill")));

// QA hukmi va tuzatish turi
ok("fail — yomon", qaBad({ verdict: "fail", issues: [] }));
ok("major issue — yomon", qaBad({ verdict: "pass_with_notes", issues: [{ severity: "major" }] }));
ok("faqat minor — yaxshi", !qaBad({ verdict: "pass_with_notes", issues: [{ severity: "minor" }] }));
ok("caption muammosi → caption", fixKind("carousel", [{ severity: "major", check: "caption", location: "caption" }]) === "caption");
ok("vizual muammo karusel → slides", fixKind("carousel", [{ severity: "major", check: "design", location: "slide 3" }]) === "slides");
ok("reels → video", fixKind("reels", [{ severity: "critical", check: "frames", location: "0:04" }]) === "video");
ok("qaror: o'tdi", decide(true, 2) === "pass");
ok("qaror: 0 va 1 raundda tuzatish", decide(false, 0) === "fix" && decide(false, 1) === "fix");
ok("qaror: 2 raunddan keyin odamga", decide(false, 2) === "human");
ok("criticJson buzuq bo'lsa ham holat", readCritic("{oops").state === "writing" && readCritic(null).script.rounds === 0);

// haftalik tanlov
const row = (id: number, o: Partial<WeekRow> = {}): WeekRow => ({ id, topic: `g${id}`, format: "reels", length: null, seriesId: (id % 3) + 1, rubric: null, star: false, source: "agent", taste: null, signal: "", hooksJson: "[]", hookKey: null, ...o });
const bank = [...Array.from({ length: 12 }, (_, i) => row(i + 1)), row(50, { star: true, seriesId: 9 }), row(51, { taste: "disliked", star: true }), row(52, { source: "owner", seriesId: 8 })];
const wk = chooseWeek(bank, 7);
ok("7 ta tanlandi", wk.length === 7);
ok("★ birinchi", wk[0].id === 50);
ok("o'zi qo'shgani tanlandi", wk.some((x) => x.id === 52));
ok("yoqmagani tanlanmaydi", !wk.some((x) => x.id === 51));
const ser = wk.map((x) => bank.find((b) => b.id === x.id)!.seriesId);
ok("qo'shni kunlar bir seriyada emas", !ser.some((s, i) => s === ser[i - 1]), ser.join(","));
const L = wk.map((x) => x.length);
ok("haftada 3/2/2 uzunlik", L.filter((x) => x === "short").length === 3 && L.filter((x) => x === "long").length === 2, L.join(","));
ok("bank kam bo'lsa — borini oladi", chooseWeek(bank.slice(0, 3), 7).length === 3);
ok("kun sanasi", dayOf("2026-12-14", 6) === "2026-12-20");
console.log(`${p}/${t}`);
