// Kontent zavodi integratsiyasi: bank kartasidagi "▶ Ishlab chiqarishga" (B → C), hooksiz g'oyaga avto 5 hook (MCP/qo'lda).
import { chromium } from "playwright";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
const B = process.env.BASE_URL ?? "http://localhost:3100"; const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 200)]);
const D = (await import("better-sqlite3")).default;
const db = new D(process.env.TEST_DB ?? "data/app.db");
const now = () => new Date().toISOString();
const wait = async (fn, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = fn(); if (v) return v; await new Promise((r) => setTimeout(r, 800)); } return null; };
const sev = db.prepare("select * from Brand where slug='sevara-shuhratbekovna'").get();
db.prepare("insert or ignore into CfSetting (brandId, enabled, autopilot, bankTarget, lastJson, learnJson, updatedAt) values (?, 1, 0, 50, '{}', '{}', ?)").run(sev.id, now());
db.prepare("update CfSetting set enabled=1, autopilot=0").run();
const hooks = ["A", "B", "C", "D", "E"].map((k) => ({ key: k, type: k, text: `Hook ${k}: siz ham shunday qilasizmi?` }));
const ins = db.prepare("insert into CfIdea (brandId, topic, about, format, length, funnel, ctaType, hooksJson, hookKey, hookText, status, source, planJson, createdAt, updatedAt) values (?, ?, ?, 'reels', 'short', 'trust', 'save', ?, ?, ?, 'bank', ?, '[]', ?, ?)");
const id1 = ins.run(sev.id, "Integratsiya: 4 farzand bilan vaqt", "kun tartibi", JSON.stringify(hooks), "C", hooks[2].text, "agent", now(), now()).lastInsertRowid;
const old = new Date(Date.now() - 5 * 60e3).toISOString();
const id2 = ins.run(sev.id, "MCP'dan kelgan hooksiz g'oya", "", "[]", null, "", "assistant", old, old).lastInsertRowid;

const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const page = await (await br.newContext({ viewport: { width: 1360, height: 900 } })).newPage();
const jsErr = []; page.on("pageerror", (e) => jsErr.push(e.message));
await page.goto(B + "/login"); await page.fill("input[name=login]", "sevara"); await page.fill("input[name=password]", process.env.TEST_PW);
await page.click("button[type=submit], button:has-text('Kirish')"); await page.waitForURL((u) => !u.pathname.startsWith("/login"));
await page.goto(B + `/zavod?brand=${sev.slug}&tab=bank`);
const card = page.locator(`[data-testid=idea][data-id="${id1}"]`);
ok("hook tanlangan g'oyada 'Ishlab chiqarishga' tugmasi", await card.locator("[data-testid=idea-produce]").isVisible());
ok("hooksiz g'oyada tugma yo'q", (await page.locator(`[data-testid=idea][data-id="${id2}"] [data-testid=idea-produce]`).count()) === 0);
await card.locator("[data-testid=idea-produce]").click();
const it = await wait(() => db.prepare("select * from CfIdea where id=?").get(id1).itemId);
const item = it ? db.prepare("select * from ContentItem where id=?").get(it) : null;
ok("g'oya ishlab chiqarishga o'tdi", db.prepare("select status from CfIdea where id=?").get(id1).status === "production" && !!item);
ok("kontent zavod belgisi va tanlangan hook bilan", item?.ideaText.startsWith(`[zavod:g${id1}]`) && item.hook === hooks[2].text && item.format === "reels");
ok("mavjud zanjir boshlandi (reels-writer)", !!(await wait(() => db.prepare("select id from AgentRun where itemId=? and agent='reels-writer'").get(it))));
// hooksiz g'oya → ichki jadval ishi (bank-hookless) 5 hook ishini navbatga qo'yadi, bir marta
const TICK_FILE = "tests/.zinteg-tick.mts"; // Windows: -e matnini shell buzadi, shuning uchun vaqtinchalik fayl
fs.writeFileSync(TICK_FILE, `import("../src/lib/factory/bank.ts").then(async (m) => { const { db } = await import("../src/lib/db.ts"); const b = await db.brand.findUniqueOrThrow({ where: { id: ${sev.id} } }); await m.hooklessJob(b); process.exit(0); })`);
const tick = () => spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", ["tsx", TICK_FILE], { encoding: "utf8", env: { ...process.env, DATABASE_URL: `file:${process.env.TEST_DB ?? "data/app.db"}` }, shell: process.platform === "win32" });
tick();
const q = () => db.prepare("select count(*) c from AgentRun where purpose='cf-ideagen-hooks' and paramsJson=?").get(JSON.stringify({ ideaId: Number(id2) })).c;
ok("hooksiz g'oyaga 5 hook ishi qo'yildi", q() === 1);
tick();
ok("takror qo'yilmaydi", q() === 1);
ok("JS xatosiz", jsErr.length === 0, jsErr.join(" | "));
await br.close();
for (const r of res) console.log(r.join(" | "));
console.log(`${res.filter((r) => r[0] === "PASS").length}/${res.length} o'tdi`);
