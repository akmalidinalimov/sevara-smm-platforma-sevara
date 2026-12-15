// R10: R4-A natijasi → ichki tasdiq → mijoz havolasi → /p/{token} tasdiq → bildirishnoma
// R11: joylash → natija kiritish → oylik hisobot → AI xulosa (haqiqiy results-analyst) → PDF
import fs from "node:fs"; import path from "node:path"; import os from "node:os";
import { db, B, ok, open, finish } from "./common.mjs";
const id = +fs.readFileSync("tests/real/out/r4-A.id", "utf8");
const st = () => db.prepare("select status from ContentItem where id=?").get(id).status;
const { br, page } = await open("sevara");
ok("R11: joylandi (R10 yugurishida bosilgan)", st() === "published", st());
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
await br.close(); finish("R11");
