// D71 (SPEC v2.3): Dashboard v3 — 3 rangli holat, "Bugun nima qilish kerak", moliya bloki, kartalar bosilsa bo'limga o'tadi, R28
import path from "node:path"; import os from "node:os";
import { chromium } from "playwright";
const B = process.env.BASE_URL ?? "http://localhost:3100"; const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 200)]);
const D = (await import("better-sqlite3")).default;
const db = new D(process.env.TEST_DB ?? "data/app.db");
const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await br.newContext({ viewport: { width: 1360, height: 900 } });
const page = await ctx.newPage();
const jsErr = []; page.on("pageerror", (e) => jsErr.push(e.message));
await page.goto(B + "/login"); await page.fill("input[name=login]", "sevara"); await page.fill("input[name=password]", process.env.TEST_PW);
await page.click("button[type=submit], button:has-text('Kirish')"); await page.waitForURL((u) => !u.pathname.startsWith("/login"));
const txt = async (sel) => (await page.locator(sel).first().textContent())?.trim() ?? "";
const gl = db.prepare("select id from Brand where slug='greenleaf'").get();

await page.goto(B + "/dashboard");
// 1. Holat satri
const lvl = await page.getAttribute("[data-testid=status-bar]", "data-level");
ok("holat satri bor, 3 rangdan biri", ["green", "yellow", "red"].includes(lvl), lvl);
const items = await page.locator("[data-testid=todo-item]").count();
ok("'Bugun nima qilish kerak' 1–3 ta", items >= 1 && items <= 3, items);
const first = await page.locator("[data-testid=todo-item]").first().getAttribute("data-level");
ok("holat = eng muhim ishning rangi", first === lvl, `${first} / ${lvl}`);
ok("holat matnida sabab bor", (await txt("[data-testid=status-text]")).length > 15, await txt("[data-testid=status-text]"));
ok("R28: reja 0% (kutilgandan >15 punkt orqada) → plan red", (await page.getAttribute("[data-k=plan]", "data-level")) === "red" || Number.parseFloat(await txt("[data-testid=r7]")) > 0);
ok("'Hammasi joyida' umumiy holat bilan aralashmaydi", !(await txt("[data-testid=wait]")).startsWith("Hammasi joyida"));

// 2. Moliya bloki
ok("moliya: foyda 2 000 000", (await txt("[data-testid=hero-profit]")) === "2 000 000 so'm", await txt("[data-testid=hero-profit]"));
ok("moliya: tushum, qo'lga tushdi, xarajat, qarz kartalari", (await page.locator("[data-testid=fin] .hcard").count()) === 5);
const inc = Number((await txt("[data-testid=fin-income]")).replace(/\D/g, "")), exp = Number((await txt("[data-testid=fin-expense]")).replace(/\D/g, ""));
ok("tushum − xarajat = foyda (2 000 000)", inc - exp === 2000000, `${inc} − ${exp}`);
ok("agentlik foydasi izohi (mijozlar − ichki xarajat)", (await txt("[data-testid=profit-explain]")).includes("ichki brend xarajati"), await txt("[data-testid=profit-explain]"));
ok("prognoz chipi olib tashlandi", (await page.locator("[data-testid=forecast]").count()) === 0);
ok("Ma'lumot kiritilgan % qoldi", /Ma'lumot kiritilgan: \d+%/.test(await txt("[data-testid=completeness]")));

// 3. Har karta bosilsa bo'limga o'tadi
for (const [k, re] of [["profit", /analitika\?tab=moliya/], ["debt", /analitika\?tab=moliya/], ["plan", /\/smm/], ["goal", /tab=maqsadlar/], ["partners", /\/hamkorlar/], ["week", /\/vazifalar/], ["academy", /\/akademiya/]]) {
  await page.goto(B + "/dashboard");
  await page.click(`[data-k=${k}]`); await page.waitForURL(re, { timeout: 15000 }).catch(() => {});
  ok(`karta '${k}' → to'liq bo'lim`, re.test(page.url()), page.url());
}
await page.goto(B + "/dashboard");
const href = await page.locator("[data-testid=todo-item]").first().getAttribute("href");
await page.click("[data-testid=status-bar]"); await page.waitForTimeout(1500);
ok("holat satri bosilsa eng muhim ish bo'limiga", page.url().includes(href.split("?")[0]), `${page.url()} / ${href}`);

// 4. R28 ssenariylar: 40 kun kechikkan to'lov → qarz red; 3 kechikkan follow-up → hamkorlar red
const old = new Date(Date.now() - 40 * 86400e3).toISOString().slice(0, 10);
const now = Date.now();
db.prepare("insert into IncomeEntry (brandId, month, type, note, amount, currency, status, dueDate, auto, createdAt) values (?, ?, 'extra', 'D71-sinov', 500000, 'UZS', 'unpaid', ?, 0, ?)").run(gl.id, old.slice(0, 7), old, now);
const y = new Date(Date.now() - 3 * 86400e3).toISOString().slice(0, 10);
for (let i = 0; i < 3; i++) db.prepare("insert into PartnerLead (brandId, name, contact, source, stage, nextStep, nextDate, note, stageAt, createdAt, updatedAt) values (?, ?, '', 'direct', 'talk', 'qo''ng''iroq', ?, '', ?, ?, ?)").run(gl.id, `D71-sinov ${i}`, y, now, now, now);
await page.goto(B + "/dashboard");
ok("R28: 40 kun kechikkan to'lov → qarz kartasi red", (await page.getAttribute("[data-k=debt]", "data-level")) === "red");
ok("qarz summasi 500 000 ko'rinadi", (await txt("[data-testid=debt-total]")) === "500 000 so'm", await txt("[data-testid=debt-total]"));
ok("R28: 3 kechikkan follow-up → hamkorlar red", (await page.getAttribute("[data-k=partners]", "data-level")) === "red");
ok("umumiy holat red", (await page.getAttribute("[data-testid=status-bar]", "data-level")) === "red");
ok("todo ≤3 (ko'p muammo bo'lsa ham)", (await page.locator("[data-testid=todo-item]").count()) === 3);
ok("Greenleaf kartasi red + sabab", (await page.getAttribute("[data-brand=greenleaf]", "data-level")) === "red" && (await txt("[data-brand=greenleaf] [data-testid=bcard-why]")).length > 5);
await page.screenshot({ path: path.join(os.tmpdir(), "d71-red.png"), fullPage: true });
await page.goto(B + "/dashboard?brand=greenleaf");
const glCard = (await page.locator("[data-brand=greenleaf]").textContent()) ?? "";
ok("brend tanlansa: Greenleaf o'z foydasi (brend kartasi bilan bir xil) va o'z qarzi", glCard.includes(await txt("[data-testid=hero-profit]")) && (await txt("[data-testid=hero-profit]")) !== "2 000 000 so'm" && (await txt("[data-testid=debt-total]")) === "500 000 so'm", await txt("[data-testid=hero-profit]"));
await page.goto(B + "/dashboard?brand=sevara-shuhratbekovna");
ok("ichki brend: foyda kartasi o'rniga marketing xarajati", (await page.locator("[data-k=profit]").count()) === 0 && (await txt("[data-k=expense]")).includes("Marketing xarajati"));
db.prepare("delete from IncomeEntry where note='D71-sinov'").run();
db.prepare("delete from PartnerLead where name like 'D71-sinov%'").run();

// 5. mobil + ru + dark
const m = await br.newContext({ viewport: { width: 390, height: 844 }, storageState: await ctx.storageState() }); const mp = await m.newPage();
await mp.goto(B + "/dashboard"); await mp.waitForTimeout(800);
ok("mobil 390 surishsiz", (await mp.evaluate(() => document.documentElement.scrollWidth)) <= 392);
await mp.screenshot({ path: path.join(os.tmpdir(), "d71-mobil.png"), fullPage: true });
await page.goto(B + "/dashboard");
await page.click("[data-testid=langsw] button:has-text('RU')"); await page.waitForTimeout(2500);
const ru = await page.locator(".hsec h2").allTextContents();
ok("ru: bo'lim sarlavhalari tarjima", ru.some((t) => t.includes("Что сделать сегодня")) && ru.some((t) => t.includes("Финансы")), ru.join(" | "));
await page.click("[data-testid=langsw] button:has-text('UZ')"); await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(os.tmpdir(), "d71.png"), fullPage: true });
ok("JS xatosiz", jsErr.length === 0, jsErr.join(" | "));
await br.close();
for (const r of res) console.log(r.join(" | "));
console.log(`${res.filter((r) => r[0] === "PASS").length}/${res.length}`);
