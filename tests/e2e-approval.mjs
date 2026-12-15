import path from "node:path"; import os from "node:os"; import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { execSync } from "node:child_process";
const B = (process.env.BASE_URL ?? "http://localhost:3100"); const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 200)]);
const ids = JSON.parse(execSync("node tests/seed-f.mjs").toString());
const D = (await import("better-sqlite3")).default;
const db = new D(process.env.TEST_DB ?? "data/app.db");
const st = (id) => db.prepare("select status from ContentItem where id=?").get(id).status;
const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await br.newContext({ viewport: { width: 1360, height: 900 } }); await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
const page = await ctx.newPage();
page.on("pageerror", (e) => res.push(["FAIL", "JS xato", e.message.slice(0, 200)]));
await page.goto(B + "/login"); await page.fill('input[name=login]', "sevara"); await page.fill('input[name=password]', process.env.TEST_PW);
await page.click("button[type=submit], button:has-text('Kirish')"); await page.waitForURL((u) => !u.pathname.startsWith("/login"));
// 1 draft → in_review
await page.goto(`${B}/kontent/${ids.A}`);
ok("draftda Joylandi yo'q", (await page.locator("text=Joylash paketi").count()) === 0);
await page.click("text=Ichki tasdiqqa yuborish"); await page.waitForTimeout(1200);
ok("draft → in_review", st(ids.A) === "in_review");
// 2 qaytarish
await page.click("text=↩ Qaytarish"); await page.click(".modal button:has-text('Qaytarish')");
ok("izohsiz qaytarish T38", (await page.textContent(".modal")).includes("Bu maydon majburiy."));
await page.fill(".modal textarea", "Muqovadagi sarlavhani qisqartiring"); await page.click(".modal button:has-text('Qaytarish')"); await page.waitForTimeout(1200);
ok("changes_requested + T34", st(ids.A) === "changes_requested" && (await page.textContent("body")).includes("Qaytarildi, izoh saqlandi."));
await page.reload(); ok("izoh tarixda", (await page.textContent("body")).includes("Muqovadagi sarlavhani qisqartiring"));
await page.click("text=Ichki tasdiqqa yuborish"); await page.waitForTimeout(1000);
// 3 mijozga yuborish
await page.click("text=Mijozga yuborish (havola)"); await page.waitForSelector(".modal input");
const url = await page.inputValue(".modal input");
ok("havola yaratildi + client_review", /\/p\/[A-Za-z0-9_-]{32}$/.test(url) && st(ids.A) === "client_review", url);
await page.click(".modal button:has-text('Nusxalash')");
await page.screenshot({ path: path.join(os.tmpdir(), "f1.png"), fullPage: true });
// 4 mijoz sahifasi (login'siz)
const cctx = await br.newContext({ viewport: { width: 390, height: 844 } }); const c = await cctx.newPage();
c.on("pageerror", (e) => res.push(["FAIL", "JS xato (mijoz)", e.message.slice(0, 200)]));
await c.goto(url); await c.waitForSelector("text=Tasdiqlayman");
const imgs = await c.locator(".strip img").evaluateAll((els) => els.map((e) => e.naturalWidth));
ok("mijoz: slaydlar yuklandi", imgs.length === 3 && imgs.every((w) => w > 0), imgs.join(","));
ok("mijoz: caption + hashtag", (await c.textContent("body")).includes("#greenleaf"));
ok("mijoz: surishsiz 390", (await c.evaluate(() => document.documentElement.scrollWidth)) <= 392);
await c.screenshot({ path: path.join(os.tmpdir(), "f2.png"), fullPage: true });
await c.click("text=Tasdiqlayman"); await c.waitForTimeout(700);
ok("ismsiz → xato", (await c.textContent("body")).includes("Ismingizni yozing"));
await c.fill("#cn", "Dilnoza"); await c.click("text=Tasdiqlayman"); await c.waitForSelector("text=Rahmat! Tasdiqlandi.");
const sc = db.prepare("select source, actorName from StatusChange where itemId=? order by id desc").get(ids.A);
ok("mijoz tasdiqladi → approved, client_link", st(ids.A) === "approved" && sc.source === "client_link" && sc.actorName === "Dilnoza", JSON.stringify(sc));
ok("bildirishnoma", db.prepare("select count(*) n from Notification where itemId=? and text like '%Dilnoza%'").get(ids.A).n > 0);
// boshqa item media → 404
const tok = url.split("/p/")[1];
const r404 = await c.request.get(`${B}/p/${tok}/m/greenleaf/${ids.B}/r0/slide-01.png`);
ok("boshqa kontent mediasi yopiq", r404.status() === 404);
const rAuth = await c.request.get(`${B}/media/greenleaf/${ids.A}/r0/slide-01.png`);
ok("/media login'siz yopiq", rAuth.status() === 401);
// 5 B: pipeline'da belgilab mijozga, izoh qoldirish
await page.goto(`${B}/pipeline?brand=greenleaf`);
await page.locator(`.kcard:has-text("F-sinov B") input[type=checkbox]`).check();
await page.click("text=🔗 Mijozga yuborish"); await page.waitForSelector(".modal input");
const url2 = await page.inputValue(".modal input"); await page.click(".modal button:has-text('Nusxalash')");
await c.goto(url2); await c.fill("#cn", "Dilnoza"); await c.click("text=Izoh qoldirish"); await c.fill("textarea", "Rangi yorqinroq bo'lsin"); await c.click("text=Izohni yuborish");
await c.waitForSelector("text=Izohingiz agentlikka yuborildi");
const cm = db.prepare("select authorName, source from Comment where itemId=?").get(ids.B);
ok("mijoz izohi → changes_requested + comment", st(ids.B) === "changes_requested" && cm?.authorName === "Dilnoza" && cm.source === "client", JSON.stringify(cm));
await c.reload(); ok("qayta qaror yo'q", (await c.locator("text=Tasdiqlayman").count()) === 0);
// muddati o'tgan havola
db.prepare("update ClientLink set expiresAt=? where token=?").run(Date.now() - 1000, url2.split("/p/")[1]);
await c.goto(url2); ok("muddati o'tgan → T53c", (await c.textContent("body")).includes("Havola faol emas"));
// 6 joylash paketi
await page.goto(`${B}/kontent/${ids.A}`); await page.click("text=📦 Joylash paketi");
const zip = await page.request.get(`${B}/api/items/${ids.A}/zip`); ok("ZIP 200", zip.status() === 200 && (await zip.body()).length > 1000);
await page.click(".modal >> text=Caption nusxalash");
const clip = await page.evaluate(() => navigator.clipboard.readText()); ok("caption nusxalandi", clip.includes("Shampunni"));
await page.click(".modal >> text=Hashtaglar nusxalash");
ok("hashtag alohida (T54)", (await page.evaluate(() => navigator.clipboard.readText())) === "#greenleaf #soch");
await page.fill("#pu", "instagram.com/p/x"); ok("V12 tekshiruv", (await page.textContent(".modal")).includes("Noto'g'ri format."));
await page.fill("#pu", "https://www.instagram.com/p/ABC123/"); await page.click(".modal button:has-text('Joylandi')"); await page.waitForTimeout(1200);
const pub = db.prepare("select status, publishedUrl, publishedAt from ContentItem where id=?").get(ids.A);
ok("published + url + vaqt", pub.status === "published" && pub.publishedUrl.includes("ABC123") && pub.publishedAt, JSON.stringify(pub));
// 7 mijoz tasdig'i o'chiq brend (Sevara)
await page.goto(`${B}/kontent/${ids.C}`);
ok("tasdiq o'chiq: Mijozga yuborish yo'q", (await page.locator("text=Mijozga yuborish (havola)").count()) === 0);
await page.click("button:has-text('✓ Tasdiqlash')"); await page.waitForTimeout(1000); ok("to'g'ridan-to'g'ri approved", st(ids.C) === "approved");
// 8 Kanban: sudrash
await page.goto(`${B}/pipeline?brand=sevara-shuhratbekovna`);
await page.locator('.kcard:has-text("F-sinov C")').dragTo(page.locator('[data-col="draft"]')); await page.waitForTimeout(1200);
ok("kanban: approved → draft", st(ids.C) === "draft");
await page.locator('.kcard:has-text("F-sinov C")').dragTo(page.locator('[data-col="published"]')); await page.waitForTimeout(800);
ok("kanban: noto'g'ri o'tish rad", st(ids.C) === "draft" && (await page.textContent("body")).includes("o'tishi mumkin emas"));
// mas'ul/muddat, kechikmoqda filtri
await page.goto(`${B}/kontent/${ids.B}`);
await page.fill('input[list^="team-"]', "Malika (menejer)"); await page.fill('input[type=date]', "2026-12-01"); await page.click("button:has-text('Saqlash')"); await page.waitForTimeout(900);
await page.goto(`${B}/pipeline?late=1`);
ok("kechikmoqda filtri", (await page.textContent(".kanban")).includes("F-sinov B") && !(await page.textContent(".kanban")).includes("F-sinov C"));
ok("mas'ul bosh harflari", (await page.locator('.kcard:has-text("F-sinov B") .badge[title="Malika (menejer)"]').count()) === 1);
await page.screenshot({ path: path.join(os.tmpdir(), "f3.png"), fullPage: false });
const m = await ctx.newPage(); await m.setViewportSize({ width: 390, height: 844 });
for (const u of [`/kontent/${ids.B}`, "/pipeline"]) { await m.goto(B + u); const w = await m.evaluate(() => document.documentElement.scrollWidth); ok("mobil surishsiz " + u, w <= 392, w); }
await br.close();
console.log(res.map((r) => r.join(" | ")).join("\n")); console.log(`${res.filter((r) => r[0] === "PASS").length}/${res.length}`);
