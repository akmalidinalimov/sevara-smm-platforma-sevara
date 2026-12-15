// Modul B: xilma-xillik, takror, hook tekshiruvi, to'ldirish qarori (sof funksiyalar)
import { acceptBatch, batchIssues, checkHooks, cleanIdea, diversity, findRepeat, refillDecision, rubricCaps, tasteOf, markRecommended, type IdeaLite } from "../src/lib/factory/bank.ts";
let p = 0, t = 0; const ok = (n: string, c: boolean) => { t++; if (c) p++; console.log(`${c ? "PASS" : "FAIL"} | ${n}`); };

const R = [
  { key: "story", name: "Hikoya", share: 30, offer: false, desc: "" },
  { key: "results", name: "Natija", share: 25, offer: false, desc: "" },
  { key: "learn", name: "O'rganish", share: 15, offer: false, desc: "" },
  { key: "life", name: "Kundalik", share: 15, offer: false, desc: "" },
  { key: "offer", name: "Taklif", share: 15, offer: true, desc: "" },
];
const H = (x = "") => ["A", "B", "C", "D", "E"].map((k) => ({ key: k, type: "", text: `${x} hook ${k} matni` }));
const P = [{ t: "0–3", text: "a" }, { t: "3–15", text: "b" }];
const idea = (topic: string, o: Record<string, unknown> = {}) => ({ topic, rubric: "story", format: "carousel", funnel: "attention", cta_type: "save", about: "Yetarlicha uzun tavsif matni bu yerda yozilgan.", plan: P, hooks: H(topic), ...o });
const W1 = ["Kitob", "Sport", "Bozor", "Maktab", "Bayram", "Sayohat", "Telefon", "Mehmon", "Qishki", "Yozgi"];
const W2 = ["odatlari", "tuzoqlari", "savollari", "hikoyalari", "xatolari", "qoidalari", "darslari", "sirlari", "vaqtlari", "natijalari"];
const W = (k: number) => `${W1[k % 10]} ${W2[(k * 3 + 1) % 10]}`;
const ctx = { rubrics: R, series: [{ id: 1, name: "Ona kundaligi", rubric: "life", format: "reels", active: true }], target: 50, n: 10 };

// hooklar
ok("5 hook to'g'ri", checkHooks(H()).issues.length === 0);
ok("hook yo'q (4 ta)", checkHooks(H().slice(0, 4)).issues.some((x) => x.includes("E yo'q")));
ok("hook 15 so'z rad", checkHooks([...H().slice(0, 4), { key: "E", type: "", text: "bir ikki uch to'rt besh olti yetti sakkiz to'qqiz o'n o'n bir o'n ikki o'n uch" }]).issues.some((x) => x.includes("so'z")));
ok("hook bir xil matn rad", checkHooks(H().map((h) => ({ ...h, text: "bir xil" }))).issues.some((x) => x.includes("bir xil")));
ok("hook kalitlari tartiblanadi", checkHooks(H().reverse()).hooks.map((h) => h.key).join("") === "ABCDE");

// g'oya tozalash
ok("to'g'ri g'oya", !!cleanIdea(idea("Ona va vaqt"), ctx).idea);
ok("rubrika noto'g'ri — rad", !!cleanIdea(idea("Ona va vaqt", { rubric: "xyz" }), ctx).reason);
ok("reels uzunliksiz — rad", !!cleanIdea(idea("Ona va vaqt", { format: "reels" }), ctx).reason);
ok("seriya formati majburlanadi + rubrika", (() => { const c = cleanIdea(idea("Ona va vaqt", { series: "Ona kundaligi", format: "post", rubric: "", length: "short" }), ctx).idea; return c?.format === "reels" && c.rubric === "life"; })());
ok("taklif rubrikasi → sotuv", cleanIdea(idea("Yangi to'plam", { rubric: "offer" }), ctx).idea?.funnel === "sale");
ok("reja yo'q — rad", !!cleanIdea(idea("Ona va vaqt", { plan: [] }), ctx).reason);

// takror
ok("aynan takror", findRepeat("Ona va vaqt rejasi", ["ona va vaqt rejasi!"]) !== null);
ok("o'xshash takror (qo'shimcha)", findRepeat("Onalar vaqt rejasi", ["Ona vaqt rejalari"]) !== null);
ok("so'z boshi o'xshash, ma'no boshqa — takror emas", findRepeat("Kitob odatlari", ["Kitob savollari"]) === null);
ok("har xil mavzu — takror emas", findRepeat("Kechki kitob odatlari", ["Ertalabki sport rejasi"]) === null);
ok("apostrof farqi — takror", findRepeat("Bolalar to‘g‘ri ovqati", ["Bolalar to'g'ri ovqati"]) !== null);

// partiya
const ex: IdeaLite[] = [{ topic: "Ertalabki sport rejasi", rubric: "story", seriesId: null, format: "reels", funnel: "attention", status: "bank" }];
const b1 = acceptBatch(ex, [idea("Ertalabki sport rejasi"), idea("Kechki kitob odatlari", { rubric: "results" }), idea("Kechki kitob odatlari", { rubric: "learn" })], ctx);
ok("bankdagi va partiyadagi takror rad", b1.accepted.length === 1 && b1.rejected.length === 2);
const many = Array.from({ length: 8 }, (_, k) => idea(W(k), { rubric: "story" }));
const b2 = acceptBatch([], many, ctx);
ok("bitta javobda bitta rubrika ≤40%", b2.accepted.length === 4);
const caps = rubricCaps(R, 50);
ok("rubrika chegarasi ulushga mos (story 18, learn 9)", caps.story === 18 && caps.learn === 9);
const full: IdeaLite[] = Array.from({ length: 9 }, (_, k) => ({ topic: `Eski${k} narsa${k}`, rubric: "learn", seriesId: null, format: "post", funnel: "trust", status: "bank" }));
ok("to'lgan rubrika rad", acceptBatch(full, [idea("Yangi o'rganish darsi", { rubric: "learn" })], ctx).rejected[0]?.reason.includes("to'lgan"));
ok("rad etilganlar chegaraga kirmaydi", acceptBatch(full.map((x) => ({ ...x, status: "rejected" })), [idea("Yangi o'rganish darsi", { rubric: "learn" })], ctx).accepted.length === 1);
const sales = Array.from({ length: 6 }, (_, k) => idea(W(k), { rubric: ["offer", "story", "results"][k % 3], funnel: "sale" }));
const b3 = acceptBatch([], sales, { ...ctx, n: 6 });
ok("sotuv ≤25%", b3.accepted.filter((x) => x.funnel === "sale").length <= 2);
const longs = Array.from({ length: 6 }, (_, k) => idea(W(k), { rubric: ["story", "results", "learn"][k % 3], format: "reels", length: "long" }));
ok("uzun reels ≤35%", acceptBatch([], longs, { ...ctx, n: 6 }).accepted.length === 3);
const ser = acceptBatch([], Array.from({ length: 5 }, (_, k) => idea(W(k), { rubric: "life", format: "reels", length: "short" })), { ...ctx, n: 5, seriesId: 1 });
ok("seriya rejimi: hammasi seriyaga, rubrika limiti yo'q", ser.accepted.length === 5 && ser.accepted.every((x) => x.seriesId === 1));
ok("verify: kam qabul → muammo", batchIssues(b1, { ...ctx, n: 3 }).length > 0);
const mixed = acceptBatch([], Array.from({ length: 8 }, (_, k) => idea(W(k), { rubric: ["story", "results", "learn", "life"][k % 4], funnel: ["attention", "trust"][k % 2], format: ["reels", "carousel"][k % 2], length: "short" })), { ...ctx, n: 8 });
ok("verify: xilma-xil partiya → muammo yo'q", batchIssues(mixed, { ...ctx, n: 8 }).length === 0);
const mono = acceptBatch([], Array.from({ length: 8 }, (_, k) => idea(W(k), { rubric: ["story", "results"][k % 2] })), { ...ctx, n: 8 });
ok("verify: rubrikalar kam → muammo", batchIssues(mono, { ...ctx, n: 8 }).some((x) => x.includes("rubrics")));

// xilma-xillik hisoboti
const d = diversity(Array.from({ length: 20 }, (_, k) => ({ topic: `x${k}`, rubric: k < 19 ? "story" : "learn", seriesId: null, format: "reels", funnel: "attention", status: "bank" })), R, 50);
ok("ko'p rubrika ogohlantirishi", d.warnings.some((w) => w.includes("Hikoya") && w.includes("ko'payib")));
ok("bitta format ogohlantirishi", d.warnings.some((w) => w.includes("bitta format")));

// did
const tb = tasteOf([{ topic: "Yoqqan", about: "a", format: "reels", star: true, taste: null, status: "bank", source: "agent" }, { topic: "Yomon", about: "b", format: "post", star: false, taste: "disliked", status: "bank", source: "agent" }]);
ok("did: yoqqan va yoqmagan ajraladi", tb.liked.length === 1 && tb.liked[0].includes("Yoqqan") && JSON.stringify(tb.disliked) === '["Yomon"]');
ok("seriya nomi bo'yicha (A kontrakti)", cleanIdea(idea("Ona va vaqt", { series: "ona KUNDALIGI", rubric: "", format: "reels", length: "short" }), ctx).idea?.seriesId === 1);
ok("tavsiya qilingan hook belgilanadi", markRecommended(H(), "C — eng kuchli").filter((h) => h.recommended).map((h) => h.key).join("") === "C");

// to'ldirish qarori
const now = Date.now();
ok("to'la bank — yo'q", !refillDecision(50, 50, null).go);
ok("kam — ha, 15 tadan", (() => { const r = refillDecision(10, 50, null); return r.go && r.n === 15; })());
ok("ish ketyapti — yo'q", !refillDecision(10, 50, { status: "running", at: now, accepted: null }).go);
ok("xatodan keyin 30 daqiqa — yo'q", !refillDecision(10, 50, { status: "failed", at: now - 10 * 60e3, accepted: null }, now).go);
ok("xatodan 40 daqiqa o'tdi — ha", refillDecision(10, 50, { status: "failed", at: now - 40 * 60e3, accepted: null }, now).go);
ok("0 qabul — 1 soat kutish", !refillDecision(10, 50, { status: "succeeded", at: now - 5 * 60e3, accepted: 0 }, now).go);
ok("oz yetishmaydi — n = need+2", refillDecision(48, 50, null).n === 4);
console.log(`${p}/${t}`);
