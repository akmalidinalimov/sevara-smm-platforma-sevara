// M12 (SPEC v2.2): F59 Hamkorlar voronkasi — lidlar, R25, D67/D68, partners maqsadi avto, mobil, ru
import path from "node:path"; import os from "node:os";
import { chromium } from "playwright";
const B = process.env.BASE_URL ?? "http://localhost:3100"; const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 200)]);
const D = (await import("better-sqlite3")).default;
const db = new D(process.env.TEST_DB ?? "data/app.db");
const wait = async (fn, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = fn(); if (v) return v; await new Promise((r) => setTimeout(r, 800)); } return null; };
const brand = (slug) => db.prepare("select * from Brand where slug=?").get(slug);
const now5 = new Date(Date.now() + 5 * 3600e3); const month = now5.toISOString().slice(0, 7);
const yest = new Date(Date.now() + 5 * 3600e3 - 86400e3).toISOString().slice(0, 10);
const tomorrow = new Date(Date.now() + 5 * 3600e3 + 86400e3).toISOString().slice(0, 10);

const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await br.newContext({ viewport: { width: 1360, height: 900 } });
await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: B });
const page = await ctx.newPage();
const jsErr = []; page.on("pageerror", (e) => jsErr.push(e.message));
await page.goto(B + "/login"); await page.fill("input[name=login]", "sevara"); await page.fill("input[name=password]", process.env.TEST_PW);
await page.click("button[type=submit], button:has-text('Kirish')"); await page.waitForURL((u) => !u.pathname.startsWith("/login"));

const sev = brand("sevara-shuhratbekovna"), gl = brand("greenleaf");
ok("seed D67: Sevara va Greenleaf partnersEnabled", sev.partnersEnabled === 1 && gl.partnersEnabled === 1);
await page.goto(B + "/dashboard");
ok("menyuda Hamkorlar", (await page.locator("nav.nav a[href='/hamkorlar']").count()) === 1);
await page.goto(B + "/hamkorlar");
ok("sahifa ochildi, standart brend Sevara", (await page.locator(".chip.on").textContent()).includes("Sevara"));
ok("5 bosqich ustuni", (await page.locator("[data-testid^=col-]").count()) === 5);

const add = async (name, step, date) => {
  await page.click("[data-testid=lead-add]");
  await page.fill("[data-testid=lead-name]", name); await page.fill("[data-testid=lead-contact]", "@" + name.toLowerCase().replace(/\W/g, ""));
  await page.fill("[data-testid=lead-step]", step); if (date) await page.fill("[data-testid=lead-date]", date);
  await page.click("[data-testid=lead-save]");
};
await page.click("[data-testid=lead-add]");
ok("T65 shaxsiy ma'lumot ogohlantirishi", (await page.textContent("[data-testid=t65]")).includes("pasport"));
await page.fill("[data-testid=lead-name]", "A"); await page.click("[data-testid=lead-save]"); await page.waitForTimeout(1200);
ok("validatsiya: ism 1 belgi → xato", (await page.textContent("[data-testid=lead-msg]")).includes("2–60") && db.prepare("select count(*) n from PartnerLead").get().n === 0);
await page.click("button:has-text('Bekor qilish')");
await add("Dilnoza", "Qo'ng'iroq qilish", tomorrow);
await wait(() => db.prepare("select id from PartnerLead where name='Dilnoza'").get(), 8000);
await add("Malika", "Taqdimot yuborish", yest);
await wait(() => db.prepare("select id from PartnerLead where name='Malika'").get(), 8000);
await add("Nodira", "Javob kutish", "");
await wait(() => db.prepare("select id from PartnerLead where name='Nodira'").get(), 8000);
await page.reload();
ok("3 lid Qiziqdi ustunida", (await page.locator("[data-testid=col-interested] [data-testid=lead-card]").count()) === 3);
ok("muddati o'tgan karta qizil", (await page.locator("[data-testid=lead-card][data-late='1']").count()) === 1);
ok("KPI muddati o'tgan 1", (await page.textContent("[data-testid=kpi-overdue]")).trim() === "1");
ok("KPI yangi lidlar 3", (await page.textContent("[data-testid=kpi-created]")).trim() === "3");
const card = () => page.locator("[data-testid=lead-card]", { hasText: "Dilnoza" });
for (const s of ["talk", "presentation", "joined"]) {
  await card().locator("[data-testid=lead-next]").click();
  await wait(() => db.prepare("select stage from PartnerLead where name='Dilnoza'").get().stage === s || null, 8000);
  await page.waitForTimeout(400);
}
await page.reload();
ok("Dilnoza → Hamkor bo'ldi ustunida", (await page.locator("[data-testid=col-joined] [data-testid=lead-card]").count()) === 1);
ok("R25 KPI: hamkor bo'ldi 1, konversiya 33.3%", (await page.textContent("[data-testid=kpi-joined]")).trim() === "1" && (await page.textContent("[data-testid=kpi-conv]")).trim() === "33.3%");
ok("joined lidda keyingi bosqich tugmasi yo'q", (await page.locator("[data-testid=col-joined] [data-testid=lead-next]").count()) === 0);

// partners maqsadi avto (F60 + F59)
db.prepare("insert into BrandGoal (brandId, month, metric, label, target, manual, isMain, note, updatedAt) values (?, ?, 'partners', '', 4, 0, 0, '', datetime('now'))").run(sev.id, month);
await page.goto(`${B}/analitika?tab=maqsadlar&brand=sevara-shuhratbekovna&month=${month}`);
const prow = page.locator("[data-testid=goal-row]", { hasText: "hamkor" }).first();
ok("partners maqsadi fakti 1 (avto, voronkadan)", (await prow.locator("[data-testid=goal-fact]").textContent()).trim() === "1" && (await prow.textContent()).includes("Hamkorlar voronkasi"));

// D68 hamkor to'plami (birinchi urinishda daromad va'dasi → qayta yozdiriladi)
await page.goto(B + "/hamkorlar");
await page.fill("#kn", "DAROMAD_SINOV"); await page.click("[data-testid=kit-run]");
await wait(() => db.prepare("select id from PartnerKit where brandId=?").get(sev.id));
const run = db.prepare("select * from AgentRun where purpose='partner' order by id desc").get();
const kit = JSON.parse(db.prepare("select resultJson from PartnerKit where brandId=? order by id desc").get(sev.id).resultJson);
ok("agent partner-kit (sonnet), muvaffaqiyatli", run.agent === "partner-kit" && run.model.includes("sonnet") && run.status === "succeeded", `${run.agent} ${run.model} ${run.status}`);
ok("D64: daromad va'dasi qayta yozdirildi (natijada yo'q)", !/mln so'm topasiz/.test(JSON.stringify(kit)) && (kit.check_issues ?? []).length === 0);
await page.reload(); await page.waitForSelector("[data-testid=kit-first]", { timeout: 20000 });
ok("5 e'tiroz, 3 follow-up, 8 slayd, 3 post", (await page.locator("[data-testid=kit-objection]").count()) === 5 && (await page.locator("[data-testid=kit-followup]").count()) === 3 && (await page.locator("[data-testid=kit-slide]").count()) === 8 && (await page.locator("[data-testid=kit-post]").count()) === 3);
await page.locator("[data-testid=kit-objection]").first().locator("button:has-text('Nusxa')").click();
ok("Nusxa tugmasi ishlaydi", (await page.evaluate(() => navigator.clipboard.readText())).length > 20);
// lid modalida e'tiroz javobi
await page.locator("[data-testid=lead-card]", { hasText: "Malika" }).locator("button").first().click();
await page.selectOption("[data-testid=lead-objection]", "mlm");
await page.waitForSelector("[data-testid=objection-answer]", { timeout: 8000 });
ok("e'tiroz tanlanganda to'plamdan javob", (await page.textContent("[data-testid=objection-answer]")).includes("mlm"));
await wait(() => db.prepare("select objection from PartnerLead where name='Malika'").get().objection === "mlm" || null, 8000);
ok("e'tiroz saqlandi", db.prepare("select objection from PartnerLead where name='Malika'").get().objection === "mlm");
await page.click("[data-testid=lead-modal] button:has-text('Yopish')");
// postlar → g'oyalar, taqdimot → karusel
await page.click("[data-testid=kit-ideas]");
await wait(() => db.prepare("select count(*) n from ContentItem where brandId=? and ideaText like 'Hamkor taklifi%'").get(sev.id).n === 3 || null, 8000);
const ideas = db.prepare("select * from ContentItem where brandId=? and ideaText like 'Hamkor taklifi%'").all(sev.id);
ok("3 taklif posti g'oyalarga, rubric offer", ideas.length === 3 && ideas.every((i) => i.rubric === "offer" && i.status === "idea"));
await page.click("[data-testid=kit-deck]");
const car = await wait(() => db.prepare("select * from ContentItem where brandId=? and ideaText like 'Hamkorlar uchun taqdimot%'").get(sev.id), 8000);
ok("taqdimot → karusel 8 slayd", car && car.format === "carousel" && car.slides === 8);
ok("karusel zanjiri boshlandi", !!(car && await wait(() => db.prepare("select id from AgentRun where itemId=?").get(car.id), 10000)));
await page.reload();
ok("karuselni ochish havolasi", (await page.locator("[data-testid=kit-deck-open]").count()) === 1);
// o'chirish
await page.locator("[data-testid=lead-card]", { hasText: "Nodira" }).locator("button").first().click();
await page.click("[data-testid=lead-del]");
ok("lid o'chirildi", !!(await wait(() => !db.prepare("select id from PartnerLead where name='Nodira'").get() || null, 8000)));

// mobil + ru
const m = await br.newContext({ viewport: { width: 390, height: 844 }, storageState: await ctx.storageState() }); const mp = await m.newPage();
await mp.goto(B + "/hamkorlar");
ok("mobil 390 surishsiz", (await mp.evaluate(() => document.documentElement.scrollWidth)) <= 392);
await mp.screenshot({ path: path.join(os.tmpdir(), "f59-mobil.png"), fullPage: true });
await page.goto(B + "/hamkorlar");
await page.click("[data-testid=langsw] button:has-text('RU')"); await page.waitForTimeout(2500);
ok("ru: sarlavha tarjima", (await page.textContent("h1")).includes("Воронка партнёров"));
await page.click("[data-testid=langsw] button:has-text('UZ')"); await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(os.tmpdir(), "f59.png"), fullPage: true });
ok("JS xatosiz", jsErr.length === 0, jsErr.join(" | "));
await br.close();
for (const r of res) console.log(r.join(" | "));
console.log(`${res.filter((r) => r[0] === "PASS").length}/${res.length}`);
