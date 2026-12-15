// R10: R4-A natijasi → ichki tasdiq → mijoz havolasi → /p/{token} tasdiq → bildirishnoma
// R11: joylash → natija kiritish → oylik hisobot → AI xulosa (haqiqiy results-analyst) → PDF
import fs from "node:fs"; import path from "node:path"; import os from "node:os";
import { db, B, ok, open, finish } from "./common.mjs";
const id = +fs.readFileSync("tests/real/out/r4-A.id", "utf8");
const st = () => db.prepare("select status from ContentItem where id=?").get(id).status;
const { br, page } = await open("sevara");
await page.context().grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
await page.goto(`${B}/kontent/${id}`);
if (st() === "draft") { await page.click("text=→ Ichki tasdiqqa yuborish"); await page.waitForTimeout(1500); await page.reload(); }
ok("R10: R8 chatdan keyin qoralama → Ichki tasdiq", st() === "in_review", st());
await page.click("text=🔗 Mijozga yuborish (havola)"); await page.waitForSelector(".modal input");
const url = await page.inputValue(".modal input");
ok("R10: havola + Mijozda", /\/p\/[A-Za-z0-9_-]{32}$/.test(url) && st() === "client_review", url);
await page.click(".modal button:has-text('Nusxalash')");
const c = await (await br.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await c.goto(url); await c.waitForSelector("text=Tasdiqlayman");
const imgs = await c.locator(".strip img").evaluateAll((els) => els.map((e) => e.naturalWidth));
ok("R10: mijoz real slaydlarni ko'radi", imgs.length >= 5 && imgs.every((w) => w > 0), imgs.join(","));
await c.fill("#cn", "Dilnoza"); await c.click("text=Tasdiqlayman"); await c.waitForSelector("text=Rahmat! Tasdiqlandi.");
ok("R10: holat approved", st() === "approved", st());
ok("R10: bildirishnoma", db.prepare("select count(*) n from Notification where itemId=? and text like '%Dilnoza%'").get(id).n > 0);
await c.screenshot({ path: "tests/real/out/r10-client.png", fullPage: true });
// R11
await page.goto(`${B}/kontent/${id}`); await page.click("text=📦 Joylash paketi");
await page.fill("#pu", "https://www.instagram.com/p/TEST123/"); await page.click("button:has-text('✓ Joylandi')"); for (let i = 0; i < 20 && st() !== 'published'; i++) await page.waitForTimeout(500);
ok("R11: joylandi", st() === "published", st());
await page.goto(`${B}/kontent/${id}`);
for (const [k, v] of [["reach", 12600], ["likes", 420], ["comments", 35], ["saves", 160], ["shares", 45], ["views", 20000], ["dms", 7]]) await page.fill(`#m-${k}`, String(v));
await page.click("[data-testid=metrics] button:has-text('Saqlash')"); await page.waitForTimeout(1500);
ok("R11: natija saqlandi", db.prepare("select reach from ContentMetric where itemId=?").get(id)?.reach === 12600);
const month = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 7);
await page.goto(`${B}/hisobot?brand=greenleaf&month=${month}`);
const t0 = Date.now();
await page.click("button:has-text('AI xulosa')");
await page.waitForFunction(() => (document.querySelector("#sum")?.value ?? "").length > 20, null, { timeout: 10 * 60e3 }).catch(() => {});
const sum = await page.inputValue("#sum");
const words = sum.trim().split(/\s+/).length;
ok("R11: AI xulosa ≤120 so'z", sum.length > 20 && words <= 120, `${words} so'z · ${((Date.now() - t0) / 60e3).toFixed(1)} daq · ${sum.slice(0, 100)}`);
const recs = [0, 1, 2].map((i) => page.inputValue(`#rec${i}`).catch(() => ""));
const rv = await Promise.all(recs);
ok("R11: 3 tavsiya", rv.every((r) => r.length > 3), rv.map((r) => r.slice(0, 30)).join(" | "));
ok("R11: xulosada moliya yo'q", !/so'm|foyda|daromad|xarajat|marja|\$/i.test(sum + rv.join(" ")));
const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 90000 }), page.click("[data-testid=pdf]")]);
const pdf = path.join(os.tmpdir(), "r11.pdf"); await dl.saveAs(pdf);
ok("R11: PDF yuklandi", fs.readFileSync(pdf).subarray(0, 4).toString() === "%PDF", dl.suggestedFilename());
await page.screenshot({ path: "tests/real/out/r11.png", fullPage: true });
await br.close(); finish("R10-R11");
