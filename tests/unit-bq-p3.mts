// v2.7-port P3 — Videomontaj dvigateli: sof qoidalar (FX joyi va yuz chizig'i, gallyutsinatsiya filtri, nutq qo'riqchisi, dubl kesish, kesh kalitlari, reframe, caption, Uslub o'rgatish)
import { DEFAULT_FACE, autoFx, captionBox, captionHidden, faceBox, fxDialogues, normFx, overlapFrac, placeFx, type FxItem } from "../src/lib/montaj/fx.ts";
import { chunkWords, displayText, displayWord, duplicateTakes, filterHallucinations, parseSilences, pauseSegments, similarity, speechGuard, subtractIntervals, type Word } from "../src/lib/montaj/speech.ts";
import { planKey, previewKey, stableJson, transcriptKey, videoKeyOf } from "../src/lib/montaj/cache.ts";
import { cropXExpr, faceBandOf, fillMissing, isSkin, skinStats, smoothTrack } from "../src/lib/montaj/reframe.ts";
import { CAPTION_PRESETS, captionY, capToStyle, normCap } from "../src/lib/montaj/captions.ts";
import { BANK_NAMES, FONT_BANK, bankFont } from "../src/lib/montaj/fonts.ts";
import { CAROUSEL_GENRES, CAROUSEL_STYLES, EXPERT_TEMPLATES, tplNeedsZoom } from "../src/lib/montaj/library.ts";
import { clampDraft, guessKind, heuristicAnalysis, skillMd, uniqueName, wantsCopy } from "../src/lib/montaj/kb.ts";
import { buildAss, normalizePlan, type EditPlan } from "../src/lib/media/montage.ts";
import fs from "node:fs";
let p = 0, t = 0; const ok = (n: string, c: boolean, x: unknown = "") => { t++; if (c) p++; console.log(`${c ? "PASS" : "FAIL"} | ${n}${c ? "" : " | " + JSON.stringify(x)}`); };

// ── 1. FX joyi va yuz chizig'i ──
const band: [number, number] = [0.14, 0.5];
const face = faceBox(band);
const cap = captionBox(0.74, 66);
const kinds: FxItem["kind"][] = ["giant_word", "behind_word", "glass_card", "poster", "paper_number", "badge", "steps"];
const placed = kinds.map((k) => placeFx({ kind: k, start: 0, end: 2, text: "MUHIM", items: ["1", "2", "3"] }, band, cap));
ok("7 xil FX — hech biri yuzni yopmaydi", placed.every((b) => overlapFrac(b, face) === 0), placed);
ok("FX xavfsiz zonada (y 6%…86%)", placed.every((b) => b.y >= 0.06 * 1920 - 1 && b.y + b.h <= 0.86 * 1920 + 1), placed);
const tight = placeFx({ kind: "poster", start: 0, end: 2, text: "X" }, [0.1, 0.72], cap);
ok("joy tor bo'lsa FX kichraytiriladi, yuzga tegmaydi", tight.scale < 1 && overlapFrac(tight, faceBox([0.1, 0.72])) === 0, tight);
ok("shablon y yuzga tushsa — e'tiborsiz", overlapFrac(placeFx({ kind: "giant_word", start: 0, end: 1, text: "SO'Z", y: 0.3 }, band, cap), face) === 0);
const hit = { x: 90, y: cap.y, w: cap.w, h: cap.h * 0.6 }, small = { x: 90, y: cap.y, w: cap.w, h: cap.h * 0.3 };
ok("subtitr FX ostida >50% bo'lsa yashiriladi", captionHidden(cap, [hit]) && !captionHidden(cap, [small]), [overlapFrac(cap, hit), overlapFrac(cap, small)]);
ok("subtitr iyakdan pastda (yuz chizig'i bilan)", captionY("orta", [0.3, 0.6]) > 0.6 && captionY("past", band) === 0.74 && captionY("past", null) === 0.74, captionY("orta", [0.3, 0.6]));
const W: Word[] = "Bugun sizga 3 ta muhim qoida aytaman birinchi qoida intizom ikkinchi qoida sabr".split(" ").map((w, i) => ({ w, s: i * 0.9, e: i * 0.9 + 0.6 }));
const auto = autoFx(W, { words: { every_s: 3 }, num3d: {}, steps: {} }, 14);
ok("avto FX: raqam → qog'oz kartasi, qadamlar, ulkan so'z", auto.some((f) => f.kind === "paper_number" && f.text === "3") && auto.some((f) => f.kind === "steps") && auto.some((f) => f.kind === "giant_word"), auto);
ok("avto FX vaqtda to'qnashmaydi", auto.every((a, i) => auto.every((b, j) => i === j || a.end + 0.4 <= b.start || b.end + 0.4 <= a.start)), auto);
ok("FX normallash: noma'lum tur → ulkan so'z, bo'sh matn tashlanadi", normFx([{ kind: "x", start: 1, end: 3, text: "A" }, { kind: "badge", start: 0, end: 2, text: "" }], 10).length === 1);
const dl = fxDialogues({ kind: "glass_card", start: 0, end: 2, text: "Shisha karta" }, placed[2], 1, 3, (x) => x.toFixed(2));
ok("shisha karta ASS: chizma + matn", dl.some((l) => l.includes("\\p1")) && dl.some((l) => l.includes("Shisha karta")), dl);

// ── 2. ASS: FX + subtitr + tinish belgisiz ──
const plan0 = normalizePlan({ segments: [{ start: 0, end: 6 }], captions: [{ start: 0.2, end: 2, text: "Salom, dunyo!" }, { start: 3, end: 4.5, text: "Bu muhim." }], fx: [{ kind: "glass_card", start: 3, end: 4.5, text: "Karta" }], face_band: band, caption_style: { position: "lower_third", y: 0.74, box: true, box_color: "#000000", box_alpha: 120 } } as EditPlan, 6);
const ass = buildAss(plan0);
ok("ekranda tinish belgisi yo'q", ass.includes("Salom dunyo") && !/Salom,|dunyo!|muhim\./.test(ass), ass.split("\n").filter((l) => l.startsWith("Dialogue: 1")));
ok("FX ASS'da (Fx uslubi)", /Style: Fx/.test(ass) && ass.includes("Karta"));
ok("plashka: rang + shaffoflik (BorderStyle 3)", /Style: Cap,[^\n]*,&H78000000,/.test(ass), ass.match(/Style: Cap[^\n]*/)?.[0]);
const planHide = normalizePlan({ segments: [{ start: 0, end: 6 }], captions: [{ start: 1, end: 2, text: "yashirin matn" }], fx: [{ kind: "poster", start: 0.5, end: 3, text: "BIG", y: 0.74 }], face_band: [0.1, 0.66], caption_style: { y: 0.8 } } as EditPlan, 6);
ok("eski reja (fx yo'q) ham ishlaydi", buildAss(normalizePlan({ segments: [{ start: 0, end: 3 }], captions: [{ start: 0, end: 2, text: "a b" }] } as EditPlan, 3)).includes("Dialogue"));
ok("normalizePlan fx/face_band saqlaydi", planHide.fx!.length === 1 && planHide.face_band![1] === 0.66);

// ── 3. Whisper mustahkamligi ──
ok("displayWord: tinish olib tashlanadi, apostrof qoladi", displayWord("o‘zbek,") === "o‘zbek" && displayWord("«Salom!»") === "Salom" && displayWord("10%") === "10%" && displayText("Ha, albatta.") === "Ha albatta");
const rep: Word[] = [{ w: "salom", s: 0, e: 0.4 }, ...Array.from({ length: 4 }, (_, i) => [{ w: "rahmat", s: 1 + i, e: 1.3 + i }, { w: "sizga", s: 1.4 + i, e: 1.7 + i }]).flat(), { w: "x", s: 9, e: 9 }, { w: "oxiri", s: 10, e: 10.5 }];
const fh = filterHallucinations(rep);
ok("gallyutsinatsiya: 3+ takror ibora bittaga, nol uzunlik tashlanadi", fh.words.map((w) => w.w).join(" ") === "salom rahmat sizga oxiri" && fh.dropped === 7, fh);
ok("2 marta takror — tegilmaydi", filterHallucinations([{ w: "ha", s: 0, e: 0.2 }, { w: "ha", s: 0.3, e: 0.5 }]).words.length === 2);
const g1 = speechGuard(W, 14), g2 = speechGuard(W.slice(0, 3), 10), g3 = speechGuard([], 5, false);
ok("nutq qo'riqchisi: yetarli nutq → ok", g1.ok && g1.note === null, g1);
ok("nutq qo'riqchisi: <0.6 so'z/s yoki <35% → o'chadi + izoh", !g2.ok && g2.wps < 0.6 && !!g2.note && g2.note.includes("pauzalar"), g2);
ok("ovozsiz video → qo'riqchi", !g3.ok && !!g3.note);
const sil = parseSilences("[silencedetect] silence_start: 1.5\n[silencedetect] silence_end: 2.6 | silence_duration: 1.1\nsilence_start: 5.0\n", 7);
ok("silencedetect o'qiladi (oxirgi ochiq jimlik ham)", sil.length === 2 && sil[0][0] === 1.5 && sil[1][1] === 7, sil);
const ps = pauseSegments(sil, 7);
ok("pauzalar bo'yicha kesish", ps.length === 2 && ps[0].end < 2 && ps[1].start > 2 && ps[1].end <= 5.2, ps);

// ── 4. Dubl kesish ──
const takeWords: Word[] = [];
const say = (txt: string, t0: number) => txt.split(" ").forEach((w, i) => takeWords.push({ w, s: t0 + i * 0.3, e: t0 + i * 0.3 + 0.25 }));
say("bugun men sizga sotuv", 0); say("bugun men sizga sotuvning uchta siri haqida aytaman,", 2.5); say("birinchi sir bu ishonch", 6);
const chunks = chunkWords(takeWords);
ok("bo'laklar: 0.3 s pauza / vergul / 8 so'z", chunks.length >= 3 && chunks.every((c) => c.words.length <= 8), chunks.map((c) => c.text));
ok("o'xshashlik: boshlanishi bir xil → dubl", similarity(chunks[0], chunks[1]) >= 0.7 && similarity(chunks[0], chunks[chunks.length - 1]) < 0.7);
const drops = duplicateTakes(chunks);
ok("takror dubl: oldingisi tashlanadi, oxirgisi qoladi", drops.length === 1 && drops[0].start === 0, drops.map((d) => d.text));
const kept = subtractIntervals([{ start: 0, end: 9 }], drops);
ok("bo'laklardan ayiriladi", kept.length === 1 && kept[0].start >= drops[0].end - 0.01, kept);
ok("bir xil emas — hech narsa tashlanmaydi", duplicateTakes(chunkWords(W)).length === 0);

// ── 5. Kesh kalitlari ──
const a = new Uint8Array([1, 2, 3]), b = new Uint8Array([4, 5]);
ok("video kaliti barqaror, hajm/bayt o'zgarsa boshqa", videoKeyOf(10, a, b) === videoKeyOf(10, a, b) && videoKeyOf(11, a, b) !== videoKeyOf(10, a, b) && videoKeyOf(10, b, a) !== videoKeyOf(10, a, b) && videoKeyOf(10, a, b).length === 16);
ok("stableJson: kalit tartibi muhim emas", stableJson({ b: 1, a: { d: 2, c: [1, { y: 1, x: 2 }] } }) === stableJson({ a: { c: [1, { x: 2, y: 1 }], d: 2 }, b: 1 }));
ok("reja kaliti parametrga bog'liq", planKey("k", "caption", { a: 1, b: 2 }) === planKey("k", "caption", { b: 2, a: 1 }) && planKey("k", "caption", { a: 1 }) !== planKey("k", "caption", { a: 2 }));
ok("transkript/ko'rinish kalitlari fayl nomiga yaroqli", /^[a-z0-9._-]+$/i.test(transcriptKey("ab", "stub", "uz bek")) && /^[a-z0-9._-]+$/i.test(previewKey("ab", "tpl/1", "h")));

// ── 6. Reframe va yuz chizig'i ──
ok("teri rangi aniqlanadi", isSkin(224, 172, 140) && !isSkin(40, 120, 220) && !isSkin(250, 250, 250));
const fw = 32, fh2 = 18, rgb = new Uint8Array(fw * fh2 * 3);
for (let y = 0; y < fh2; y++) for (let x = 0; x < fw; x++) { const i = (y * fw + x) * 3; const sk = x >= 20 && x < 28 && y >= 3 && y < 12; rgb[i] = sk ? 224 : 30; rgb[i + 1] = sk ? 172 : 60; rgb[i + 2] = sk ? 140 : 120; }
const st = skinStats(rgb, fw, fh2);
ok("odam markazi o'ngda (x≈0.75)", Math.abs(st.cx - 0.75) < 0.05 && st.top > 0.1 && st.bottom < 0.7, st);
ok("odam topilmagan kadr — qo'shnisidan", fillMissing([{ cx: 0.7, cy: 0, top: 0, bottom: 0, n: 0.1 }, { cx: 0.5, cy: 0, top: -1, bottom: -1, n: 0 }]).join() === "0.7,0.7");
const sm = smoothTrack([0.5, 0.52, 0.9, 0.9, 0.9]);
ok("kuzatuv silliq (o'lik zona, sakramaydi)", sm[1] === 0.5 && sm[2] > 0.5 && sm[2] < 0.9 && sm[4] > sm[2], sm);
const ex = cropXExpr([0.5, 0.5, 0.8], 0.5, 1920, 608);
ok("crop ifodasi: chegarada, vaqt bo'yicha", ex.startsWith("if(lt(t,") && !ex.includes("NaN") && cropXExpr([0.5, 0.5], 0.5, 1920, 608) === "656" && cropXExpr([0.99], 0.5, 1920, 608) === "1312", ex);
ok("yuz chizig'i: teri yo'q → standart", faceBandOf([{ cx: 0.5, cy: 0.5, top: -1, bottom: -1, n: 0 }]).join() === DEFAULT_FACE.join());
const fb = faceBandOf([{ cx: 0.5, cy: 0.4, top: 0.2, bottom: 0.9, n: 0.1 }, { cx: 0.5, cy: 0.4, top: 0.22, bottom: 0.9, n: 0.1 }]);
ok("yuz chizig'i teri yuqorisidan", fb[0] < 0.22 && fb[1] > 0.4 && fb[1] < 0.6, fb);

// ── 7. Caption, shriftlar, kutubxonalar ──
ok("20 shriftli bank, fayllar bor, o‘ uchun", FONT_BANK.length === 20 && new Set(BANK_NAMES).size === 20 && FONT_BANK.every((f) => fs.existsSync(`agents-pack/fonts/${f.file}`)));
ok("shrift nomi variantlari topiladi", bankFont("Montserrat SemiBold")?.name === "Montserrat" && bankFont("montserrat light")?.name === "Montserrat Light" && bankFont("Arial") === null);
ok("9 caption uslubi (shisha, plashka, karaoke)", CAPTION_PRESETS.length === 9 && CAPTION_PRESETS.some((c) => c.id === "shisha" && c.box && c.box_opacity < 0.7) && CAPTION_PRESETS.filter((c) => c.karaoke).length >= 7);
const sty = capToStyle(CAPTION_PRESETS.find((c) => c.id === "shisha")!, { faceBand: band });
ok("caption → render uslubi (plashka alfa, karaoke, y)", sty.box === true && sty.box_alpha === Math.round(255 * 0.47) && sty.animation === "karaoke" && sty.y === 0.74, sty);
ok("brend-kit rangi — ixtiyoriy", capToStyle(CAPTION_PRESETS[0], { brandAccent: "#1DBD10" }).highlight === "#1DBD10" && capToStyle(CAPTION_PRESETS[0]).highlight === "#B5E24A");
ok("normCap: noto'g'ri qiymatlar qisiladi", (() => { const c = normCap({ font: "Comic", size: 999, words: 0, pos: "x", color: "red" }); return c.font === "Manrope" && c.size === 160 && c.words === 1 && c.pos === "past" && c.color === "#FFFFFF"; })());
ok("15 expert shablon, neytral nomlar, zoom o'chiq", EXPERT_TEMPLATES.length === 15 && EXPERT_TEMPLATES.every((x) => !new RegExp(Buffer.from("YmVrem9kfGJxaXxkYXZyb25iZWs=", "base64").toString(), "i").test(JSON.stringify(x)) && !tplNeedsZoom(x)) && new Set(EXPERT_TEMPLATES.map((x) => x.id)).size === 15);
ok("expert shablon caption + FX bor", EXPERT_TEMPLATES.every((x) => x.caption && Object.keys(x.fx).length > 0));
ok("karusel: 10 uslub, 6 janr", CAROUSEL_STYLES.length === 10 && Object.keys(CAROUSEL_GENRES).length === 6);

// ── 8. Uslub o'rgatish ──
ok("tur izohdan: 'ekspert video' → expert", guessKind("montaj", "bu ekspert video uchun") === "expert" && guessKind("caption", "oddiy") === "caption");
ok("'to'liq ko'chir' → savolsiz", wantsCopy("Xuddi shunday, to‘liq ko‘chir") && !wantsCopy("ilhom uchun"));
const ec = clampDraft("expert", { params: { grade: "neon", zoom: 5, music: "rock" }, caption: { font: "X", size: 10 }, cards: { on: true, style: "badge", bg: "#112233" } });
ok("expert qoralama qisiladi + cards → FX", (ec.params as Record<string, unknown>).grade === "" && (ec.params as Record<string, unknown>).zoom === 0.2 && (ec.params as Record<string, unknown>).music === "corporate" && (ec.fx as Record<string, unknown>).badge !== undefined, ec);
const kc = clampDraft("karusel", { bg: "#fff", head: "Lora", genre: "xx" });
ok("karusel qoralama: hex/shrift/janr", kc.bg === "#F6F1EA" && kc.head === "Lora" && kc.genre === "talim", kc);
ok("caption qoralama → spec", (clampDraft("caption", { font: "Caveat", words: 9 }) as { font: string; words: number }).font === "Caveat");
ok("heuristik tahlil (Claude ishlamasa) — savollar bilan", heuristicAnalysis("expert", { cuts_per_10s: 5 }).questions.length === 3);
ok("takrorlanmas nom", uniqueName("Sariq nur", ["sariq nur", "Sariq nur 2"]) === "Sariq nur 3" && uniqueName("Yangi", []) === "Yangi");
const md = skillMd({ slug: "learned-7", name: "Test uslub", kind: "caption", summary: "x", draft: { font: "Inter" }, skill: { steps: ["a"] } });
ok("SKILL.md: frontmatter + parametrlar", md.startsWith("---\nname: learned-7\n") && md.includes('"font": "Inter"') && md.includes("1. a"));

// ── Pro tamoyillar (neytral), B-roll qatlami ──
const pro = fs.readFileSync("agents-pack/knowledge/pro-montaj.md", "utf8");
ok("pro tamoyillar: odam/akkaunt nomi yo'q", !new RegExp(Buffer.from("YmVrem9kfGFzbGFufGJhcnNvbHxzdW1pdHxuaWtoaWx8ZGl2eWFuc2h8bGl2ZWFpcnxhZGFyc2h8Zjl0b2Vhc3llYXNl", "base64").toString(), "i").test(pro));
ok("pro tamoyillar: zoom standart o'chiq qoidasi", /Zoom\/punch-in STANDART YO'Q/.test(pro) && ["umumiy", "expert", "avtomontaj", "backstage", "motion", "caption", "karusel"].every((k) => pro.includes(`## ${k}`)));
const { filterGraph } = await import("../src/lib/media/montage.ts");
const gp = normalizePlan({ segments: [{ start: 0, end: 4 }], captions: [] } as EditPlan, 4);
gp.broll = [{ start: 1, end: 2.5, file: "x.jpg", kind: "image" }];
const g = filterGraph(gp, { hasAudio: true, music: false, broll: 1 });
ok("B-roll: subtitrdan oldin overlay, vaqt oralig'ida", /\[1:v\][^;]*setpts=PTS-STARTPTS\+1\.000\/TB\[br0\]/.test(g) && g.includes("enable='between(t,1.000,2.500)'") && g.indexOf("overlay") < g.indexOf("subtitles"), g.slice(-300));
ok("B-roll yo'q — eski grafik o'zgarmaydi", !filterGraph(gp, { hasAudio: true, music: false }).includes("overlay"));
console.log(`${p}/${t}`);
