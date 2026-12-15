// v2.7-port P7 (Umumiy studiya) — sof mantiq: holatlar/filtr, sozlamalar va brend tanlash, brend-kit, vosita parametrlari va shablonlar,
// post matni, muqovalar, Formatlar filtri, uslub kartasi (palitra, heuristic, Claude kartasi, copy/inspired), taqdimot slaydlari
import {
  APPS, US_TOOLS, isUsTool, TOOL_NAME, statusOf, STATUS_LABEL, isActive, matchFilter, niceErr, CANCEL_MSG, cleanSettings, SETTINGS_DEF, pickBrand,
  kitFrom, validateKit, cleanParams, checkParams, templateParams, autoTitle, cleanHashtags, postText, runs, plain, COVERS, fitSize, exportFilter,
  paletteOf, heuristicStyle, normalizeCard, applyStyle, deckTheme, cleanSlides, slidePrims, W_IN, H_IN, DECK_THEMES,
} from "../src/lib/umumiy/core.ts";
let p = 0, t = 0; const ok = (n: string, c: boolean, x = "") => { t++; if (c) p++; console.log(`${c ? "PASS" : "FAIL"} | ${n}${c ? "" : " | " + x}`); };

// ---------- vositalar ----------
ok("Yaratish: 7 ilova (video, karusel, deck, post, style, export, kb)", APPS.map((a) => a.id).join(",") === "video,karusel,deck,post,style,export,kb");
ok("mavjud vositalar Videomontajga havola", APPS.find((a) => a.id === "video")!.href === "/studio/videomontaj?tool=auto" && APPS.find((a) => a.id === "karusel")!.href === "/studio/videomontaj?tool=karusel");
ok("yangi vositalar: deck/post/style/export", US_TOOLS.join(",") === "deck,post,style,export" && isUsTool("deck") && !isUsTool("auto"));
ok("ish nomi: P3 vositalari ham", TOOL_NAME.auto === "Avtomontaj" && TOOL_NAME.deck === "PowerPoint");

// ---------- holatlar ----------
ok("holat: queued/running/done/failed, qolgani kutilmoqda", ["queued", "running", "done", "failed", "awaiting_plan"].map(statusOf).join(",") === "queued,running,done,failed,waiting");
ok("chip matnlari", Object.values(STATUS_LABEL).join(",") === "Navbatda,Ishlayapti,Tayyor,Xato,Kutilmoqda");
ok("faol ish", isActive("queued") && isActive("running") && !isActive("done"));
ok("filtr: jarayonda = navbat+ishlayapti+kutish", matchFilter("active", "awaiting_plan") && matchFilter("active", "queued") && !matchFilter("active", "done"));
ok("filtr: tayyor/xato/hammasi", matchFilter("done", "done") && !matchFilter("done", "failed") && matchFilter("failed", "failed") && matchFilter("all", "x"));
ok("xato matni: limit", niceErr("Claude limiti tugadi") .includes("«Qayta»"));
ok("xato matni: o'zimizning matn o'zgarmaydi, ulanmagan Claude", niceErr("Claude caption bermadi — qayta urinib ko'ring") === "Claude caption bermadi — qayta urinib ko'ring" && niceErr("claude: ENOENT").startsWith("Claude ulanmagan"));
ok("xato matni: to'xtatildi o'zgarmaydi, uzun qisqaradi", niceErr(CANCEL_MSG) === CANCEL_MSG && niceErr("x".repeat(300)).length === 120 && niceErr(null) === "");

// ---------- sozlamalar ----------
const ctx = { brandIds: [1, 2], captions: ["bold", "klassik"], moods: ["luxury", "energetic"] };
ok("sozlama: standart", JSON.stringify(cleanSettings(null, ctx)) === JSON.stringify(SETTINGS_DEF));
const cs = cleanSettings({ defaultBrand: 2, caption: "klassik", music: "luxury", lastBrand: 9 }, ctx);
ok("sozlama: to'g'ri qiymatlar saqlanadi, noma'lum brend → null", cs.defaultBrand === 2 && cs.caption === "klassik" && cs.music === "luxury" && cs.lastBrand === null, JSON.stringify(cs));
ok("sozlama: noma'lum caption/musiqa → standart, none ruxsat", cleanSettings({ caption: "zzz", music: "none" }, ctx).caption === "bold" && cleanSettings({ music: "none", caption: "none" }, ctx).caption === "none");
const brands = [{ id: 1, slug: "a" }, { id: 2, slug: "b" }, { id: 3, slug: "c" }];
ok("brend: so'ralgan → oxirgi → standart → birinchi", pickBrand(brands, { ...SETTINGS_DEF, lastBrand: 2, defaultBrand: 3 }, "c")!.id === 3
  && pickBrand(brands, { ...SETTINGS_DEF, lastBrand: 2, defaultBrand: 3 })!.id === 2 && pickBrand(brands, { ...SETTINGS_DEF, defaultBrand: 3 })!.id === 3 && pickBrand(brands, SETTINGS_DEF)!.id === 1);
ok("brend: noma'lum so'rov → oxirgi ishlatilgan", pickBrand(brands, { ...SETTINGS_DEF, lastBrand: 2 }, "zzz")!.id === 2 && pickBrand([], SETTINGS_DEF) === null);

// ---------- brend-kit ----------
const k0 = kitFrom(JSON.stringify({ colors: { bg: "#101010", primary: "#ff0000", secondary: "#00ff00" }, fonts: { heading: "Lora", body: "Nope" } }), null, ["Lora", "Inter", "Montserrat"]);
ok("kit: Brend profilidan (rang katta harf, noma'lum shrift → standart)", k0.bg === "#101010" && k0.text === "#FF0000" && k0.accent === "#FF0000" && k0.accent2 === "#00FF00" && k0.fontHead === "Lora" && k0.fontBody === "Inter", JSON.stringify(k0));
ok("kit: bo'sh → Sevara yashili", kitFrom(null).accent === "#1DBD10" && kitFrom("buzuq").bg === "#FFFFFF");
const k1 = kitFrom("{}", { handle: "@sev", bg: "#000000", accent: "zz", logoAssetId: 5 }, []);
ok("kit: saqlangan qator ustun, noto'g'ri rang → asos", k1.handle === "@sev" && k1.bg === "#000000" && k1.accent === "#1DBD10" && k1.logoAssetId === 5);
const vk = validateKit({ bg: "#ffffff", text: "#111111", accent: "#1dbd10", accent2: "#0e8a0a", muted: "#888888", fontHead: "Inter", fontBody: "Inter", handle: " @x " }, ["Inter"]);
ok("kit tekshiruv: to'g'ri", !!vk.kit && vk.kit.accent === "#1DBD10" && vk.kit.handle === "@x" && vk.kit.logoAssetId === null);
ok("kit tekshiruv: noto'g'ri rang", /Rang noto'g'ri: red/.test(validateKit({ bg: "red" }, ["Inter"]).error ?? ""));
ok("kit tekshiruv: shrift ro'yxatdan", validateKit({ bg: "#FFFFFF", text: "#111111", accent: "#111111", accent2: "#111111", muted: "#111111", fontHead: "Comic", fontBody: "Inter" }, ["Inter"]).error === "Shrift ro'yxatdan tanlanishi kerak");

// ---------- parametrlar va shablonlar ----------
const dp = cleanParams("deck", { topic: "  Yangi xizmat ", count: 99, theme: "zzz", lang: "rus", extra: 1 });
ok("deck: chegaralar (soni, mavzu, til), ortiqcha kalit tashlanadi", dp.topic === "Yangi xizmat" && dp.count === 10 && dp.theme === "lux" && dp.lang === "rus" && !("extra" in dp) && dp.audience === "tadbirkorlar", JSON.stringify(dp));
ok("deck: brend-kit mavzusi", cleanParams("deck", { theme: "brend" }).theme === "brend");
const ep = cleanParams("export", { asset: "7", formats: ["1:1", "zz", "1:1", "4:5"], fit: "crop" });
ok("export: formatlar takrorsiz, noma'lum tashlanadi", ep.asset === 7 && (ep.formats as string[]).join(",") === "1:1,4:5" && ep.fit === "crop");
ok("export: bo'sh → standart 3 format", (cleanParams("export", { formats: [] }).formats as string[]).join(",") === "9:16,1:1,16:9");
ok("style: rejim copy/inspired", cleanParams("style", { mode: "copy" }).mode === "copy" && cleanParams("style", { mode: "x" }).mode === "inspired");
ok("tekshiruv: deck mavzusiz", checkParams("deck", cleanParams("deck", {})) === "Taqdimot mavzusini yozing" && checkParams("deck", cleanParams("deck", { topic: "Biznes reja" })) === null);
ok("tekshiruv: post — fayl yoki matn", checkParams("post", { text: "abc" }) !== null && checkParams("post", { text: "uzunroq matn" }) === null && checkParams("post", { asset: 3 }) === null);
ok("tekshiruv: style — havola yoki fayl", checkParams("style", { url: "salom" }) === "Havola yozing yoki fayl tanlang" && checkParams("style", { url: "https://instagram.com/p/x" }) === null);
ok("tekshiruv: export — video", checkParams("export", {}) === "Videoni tanlang" && checkParams("export", { asset: 1 }) === null);
ok("shablon: fayl tanlovi saqlanmaydi", !("asset" in templateParams("export", { asset: 5, fit: "crop" })) && templateParams("export", { asset: 5, fit: "crop" }).fit === "crop");
ok("ish nomi avtomatik", autoTitle("deck", { topic: "Yangi xizmat" }) === "PowerPoint: Yangi xizmat" && autoTitle("export", {}, null) === "Formatlar" && autoTitle("post", {}, "klip") === "Post matni + muqova: klip");

// ---------- post matni ----------
ok("hashtaglar: # qo'shiladi, takror (katta-kichik) olib tashlanadi, belgilar tozalanadi", cleanHashtags(["smm", "#SMM", "##biznes!", "", "o'qish"]).join(" ") === "#smm #biznes #oqish", cleanHashtags(["smm", "#SMM", "##biznes!", "", "o'qish"]).join(" "));
ok("hashtaglar: matndan va 15 tagacha", cleanHashtags("a b, c").length === 3 && cleanHashtags(Array.from({ length: 30 }, (_, i) => "t" + i)).length === 15);
ok("post matni: sarlavha + caption + hashtag", postText({ title: "S", caption: "C", hashtags: ["#a", "#b"] }) === "S\n\nC\n\n#a #b" && postText({ caption: "C" }) === "C");
ok("urg'u: *kalit*", JSON.stringify(runs("Bu *muhim* gap")) === JSON.stringify([{ t: "Bu ", acc: false }, { t: "muhim", acc: true }, { t: " gap", acc: false }]) && plain("Bu *muhim* gap") === "Bu muhim gap");
ok("muqovalar: 6 ta (9:16 ×3, 4:5 ×3)", COVERS.length === 6 && COVERS.filter((c) => c.h === 1920).length === 3 && COVERS.filter((c) => c.h === 1350).length === 3 && COVERS[0].label === "Muqova 9:16 · Gradient");
ok("sarlavha o'lchami: uzun matn kichrayadi, chegarada", fitSize("Qisqa", 900, 3, 120, 50) === 120 && fitSize("juda uzun sarlavha ".repeat(10), 900, 3, 120, 50) < 120 && fitSize("x".repeat(2000), 900, 3, 120, 50) === 50);

// ---------- Formatlar ----------
ok("format filtri: crop 1:1", exportFilter("1:1", "crop").includes("crop=1080:1080") && exportFilter("1:1", "crop").endsWith("[v]"));
ok("format filtri: blur 16:9 — xira fon + overlay", /boxblur/.test(exportFilter("16:9", "blur")) && exportFilter("16:9", "blur").includes("scale=1920:1080") && /overlay/.test(exportFilter("16:9", "blur")));
ok("format filtri: noma'lum → 9:16", exportFilter("zz", "crop").includes("1080:1920"));

// ---------- uslub kartasi ----------
const green = new Uint8Array(300).map((_, i) => [29, 189, 16][i % 3]);
const dark = new Uint8Array(150).map(() => 10);
const pal = paletteOf([green, dark], 4);
ok("palitra: eng ko'p rang birinchi, ulush", pal.palette.length === 2 && pal.palette[0].share! > pal.palette[1].share! && /^#[0-9A-F]{6}$/.test(pal.palette[0].hex), JSON.stringify(pal));
ok("palitra: yorug'lik/to'yinganlik", pal.brightness !== null && pal.saturation! > 0.4 && paletteOf([]).brightness === null);
const fast = heuristicStyle({ cuts_per_10s: 6, brightness: 0.2, palette: [{ hex: "#222222" }, { hex: "#1DBD10" }], motion: 0.4 });
ok("heuristic: tez ritm, to'q → bold, kino, energetic; aksent = eng to'yingan", fast.params.copy.sub_preset === "bold" && fast.params.copy.grade === "kino" && fast.params.copy.music === "energetic" && fast.params.copy.accent === "#1DBD10" && fast.by === "heuristic");
ok("heuristic: inspired — ranglar olinmaydi", fast.params.inspired.bg === null && fast.params.inspired.accent === null && fast.summary.startsWith("Tez"));
const nc = normalizeCard({ name: "Yashil ritm", palette: ["#1dbd10", { hex: "zz" }, { hex: "#000000", role: "fon" }], do: ["a", 1, "b"], params: { copy: { accent: "#FF0000", zoom: "" }, inspired: { accent: "#FF0000", music: "luxury" } } }, { cuts_per_10s: 2 });
ok("Claude kartasi: palitra tozalanadi, do massivi, by=claude", nc.name === "Yashil ritm" && nc.palette.map((x) => x.hex).join(",") === "#1DBD10,#000000" && nc.do.join(",") === "a,b" && nc.by === "claude", JSON.stringify(nc.palette));
ok("Claude kartasi: params heuristic bilan to'ldiriladi, inspired ranglarsiz", nc.params.copy.accent === "#FF0000" && nc.params.copy.zoom === 0.08 && nc.params.inspired.accent === null && nc.params.inspired.music === "luxury");
ok("Claude bermasa → heuristic", normalizeCard(null, {}).by === "heuristic");
ok("qo'llash: copy referens rangi, inspired brend ranglari (null tashlanadi)", applyStyle(nc, "copy").accent === "#FF0000" && !("accent" in applyStyle(nc, "inspired")) && applyStyle(nc, "inspired").music === "luxury" && JSON.stringify(applyStyle(null, "copy")) === "{}");

// ---------- taqdimot ----------
const kit = kitFrom(null);
ok("mavzu: brend-kit ranglari", deckTheme("brend", { ...kit, accent: "#123456" }).acc === "#123456" && deckTheme("oq", kit).acc === DECK_THEMES.oq.acc && deckTheme("zzz", kit).bg === DECK_THEMES.lux.bg);
const sl = cleanSlides([{ layout: "cover", title: "Sarlavha" }, { layout: "zzz", title: "Nomaʼlum" }, { layout: "stats", title: "Raqamlar", stat_items: [{ value: "40%", label: "o'sish" }] }, { layout: "timeline", title: "Qadamlar", steps: [{ title: "1" }] }, { title: "" }, "x"]);
ok("slaydlar: noma'lum maket → bullets, bo'sh tashlanadi", sl.length === 4 && sl[1].layout === "bullets");
ok("slaydlar: stats → stat_items, timeline → steps", Array.isArray(sl[2].items) && (sl[2].items as unknown[]).length === 1 && Array.isArray(sl[3].items));
ok("slaydlar: chegara 15", cleanSlides(Array.from({ length: 30 }, (_, i) => ({ title: "S" + i }))).length === 15);
const th = deckTheme("lux", kit);
const inside = (ps: ReturnType<typeof slidePrims>) => ps.every((x) => x.x >= 0 && x.y >= 0 && x.x + x.w <= W_IN + 0.01 && x.y + x.h <= H_IN + 0.01);
const layouts = ["cover", "section", "bullets", "two_col", "stats", "timeline", "quote", "closing"];
const all = layouts.map((L, i) => slidePrims({ layout: L, title: "Sarlavha *urg'u*", items: ["bir", "ikki", "uch"], quote: "Iqtibos", columns: [{ title: "A", items: ["x"] }, { title: "B", items: ["y"] }], cta: "Yozing", contact: "@sev" }, i, 8, th));
ok("har maket chiziladi, sarlavha bor", all.every((ps) => ps.length > 0 && ps.some((x) => x.t === "text" && String(x.text).includes("Sarlavha"))), all.map((a) => a.length).join(","));
ok("hamma shakl slayd ichida (16:9)", all.every(inside), layouts.filter((_, i) => !inside(all[i])).join(","));

console.log(`\n${p}/${t} o'tdi`);
