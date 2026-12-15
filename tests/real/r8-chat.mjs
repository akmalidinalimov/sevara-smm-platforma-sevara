// R8: Kontent chati — "3-slaydda sarlavha kattaroq" → yangi versiya; oldingiga qaytish
import fs from "node:fs";
import { db, B, ok, open, finish, sleep } from "./common.mjs";
const id = +fs.readFileSync("tests/real/out/r4-A.id", "utf8");
const ver = () => db.prepare("select id, createdBy from ContentVersion where itemId=? and kind='slides' and isCurrent=1 order by id desc").get(id);
const v0 = ver(); const nV0 = db.prepare("select count(*) c from ContentVersion where itemId=? and kind='slides'").get(id).c;
const { br, page } = await open();
await page.goto(`${B}/kontent/${id}`);
const chatTa = page.locator("textarea[placeholder*='3-slaydda']"); await chatTa.fill("3-slaydda sarlavha kattaroq bo'lsin");
const t0 = Date.now();
await chatTa.locator("xpath=ancestor::form").locator("button:has-text('Yuborish')").click();
let v1 = null;
for (let i = 0; i < 80; i++) { await sleep(10000); const v = ver(); if (v && v.id !== v0.id) { v1 = v; break; } const r = db.prepare("select status from AgentRun where itemId=? and purpose='chat' order by id desc").get(id); if (r?.status === "failed") break; if (i % 3 === 0) await page.reload().catch(() => {}); }
const run = db.prepare("select status, errorMessage from AgentRun where itemId=? and purpose='chat' order by id desc").get(id);
ok("chat → yangi slaydlar versiyasi", !!v1, `${run?.status} ${run?.errorMessage ?? ""} · ${((Date.now() - t0) / 60e3).toFixed(1)} daq`);
const nV1 = db.prepare("select count(*) c from ContentVersion where itemId=? and kind='slides'").get(id).c;
ok("versiyalar soni oshdi", nV1 > nV0, `${nV0} → ${nV1}`);
await page.goto(`${B}/kontent/${id}`); await page.waitForTimeout(2000);
await page.screenshot({ path: "tests/real/out/r8-new.png", fullPage: true });
const btn = page.locator("button:has-text('Shu versiyaga qaytish')");
if (await btn.count()) { await btn.first().click(); await sleep(3000); }
const v2 = ver();
const prevPayload = db.prepare("select payloadJson from ContentVersion where id=?").get(v0.id).payloadJson;
const curPayload = db.prepare("select payloadJson from ContentVersion where id=?").get(v2.id).payloadJson;
ok("oldingi versiyaga qaytish", v2.id !== v1?.id && curPayload === prevPayload, `joriy=${v2.id} (${v2.createdBy})`);
await br.close(); finish("R8");
