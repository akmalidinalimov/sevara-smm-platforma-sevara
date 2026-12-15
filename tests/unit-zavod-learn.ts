// Modul D: natijadan o'rganish — ball, mediana, guruhlar, qoida takliflari, manba yorlig'i, trener tekshiruvi
import { score, median, lengthOf, learnFrom, proposalsFrom, parseSource, ruleSource, ruleTag, verifyTrainer, sigOf, type LearnRow } from "../src/lib/factory/learn.ts";
let p = 0, t = 0; const ok = (n: string, c: boolean) => { t++; if (c) p++; console.log(`${c ? "PASS" : "FAIL"} | ${n}`); };
const row = (o: Partial<LearnRow>): LearnRow => ({ itemId: 1, title: "x", format: "reels", length: null, hook: null, funnel: null, series: null, pillar: null, views: 0, reach: 0, likes: 0, comments: 0, saves: 0, shares: 0, dms: 0, follows: 0, publishedAt: null, ...o });

ok("ball: ko'rish yo'q → null", score(row({})) === null);
ok("ball: faqat ko'rish", score(row({ views: 1000 })) === 1000);
ok("ball: qamrov zaxira", score(row({ reach: 500 })) === 500);
ok("ball: saqlash/ulashish og'irligi", score(row({ views: 1000, saves: 10, shares: 5 })) === 1000 + 8 * (10 + 10));
ok("mediana toq", median([3, 1, 2]) === 2);
ok("mediana juft", median([1, 2, 3, 4]) === 2.5);
ok("mediana bo'sh", median([]) === 0);
ok("uzunlik 20 s → short", lengthOf(20) === "short");
ok("uzunlik 40 s → medium", lengthOf(40) === "medium");
ok("uzunlik 60 s → long", lengthOf(60) === "long");
ok("uzunlik yo'q → null", lengthOf(null) === null);
ok("learn: bo'sh → null", learnFrom([]) === null);

const rows = [
  row({ itemId: 1, title: "Top1", format: "carousel", hook: "B", views: 4000, saves: 100 }),
  row({ itemId: 2, title: "Top2", format: "carousel", hook: "B", views: 3000, saves: 80 }),
  row({ itemId: 3, title: "Mid", format: "reels", hook: "D", length: "short", views: 1500 }),
  row({ itemId: 4, title: "Low1", format: "reels", hook: "D", length: "long", views: 500 }),
  row({ itemId: 5, title: "Low2", format: "reels", hook: "D", length: "long", views: 400 }),
  row({ itemId: 6, title: "NoData", format: "post" }),
];
const st = learnFrom(rows)!;
ok("learn: metrikasiz kontent hisobga olinmaydi", st.n === 5);
ok("learn: mediana ball", st.median === 1500);
ok("learn: format guruhi tartiblangan (eng yaxshi tepada)", st.by.format[0].key === "carousel" && st.by.format.at(-1)!.key === "reels");
ok("learn: karusel x > 1.3", st.by.format[0].x >= 1.3);
ok("learn: hook guruhi", st.by.hook.map((g) => g.key).join() === "B,D");
ok("learn: top 3", st.top.map((x) => x.itemId).join() === "1,2,3");
ok("learn: sust (oxirgi) tartibda", st.bottom[0].itemId === 5);
ok("learn: post (bo'sh) guruhga kirmaydi", !st.by.format.some((g) => g.key === "post"));

const pr = proposalsFrom(st, "2026-12-11");
ok("taklif: karusel ko'proq (g'oya beruvchi)", pr.some((x) => x.key === "format:carousel:up" && x.agent === "cf-ideagen"));
ok("taklif: hook B tanqidchiga ham", pr.some((x) => x.key === "hook:B:critic-up" && x.agent === "cf-critic"));
ok("taklif: reels sust", pr.some((x) => x.key === "format:reels:down"));
ok("taklif: bitta guruhli o'lcham (uzunlikda 1 ta short) taklif bermaydi", !pr.some((x) => x.key.startsWith("length:short")));
ok("taklif: matn o'zbekcha va dalil bilan", pr.every((x) => x.text.length > 20 && /x/.test(x.why)));
ok("taklif: kam natija (<3) → yo'q", proposalsFrom(learnFrom(rows.slice(0, 2)), "2026-12-11").length === 0);
ok("taklif: null → yo'q", proposalsFrom(null, "2026-12-11").length === 0);

const src = ruleSource(7, "natija", "format:carousel:up", "2026-12-11");
ok("manba: brend yorlig'i", src.startsWith(ruleTag(7)) && !src.startsWith(ruleTag(77)));
const ps = parseSource(src);
ok("manba: o'qiladi", ps.brandId === 7 && ps.origin === "natija" && ps.key === "format:carousel:up" && ps.date === "2026-12-11");
ok("manba: eski/global qoida", parseSource("trainer 2026").brandId === null);

const good = { summary: "Karusellar yaxshi ishladi, saqlashlar ko'p.", repeat: ["a"], avoid: ["b"], items: [{ item_id: 1, verdict: "repeat", why: "x" }], rules: [{ agent: "cf-ideagen", text: "Ko'proq karusel bering", why: "2 ta" }], next_step: "n", confidence: "medium" };
ok("trener: to'g'ri javob o'tadi", verifyTrainer(good, [1, 2]).length === 0);
ok("trener: noma'lum item_id ushlanadi", verifyTrainer({ ...good, items: [{ item_id: 99, verdict: "repeat", why: "x" }] }, [1]).some((s) => s.includes("99")));
ok("trener: noma'lum agent ushlanadi", verifyTrainer({ ...good, rules: [{ agent: "hacker", text: "x".repeat(20), why: "" }] }, [1]).length === 1);
ok("trener: 6 tadan ko'p qoida", verifyTrainer({ ...good, rules: Array(7).fill(good.rules[0]) }, [1]).some((s) => s.includes("6")));
ok("trener: bo'sh xulosa", verifyTrainer({ ...good, summary: "" }, [1]).length === 1);
ok("imzo: yangilanishda o'zgaradi", sigOf([{ itemId: 1, updatedAt: new Date(1) }]) !== sigOf([{ itemId: 1, updatedAt: new Date(2) }]));
console.log(`${p}/${t}`);
