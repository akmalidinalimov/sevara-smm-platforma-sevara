// R12: SMM → 2 band → 🌙 Kechasi: hozir boshlanmaydi, kechki oyna (hozir+2 daq) kelganda o'zi boshlanadi
import { db, B, ok, open, finish, sleep } from "./common.mjs";
const tash = (ms) => new Date(ms + 5 * 3600e3); const hm = (d) => `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
const now = Date.now(), from = tash(now + 2 * 60e3), to = tash(now + 90 * 60e3);
const iso = new Date().toISOString();
db.prepare("insert or replace into AppMeta (key, value, updatedAt) values ('night_from', ?, ?)").run(hm(from), iso);
db.prepare("insert or replace into AppMeta (key, value, updatedAt) values ('night_to', ?, ?)").run(hm(to), iso);
const items = db.prepare("select id, title from ContentItem where planMonth='2027-01' and brandId=2 and status='idea' and format='stories' order by id limit 2").all();
ok("rejada 2 ta g'oya bandi bor", items.length === 2, items.map((i) => i.id).join(","));
const { br, page } = await open();
await page.goto(`${B}/smm?brand=greenleaf&month=2027-01`);
for (const it of items) await page.locator(`tr:has-text(${JSON.stringify(it.title.slice(0, 40))}) input[type=checkbox]`).first().check();
await page.click("button:has-text('Kechasi')"); await page.waitForTimeout(3000);
const runs = () => items.map((it) => db.prepare("select status, scheduledFor, startedAt from AgentRun where itemId=? and chainStep=1 order by id desc").get(it.id));
let r = runs();
ok("navbatda, scheduledFor kechki oynada", r.every((x) => x && x.status === "queued" && x.scheduledFor && Math.abs(new Date(x.scheduledFor).getTime() - (now + 2 * 60e3)) < 90e3), JSON.stringify(r));
await sleep(45000); r = runs();
ok("oyna kelmaguncha boshlanmadi", r.every((x) => x.status === "queued" && !x.startedAt), JSON.stringify(r.map((x) => x.status)));
// oyna boshlanganidan keyin (taymer har 60 s) — sahifa ochmasdan kutamiz
let started = false;
for (let i = 0; i < 24 && !started; i++) { await sleep(10000); r = runs(); started = r.some((x) => x.status !== "queued" || x.startedAt); }
ok("kechki oynada o'zi boshlandi", started, JSON.stringify(r.map((x) => `${x.status}@${x.startedAt}`)));
// tiklash: oyna standartga
db.prepare("delete from AppMeta where key in ('night_from','night_to')").run();
await br.close(); finish("R12");
