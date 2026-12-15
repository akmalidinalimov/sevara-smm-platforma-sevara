// Kontent zavodi — Modul C (ishlab chiqarish): haftalik avtopilot, ko'prik g'oya → kontent → mavjud zanjir,
// tanqidchi sikli (ssenariy: cf-critic, tayyor kontent: qa-reviewer) — ≤2 avtomatik tuzatish, keyin Sevaraga.
import { chromium } from "playwright";
const B = process.env.BASE_URL ?? "http://localhost:3100"; const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 200)]);
const D = (await import("better-sqlite3")).default;
const db = new D(process.env.TEST_DB ?? "data/app.db");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => new Date().toISOString();
const brand = db.prepare("select * from Brand where slug='sevara-shuhratbekovna'").get();
const idea = (id) => db.prepare("select * from CfIdea where id=?").get(id);
const crit = (id) => JSON.parse(idea(id).criticJson || "{}");
const waitFor = async (fn, ms = 90e3, step = 1000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = fn(); if (v) return v; await sleep(step); } return fn(); };

// ── seed: 3 seriya + 11 g'oya (bank modulisiz, to'g'ridan-to'g'ri) ──
const ser = ["Yo'lim", "Green Leaf natijalari", "Ona va lider"].map((n) => db.prepare("insert into CfSeries (brandId, name, format, desc, active, createdAt) values (?, ?, 'any', '', 1, ?)").run(brand.id, n, now()).lastInsertRowid);
const hooks = (t) => JSON.stringify(["A", "B", "C", "D", "E"].map((k, i) => ({ key: k, type: ["mif", "raqam", "siz", "savol", "kinoya"][i], text: `${k}-hook: ${t}` })));
const ins = (o) => db.prepare(`insert into CfIdea (brandId, seriesId, topic, format, length, funnel, ctaType, about, why, signal, planJson, hooksJson, hookKey, hookText, star, taste, status, source, fixes, createdAt, updatedAt)
  values (@brandId, @seriesId, @topic, @format, @length, @funnel, @ctaType, @about, @why, @signal, @planJson, @hooksJson, @hookKey, '', @star, @taste, 'bank', @source, 0, @t, @t)`).run({
  brandId: brand.id, seriesId: null, length: null, funnel: "attention", ctaType: "share", about: "qisqa tavsif", why: "auditoriya so'raydi", signal: "", planJson: "[]", hookKey: null, star: 0, taste: null, source: "agent", t: now(), ...o, hooksJson: hooks(o.topic),
}).lastInsertRowid;
const fmts = ["carousel", "reels", "carousel", "post", "carousel", "stories", "carousel", "reels", "carousel", "carousel"];
const ids = fmts.map((f, i) => ins({ topic: `ZS g'oya ${i + 1}`, format: f, seriesId: ser[i % 3], star: i === 4 ? 1 : 0, funnel: ["attention", "trust", "sale"][i % 3] }));
const bad = ins({ topic: "ZS yoqmagan", format: "carousel", seriesId: ser[0], taste: "disliked", star: 1 });

const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const page = await (await br.newContext({ viewport: { width: 1360, height: 900 } })).newPage();
const jsErr = []; page.on("pageerror", (e) => jsErr.push(e.message)); page.on("dialog", (d) => d.accept());
await page.goto(B + "/login"); await page.fill("input[name=login]", "sevara"); await page.fill("input[name=password]", process.env.TEST_PW);
await page.click("button[type=submit], button:has-text('Kirish')"); await page.waitForURL((u) => !u.pathname.startsWith("/login"));
const S = `brand=${brand.slug}`;
const msgOk = async () => (await page.waitForSelector("[data-testid=ishlab-msg]", { timeout: 30e3 })).textContent();

// ── 1. Hafta tabi va avtopilot reja ──
await page.goto(`${B}/zavod?${S}&tab=hafta`);
ok("Hafta va Ishlab tablari", (await page.locator("[data-testid=zavod-tabs] a", { hasText: "Hafta" }).count()) === 1 && (await page.locator("[data-testid=zavod-tabs] a", { hasText: "Ishlab chiqarish" }).count()) === 1);
ok("reja yo'q holati", await page.locator("[data-testid=week-empty]").isVisible());
await page.click("[data-testid=week-build]"); await page.waitForSelector("[data-testid=week-card]", { timeout: 30e3 });
let w = db.prepare("select * from CfWeek where brandId=? order by id desc").get(brand.id);
ok("hafta qoralamasi yaratildi", w?.status === "draft" && JSON.parse(w.ideaIds).length === 7, w?.ideaIds);
ok("hafta dushanbadan", new Date(w.weekStart + "T00:00:00Z").getUTCDay() === 1, w.weekStart);
ok("7 qator ko'rinadi", (await page.locator("[data-testid=week-row]").count()) === 7);
ok("yoqmagan g'oya tanlanmadi", !JSON.parse(w.ideaIds).includes(bad));
ok("★ g'oya birinchi kunda", JSON.parse(w.ideaIds)[0] === ids[4], w.ideaIds);
const wSer = JSON.parse(w.ideaIds).map((i) => idea(i).seriesId);
ok("qo'shni kunlar bir seriyada emas", !wSer.some((s, i) => s === wSer[i - 1]), wSer.join(","));
ok("Sevaraga bildirishnoma (tasdiq)", db.prepare("select count(*) c from Notification where link like '%tab=hafta%' and kind='review'").get().c >= 1);
// rad etish → qayta tuzish
await page.click("[data-testid=week-reject]"); await page.waitForSelector("[data-testid=week-empty]", { timeout: 30e3 });
ok("rad etildi, g'oyalar bankka", db.prepare("select status from CfWeek where id=?").get(w.id).status === "rejected" && db.prepare("select count(*) c from CfIdea where weekId=?").get(w.id).c === 0);
await page.click("[data-testid=week-build]"); await page.waitForSelector("[data-testid=week-card]", { timeout: 30e3 });
w = db.prepare("select * from CfWeek where brandId=? and status='draft' order by id desc").get(brand.id);
// hook almashtirish
const row0 = JSON.parse(w.ideaIds)[0];
await page.locator("[data-testid=week-row]").first().locator("[data-testid=hook-pick]").selectOption("C");
await waitFor(() => idea(row0).hookKey === "C", 15e3, 300);
ok("hook C tanlandi", idea(row0).hookKey === "C" && idea(row0).hookText.startsWith("C-hook"), idea(row0).hookKey);
// almashtirish
const before = JSON.parse(w.ideaIds)[1];
await page.locator("[data-testid=week-row]").nth(1).locator("[data-testid=week-swap]").click(); await msgOk();
const after = JSON.parse(db.prepare("select ideaIds from CfWeek where id=?").get(w.id).ideaIds);
ok("2-o'rin almashtirildi", after[1] !== before && idea(before).weekId === null && idea(after[1]).weekId === w.id, `${before}→${after[1]}`);

// ── 2. Tasdiq → ko'prik → mavjud zanjir ──
await page.click("[data-testid=week-approve]"); await page.waitForSelector("[data-testid=week-status]:has-text('Tasdiqlangan')", { timeout: 60e3 });
const wIds = JSON.parse(db.prepare("select ideaIds from CfWeek where id=?").get(w.id).ideaIds);
const prod = wIds.map(idea);
ok("hafta tasdiqlandi", db.prepare("select status, approvedAt from CfWeek where id=?").get(w.id).status === "approved");
ok("7 g'oya ishlab chiqarishda", prod.every((i) => i.status === "production" && i.itemId), prod.map((i) => i.status).join(","));
const items = prod.map((i) => db.prepare("select * from ContentItem where id=?").get(i.itemId));
ok("kontent [zavod:g] belgisi bilan", items.every((it, k) => it.ideaText.startsWith(`[zavod:g${prod[k].id}]`)));
ok("kunlar tartib bilan", items.every((it, k) => it.plannedDate === new Date(Date.parse(w.weekStart + "T00:00:00Z") + k * 864e5).toISOString().slice(0, 10)), items.map((x) => x.plannedDate).join(","));
ok("tanlangan hook kontentga o'tdi", items[0].hook.startsWith("C-hook"), items[0].hook);
ok("funnel → maqsad", items.every((it, k) => it.purpose === { attention: "awareness", trust: "engagement", sale: "conversion" }[prod[k].funnel]));
ok("reels: motion + davomiylik", items.filter((x) => x.format === "reels").every((x) => x.production === "motion" && [20, 40, 60].includes(x.durationS)));
ok("mavjud zanjir ishga tushdi", items.every((it) => db.prepare("select count(*) c from AgentRun where itemId=? and purpose='chain'").get(it.id).c >= 1));

// ── 3. Ishlab tabi: holatlar; karusel QA o'tdi → tasdig'ingizni kutmoqda ──
const car = prod.find((i) => i.format === "carousel");
await waitFor(() => db.prepare("select chainState from ContentItem where id=?").get(car.itemId).chainState === "done", 180e3);
await page.goto(`${B}/zavod?${S}&tab=ishlab`);
ok("ishlab tabi ochildi", await page.locator("[data-testid=ishlab-tab]").isVisible());
ok("holat: tasdig'ingizni kutmoqda", crit(car.id).state === "await_final", JSON.stringify(crit(car.id)).slice(0, 150));
ok("UI qatorida holat", (await page.locator(`[data-testid=ishlab-row][data-idea='${car.id}'] [data-testid=ishlab-state]`).textContent()).includes("Tayyor"));

// ── 4. QA yomon → avtomatik tuzatish (mavjud tahrirlash chati) → qayta QA o'tdi ──
const qv = db.prepare("select id from ContentVersion where itemId=? and kind='qa' and isCurrent=1").get(car.itemId).id;
db.prepare("update ContentVersion set isCurrent=0 where itemId=? and kind='qa'").run(car.itemId);
db.prepare("insert into ContentVersion (itemId, kind, payloadJson, isCurrent, createdBy, createdAt) values (?, 'qa', ?, 1, 'qa-reviewer', ?)").run(car.itemId, JSON.stringify({ verdict: "fail", score: 55, issues: [{ severity: "major", check: "design", location: "slayd 3", quote: "", problem: "matn o'qilmaydi", fix: "kontrastni oshiring" }], strengths: [], notes: "", confidence: "medium" }), now());
await page.click("[data-testid=ishlab-sync]"); await msgOk();
await waitFor(() => crit(car.id).state === "fixing", 70e3);
ok("tuzatish boshlandi", crit(car.id).state === "fixing" && crit(car.id).final.rounds === 1, JSON.stringify(crit(car.id).final));
ok("tanqidchi izohi chatga yozildi", db.prepare("select count(*) c from ChatMessage where itemId=? and text like '%Tanqidchi (1/2%'").get(car.itemId).c === 1);
ok("carousel-designer + qa qayta navbatda", db.prepare("select count(*) c from AgentRun where itemId=? and purpose='chat' and agent='carousel-designer'").get(car.itemId).c === 1);
await waitFor(() => db.prepare("select id from ContentVersion where itemId=? and kind='qa' and isCurrent=1").get(car.itemId)?.id > qv + 1 && db.prepare("select chainState from ContentItem where id=?").get(car.itemId).chainState === "done", 120e3);
await page.reload();
ok("qayta QA o'tdi → tasdiqqa", crit(car.id).state === "await_final" && idea(car.id).fixes === 1, JSON.stringify(crit(car.id)).slice(0, 160));
ok("'tuzatildi' bildirishnomasi", db.prepare("select count(*) c from Notification where itemId=? and text like '%tuzatildi%'").get(car.itemId).c >= 1);

// ── 5. Tanlangan g'oya → ko'prik (UI) → ssenariy tanqidchisi: 2 tuzatish → Sevaraga ──
const solo = ins({ topic: "ZS reels yakka", format: "reels", seriesId: ser[1], source: "owner", length: "short" });
await page.goto(`${B}/zavod?${S}&tab=ishlab`);
const pr = page.locator(`[data-testid=pick-row][data-idea='${solo}']`);
ok("o'zi qo'shgan g'oya tanlanganlarda", (await pr.count()) === 1);
await pr.locator("[data-testid=hook-pick]").selectOption("B"); await pr.locator("[data-testid=produce-btn]").click(); await msgOk();
const sItem = () => db.prepare("select * from ContentItem where id=?").get(idea(solo).itemId);
ok("reels ishlab chiqarishga berildi", idea(solo).status === "production" && sItem().hook.startsWith("B-hook") && sItem().durationS === 20);
// stub ssenariy (reels-writer) tuzilmasiz → avtomatik tekshiruv fail → 2 tuzatish → odamga
// sinov serverida ichki jadval o'chiq (FACTORY_SCHEDULER=0) — holatni tabni ochib (sync) suramiz
const tick = async () => { await page.goto(`${B}/zavod?${S}&tab=ishlab`).catch(() => {}); };
for (let k = 0; k < 120 && crit(solo).state !== "human"; k++) { await tick(); await sleep(2000); }
const cs = crit(solo);
ok("tanqidchi 2 marta tuzattirdi, keyin Sevaraga", cs.state === "human" && cs.script.rounds === 2, JSON.stringify(cs).slice(0, 200));
ok("cf-critic 3 marta ishladi", db.prepare("select count(*) c from AgentRun where purpose='cf-critic' and paramsJson like ?").get(`%"ideaId":${solo},%`).c === 3);
ok("reels-writer tahrir 2 marta", db.prepare("select count(*) c from AgentRun where itemId=? and purpose='chat' and agent='reels-writer'").get(sItem().id).c === 2);
ok("ssenariy tasdig'i kutilmoqda (mavjud oqim)", sItem().chainState === "awaiting_script");
ok("Sevaraga 'siz ko'ring' xabari", db.prepare("select count(*) c from Notification where itemId=? and kind='bad' and text like '%siz ko''ring%'").get(sItem().id).c >= 1);
await page.reload();
ok("UI: siz ko'ring + yana urinish", (await page.locator(`[data-testid=ishlab-row][data-idea='${solo}'] [data-testid=critic-retry]`).count()) === 1);

// ── 6. Yaxshi ssenariy → tanqidchi PASS → ssenariy tasdig'ingizga ──
const words = (n) => Array.from({ length: n }, (_, i) => `so‘z${i}`).join(" ");
db.prepare("update ContentVersion set isCurrent=0 where itemId=? and kind='script'").run(sItem().id);
db.prepare("insert into ContentVersion (itemId, kind, payloadJson, isCurrent, createdBy, createdAt) values (?, 'script', ?, 1, 'reels-writer', ?)").run(sItem().id, JSON.stringify({ title: "t", duration_s: 20, hook: { visual: "v", spoken: "Siz ham shu xatoni qilasizmi?", on_screen: "Xato" }, scenes: [{ n: 1, voiceover: words(15) + " 3 ta sabab." }, { n: 2, voiceover: words(14) }, { n: 3, voiceover: "Buni yaqiningizga yuboring." }], cta: "Yaqiningizga yuboring" }), now());
await page.click("[data-testid=ishlab-sync]"); await msgOk();
for (let k = 0; k < 30 && crit(solo).state !== "await_script"; k++) { await sleep(2000); await tick(); }
ok("tanqidchi PASS → ssenariy tasdig'ingizga", crit(solo).state === "await_script" && crit(solo).script.score === 91, JSON.stringify(crit(solo).script));
ok("ssenariy tayyor bildirishnomasi", db.prepare("select count(*) c from Notification where itemId=? and kind='review' and text like '%tanqidchi 91/100%'").get(sItem().id).c >= 1);
await page.reload();
ok("UI: ssenariyni ko'rish va tasdiqlash havolasi", (await page.locator(`[data-testid=ishlab-row][data-idea='${solo}'] [data-testid=ishlab-open]`).textContent()).includes("Ssenariy"));

// ── 7. Sevara tasdiqladi → g'oya bajarildi ──
db.prepare("update ContentItem set status='approved' where id=?").run(car.itemId);
await page.click("[data-testid=ishlab-sync]"); await msgOk();
await waitFor(() => idea(car.id).status === "done", 70e3);
ok("tasdiqlangan kontent → g'oya done", idea(car.id).status === "done");
// kontent o'chirilsa — g'oya bankka qaytadi
const other = prod.find((i) => i.id !== car.id && i.format !== "reels");
await waitFor(() => db.prepare("select count(*) c from AgentRun where itemId=? and status in ('queued','running')").get(other.itemId).c === 0, 120e3);
db.prepare("delete from ContentItem where id=?").run(other.itemId);
await page.click("[data-testid=ishlab-sync]"); await msgOk();
await waitFor(() => idea(other.id).status === "bank", 70e3); // ichki jadval ham shu ishni qiladi (bir vaqtda bo'lsa navbat)
ok("o'chirilgan kontent → g'oya bankka", idea(other.id).status === "bank" && idea(other.id).itemId === null);
ok("amallar jurnalda", db.prepare("select count(*) c from AuditLog where action like 'zavod_week_%' or action='zavod_produce'").get().c >= 4);

// ── 8. telefon, JS ──
await page.setViewportSize({ width: 390, height: 844 });
for (const t of ["hafta", "ishlab"]) { await page.goto(`${B}/zavod?${S}&tab=${t}`); ok(`telefonda surishsiz (${t})`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)); }
ok("JS xatosiz", jsErr.length === 0, jsErr.join(" | "));
await br.close();
// kutayotgan zanjirlar tugashini kutamiz (keyingi sinovga xalal bermasin)
await waitFor(() => db.prepare("select count(*) c from AgentRun where status in ('queued','running')").get().c === 0, 180e3, 2000);
for (const r of res) console.log(r.join(" | "));
console.log(`${res.filter((r) => r[0] === "PASS").length}/${res.length} o'tdi`);
