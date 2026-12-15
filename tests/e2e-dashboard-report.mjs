import path from "node:path"; import os from "node:os"; import { fileURLToPath } from "node:url";
// G e2e — Dashboard (D47/F48, R21), Vazifalar (F38, waitOf), Natijalar (S16, R16), Oylik hisobot + PDF (F40)
import { chromium } from "playwright";
import { execSync } from "node:child_process";
import fs from "node:fs";
const B = (process.env.BASE_URL ?? "http://localhost:3100"); const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 200)]);
const ids = JSON.parse(execSync(`node "${fileURLToPath(new URL("./seed-g.mjs", import.meta.url))}"`).toString());
const D = (await import("better-sqlite3")).default;
const db = new D((process.env.TEST_DB ?? "data/app.db"));
const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await br.newContext({ viewport: { width: 1360, height: 900 }, acceptDownloads: true });
const page = await ctx.newPage();
page.on("pageerror", (e) => res.push(["FAIL", "JS xato", e.message.slice(0, 200)]));
const login = async (p, u) => { await p.goto(B + "/login"); await p.fill("input[name=login]", u); await p.fill("input[name=password]", process.env.TEST_PW); await p.click("button[type=submit], button:has-text('Kirish')"); await p.waitForURL((u) => !u.pathname.startsWith("/login")); };
const txt = async (sel) => (await page.locator(sel).first().textContent())?.trim() ?? "";
await login(page, "sevara");
ok("login → Dashboard", page.url().endsWith("/dashboard"));

// 1. Dashboard hero
ok("Hero: agentlik foydasi 2 000 000", (await txt("[data-testid=hero-profit]")) === "2 000 000 so'm", await txt("[data-testid=hero-profit]"));
ok("R21 ma'lumot kiritilgan %", /Ma'lumot kiritilgan: \d+%/.test(await txt("[data-testid=completeness]")), await txt("[data-testid=completeness]"));
const waitTxt = await txt("[data-testid=wait]");
const n = Number((waitTxt.match(/^(\d+) ta ish/) ?? [])[1]);
const btn = Number((await txt("[data-testid=tasks-btn] .cnt")) || 0);
ok("'sizni kutyapti' = Vazifalar tugmasi soni (F48)", n > 0 && n === btn, `${n} / ${btn}`);
ok("R7 jami 12.5% (6 ÷ 48)", (await txt("[data-testid=r7]")) === "12.5%", await txt("[data-testid=r7]"));
ok("Brend kartasi: Greenleaf reja 6/24", (await txt("[data-testid=bcards] [data-brand=greenleaf]")).includes("6/24"));
ok("Brend kartasi: Sevara marketing xarajati", (await txt("[data-testid=bcards] [data-brand=sevara-shuhratbekovna]")).includes("Marketing xarajati"));
ok("Bu hafta joylanadi ≥1", Number(await txt("[data-testid=week-n]")) >= 1);
await page.screenshot({ path: path.join(os.tmpdir(), "g1.png"), fullPage: true });
await page.goto(`${B}/dashboard?brand=greenleaf`);
ok("Greenleaf tanlansa R7 25.0% (F38 qabul)", (await txt("[data-testid=r7]")) === "25.0%", await txt("[data-testid=r7]"));
ok("Greenleaf hero foyda 2 339 623", (await txt("[data-testid=hero-profit]")) === "2 339 623 so'm", await txt("[data-testid=hero-profit]"));

// 2. Vazifalar
await page.goto(`${B}/vazifalar`);
const blocks = await page.locator("[data-block]").evaluateAll((els) => els.map((e) => [e.getAttribute("data-block"), Number(e.querySelector(".n").textContent)]));
const sumB = blocks.reduce((a, b) => a + b[1], 0);
ok("Vazifalar 6 blok", blocks.length === 6, JSON.stringify(blocks));
ok("Bloklar jami = Dashboard soni", sumB === n, `${sumB} vs ${n}`);
ok("Bugun joylanadi: G item", (await txt("[data-block=today]")).includes("G-sinov bugun joylanadi"));
ok("Mijozda > 48 soat", (await txt("[data-block=client]")).includes("G-sinov mijozda 3 kun"));
ok("Ichki tasdiq", (await txt("[data-block=review]")).includes("G-sinov ichki tasdiqda"));
ok("Kechikayotgan", (await txt("[data-block=late]")).includes("G-sinov kechikkan"));
ok("Vazifalar R7 12.5% (bir xil yaxlitlash)", (await txt("[data-k=r7]")) === "12.5%");
await page.click("[data-block=today] a.r"); await page.waitForURL(/kontent/); await page.waitForTimeout(800);
ok("Bugun → Joylash paketi ochiladi", (await page.locator(".modal").count()) === 1);
await page.keyboard.press("Escape");

// 3. Yarat qatori
await page.goto(`${B}/dashboard`);
await page.fill(".hero .ask input[name=q]", "Greenleaf uchun reels: qishki soch parvarishi"); await page.click(".hero .ask button");
await page.waitForURL(/yarat/);
ok("Yarat: matn ko'chdi + reels tanlandi", (await page.inputValue("#topic")).includes("qishki soch") && (await txt(".chip.on:has-text('Reels')")) === "Reels");

// 4. Bildirishnomalar
await page.goto(`${B}/dashboard`);
const unread = Number((await txt("[data-testid=bell] .cnt")) || 0);
await page.click("[data-testid=bell]");
ok("Qo'ng'iroqcha ro'yxati ochildi", (await page.locator(".notes").count()) === 1);
if (unread) { await page.click(".notes button:has-text('Hammasini')"); await page.waitForTimeout(1200); }
ok("Hammasini o'qildi → son yo'q", (await page.locator("[data-testid=bell] .cnt").count()) === 0, unread);

// 5. Natija kiritish (S16) — ER 5.2%
await page.goto(`${B}/kontent/${ids.p1}`);
for (const [k, v] of [["reach", 12600], ["likes", 420], ["comments", 35], ["saves", 160], ["shares", 45], ["views", 20000], ["dms", 7]]) await page.fill(`#m-${k}`, String(v));
ok("ER jonli 5.2%", (await txt("[data-testid=er]")) === "ER 5.2%", await txt("[data-testid=er]"));
await page.click("[data-testid=metrics] button:has-text('Saqlash')"); await page.waitForTimeout(1200);
ok("metrika saqlandi", db.prepare("select reach from ContentMetric where itemId=?").get(ids.p1)?.reach === 12600);
await page.fill("#m-reach", "-5"); await page.click("[data-testid=metrics] button:has-text('Saqlash')"); await page.waitForTimeout(800);
ok("manfiy qabul qilinmaydi", db.prepare("select reach from ContentMetric where itemId=?").get(ids.p1)?.reach === 12600);
await page.goto(`${B}/kontent/${ids.a1}`);
ok("joylanmaganda natija kartasi yo'q", (await page.locator("[data-testid=metrics]").count()) === 0);

// 6. Analitika → Kontent natijalari
await page.goto(`${B}/analitika?tab=natijalar&brand=greenleaf&month=2026-12`);
ok("donut + holatlar", (await page.locator("[data-testid=donut]").count()) === 1 && (await page.locator("[data-testid=statuses]").count()) === 1);
const ers = await page.locator("[data-testid=published] [data-k=er]").allTextContents();
ok("ER ustuni 5.2% va 3.1%", ers.includes("5.2%") && ers.includes("3.1%"), ers.join(","));
ok("qamrov o'tgan oyga ±%", /[+−-]\d+\.\d%/.test(await txt("[data-testid=rkpis]")), await txt("[data-testid=rkpis]"));
await page.fill("#fs", "5200"); await page.fill("#fe", "5450"); await page.click("[data-testid=month-stat] button"); await page.waitForTimeout(1200);
ok("obunachilar saqlandi (+250)", db.prepare("select followersEnd - followersStart g from BrandMonthStat where brandId=? and month='2026-12'").get(ids.G)?.g === 250);
await page.screenshot({ path: path.join(os.tmpdir(), "g3.png"), fullPage: true });

// 7. Oylik hisobot
await page.goto(`${B}/hisobot?brand=greenleaf&month=2026-12`);
ok("R8: 24 / 6 / 2", (await txt("[data-testid=r8]")) === "24 / 6 / 2", await txt("[data-testid=r8]"));
const fr = page.frameLocator("[data-testid=preview]");
const top = await fr.locator(".top div").first().textContent();
ok("top-1 = 5.2%", top.includes("ER 5.2%"), top);
const prevHtml = await page.$eval("[data-testid=preview]", (e) => e.getAttribute("srcdoc"));
ok("hisobotda moliya yo'q", !/so'm|Foyda|Daromad|Xarajat|marja/i.test(prevHtml));
ok("hisobotda o'tgan oy ±%", /[+-]\d+\.\d%/.test(prevHtml));
await page.click("button:has-text('AI xulosa')");
await page.waitForFunction(() => (document.querySelector("#sum")?.value ?? "").length > 20, null, { timeout: 30000 }).catch(() => {});
const sum = await page.inputValue("#sum");
ok("results-analyst xulosasi ≤120 so'z", sum.length > 20 && sum.split(/\s+/).length <= 120, sum.slice(0, 80));
ok("3 tavsiya (4-chisi tashlanadi)", (await page.inputValue("#rec2")).length > 3 && db.prepare("select recsJson from BrandMonthStat where brandId=? and month='2026-12'").get(ids.G).recsJson.split('","').length === 3);
await page.fill("#rec0", "Rahbar tahriri: karusellarni ko'paytirish"); await page.click("[data-testid=summary] button:has-text('Saqlash')"); await page.waitForTimeout(1200);
ok("rahbar tahriri saqlandi", db.prepare("select recsJson, summaryBy from BrandMonthStat where brandId=? and month='2026-12'").get(ids.G).summaryBy === "manual");
const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), page.click("[data-testid=pdf]")]);
const pdfPath = path.join(os.tmpdir(), "g-report.pdf"); await dl.saveAs(pdfPath);
ok("PDF fayl nomi", dl.suggestedFilename() === "greenleaf-hisobot-2026-12.pdf", dl.suggestedFilename());
const head = fs.readFileSync(pdfPath).subarray(0, 4).toString();
const { extractText, getDocumentProxy } = await import("unpdf");
const ptxt = [].concat((await extractText(await getDocumentProxy(new Uint8Array(fs.readFileSync(pdfPath))), { mergePages: true })).text).join("\n");
ok("PDF: haqiqiy, ikkala joylangan kontent bor", head === "%PDF" && ptxt.includes("joylangan ER 5.2") && ptxt.includes("joylangan ER 3.1"), ptxt.slice(0, 100));
ok("PDF: moliya raqamlari yo'q", !/so'm|Foyda|Daromad/.test(ptxt));
ok("PDF: rahbar tahriri ichida", ptxt.includes("Rahbar tahriri"));
await page.screenshot({ path: path.join(os.tmpdir(), "g4.png"), fullPage: true });

// 8. Mobil
const m = await (await br.newContext({ viewport: { width: 390, height: 844 } })).newPage();
m.on("pageerror", (e) => res.push(["FAIL", "JS xato (mobil)", e.message.slice(0, 200)]));
await login(m, "sevara");
for (const u of ["/dashboard", "/vazifalar", "/analitika?tab=natijalar&brand=greenleaf&month=2026-12", "/hisobot?brand=greenleaf&month=2026-12", `/kontent/${ids.p1}`]) {
  await m.goto(B + u);
  const w = await m.evaluate(() => document.documentElement.scrollWidth);
  ok(`mobil surishsiz ${u}`, w <= 392, w);
}
await m.goto(B + "/dashboard"); await m.screenshot({ path: path.join(os.tmpdir(), "g5.png"), fullPage: true });

await br.close();
for (const r of res) console.log(r.join(" | "));
console.log(`\n${res.filter((r) => r[0] === "PASS").length}/${res.length} o'tdi`);
