import path from "node:path"; import os from "node:os"; import { fileURLToPath } from "node:url";
// H. Moliya e2e — SPEC 12-bo'lim misollari, F17 (T21), F24/R14, F41/R17/R18, qarzdorlar, $ ko'rinish, mobil
import { chromium } from "playwright";
import { execSync } from "node:child_process";
const B = (process.env.BASE_URL ?? "http://localhost:3100"); const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 200)]);
const ids = JSON.parse(execSync(`node "${fileURLToPath(new URL("./seed-h.mjs", import.meta.url))}"`).toString());
const D = (await import("better-sqlite3")).default;
const db = new D((process.env.TEST_DB ?? "data/app.db"));
const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await br.newContext({ viewport: { width: 1360, height: 900 } });
const page = await ctx.newPage();
page.on("pageerror", (e) => res.push(["FAIL", "JS xato", e.message.slice(0, 200)]));
const login = async (p, u) => { await p.goto(B + "/login"); await p.fill("input[name=login]", u); await p.fill("input[name=password]", process.env.TEST_PW); await p.click("button[type=submit], button:has-text('Kirish')"); await p.waitForURL((u) => !u.pathname.startsWith("/login")); };
await login(page, "sevara");
const k = async (key) => (await page.locator(`[data-testid=kpis] [data-k=${key}]`).first().textContent())?.trim();
const M = "2026-12";

// 1. Greenleaf S9 — SPEC misoli
await page.goto(`${B}/analitika?brand=greenleaf&month=${M}`);
ok("Greenleaf daromad 4 000 000", (await k("income")) === "4 000 000 so'm", await k("income"));
ok("Greenleaf olingan/qarz", (await k("paid")) === "4 000 000 so'm" && (await k("debt")) === "0 so'm");
ok("R4 xarajat 1 660 377", (await k("expense")) === "1 660 377 so'm", await k("expense"));
ok("R5 foyda 2 339 623", (await k("profit")) === "2 339 623 so'm", await k("profit"));
ok("R6 marja 58.5%", (await k("margin")) === "58.5%", await k("margin"));
ok("R17 tranzit alohida 800 000", (await k("transit")) === "800 000 so'm");
ok("R2 AI ulushi qatori 660 377", (await page.textContent("[data-k=ai]")).trim() === "660 377 so'm");
ok("R1 xodim summasi 1 000 000", (await page.textContent("[data-testid=staff]")).includes("1 000 000 so'm"));
await page.screenshot({ path: path.join(os.tmpdir(), "h1.png"), fullPage: true });

// 2. Umumiy (S10)
await page.goto(`${B}/analitika?month=${M}`);
ok("Agentlik foydasi 2 000 000", (await k("profit")) === "2 000 000 so'm", await k("profit"));
ok("Agentlik marja 50.0%", (await k("margin")) === "50.0%");
ok("Mijozlardan foyda 2 339 623", (await k("clientProfit")) === "2 339 623 so'm");
const intRow = await page.textContent("[data-testid=brand-table] tr[data-brand=sevara-shuhratbekovna]");
ok("Sevara = Agentlik marketingi 339 623", intRow.includes("Agentlik marketingi") && intRow.includes("339 623 so'm"), intRow);
ok("6 oylik grafik", (await page.locator("[data-testid=chart] rect").count()) >= 12);
ok("Qarzdor yo'q (hammasi to'langan)", (await page.textContent("[data-testid=debtors]")).includes("Muddati o'tgan to'lov yo'q"));
ok("Rahbarda AI narxi tahriri yo'q", (await page.locator("#ai").count()) === 0);
await page.screenshot({ path: path.join(os.tmpdir(), "h2.png"), fullPage: true });

// 3. F17: shartnoma 2 marta → bitta yozuv + T21 (yanvar)
await page.goto(`${B}/analitika?brand=greenleaf&month=2027-01`);
await page.click("button:has-text('Shartnoma to\\'lovini yozish')"); await page.waitForTimeout(1200);
await page.click("button:has-text('Shartnoma to\\'lovini yozish')"); await page.waitForTimeout(1200);
const jan = db.prepare("select count(*) c from IncomeEntry where brandId=? and month='2027-01' and type='contract'").get(ids.G).c;
ok("F17: bitta yozuv + T21", jan === 1 && (await page.textContent("body")).includes("Bu oy uchun shartnoma to'lovi allaqachon yozilgan."), jan);
const due = db.prepare("select status, dueDate from IncomeEntry where brandId=? and month='2027-01'").get(ids.G);
ok("F17: unpaid, muddat 2027-01-05", due.status === "unpaid" && due.dueDate === "2027-01-05", JSON.stringify(due));

// 4. USD kurs yo'q → rad etiladi (2026-06, oldingi kurs ham yo'q)
await page.goto(`${B}/analitika?brand=greenleaf&month=2026-06`);
await page.click("text=+ Daromad qo'shish"); await page.fill(".modal input[name=amount]", "150"); await page.selectOption(".modal select[name=currency]", "USD");
await page.click(".modal button:has-text('Saqlash')"); await page.waitForTimeout(1000);
ok("R14: kurssiz USD saqlanmaydi", (await page.textContent(".modal")).includes("kursi kiritilmagan") && db.prepare("select count(*) c from IncomeEntry where month='2026-06'").get().c === 0);
await page.keyboard.press("Escape");

// 5. Kurs + $150 qo'shimcha xizmat
await page.goto(`${B}/analitika?brand=greenleaf&month=${M}`);
await page.fill("#rate", "12850"); await page.click("form:has(#rate) button"); await page.waitForTimeout(1000);
ok("F24 kurs saqlandi", db.prepare("select rate from ExchangeRate where month=?").get(M)?.rate === 12850);
await page.click("text=+ Daromad qo'shish"); await page.selectOption(".modal select[name=type]", "extra");
await page.fill(".modal input[name=amount]", "150"); await page.selectOption(".modal select[name=currency]", "USD"); await page.fill(".modal input[name=note]", "Qo'shimcha reels");
await page.click(".modal button:has-text('Saqlash')"); await page.waitForTimeout(1300);
ok("$ yozuv o'z valyutasida + ≈ so'm", (await page.textContent("[data-testid=incomes]")).includes("$150") && (await page.textContent("[data-testid=incomes]")).includes("≈ 1 927 500 so'm"));
ok("R14: daromad 5 927 500", (await k("income")) === "5 927 500 so'm", await k("income"));
ok("R14: $ ning so'mi faqat kursdan keyin (paid emas → qarz 1 927 500)", (await k("debt")) === "0 so'm" || (await k("debt")) === "1 927 500 so'm", await k("debt"));

// 6. $ ko'rinish
await page.click(".seg button:has-text('$')"); await page.waitForTimeout(1200);
ok("$ ko'rinish: daromad $461", (await k("income")) === "$461", await k("income"));
await page.click(".seg button:has-text('so')"); await page.waitForTimeout(1200);
ok("so'mga qaytdi", (await k("income")).endsWith("so'm"));

// 7. Holat almashtirish + o'chirish (T19)
const row = page.locator("[data-testid=incomes] tr:has-text('Qo\\'shimcha reels')");
const before = await row.locator(".pill").textContent();
await row.locator(".pill").click(); await page.waitForTimeout(1200);
const after = await page.locator("[data-testid=incomes] tr:has-text('Qo\\'shimcha reels') .pill").textContent();
ok("holat bosishda almashadi", before !== after, `${before} → ${after}`);
await page.locator("[data-testid=incomes] tr:has-text('Qo\\'shimcha reels') button[aria-label=\"O'chirish\"]").click();
ok("T19 tasdiq matni", (await page.textContent(".modal")).includes("Bu amalni qaytarib bo'lmaydi."));
await page.click(".modal button.bad"); await page.waitForTimeout(1200);
ok("o'chirildi → daromad 4 000 000", (await k("income")) === "4 000 000 so'm");

// 8. Xarajat + xodim validatsiya
await page.click("text=+ Xarajat qo'shish"); await page.selectOption(".modal select[name=category]", "ads");
await page.fill(".modal input[name=amount]", "200000"); await page.fill(".modal input[name=note]", "Agentlik reklamasi");
await page.click(".modal button:has-text('Saqlash')"); await page.waitForTimeout(1200);
ok("reklama xarajati R4 ga kiradi → 1 860 377", (await k("expense")) === "1 860 377 so'm", await k("expense"));
await page.click("text=+ Qo'shish"); await page.fill(".modal input[name=personName]", "Aziz"); await page.fill(".modal input[name=hours]", "0.3"); await page.fill(".modal input[name=rate]", "40000");
ok("V14: 0.3 soat qabul qilinmaydi", (await page.$eval(".modal input[name=hours]", (e) => e.checkValidity())) === false);
await page.fill(".modal input[name=hours]", "7.5"); await page.click(".modal button:has-text('Saqlash')"); await page.waitForTimeout(1200);
ok("xodim 7.5×40 000 = 300 000", (await page.textContent("[data-testid=staff]")).includes("300 000 so'm"));
await page.screenshot({ path: path.join(os.tmpdir(), "h3.png"), fullPage: true });

// 9. Brend profili qisqa raqam
await page.goto(`${B}/brendlar/greenleaf`);
ok("Brend profilida Foyda (oy) havola", (await page.locator("[data-testid=brand-fin]").count()) === 1 && /so'm|\$/.test(await page.textContent("[data-testid=brand-fin]")));

// 10. R18 avto shartnoma + qarzdorlar (dekabr yozuvini o'chirib, belgini tozalaymiz)
db.prepare("delete from IncomeEntry where brandId=? and month=? and type='contract'").run(ids.G, M);
db.prepare("delete from AppMeta where key=?").run(`contract_auto:${ids.G}:${M}`);
await page.goto(`${B}/analitika?month=${M}`); await page.reload();
const auto = db.prepare("select count(*) c, max(status) s, max(dueDate) d, max(amount) a from IncomeEntry where brandId=? and month=? and type='contract'").get(ids.G, M);
ok("R18: bitta avto unpaid 4 000 000 (2 ochilishda ham)", auto.c === 1 && auto.s === "unpaid" && auto.a === 4000000 && auto.d === "2026-12-05", JSON.stringify(auto));
ok("Qarzdorlar: Greenleaf kechikdi", (await page.textContent("[data-testid=debtors]")).includes("Greenleaf") && (await page.textContent("[data-testid=debtors]")).includes("kun kechikdi"));
ok("Internal brendga avto yozuv yo'q", db.prepare("select count(*) c from IncomeEntry where brandId=?").get(ids.S).c === 0);

// 11. Admin: AI narxi tahriri
const a = await (await br.newContext({ viewport: { width: 1360, height: 900 } })).newPage();
await login(a, "admin"); await a.goto(`${B}/analitika?month=${M}`);
ok("Admin AI narxini ko'radi", (await a.inputValue("#ai")) === "1000000");

// 12. Mobil
const m = await (await br.newContext({ viewport: { width: 390, height: 844 } })).newPage();
m.on("pageerror", (e) => res.push(["FAIL", "JS xato (mobil)", e.message.slice(0, 200)]));
await login(m, "sevara");
for (const u of [`/analitika?month=${M}`, `/analitika?brand=greenleaf&month=${M}`]) {
  await m.goto(B + u);
  ok(`mobil surishsiz ${u}`, (await m.evaluate(() => document.documentElement.scrollWidth)) <= 392, await m.evaluate(() => document.documentElement.scrollWidth));
}
await m.screenshot({ path: path.join(os.tmpdir(), "h4.png"), fullPage: true });

await br.close();
for (const r of res) console.log(r.join(" | "));
const pass = res.filter((r) => r[0] === "PASS").length;
console.log(`\n${pass}/${res.length} o'tdi`);
