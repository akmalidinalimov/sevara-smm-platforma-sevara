// R1 (UI qismi), R13, R14, R15 — haqiqiy agent natijalari ustida
import fs from "node:fs";
import { chromium } from "playwright";
import { db, B, ok, open, finish } from "./common.mjs";
const idA = +fs.readFileSync("tests/real/out/r4-A.id", "utf8");
const idR = fs.existsSync("tests/real/out/r6.id") ? +fs.readFileSync("tests/real/out/r6.id", "utf8") : null;
const { br, page } = await open("admin");
// R1: Sozlamalar → Tizim → Tekshirish (haqiqiy claude)
await page.goto(`${B}/sozlamalar?tab=tizim`);
await page.click("[data-testid=claude] button:has-text('Tekshirish')");
await page.waitForFunction(() => /ishlayapti|xato|javob/i.test(document.querySelector("[data-testid=claude]")?.textContent ?? ""), null, { timeout: 120000 }).catch(() => {});
await page.waitForTimeout(1500);
const ct = await page.textContent("[data-testid=claude]");
ok("R1: ping ishlayapti ✅", ct.includes("ishlayapti"), ct.slice(0, 160));
const html = await page.content();
ok("R1: API kaliti qiymati ko'rinmaydi", !/sk-ant-[A-Za-z0-9_-]{8,}/.test(html));
// R13: har run modeli = Sozlamalardagi model, modelWeight yozilgan
const cfg = JSON.parse(fs.readFileSync("agents-pack/config/agents.json", "utf8"));
let over = {}; try { over = JSON.parse(db.prepare("select value from AppMeta where key='agent_models'").get()?.value ?? "{}"); } catch { /* */ }
const exp = (a) => over[a] ?? cfg.agents?.[a]?.model;
const realRuns = db.prepare("select id, agent, model, modelWeight, status from AgentRun where id>=223 and agent not like '%seed%'").all();
const bad = realRuns.filter((r) => exp(r.agent) && r.model !== exp(r.agent));
ok("R13: run modeli = Sozlamalar", realRuns.length > 0 && bad.length === 0, `${realRuns.length} run; mos emas: ${bad.map((r) => `${r.agent}:${r.model}≠${exp(r.agent)}`).join(",")}`);
const noW = realRuns.filter((r) => r.status !== "queued" && r.modelWeight == null);
ok("R13: modelWeight yozilgan", noW.length === 0, noW.map((r) => `${r.id}:${r.agent}`).join(","));
const month = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 7);
await page.goto(`${B}/analitika?month=${month}&brand=greenleaf`);
const aiTxt = await page.locator("[data-auto=ai]").textContent().catch(() => "");
ok("R13: AI ulushi Moliya'da", /AI obuna ulushi/.test(aiTxt) && /\d/.test(aiTxt) && !/og'irligi 0(\D|$)/.test(aiTxt), aiTxt.replace(/\s+/g, " ").slice(0, 160));
await br.close();
// R14: RU interfeys — R4 natijasi
{ const { br: b2, page: p } = await open("sevara");
  await p.goto(`${B}/dashboard`); await p.click("[data-testid=langsw] button:has-text('RU')"); await p.waitForTimeout(2500);
  await p.goto(`${B}/kontent/${idA}`); await p.waitForTimeout(2500);
  const body = await p.textContent("body"); const lang = await p.getAttribute("html", "lang");
  ok("R14: interfeys ruscha", lang === "ru" && /[А-Яа-я]{4,}/.test(await p.textContent("nav, aside, header").catch(() => body)), lang);
  const cap = JSON.parse(db.prepare("select payloadJson from ContentVersion where itemId=? and kind='caption' and isCurrent=1 order by id desc").get(idA)?.payloadJson ?? "{}");
  const capText = String(cap.instagram?.caption ?? cap.caption ?? cap.text ?? "").slice(0, 40).replace(/\s+/g, " ").trim();
  ok("R14: kontent o'zbekcha qoladi", capText.length > 10 && body.replace(/\s+/g, " ").includes(capText.slice(0, 25)) && /[o‘'ʻ]|sh|ch/i.test(capText), capText);
  await p.screenshot({ path: "tests/real/out/r14.png", fullPage: true });
  await p.click("[data-testid=langsw] button:has-text('UZ')").catch(() => {}); await p.waitForTimeout(1500);
  await b2.close(); }
// R15: telefon 390px
{ const b3 = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const ctx = await b3.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  await p.goto(B + "/login"); await p.fill("input[name=login]", "sevara"); await p.fill("input[name=password]", process.env.TEST_PW);
  await p.click("button[type=submit], button:has-text('Kirish')"); await p.waitForURL((u) => !u.pathname.startsWith("/login"));
  const urls = [`/kontent/${idA}`, ...(idR ? [`/kontent/${idR}`] : []), "/yarat", "/kalendar"];
  for (const u of urls) {
    await p.goto(B + u); await p.waitForTimeout(2000);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth);
    const tab = await p.locator("[data-testid=tabbar], .mobile-bar, nav.tabbar").count();
    ok(`R15: ${u} surishsiz + tab-bar`, sw <= 392 && tab > 0, `scrollWidth=${sw} tabbar=${tab}`);
    await p.screenshot({ path: `tests/real/out/r15-${u.replace(/\W+/g, "_")}.png`, fullPage: false });
  }
  await b3.close(); }
finish("R-final");
