// v2.7-port P5 (Kuzatuv akkauntlari) — sof mantiq: handle, raqamlar ("12.5K", "1,2 mln"), matn/JSON, birlashtirish, hosilaviy ko'rsatkichlar, brief, o'z natijalarimiz
import {
  normHandle, parseNum, parsePaste, fromObject, cleanPost, mergePosts, median, derive, rivalBrief, reportStats, compareBars, nf, ownKpis, ownBrief, checkManual,
  type KzRaw, type KzPost,
} from "../src/lib/kuzatuv.ts";
let p = 0, t = 0; const ok = (n: string, c: boolean, x: unknown = "") => { t++; if (c) p++; console.log(`${c ? "PASS" : "FAIL"} | ${n}${c ? "" : " | " + JSON.stringify(x)}`); };

// handle (manba norm_handle)
ok("handle: @ va katta harf", normHandle("@Raqib.UZ") === "raqib.uz");
ok("handle: havola", normHandle("https://www.instagram.com/raqib.uz/?igsh=abc") === "raqib.uz");
ok("handle: havolasiz instagram.com/", normHandle("instagram.com/bahor_kafe") === "bahor_kafe");
ok("handle: reel havolasi — akkaunt emas", normHandle("https://www.instagram.com/reel/Cx12/") === "");
ok("handle: bo'sh joy / noto'g'ri belgi", normHandle("bahor kafe") === "" && normHandle("yo'q") === "" && normHandle("") === "");
ok("handle: 30 belgidan uzun", normHandle("a".repeat(31)) === "");
ok("handle: oxiridagi / va bo'sh joy", normHandle("  @mama.blog/  ") === "mama.blog");

// raqamlar
const cases: [string, number | null][] = [
  ["12.5K", 12500], ["12,5K", 12500], ["12.5k", 12500], ["1,2 mln", 1200000], ["1.2M", 1200000], ["3 ming", 3000], ["3,4 тыс.", 3400], ["2 млн", 2000000],
  ["1 234", 1234], ["12,345", 12345], ["1.234.567", 1234567], ["980", 980], ["48 200", 48200], ["1.5B", 1500000000], ["12,5", 12], ["abc", null], ["", null], ["-5", null],
];
for (const [s, v] of cases) ok(`parseNum "${s}" → ${v}`, parseNum(s) === v, parseNum(s));
ok("parseNum: son qiymat", parseNum(1234.6) === 1235 && parseNum(-1) === null);

// matn
const txt = `48.2K followers · 312 posts
https://www.instagram.com/reel/AAA/ 125K views 4.1K likes 210 comments — 3 ta xato
Ertalabki odat ▶ 64,000 ko'rish
Savol-javob 1,2 mln views`;
const pt = parsePaste(txt);
ok("matn: obunachi va post soni", pt.profile.followers === 48200 && pt.profile.postsTotal === 312, pt.profile);
ok("matn: 3 ta video", pt.posts.length === 3, pt.posts);
ok("matn: havola, ko'rish, like, izoh", pt.posts[0].url === "https://www.instagram.com/reel/AAA/" && pt.posts[0].views === 125000 && pt.posts[0].likes === 4100 && pt.posts[0].comments === 210, pt.posts[0]);
ok("matn: sarlavha raqamlardan tozalangan", pt.posts[0].title === "3 ta xato", pt.posts[0].title);
ok("matn: o'zbekcha «ko'rish»", pt.posts[1].views === 64000 && pt.posts[1].title === "Ertalabki odat", pt.posts[1]);
ok("matn: «1,2 mln views»", pt.posts[2].views === 1200000, pt.posts[2]);
ok("matn: bo'sh / raqamsiz", parsePaste("").posts.length === 0 && parsePaste("shunchaki gap").posts.length === 0);

// JSON (manba rival_import formati)
const js = parsePaste(JSON.stringify({ name: "Raqib", followers: "120K", posts_total: 540, lang: "uz", videos: [{ url: "https://instagram.com/reel/x", topic: "Lift qanday ishlaydi", views: "1.1M", likes: 30000 }, { title: "", views: null }] }));
ok("JSON: profil", js.profile.name === "Raqib" && js.profile.followers === 120000 && js.profile.postsTotal === 540 && js.profile.lang === "UZ", js.profile);
ok("JSON: bo'sh video tashlanadi, topic → title", js.posts.length === 1 && js.posts[0].title === "Lift qanday ishlaydi" && js.posts[0].views === 1100000, js.posts);
ok("JSON massiv = videolar", parsePaste(JSON.stringify([{ title: "A", views: 10 }, { title: "B", views: "2K" }])).posts.length === 2);
ok("JSON buzuq → matn sifatida", parsePaste("{ yo'q 5K views").posts.length === 1);
ok("Claude obyekti: posts_total null", fromObject({ name: "", followers: null, posts_total: null, videos: [] }).profile.followers === undefined);
ok("cleanPost: havola faqat http(s)", cleanPost({ url: "javascript:alert(1)", title: "x" })!.url === "");

// birlashtirish
const P = (o: Partial<KzPost>): KzPost => ({ url: "", title: "", views: null, likes: null, comments: null, date: "", format: "", why: "", ...o });
const mg = mergePosts([P({ url: "https://i.com/reel/a/", views: 100 }), P({ title: "Eski", views: 50 })], [P({ url: "https://i.com/reel/a?x=1", views: 300 }), P({ title: "Yangi", views: 200 })]);
ok("birlashtirish: bir xil havola takrorlanmaydi, yangisi ustun", mg.length === 3 && mg[0].views === 300, mg);
ok("birlashtirish: ko'p ko'rilgan tepada", mg.map((x) => x.views).join(",") === "300,200,50");
ok("birlashtirish: 20 tadan oshmaydi", mergePosts([], Array.from({ length: 30 }, (_, k) => P({ title: `v${k}`, views: k }))).length === 20);

// hosilaviy
ok("median toq/juft", median([5, 1, 3]) === 3 && median([1, 2, 3, 10]) === 3 && median([]) === null);
const raw = (o: Partial<KzRaw>): KzRaw => ({ handle: "a", name: "", followers: null, postsTotal: null, avgViews: null, lang: "", note: "", source: "", posts: [], analysis: null, scannedAt: null, ...o });
const d1 = derive(raw({ posts: [P({ title: "a", views: 100 }), P({ title: "b", views: 300 }), P({ title: "c", views: 200 })], scannedAt: "2026-12-10" }), "2026-12-14");
ok("derive: o'rtacha = median", d1.avg === 200);
ok("derive: x = ko'rish / median", d1.top!.x === 1.5 && d1.posts[2].x === 0.5, d1.posts.map((x) => x.x));
ok("derive: 4 kun — yangi, tayyor", d1.ageDays === 4 && !d1.stale && d1.status === "tayyor");
const d2 = derive(raw({ avgViews: 5000, posts: [P({ title: "a", views: 9000 })], scannedAt: "2026-11-01" }), "2026-12-14");
ok("derive: 3 tadan kam video — x yo'q", d2.top!.x === null);
ok("derive: 43 kun — eskirgan", d2.stale && d2.ageDays === 43);
const d3 = derive(raw({ avgViews: 7000 }), "2026-12-14");
ok("derive: video yo'q — qo'lda o'rtacha", d3.avg === 7000 && d3.top === null && d3.stale);
ok("derive: ma'lumot yo'q — kutilmoqda", derive(raw({}), "2026-12-14").status === "kutilmoqda");

// brief
const accs = [derive(raw({ handle: "raqib.uz", followers: 120000, lang: "UZ", note: "eng yaqin raqobatchi", posts: [P({ title: "Lift", views: 1100000, likes: 30000, format: "reels" })] }), "2026-12-14"),
  derive(raw({ handle: "bosh" }), "2026-12-14")];
const br = rivalBrief(accs);
ok("brief: handle, obunachi, o'rtacha", br.includes("@raqib.uz (UZ), 120 000 obunachi, o'rtacha 1 100 000 ko'rish — eng yaqin raqobatchi"), br);
ok("brief: video qatori", br.includes("• 1 100 000 ko'rish, 30 000 like: Lift [format: reels]"), br);
ok("brief: ma'lumotsiz akkaunt yo'q", !br.includes("@bosh"));
ok("brief: filtr va limit", rivalBrief(accs, ["bosh"]) === "" && rivalBrief(accs, null, 20).length === 20);
ok("brief: tahlil qo'shiladi", rivalBrief([{ ...accs[0], analysis: { summary: "Savol hook", formats: [], topics: [], structure: "", take: [], at: "" } }]).includes("TAHLIL: Savol hook"));

// hisobot statistikasi va taqqoslash
const st = reportStats([d1, ...accs]);
ok("stats: akkaunt/ma'lumotli/video", st.accounts === 3 && st.scanned === 2 && st.posts === 4, st);
ok("stats: eng ko'p ko'rish va top 5", st.bestViews === 1100000 && st.top[0].handle === "raqib.uz" && st.top.length === 4 && st.bestX === 1.5);
const bars = compareBars([d1, ...accs]);
ok("taqqoslash: eng kuchli 100%, ma'lumotsiz 0", bars[1].pct === 100 && bars[2].pct === 0 && bars[0].pct > 0 && bars[0].pct < 100, bars);
ok("nf: 12 500 → 12.5K, 1 200 000 → 1.2M, null → —", nf(12500) === "12.5K" && nf(1200000) === "1.2M" && nf(980) === "980" && nf(null) === "—" && nf(3000) === "3K");

// o'z natijalarimiz
const M = (reach: number, likes: number, saves: number) => ({ reach, views: reach * 2, likes, comments: 0, saves, shares: 0 });
const own = ownKpis([
  { format: "reels", plannedTime: "19:00", publishedAt: null, metric: M(1000, 50, 50) },
  { format: "reels", plannedTime: "19:30", publishedAt: null, metric: M(3000, 100, 50) },
  { format: "carousel", plannedTime: null, publishedAt: "2026-12-10T07:00:00Z", metric: M(500, 40, 10) },
  { format: "post", plannedTime: null, publishedAt: null, metric: null },
]);
ok("o'z: jami qamrov/ko'rish/saqlash", own.reach === 4500 && own.views === 9000 && own.saves === 110 && own.published === 4 && own.measured === 3, own);
ok("o'z: o'rtacha ER", own.er === 8.3, own.er);
ok("o'z: eng yaxshi format (ER bo'yicha)", own.bestFormat?.format === "carousel" && own.bestFormat.er === 10, own.bestFormat);
ok("o'z: eng yaxshi vaqt (Toshkent soati, qamrov)", own.bestTime?.hour === 19 && own.bestTime.label === "19:00–20:00" && own.bestTime.reach === 2000, own.bestTime);
ok("o'z: carousel 07:00Z → 12:00 Toshkent", ownKpis([{ format: "carousel", plannedTime: null, publishedAt: "2026-12-10T07:00:00Z", metric: M(500, 1, 1) }, { format: "reels", plannedTime: "09:00", publishedAt: null, metric: M(100, 1, 1) }]).bestTime?.hour === 12);
const one = ownKpis([{ format: "reels", plannedTime: "19:00", publishedAt: null, metric: M(1000, 50, 50) }]);
ok("o'z: 1 ta natija — eng yaxshi format/vaqt yo'q (halol)", one.bestFormat === null && one.bestTime === null && one.er === 10);
ok("o'z: natija yo'q — bo'sh", ownKpis([]).measured === 0 && ownKpis([]).er === null && ownBrief(ownKpis([])) === "");
ok("o'z: brief", ownBrief(own, (f) => (f === "carousel" ? "Karusel" : f)).includes("eng yaxshi format: Karusel (ER 10%"));

// qo'lda kiritish
ok("qo'lda: 12.5K, bo'sh", JSON.stringify(checkManual({ followers: "12.5K", avgViews: "" })) === JSON.stringify({ ok: { followers: 12500, postsTotal: null, avgViews: null } }));
ok("qo'lda: noto'g'ri raqam", "error" in checkManual({ postsTotal: "ko'p" }));

console.log(`\n${p}/${t} o'tdi`);
