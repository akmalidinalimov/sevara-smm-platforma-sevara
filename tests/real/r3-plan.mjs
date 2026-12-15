// R3: SMM → 2027-01 oylik reja (haqiqiy smm-strategist)
import fs from "node:fs";
import { db, B, ok, open, finish, sleep } from "./common.mjs";
db.prepare("delete from ContentItem where planMonth='2027-01'").run(); db.prepare("delete from MonthPlan where month='2027-01'").run();
const act = JSON.parse(fs.readFileSync("agents-pack/brands/greenleaf/audience-activity.json", "utf8"));
const { br, page } = await open();
await page.goto(B + "/smm?brand=greenleaf&month=2027-01");
const t0 = Date.now();
await page.click("text=Oylik reja yaratish");
let rows = 0;
for (let i = 0; i < 80 && !rows; i++) { await sleep(15000); await page.reload().catch(() => {}); rows = await page.locator("table.tbl tbody tr").count(); }
const mins = ((Date.now() - t0) / 60e3).toFixed(1);
const items = db.prepare("select format, plannedDate, plannedTime from ContentItem where planMonth='2027-01' and brandId=2").all();
const cnt = (f) => items.filter((x) => f.includes(x.format)).length;
ok("reja yaratildi", items.length > 0, `${items.length} band · ${mins} daq`);
ok("paket aynan 8/4/12", cnt(["carousel", "post"]) === 8 && cnt(["reels"]) === 4 && cnt(["stories"]) === 12, `${cnt(["carousel", "post"])}/${cnt(["reels"])}/${cnt(["stories"])}`);
ok("sanalar oy ichida", items.every((x) => /^2027-01-\d\d$/.test(x.plannedDate ?? "")), items.map((x) => x.plannedDate).slice(0, 5).join(","));
ok("vaqtlar faollik jadvalidan", items.every((x) => act.slots.includes(x.plannedTime)), [...new Set(items.map((x) => x.plannedTime))].join(","));
const plan = db.prepare("select dataJson from MonthPlan where brandId=2 and month='2027-01'").get();
const pj = plan ? JSON.parse(plan.dataJson) : {};
const strat = JSON.stringify(pj.strategy ?? pj.goals ?? pj).slice(0, 2000);
ok("strategiya matni bor", strat.length > 80, strat.slice(0, 160));
await page.screenshot({ path: "tests/real/out/r3.png", fullPage: true });
await br.close(); finish("R3");
