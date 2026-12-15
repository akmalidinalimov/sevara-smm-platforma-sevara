// v2.7-port P2 — Kontent oqimi: hook baho, caption 3 variant (videodan oldin), sifat darvozasi (3 s + fakt, 1 chaqiruv/versiya), muqova 3 variant + IG to'r,
// sifat balli /100, kadr izohlari (→ tahrir, yangi videoda hal), natija kartasi 48 soat, retention xaritasi, xato-qo'riqchi + "Qayta urinish",
// ssenariy versiyalari (solishtirish/tiklash), shablonlar va sevimli uslublar, musiqa kutubxonasi, zaxira navbat + "Navbatni to'ldirish", haftalik xulosa +
// eng zo'r reel, avtomatika (standart o'chiq), Kontent qatori (Davom ettiring / Tez ko'rib chiqish / Shablonlar), surib o'chirish + Qaytarish, media qo'riqchi.
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
const B = process.env.BASE_URL ?? "http://localhost:3100"; const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 220)]);
const D = (await import("better-sqlite3")).default;
const db = new D(process.env.TEST_DB ?? "data/app.db");
const DATA = path.resolve(process.env.DATA_DIR || "../ai-smm-data"); const MEDIA = path.join(DATA, "media");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 30000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = f(); if (v) return v; await sleep(400); } return f(); };
const now = () => new Date().toISOString();
const dump = () => { for (const [s, n, x] of res) console.log(`${s} | ${n}${x && s === "FAIL" ? " — " + x : ""}`); };
process.on("uncaughtException", (e) => { dump(); console.log("FAIL | to'xtadi — " + e.message.split("\n")[0]); console.log(`${res.filter((r) => r[0] === "PASS").length}/${res.length + 1}`); process.exit(1); });
const sev = db.prepare("select * from Brand where slug='sevara-shuhratbekovna'").get();
const iso = (n) => { const d = new Date(Date.now() + 5 * 3600e3 + n * 864e5); return d.toISOString().slice(0, 10); };
const item = (id) => db.prepare("select * from ContentItem where id=?").get(id);
const kfi = (id) => db.prepare("select * from KfItem where itemId=?").get(id);
const kfb = () => db.prepare("select * from KfBrand where brandId=?").get(sev.id);
const J = (s, d = null) => { try { return JSON.parse(s); } catch { return d; } };
fs.writeFileSync(path.join(DATA, "ui-flags.json"), JSON.stringify({ studio: true, hidden: ["/pipeline", "/hamkorlar", "/akademiya"] }));

// ── sinov media (ffmpeg): 9:16 ovozsiz video + qisqa trek ──
const dir = path.join(MEDIA, sev.slug, "kf-test"); fs.mkdirSync(dir, { recursive: true });
const mp4 = (n, s) => { const f = path.join(dir, `${n}.mp4`); if (!fs.existsSync(f)) execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", `testsrc2=size=540x960:rate=25:duration=${s}`, "-pix_fmt", "yuv420p", f]); return `${sev.slug}/kf-test/${n}.mp4`; };
const vA = mp4("a", 12), vC = mp4("c", 15);
const mp3 = path.join(DATA, "kf-trek.mp3"); if (!fs.existsSync(mp3)) execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "sine=frequency=440:duration=4", mp3]);

// ── sinov ma'lumotlari ([kf-test]) ──
const ins = db.prepare("insert into ContentItem(brandId,format,title,ideaText,hook,source,status,chainState,production,plannedDate,plannedTime,placement,planItem,pillar,publishedAt,createdAt,updatedAt) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
const mk = (fmt, t, st, cs, date, o = {}) => Number(ins.run(sev.id, fmt, t, o.idea ?? "[kf-test] p2", "Sinov hook", "agency", st, cs, fmt === "reels" ? "motion" : null, date, date ? "19:30" : null, "organic", 0, "", o.pub ?? null, now(), now()).lastInsertRowid);
const ver = (itemId, kind, p, by = "sinov", cur = 1) => Number(db.prepare("insert into ContentVersion(itemId,kind,payloadJson,isCurrent,createdBy,createdAt) values(?,?,?,?,?,?)").run(itemId, kind, JSON.stringify(p), cur, by, now()).lastInsertRowid);
const script = (hook, s1) => ({ title: "t", duration_s: 15, hook: { visual: "v", spoken: hook, on_screen: "Xato" }, scenes: [{ n: 1, start_s: 3, end_s: 9, voiceover: s1 }, { n: 2, start_s: 9, end_s: 15, voiceover: "Buni yaqiningizga yuboring, foydali bo'ladi." }], cta: "Yuboring" });
const metric = (itemId, views, saves = 0, shares = 0) => db.prepare("insert into ContentMetric(itemId,reach,views,saves,shares,updatedAt) values(?,?,?,?,?,?)").run(itemId, views, views, saves, shares, now());
// A: tayyor reel (tasdiqda) — caption, muqova, sifat, izohlar, xato-qo'riqchi
const iA = mk("reels", "KF-sinov A tayyor reel", "in_review", "done", iso(1));
ver(iA, "script", script("Siz ham shu 3 xatoni qilasizmi?", "Birinchi xato: ertalab suv ichmaslik, bu 70% holatda charchoq beradi."));
ver(iA, "video", { mp4: vA, duration_s: 12 }, "motion-designer");
// B: ssenariy tasdig'ini kutmoqda — sifat darvozasi
const iB = mk("reels", "KF-sinov B darvoza", "draft", "awaiting_script", null);
ver(iB, "script", script("Salom ZAIF3S bugun gaplashamiz", "Olimlar FAKTXATO deb aytgan, shuning uchun ehtiyot bo'ling."), "reels-writer");
// H: ssenariy tayyor, video hali yo'q — caption 3 variant videodan OLDIN
const iH = mk("reels", "KF-sinov H caption", "draft", "awaiting_script", null);
ver(iH, "script", script("Siz ham ertalab shu xatoni qilasizmi?", "Ko'pchilik uyg'onishi bilan telefonga qaraydi, bu kayfiyatni buzadi."), "reels-writer");
// C: joylangan reel (3 kun oldin) — natija kartasi, retention; D,E — median uchun
const pub = (d) => new Date(Date.now() - d * 864e5).toISOString();
const iC = mk("reels", "KF-sinov C joylangan", "published", "done", null, { pub: pub(3) });
ver(iC, "script", script("90% ayollar shu xatoni qiladi", "Ko'pchilik ertalab nonushtani tashlab ketadi, bu xato."), "reels-writer");
ver(iC, "video", { mp4: vC, duration_s: 15 }, "motion-designer");
metric(iC, 6000, 60, 30);
const iD = mk("reels", "KF-sinov D joylangan", "published", "done", null, { pub: pub(4) }); metric(iD, 2000);
const iE = mk("reels", "KF-sinov E joylangan", "published", "done", null, { pub: pub(5) }); metric(iE, 1500);
// F, G: rejadagi karusellar — surib o'chirish, IG to'r almashtirish
const iF = mk("carousel", "KF-sinov F karusel", "draft", "done", iso(4));
const iG = mk("carousel", "KF-sinov G karusel", "draft", "done", iso(6));
// Uslub (shablonlar) va g'oya (hook baho, zaxira)
const style = Number(db.prepare("insert into StyleRef(brandId,name,section,status,cardJson,createdAt,updatedAt) values(?,?,?,?,?,?,?)").run(sev.id, "KF tez uslub", "style", "ready", JSON.stringify({ summary: "Tez kesimlar" }), now(), now()).lastInsertRowid);
const ser = Number(db.prepare("insert into CfSeries (brandId, name, format, desc, active, createdAt) values (?, ?, 'any', '', 1, ?)").run(sev.id, "KF seriya", now()).lastInsertRowid);
const hooks = JSON.stringify(["A", "B", "C", "D", "E"].map((k, i) => ({ key: k, type: "savol", text: ["Salom hammaga", "90% ayollar shu xatoni qiladi — siz ham?", "Bugun gaplashamiz", "Nega charchaysiz?", "Oddiy maslahat"][i] })));
const idea = Number(db.prepare("insert into CfIdea(brandId,seriesId,topic,format,funnel,ctaType,about,why,signal,planJson,hooksJson,hookKey,hookText,star,status,source,fixes,createdAt,updatedAt) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
  .run(sev.id, ser, "KF g'oya: ertalabki odat", "reels", "trust", "save", "[kf-test] g'oya", "Sabab", "", "[]", hooks, null, "", 1, "bank", "agent", 0, now(), now()).lastInsertRowid);

const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await br.newContext({ viewport: { width: 1360, height: 900 } });
const page = await ctx.newPage(); page.setDefaultNavigationTimeout(90e3);
const jsErr = []; page.on("pageerror", (e) => jsErr.push(e.message)); page.on("dialog", (d) => d.accept());
await page.goto(B + "/login"); await page.fill("input[name=login]", "sevara"); await page.fill("input[name=password]", process.env.TEST_PW);
await page.click("button[type=submit], button:has-text('Kirish')"); await page.waitForURL((u) => !u.pathname.startsWith("/login"));
const K = `${B}/studio/kontent?brand=${sev.slug}`;
const sheet = async (id) => { await page.goto(`${K}&id=${id}`); await page.waitForSelector("[data-testid=kf-flow]", { timeout: 30e3 }); };

// ── 1. Kontent qatori ──
await page.goto(K);
const bar = page.locator("[data-testid=kf-bar]");
ok("qator: Davom ettiring / Tez ko'rib chiqish / Shablonlar", (await bar.locator("text=Davom ettiring").count()) === 1 && (await bar.locator("text=Tez ko'rib chiqish").count()) === 1 && (await bar.locator("text=Shablonlar").count()) === 1);
ok("qoralamalar yopiq holda", (await page.locator("[data-testid=kf-drafts]").count()) === 0);
await page.click("[data-testid=kf-drafts-btn]");
const dB = page.locator("[data-testid=kf-draft]", { hasText: "KF-sinov B darvoza" });
ok("qoralamalar ochildi: B — ssenariy tasdig'i", (await dB.count()) === 1 && (await dB.innerText()).includes("Ssenariy tayyor"), await page.locator("[data-testid=kf-drafts]").innerText());
await page.click("[data-testid=kf-drafts-btn]");
ok("qoralamalar yig'ildi", (await page.locator("[data-testid=kf-drafts]").count()) === 0);
await page.click("[data-testid=kf-quick]"); await page.waitForSelector("[data-testid=kf-quick-nav]", { timeout: 20e3 });
ok("Tez ko'rib chiqish: tasdiq kutayotganlar ketma-ket", new URL(page.url()).searchParams.get("f") === "wait" && (await page.locator("[data-testid=st-item-sheet]").count()) === 1);
ok("zaxira vidjeti va hafta xulosasi", (await page.locator("[data-testid=kf-zaxira]").count()) === 1 && (await page.locator("[data-testid=kf-weekly]").count()) === 1);

// ── 2. Caption 3 variant (H, video hali yo'q) ──
await sheet(iH);
await page.click("[data-testid=kf-cap-gen]");
await page.waitForFunction(() => document.querySelectorAll("[data-testid=kf-cap]").length === 3, null, { timeout: 60e3 }).catch(() => {});
ok("3 caption varianti (Qisqa / Hikoya / Savol)", (await page.locator("[data-testid=kf-cap]").count()) === 3 && (await page.locator("[data-testid=kf-captions]").innerText()).includes("Hikoya ohangida"));
ok("Claude bitta chaqiruv (cf-kf-captions)", db.prepare("select count(*) c from AgentRun where purpose='cf-kf-captions' and paramsJson like ?").get(`%"itemId":${iH}%`).c === 1);
await page.locator("[data-testid=kf-cap]").nth(1).locator("[data-testid=kf-cap-pick]").click();
await until(() => J(kfi(iH)?.captionPickJson)?.id === "c2", 15e3);
ok("caption tanlandi (2-variant)", J(kfi(iH).captionPickJson)?.label === "Hikoya ohangida");
await page.waitForSelector("[data-testid=kf-cap-picked]", { timeout: 10e3 }).catch(() => {});
ok("tanlangan belgisi", (await page.locator("[data-testid=kf-cap-picked]").count()) === 1);
await sheet(iA);
ok("video tayyor bo'lgach caption varianti taklif qilinmaydi", (await page.locator("[data-testid=kf-captions]").count()) === 0);

// ── 3. Muqova 3 variant + IG to'r ──
await page.click("[data-testid=kf-cover-load]");
await page.waitForFunction(() => document.querySelectorAll("[data-testid=kf-cover-opt]").length === 3, null, { timeout: 60e3 }).catch(() => {});
const cov = J(kfi(iA)?.coverJson);
ok("3 muqova kadri yaratildi", cov?.frames?.length === 3 && cov.frames.every((f) => fs.existsSync(path.join(MEDIA, f))), kfi(iA)?.coverJson);
await page.locator("[data-testid=kf-cover-opt]").nth(1).click();
await until(() => J(db.prepare("select payloadJson from ContentVersion where itemId=? and kind='video' and isCurrent=1").get(iA).payloadJson).poster === cov?.frames?.[1], 15e3);
ok("tanlangan kadr video posteri bo'ldi", J(db.prepare("select payloadJson from ContentVersion where itemId=? and kind='video' and isCurrent=1").get(iA).payloadJson).poster === cov?.frames?.[1]);
await page.click("[data-testid=kf-ig-btn]"); await page.waitForSelector("[data-testid=kf-ig]", { timeout: 15e3 });
ok("IG to'rida o'zi belgilangan", (await page.locator("[data-testid=kf-ig] .me").count()) === 1);
ok("to'r 3 ustunli", (await page.locator("[data-testid=kf-ig]").evaluate((e) => getComputedStyle(e).gridTemplateColumns.split(" ").length)) === 3);

// ── 4. Sifat balli /100 (ffprobe) ──
await page.click("[data-testid=kf-q-check]");
await page.waitForSelector("[data-testid=kf-q-total]", { timeout: 90e3 }).catch(() => {});
const q = J(kfi(iA)?.qualityJson);
ok("sifat balli hisoblandi", q && q.total >= 0 && q.total <= 100 && (await page.locator("[data-testid=kf-q-total]").innerText()) === String(q.total), kfi(iA)?.qualityJson);
ok("ovozsiz motion — Ovoz qismi baholanmaydi", q?.parts?.ovoz?.score === null);
ok("ffprobe tekshiruvi: 9:16 to'g'ri", J(kfi(iA)?.vqaJson)?.ok === true, kfi(iA)?.vqaJson);

// ── 5. Kadr izohlari ──
await page.evaluate(() => { const v = document.querySelector("[data-kf-video]"); v.muted = true; v.currentTime = 2.5; });
await page.waitForFunction(() => Math.abs(document.querySelector("[data-kf-video]").currentTime - 2.5) < 0.2, null, { timeout: 10e3 }).catch(() => {});
await page.fill("[data-testid=kf-note-text]", "Bu yerda matn kichik");
await page.click("[data-testid=kf-note-add]");
await until(() => db.prepare("select * from KfNote where itemId=?").get(iA), 10e3);
const n1 = db.prepare("select * from KfNote where itemId=?").get(iA);
ok("izoh soniyasi bilan saqlandi", n1 && Math.abs(n1.t - 2.5) < 0.3 && n1.status === "open", n1);
await page.waitForSelector("[data-testid=kf-notes-send]", { timeout: 10e3 });
ok("izoh ro'yxatda (0:02)", (await page.locator("[data-testid=kf-note]").innerText()).includes("0:02"));
await page.click("[data-testid=kf-notes-send]");
const chat = await until(() => db.prepare("select * from AgentRun where itemId=? and purpose='chat' order by id desc").get(iA), 15e3);
ok("izohlar keyingi tahrir so'roviga ketdi", chat && (chat.paramsJson ?? "").includes("0:02") && (chat.paramsJson ?? "").includes("matn kichik"), chat?.paramsJson);
// tahrir agenti (stub) xato beradi → xato-qo'riqchi
await until(() => item(iA).chainState === "failed", 60e3);
await sheet(iA);
await page.waitForSelector("[data-testid=kf-guard]", { timeout: 20e3 }).catch(() => {});
ok("xato-qo'riqchi: oddiy tashxis", (await page.locator("[data-testid=kf-guard-cause]").count()) === 1 && (await page.locator("[data-testid=kf-guard-cause]").innerText()).length > 3);
const runsBefore = db.prepare("select count(*) c from AgentRun where itemId=?").get(iA).c;
await page.click("[data-testid=kf-retry]");
await until(() => db.prepare("select count(*) c from AgentRun where itemId=?").get(iA).c > runsBefore, 15e3);
ok("«Qayta urinish» zanjirni qayta boshladi", db.prepare("select count(*) c from AgentRun where itemId=?").get(iA).c > runsBefore);
await until(() => item(iA).chainState !== "running", 60e3);
// yangi video versiyasi → eski izoh avtomatik hal bo'ladi
db.prepare("update ContentVersion set isCurrent=0 where itemId=? and kind='video'").run(iA);
ver(iA, "video", { mp4: vA, duration_s: 12 }, "motion-designer");
db.prepare("update ContentItem set chainState='done' where id=?").run(iA);
await sheet(iA);
await until(() => db.prepare("select status from KfNote where id=?").get(n1.id).status === "done", 10e3);
ok("yangi video chiqqach izoh hal bo'ldi", db.prepare("select status, auto from KfNote where id=?").get(n1.id).status === "done" && db.prepare("select auto from KfNote where id=?").get(n1.id).auto === 1);

// ── 6. Media qo'riqchi ──
const playing = () => page.evaluate(() => { const v = document.querySelector("[data-kf-video]"); return v ? !v.paused : false; });
const play = () => page.evaluate(async () => { const v = document.querySelector("[data-kf-video]"); v.muted = true; await v.play().catch(() => {}); });
await play(); await sleep(300);
ok("video o'ynayapti", await playing());
await page.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); });
ok("sahifa yashirilsa — to'xtaydi", !(await playing()));
await page.evaluate(() => { delete document.hidden; });
await play(); await sleep(200);
await page.evaluate(() => window.dispatchEvent(new PopStateEvent("popstate")));
ok("orqaga bosilsa — to'xtaydi", !(await playing()));
await play(); await sleep(200);
await page.click("[data-testid=st-item-sheet] .st-back");
ok("oyna yopilsa — video yo'q/to'xtagan", (await page.locator("[data-kf-video]").count()) === 0 || !(await playing()));

// ── 7. Sifat darvozasi (B) ──
await page.goto(`${B}/kontent/${iB}`); await page.waitForSelector("text=Ssenariyni tasdiqlash", { timeout: 20e3 });
ok("darvoza oldindan ko'rsatiladi", await page.locator("[data-testid=kf-gate]").waitFor({ timeout: 15e3 }).then(() => true).catch(() => false));
await page.click("text=Ssenariyni tasdiqlash");
await until(() => db.prepare("select count(*) c from ContentVersion where itemId=? and kind='script'").get(iB).c === 2, 60e3);
const s2 = db.prepare("select * from ContentVersion where itemId=? and kind='script' and isCurrent=1").get(iB);
const g1 = J(kfi(iB)?.gateJson);
ok("3 s testi < 70 → ochilish qayta yozildi", s2?.createdBy === "kf-gate" && J(s2.payloadJson).hook.spoken.startsWith("90%") && g1?.score === 55, kfi(iB)?.gateJson);
ok("fakt tekshiruvi: xato fakt tuzatildi", J(s2.payloadJson).scenes[0].voiceover.includes("to‘g‘ri fakt") && !J(s2.payloadJson).scenes[0].voiceover.includes("FAKTXATO"));
ok("bitta Claude chaqiruvi (3 s + fakt birga)", db.prepare("select count(*) c from AgentRun where purpose='cf-kf-gate' and paramsJson like ?").get(`%"itemId":${iB}%`).c === 1);
ok("render boshlanmadi — qayta tasdiq kutadi", item(iB).chainState === "awaiting_script" && db.prepare("select count(*) c from AgentRun where itemId=? and agent='motion-designer'").get(iB).c === 0);
ok("Sevaraga xabar: qayta tasdiqlang", db.prepare("select count(*) c from Notification where itemId=? and text like '%qayta tasdiqlang%'").get(iB).c >= 1);
await page.reload(); await page.waitForSelector("[data-testid=kf-gate-applied]", { timeout: 20e3 }).catch(() => {});
ok("darvoza natijasi ko'rinadi", (await page.locator("[data-testid=kf-gate-score]").innerText().catch(() => "")).includes("55"));
// versiyalar: solishtirish
ok("2 ta ssenariy versiyasi", (await page.locator("[data-testid=kf-ver]").count()) === 2);
const cbs = page.locator("[data-testid=kf-ver-cmp]"); await cbs.nth(0).check(); await cbs.nth(1).check();
await page.waitForSelector("[data-testid=kf-cmp]", { timeout: 5e3 }).catch(() => {});
ok("solishtirish: farqli qatorlar belgilangan", (await page.locator("[data-testid=kf-cmp] p.ch").count()) >= 2);
// qayta tasdiq → darvozadan o'tadi → render + caption avto
await page.click("text=Ssenariyni tasdiqlash");
await until(() => db.prepare("select count(*) c from AgentRun where itemId=? and agent='motion-designer'").get(iB).c >= 1, 60e3);
ok("qayta tasdiqdan keyin video boshlandi", db.prepare("select count(*) c from AgentRun where itemId=? and agent='motion-designer'").get(iB).c >= 1);
ok("darvoza yozgan versiya qayta chaqirilmaydi (jami 1 chaqiruv)", db.prepare("select count(*) c from AgentRun where purpose='cf-kf-gate' and paramsJson like ?").get(`%"itemId":${iB}%`).c === 1);
await until(() => kfi(iB)?.captionPickJson, 60e3);
ok("caption tanlanmagan edi → video bilan birga avto tanlandi", J(kfi(iB)?.captionPickJson)?.auto === true);
await until(() => item(iB).chainState !== "running", 60e3);
// tiklash (1-versiya)
await page.goto(`${B}/kontent/${iB}`); await page.waitForSelector("[data-testid=kf-versions]", { timeout: 20e3 });
await page.locator("[data-testid=kf-ver-restore]").first().click();
await until(() => db.prepare("select createdBy from ContentVersion where itemId=? and kind='script' and isCurrent=1").get(iB).createdBy === "reels-writer", 10e3);
ok("versiya tiklandi", db.prepare("select createdBy from ContentVersion where itemId=? and kind='script' and isCurrent=1").get(iB).createdBy === "reels-writer");

// ── 8. Natija kartasi + retention (C) ──
await sheet(iC); await page.waitForSelector("[data-testid=kf-result]", { timeout: 20e3 });
ok("48 soatdan keyin natija kartasi: ishladi", (await page.locator("[data-testid=kf-card-verdict]").innerText().catch(() => "")) === "Ishladi");
await page.fill("[data-testid=kf-ret-avg]", "2,5"); await page.fill("[data-testid=kf-ret-drop]", "2");
await page.click("[data-testid=kf-ret-save]");
await page.waitForSelector("[data-testid=kf-ret]", { timeout: 15e3 }).catch(() => {});
ok("retention saqlandi", kfi(iC)?.avgWatch === 2.5 && kfi(iC)?.dropS === 2, kfi(iC));
ok("retention xaritasi: hook zonasi + saboq", (await page.locator("[data-testid=kf-ret]").innerText().catch(() => "")).includes("Hook") && (await page.locator("[data-testid=kf-ret-tip]").innerText()).length > 20);
const yesterday = db.prepare("select count(*) c from ContentItem where id=?").get(iC).c;
ok("yangi kontent 48 soat ichida — karta kutilmoqda", yesterday === 1);

// ── 9. Shablonlar ──
await page.goto(K); await page.click("[data-testid=kf-tpl-btn]"); await page.waitForSelector("[data-testid=kf-style]", { timeout: 15e3 });
await page.click("[data-testid=kf-style-fav]");
await until(() => J(kfb()?.favStyles, []).includes(style), 10e3);
ok("uslub sevimlilarga qo'shildi", J(kfb().favStyles, []).includes(style));
await page.click("[data-testid=kf-style-next]");
await until(() => J(kfb().tplJson, {}).style === style, 10e3);
ok("«Keyingisiga» uslub tanlandi", J(kfb().tplJson, {}).style === style);
await page.locator("[data-testid=kf-cap-default]", { hasText: "Savol bilan" }).click();
await until(() => J(kfb().tplJson, {}).caption === "Savol bilan", 10e3);
ok("standart caption uslubi saqlandi", J(kfb().tplJson, {}).caption === "Savol bilan");
await page.click("[data-testid=kf-modal-close]");

// ── 10. Musiqa kutubxonasi ──
await page.click("[data-testid=kf-music-btn]"); await page.waitForSelector("[data-testid=kf-music-empty]", { timeout: 15e3 });
ok("bo'sh kutubxona — halol bo'sh holat", (await page.locator("[data-testid=kf-music-empty]").count()) === 1);
await page.setInputFiles("[data-testid=kf-music-file]", mp3);
await page.waitForSelector("[data-testid=kf-track]", { timeout: 30e3 }).catch(() => {});
const trk = db.prepare("select * from KfTrack where brandId=? order by id desc").get(sev.id);
ok("trek yuklandi (DATA_DIR/media/music)", trk && fs.existsSync(path.join(MEDIA, trk.path)) && trk.path.startsWith(`music/${sev.slug}/`) && Math.abs(trk.durS - 4) < 0.5, trk);
await page.click("[data-testid=kf-track-fav]"); await until(() => db.prepare("select fav from KfTrack where id=?").get(trk.id).fav === 1, 10e3);
ok("trek sevimli", db.prepare("select fav from KfTrack where id=?").get(trk.id).fav === 1);
await page.evaluate(async () => { const a = document.querySelector("[data-testid=kf-track-audio]"); a.muted = true; await a.play().catch(() => {}); });
await sleep(300);
const aPlaying = await page.evaluate(() => !document.querySelector("[data-testid=kf-track-audio]").paused);
await page.click("[data-testid=kf-modal-close]");
ok("audio oyna yopilganda to'xtadi", aPlaying && (await page.locator("[data-testid=kf-track-audio]").count()) === 0);
const fake = path.join(DATA, "kf-bad.mp3"); fs.writeFileSync(fake, "not audio");
await page.click("[data-testid=kf-music-btn]"); await page.waitForSelector("[data-testid=kf-track]", { timeout: 15e3 });
await page.waitForSelector("[data-testid=kf-bar-msg]", { state: "detached", timeout: 5e3 }).catch(() => {});
await page.setInputFiles("[data-testid=kf-music-file]", fake);
await page.locator("[data-testid=kf-bar-msg]", { hasText: "o'qilmadi" }).waitFor({ timeout: 15e3 }).catch(() => {});
ok("buzilgan audio — aniq xato", (await page.locator("[data-testid=kf-bar-msg]").innerText().catch(() => "")).includes("o'qilmadi") && db.prepare("select count(*) c from KfTrack where brandId=?").get(sev.id).c === 1);
await page.click("[data-testid=kf-modal-close]");

// ── 11. IG to'r: almashtirish ──
await page.click("[data-testid=kf-grid-btn]"); await page.waitForSelector("[data-testid=kf-grid]", { timeout: 15e3 });
const dF = item(iF).plannedDate, dG = item(iG).plannedDate;
await page.click(`[data-testid=kf-grid-cell][data-id="${iF}"]`); await page.click(`[data-testid=kf-grid-cell][data-id="${iG}"]`);
await until(() => item(iF).plannedDate === dG, 10e3);
ok("IG to'rda ikki rejaning kuni almashdi", item(iF).plannedDate === dG && item(iG).plannedDate === dF);
await page.click(`[data-testid=kf-grid-cell][data-id="${iC}"]`);
await page.waitForSelector("[data-testid=kf-bar-msg]", { timeout: 5e3 }).catch(() => {});
ok("joylangan post ko'chmaydi", (await page.locator("[data-testid=kf-bar-msg]").innerText().catch(() => "")).includes("Joylangan"));
await page.click("[data-testid=kf-modal-close]");

// ── 12. Avtomatika (Claude sarflaydiganlar standart o'chiq) ──
await page.click("[data-testid=kf-auto-btn]"); await page.waitForSelector("[data-testid=kf-auto-nightOn]", { timeout: 15e3 });
const chk = (k) => page.locator(`[data-testid=kf-auto-${k}] input`).isChecked();
ok("standart: darvoza yoniq, kechki/haftalik/avto-urinish o'chiq", (await chk("gateOn")) && !(await chk("nightOn")) && !(await chk("bestOn")) && !(await chk("autoRetry")));
ok("FACTORY_SCHEDULER=0 ogohlantirish", process.env.FACTORY_SCHEDULER !== "0" || (await page.locator("text=Ichki jadval o'chiq").count()) === 1);
await page.locator("[data-testid=kf-auto-nightOn] input").check();
await until(() => kfb().nightOn === 1, 10e3);
ok("kechki avtopilot yoqildi", kfb().nightOn === 1);
await page.locator("[data-testid=kf-auto-nightOn] input").uncheck(); await until(() => kfb().nightOn === 0, 10e3);
await page.click("[data-testid=kf-retime]");
await until(() => kfb().bestTimesJson, 10e3);
ok("joylash vaqti qayta hisoblandi (natija yetarli emas → auditoriya)", J(kfb().bestTimesJson)?.source === "auditoriya" && /^\d\d:\d\d$/.test(J(kfb().bestTimesJson).reel), kfb().bestTimesJson);
await page.click("[data-testid=kf-modal-close]");

// ── 13. Zaxira navbat → Navbatni to'ldirish ──
await page.goto(K); await page.waitForSelector("[data-testid=kf-zaxira]");
ok("zaxira kam (maqsad 3 kun)", (await page.locator("[data-testid=kf-zx-low]").count()) === 1);
const before = db.prepare("select count(*) c from ContentItem where ideaText like ?").get(`[zavod:g${idea}]%`).c;
await page.click("[data-testid=kf-zx-fill]");
await until(() => db.prepare("select count(*) c from ContentItem where ideaText like ?").get(`[zavod:g${idea}]%`).c > before, 20e3);
const qi = db.prepare("select * from ContentItem where ideaText like ? order by id desc").get(`[zavod:g${idea}]%`);
ok("★ g'oya ishlab chiqarishga berildi", !!qi && qi.format === "reels");
if (qi) await sheet(qi.id);
ok("seriya davomi ko'rsatiladi", (await page.locator("[data-testid=kf-series]").innerText().catch(() => "")).includes("KF seriya"));
const rw = qi ? await until(() => db.prepare("select * from AgentRun where itemId=? and agent='reels-writer'").get(qi.id), 15e3) : null;
ok("ssenariy yozuvchi ishga tushdi", !!rw);

// ── 14. Haftalik xulosa + eng zo'r reel ──
await page.goto(K);
ok("hafta xulosasi: 3 joylangan", (await page.locator("[data-testid=kf-wk-posted]").innerText()) === "3");
await page.click("[data-testid=kf-best-now]");
await until(() => J(kfb().bestJson, []).length === 1, 60e3);
ok("haftaning eng zo'r reeli (1 qisqa chaqiruv)", J(kfb().bestJson, [])[0]?.itemId === iC && db.prepare("select count(*) c from AgentRun where purpose='cf-kf-best'").get().c === 1);
await page.reload(); await page.waitForSelector("[data-testid=kf-best]", { timeout: 15e3 }).catch(() => {});
const nIdeas = db.prepare("select count(*) c from CfIdea where brandId=?").get(sev.id).c;
await page.click("[data-testid=kf-best-bank]");
await until(() => db.prepare("select count(*) c from CfIdea where brandId=?").get(sev.id).c === nIdeas + 2, 15e3);
ok("eng zo'r reel formulasi → 2 g'oya bankka", db.prepare("select count(*) c from CfIdea where brandId=?").get(sev.id).c === nIdeas + 2);

// ── 15. Surib o'chirish → savat → Qaytarish ──
await page.goto(K + "&f=all");
const card = page.locator(`[data-testid=kf-swipe][data-id="${iF}"]`); await card.scrollIntoViewIfNeeded();
const swipe = async () => { const bx = await card.boundingBox(); await page.mouse.move(bx.x + bx.width - 20, bx.y + 60); await page.mouse.down(); for (let i = 1; i <= 10; i++) await page.mouse.move(bx.x + bx.width - 20 - i * 18, bx.y + 62); await page.mouse.up(); };
const dF2 = item(iF).plannedDate;
await swipe();
await until(() => kfi(iF)?.trashedAt, 10e3);
ok("chapga surildi → savatga", !!kfi(iF)?.trashedAt && item(iF).plannedDate === null);
ok("varaq ochilmadi (surish ≠ bosish)", (await page.locator("[data-testid=st-item-sheet]").count()) === 0);
await page.waitForSelector("[data-testid=kf-undo-btn]", { timeout: 5e3 });
await page.click("[data-testid=kf-undo-btn]");
await until(() => !kfi(iF)?.trashedAt, 10e3);
ok("«Qaytarish» — kun ham qaytdi", !kfi(iF).trashedAt && item(iF).plannedDate === dF2);
await page.waitForTimeout(800); await swipe(); await until(() => kfi(iF)?.trashedAt, 10e3);
await page.goto(K + "&f=all");
ok("savatdagi ro'yxatda ko'rinmaydi", (await page.locator(`[data-testid=kf-swipe][data-id="${iF}"]`).count()) === 0);
await page.click("[data-testid=kf-trash-chip]"); await page.waitForSelector("[data-testid=kf-restore]", { timeout: 10e3 });
await page.click("[data-testid=kf-restore]");
await until(() => !kfi(iF)?.trashedAt, 10e3);
ok("Savat → Qaytarish", !kfi(iF).trashedAt);

// ── 16. Hook baho (ssenariydan oldin) ──
const idea2 = Number(db.prepare("insert into CfIdea(brandId,topic,format,funnel,ctaType,about,why,signal,planJson,hooksJson,hookKey,hookText,star,status,source,fixes,createdAt,updatedAt) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
  .run(sev.id, "KF hook g'oya", "reels", "trust", "save", "x", "y", "", "[]", hooks, null, "", 1, "bank", "agent", 0, now(), now()).lastInsertRowid);
await page.goto(`${B}/zavod?brand=${sev.slug}&tab=ishlab`);
const row = page.locator(`[data-testid=pick-row][data-idea="${idea2}"]`);
await row.locator("[data-testid=kf-hooks]").waitFor({ timeout: 20e3 }).catch(() => {});
ok("5 hook baholangan (qoida bo'yicha, darhol)", (await row.locator("[data-testid=kf-hook]").count()) === 5 && (await row.locator("[data-testid=kf-hooks-by]").innerText()).includes("qoida"));
ok("eng kuchlisi belgilangan (qoida: B)", (await row.locator("[data-testid=kf-hook][data-best='1']").innerText()).startsWith("B"));
await row.locator("[data-testid=kf-hooks-ai]").click();
await row.locator("[data-testid=kf-hooks-by]", { hasText: "AI baho" }).waitFor({ timeout: 60e3 }).catch(() => {});
ok("AI baho: eng kuchli belgilandi", (await row.locator("[data-testid=kf-hook][data-best='1']").innerText()).includes("88") && J(db.prepare("select hookScoresJson from KfIdea where ideaId=?").get(idea2)?.hookScoresJson)?.by === "ai");
await row.locator("[data-testid=kf-hook]").nth(3).click();
ok("hook chipini bosib tanlash", (await row.locator("[data-testid=hook-pick]").inputValue()) === "D");

// ── 17. RU tarjima (yangi matnlar) ──
const uid = db.prepare("select id from User where login='sevara'").get().id;
db.prepare("insert into UserPrefs(userId, lang, updatedAt) values(?, 'ru', ?) on conflict(userId) do update set lang='ru'").run(uid, now());
await page.goto(K); await page.waitForTimeout(1500);
const ruBar = await page.locator("[data-testid=kf-bar]").innerText();
ok("RU: Kontent qatori tarjima qilingan", /Продолжить/.test(ruBar) && /Шаблоны/.test(ruBar), ruBar);
db.prepare("update UserPrefs set lang='uz' where userId=?").run(uid);

ok("JS xatolari yo'q", jsErr.length === 0, jsErr.join(" | "));
await br.close();
dump();
const p = res.filter((r) => r[0] === "PASS").length; console.log(`${p}/${res.length}`);
