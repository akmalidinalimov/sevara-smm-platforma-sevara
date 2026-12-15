// R4/R5: karusel (Greenleaf). Ishlatish: node tests/real/r4-carousel.mjs A|B
import fs from "node:fs"; import path from "node:path";
import { db, ok, open, finish, pngSize, DATA } from "./common.mjs";
import { create, waitChain, cur } from "./create.mjs";
const which = process.argv[2] || "A";
const TOPIC = {
  A: "Qishda quruq teri: Greenleaf bilan 5 ta oddiy parvarish odati",
  B: "Uy tozaligi: kimyoviy hidsiz, bolalar uchun xavfsiz tozalash — Greenleaf uy-ro'zg'or vositalari",
}[which];
const { br, page } = await open();
const id = await create(page, { topic: TOPIC });
fs.writeFileSync(`tests/real/out/r4-${which}.id`, String(id));
const { it, mins, timeout } = await waitChain(page, id);
ok(`${which}: zanjir tugadi`, it.chainState === "done", `${it.chainState}${timeout ? " (timeout)" : ""}`);
ok(`${which}: ≤10 daqiqa`, mins <= 10, `${mins.toFixed(1)} daq`);
const pngs = db.prepare("select * from MediaAsset where itemId=? and type='render' and mime='image/png' order by id").all(id);
const runs = db.prepare("select agent, status, model, modelWeight, errorMessage from AgentRun where itemId=? order by id").all(id);
console.log("runs:", runs.map((r) => `${r.agent}:${r.status}`).join(", "));
const slides = cur(id, "slides"); const n = slides?.slides?.length ?? pngs.length;
const latest = pngs.slice(-n);
const dims = latest.map((m) => { try { return pngSize(path.join(DATA, "media", m.path)); } catch { return { w: 0, h: 0 }; } });
ok(`${which}: PNG 1080×1350`, latest.length > 0 && dims.every((d) => d.w === 1080 && d.h === 1350), JSON.stringify(dims.slice(0, 2)));
ok(`${which}: slayd 5–8`, n >= 5 && n <= 8, n);
const cap = cur(id, "caption"); const capTxt = JSON.stringify(cap ?? {});
ok(`${which}: caption + hashtag + Telegram`, !!cap && /#\w/.test(capTxt) && /telegram|t\.me|@/i.test(capTxt), capTxt.slice(0, 160));
const qa = cur(id, "qa");
ok(`${which}: QA verdict`, !!qa && /verdict|pass|approve|ok/i.test(JSON.stringify(qa)), JSON.stringify(qa ?? {}).slice(0, 120));
ok(`${which}: holat "Ichki tasdiq"`, it.status === "in_review", it.status);
await page.goto(`${process.env.BASE_URL}/kontent/${id}`); await page.waitForTimeout(2500);
await page.screenshot({ path: `tests/real/out/r4-${which}.png`, fullPage: true });
fs.writeFileSync(`tests/real/out/r4-${which}-slides.json`, JSON.stringify(latest.map((m) => m.path)));
await br.close(); finish(`R4-${which}`);
