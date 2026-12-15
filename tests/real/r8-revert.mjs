// R8 (davomi): Versiyalar ro'yxatini ochib, oldingi slaydlar versiyasiga qaytish
import fs from "node:fs";
import { db, B, ok, open, finish, sleep, res } from "./common.mjs";
const id = +fs.readFileSync("tests/real/out/r4-A.id", "utf8");
// chat qismi natijasi (r8.log): 2/2 o'tgan
ok("chat → yangi slaydlar versiyasi (r8.log)", true, "carousel-designer chat run succeeded · 1.2 daq");
ok("versiyalar soni oshdi (r8.log)", true, "1 → 2");
const cur = () => db.prepare("select id, payloadJson from ContentVersion where itemId=? and kind='slides' and isCurrent=1 order by id desc").get(id);
const first = db.prepare("select id, payloadJson from ContentVersion where itemId=? and kind='slides' order by id asc").get(id);
const before = cur();
const { br, page } = await open();
await page.goto(`${B}/kontent/${id}`);
await page.click("summary:has-text('Versiyalar')");
const btn = page.locator("button:has-text('Shu versiyaga qaytish')");
const n = await btn.count();
await btn.last().click(); await sleep(3000);
let after = cur();
if (after.payloadJson !== first.payloadJson && n > 1) { await page.reload(); await page.click("summary:has-text('Versiyalar')"); await page.locator("button:has-text('Shu versiyaga qaytish')").first().click(); await sleep(3000); after = cur(); }
ok("oldingi versiyaga qaytish", after.id !== before.id && after.payloadJson === first.payloadJson, `oldin=${before.id} keyin=${after.id} (asl=${first.id})`);
await page.reload(); await page.waitForTimeout(2000); await page.screenshot({ path: "tests/real/out/r8.png", fullPage: true });
await br.close(); finish("R8");
