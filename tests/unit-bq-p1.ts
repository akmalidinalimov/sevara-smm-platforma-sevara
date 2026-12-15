// v2.7-port P1 (G'oyalar va Reja) — sof mantiq: tablar, mavsum, ⚡ kuch, 3/3/1, 10 mavzu reyting, seriya N/M, o'chirish sababi, ssenariy, manba, savolnoma
import {
  itabOf, tabFromParam, seasonGuess, seasonNow, power, roundHalfEven, nextLength331, rankTopics, seriesParts, cleanReason, REASONS, manualEdit, parseScripts, scriptBrief, wordsOf,
  checkSource, cleanAnswers, answeredCount, passportText, normHandle, STEPS, ALL_FIELDS, N_TOPICS, N_DAYS, type IdeaScript,
} from "../src/lib/goyalar.ts";
let p = 0, t = 0; const ok = (n: string, c: boolean, x = "") => { t++; if (c) p++; console.log(`${c ? "PASS" : "FAIL"} | ${n}${c ? "" : " | " + x}`); };

// tablar (manba itabOf)
ok("rad → O'chirilgan", itabOf({ status: "rejected", star: true, scripts: 2 }) === "rad");
ok("done → Tayyor", itabOf({ status: "done", star: false, scripts: 0 }) === "made");
ok("★ → Tanlanganlar", itabOf({ status: "bank", star: true, scripts: 0 }) === "sel");
ok("ishlab chiqarishda → Tanlanganlar", itabOf({ status: "production", star: false, scripts: 0 }) === "sel");
ok("ssenariy bor → Ssenariyli", itabOf({ status: "bank", star: false, scripts: 1 }) === "scr");
ok("oddiy → Yangi", itabOf({ status: "bank", star: false, scripts: 0 }) === "new");
ok("eski ?f=hook → Yangi, ?f=rej → O'chirilgan, series", tabFromParam("hook") === "new" && tabFromParam("rej") === "rad" && tabFromParam("series") === "series" && tabFromParam(undefined) === "new");

// mavsum
ok("qish so'zi", seasonGuess("Qishda uyda biznes") === "qish");
ok("yangi yil ustun", seasonGuess("Yangi yil archa va qor") === "yangi_yil");
ok("so'z ichida emas (qorin ≠ qor)", seasonGuess("qorin og'rig'i") === "");
ok("dekabr: qish + yangi yil", JSON.stringify(seasonNow(12)) === JSON.stringify(["qish", "yangi_yil"]));
ok("iyul: yoz", JSON.stringify(seasonNow(7)) === JSON.stringify(["yoz"]));

// ⚡ kuch (manba chain.power)
const base = { rubric: null, format: "reels", length: "short", funnel: "trust", season: "", star: false, signal: "" };
ok("roundHalfEven 2.5→2, 3.5→4", roundHalfEven(2.5) === 2 && roundHalfEven(3.5) === 4);
ok("boshlang'ich 2.5 → 2", power(base, new Set(), {}, []).power === 2);
ok("issiq rubrika +1 → 4 (3.5)", power({ ...base, rubric: "story" }, new Set(["story"]), {}, []).power === 4);
const pw = power({ ...base, rubric: "story", star: true, season: "qish" }, new Set(["story"]), { format: [{ key: "reels", x: 1.5 }] }, ["qish"]);
ok("hammasi qo'shilib 5 dan oshmaydi", pw.power === 5 && pw.why.length === 3, JSON.stringify(pw));
ok("sust format −0.5 → 1 dan kam emas", power(base, new Set(), { format: [{ key: "reels", x: 0.5 }], length: [{ key: "short", x: 0.5 }], funnel: [{ key: "trust", x: 0.5 }] }, []).power === 1);
ok("faqat dalil → «tahlil dalili bor»", power({ ...base, signal: "x" }, new Set(), {}, []).why[0] === "tahlil dalili bor");

// 3/3/1
const seq: string[] = []; for (let i = 0; i < 14; i++) seq.push(nextLength331(seq));
const w7 = seq.slice(0, 7);
ok("7 tada 3 qisqa / 3 o'rta / 1 uzun", w7.filter((x) => x === "short").length === 3 && w7.filter((x) => x === "medium").length === 3 && w7.filter((x) => x === "long").length === 1, w7.join(","));
ok("ketma-ket ikki uzun yo'q", !seq.some((x, i) => x === "long" && seq[i - 1] === "long"), seq.join(","));
ok("prefer kvotada — hurmat", nextLength331(["short"], "long") === "long");
ok("uzun kvotasi to'lgan — prefer o'tkaziladi", nextLength331(["long", "short"], "long") !== "long");

// 10 mavzu reyting
const its = Array.from({ length: 10 }, (_, k) => ({ id: k + 1, power: [3, 5, 2, 4, 4, 1, 3, 5, 2, 3][k], why: k % 2, signal: k === 3 ? "x" : "" }));
const rk = rankTopics(its);
ok("N_TOPICS 10, N_DAYS 7", N_TOPICS === 10 && N_DAYS === 7);
ok("1-o'rin eng kuchli ⚡", rk.rank.get(2) === 1 || rk.rank.get(8) === 1);
ok("7 kun + 3 zaxira", rk.days.length === 7 && rk.spare.length === 3);
ok("zaxirada eng zaif", rk.spare.includes(6), JSON.stringify(rk.spare));
ok("teng ⚡ da sabab ko'pi oldinda", rk.rank.get(4)! < rk.rank.get(5)!);

// seriya N/M
const sp = seriesParts([{ id: 5, seriesId: 1, status: "bank" }, { id: 2, seriesId: 1, status: "done" }, { id: 9, seriesId: 1, status: "rejected" }, { id: 7, seriesId: 1, status: "production" }, { id: 3, seriesId: null, status: "bank" }]);
ok("seriya 1/3 2/3 3/3 (yaratilish tartibida)", sp.get(2)?.part === 1 && sp.get(5)?.part === 2 && sp.get(7)?.part === 3 && sp.get(7)?.total === 3);
ok("rad etilgan va seriyasiz hisobga kirmaydi", !sp.has(9) && !sp.has(3));

// o'chirish sababi
ok("sabab: chiplar + o'z so'zi", cleanReason(["Zerikarli", "begona"], "  juda   uzun ") === "Zerikarli; juda uzun");
ok("5 ta tayyor sabab", REASONS.length === 5);

// ssenariy
const sc: IdeaScript[] = [{ v: 1, approach: "A", angle: "", blocks: [{ t: "0–3 s", name: "Hook", voice: "bir ikki", screen: "" }, { t: "3–9 s", name: "Asos", voice: "uch to'rt besh", screen: "kadr" }], facts: [], words: 5, manual: false, note: "", at: "" }];
const ed = manualEdit(sc, ["yangi matn bu", ""], "2026-12-14")!;
ok("qo'lda tahrir: yangi versiya v2, «Qo‘lda tahrir»", ed.length === 2 && ed[1].v === 2 && ed[1].approach === "Qo‘lda tahrir" && ed[1].manual);
ok("bo'sh blok eski matnda qoladi, so'z soni qayta hisoblanadi", ed[1].blocks[1].voice === "uch to'rt besh" && ed[1].words === 6 && wordsOf(ed[1].blocks) === 6);
ok("ssenariy yo'q — tahrir yo'q", manualEdit([], ["x"], "") === null);
ok("parseScripts buzuq JSON → []", parseScripts("{x").length === 0);
ok("ishlab chiqarishga ssenariy matni", /v2/.test(scriptBrief(JSON.stringify(ed))) && scriptBrief("[]") === "");

// g'oya manbasi
ok("Meniki izohsiz — xato", checkSource("mine", "", []) !== null);
ok("Raqobatchi akkauntsiz — xato", checkSource("rival", "", []) === "Avval kuzatuv akkaunti qo'shing");
ok("Birlashtirish to'g'ri", checkSource("mix", "izoh", ["a"]) === null);
ok("noto'g'ri rejim", checkSource("x", "", ["a"]) === "Noto'g'ri manba");

// savolnoma
ok("7 qadam, manba diktor ovozi yo'q", STEPS.length === 7 && !JSON.stringify(STEPS).includes("manba diktor"));
ok("majburiy: nom", cleanAnswers({ about: "x y" }).error === "Brend nomi — yozing");
ok("majburiy: nima haqida", cleanAnswers({ name: "Bahor" }).error === "Profil nima haqida? — yozing");
const ca = cleanAnswers({ name: " Bahor kafesi ", about: "Oilaviy kafe", hack: "x", tone: "Samimiy, Premium" });
ok("noma'lum kalit tashlanadi", !!ca.answers && !("hack" in ca.answers) && ca.answers.name === "Bahor kafesi");
ok("javoblar soni", answeredCount(ca.answers!) === 3 && ALL_FIELDS.length === 27);
ok("pasport matni", passportText(ca.answers!).includes("Ohang: Samimiy, Premium"));
ok("handle: @ va havola", normHandle("@Bahor.Kafe") === "bahor.kafe" && normHandle("https://instagram.com/bahor_kafe/") === "bahor_kafe" && normHandle("yo'q") === "");
ok("uzun javob rad", !!cleanAnswers({ name: "Bahor", about: "x".repeat(1600) }).error);

console.log(`\n${p}/${t} o'tdi`);
