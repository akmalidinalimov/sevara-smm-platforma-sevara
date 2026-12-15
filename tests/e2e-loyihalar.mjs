// M13 (SPEC v2.2): F62 Loyihalar — 3 loyiha, haftalik fokus, soat, R26/T66, kartalar raqamlari, mobil, ru
import path from "node:path"; import os from "node:os";
import { chromium } from "playwright";
const B = process.env.BASE_URL ?? "http://localhost:3100"; const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 200)]);
const D = (await import("better-sqlite3")).default;
const db = new D(process.env.TEST_DB ?? "data/app.db");
const wait = async (fn, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = fn(); if (v) return v; await new Promise((r) => setTimeout(r, 500)); } return null; };
const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await br.newContext({ viewport: { width: 1360, height: 900 } });
const page = await ctx.newPage();
const jsErr = []; page.on("pageerror", (e) => jsErr.push(e.message));
await page.goto(B + "/login"); await page.fill("input[name=login]", "sevara"); await page.fill("input[name=password]", process.env.TEST_PW);
await page.click("button[type=submit], button:has-text('Kirish')"); await page.waitForURL((u) => !u.pathname.startsWith("/login"));
const sev = db.prepare("select * from Brand where slug='sevara-shuhratbekovna'").get();

await page.goto(B + "/dashboard");
ok("menyuda Loyihalar", (await page.locator("nav.nav a[href='/loyihalar']").count()) === 1);
await page.goto(B + "/loyihalar");
const P = db.prepare("select * from Project where archived=0 order by sort").all();
ok("seed D69: 3 loyiha", P.length === 3 && P.map((p) => p.kind).join() === "personal,team,agency", P.map((p) => p.name).join());
ok("3 karta ekranda", (await page.locator("[data-testid=project]").count()) === 3);
const card = (k) => page.locator(`[data-testid=project][data-kind=${k}]`);
ok("Shaxsiy brend kartasida Sevara brendi va oy rejasi", (await card("personal").textContent()).includes("Sevara") && (await card("personal").locator("[data-testid=pc-plan]").count()) === 1);
ok("Agentlik kartasida foyda va mijoz brendlar", (await card("agency").locator("[data-testid=pc-profit]").count()) === 1 && (await card("agency").locator("[data-testid=pc-clients]").textContent()).trim() === String(db.prepare("select count(*) n from Brand where type='client' and status='active'").get().n));

// jamoa: hamkorlar raqamlari
db.prepare("insert into PartnerLead (brandId, name, contact, source, stage, nextStep, note, stageAt, createdAt, updatedAt) values (?, 'L-sinov1', '', 'direct', 'joined', '', '', ?, ?, ?)").run(sev.id, Date.now(), Date.now(), Date.now());
db.prepare("insert into PartnerLead (brandId, name, contact, source, stage, nextStep, note, stageAt, createdAt, updatedAt) values (?, 'L-sinov2', '', 'direct', 'talk', '', '', ?, ?, ?)").run(sev.id, Date.now(), Date.now(), Date.now());
await page.reload();
ok("Jamoa kartasi: bu hafta 2 lid, shu oy 1 hamkor", (await card("team").locator("[data-testid=pc-week-leads]").textContent()).trim() === "2" && (await card("team").locator("[data-testid=pc-joined]").textContent()).trim() === "1");

// fokus
const pc = card("personal");
for (const t of ["3 ta reels suratga olish", "Bio'ni yangilash", "Jamoa bilan uchrashuv"]) {
  await pc.locator("[data-testid=focus-input]").fill(t); await pc.locator("[data-testid=focus-add]").click();
  await wait(() => (JSON.parse(db.prepare("select focusJson f from ProjectWeek where projectId=?").get(P[0].id)?.f ?? "[]").some((x) => x.text === t)) || null);
  await page.waitForTimeout(300);
}
await page.reload();
ok("3 fokus qo'shildi", (await pc.locator("[data-testid=focus-item]").count()) === 3);
ok("4-fokus kiritish maydoni yo'q (≤3)", (await pc.locator("[data-testid=focus-input]").count()) === 0);
await pc.locator("[data-testid=focus-item] input[type=checkbox]").first().click();
await wait(() => JSON.parse(db.prepare("select focusJson f from ProjectWeek where projectId=?").get(P[0].id).f)[0].done || null);
await page.reload();
ok("belgilash: 1/3", (await pc.locator("[data-testid=focus-count]").textContent()).trim() === "1/3");
await pc.locator("[data-testid=focus-item]").nth(2).locator("button").click();
await wait(() => JSON.parse(db.prepare("select focusJson f from ProjectWeek where projectId=?").get(P[0].id).f).length === 2 || null);
await page.reload();
ok("fokus o'chirildi (2 ta qoldi)", (await pc.locator("[data-testid=focus-item]").count()) === 2);

// soat + R26/T66
const hrs = async (k, v) => { const c = card(k); await c.locator("[data-testid=hours-plan]").fill(String(v)); await c.locator("[data-testid=hours-save]").click(); await page.waitForTimeout(900); };
await hrs("personal", 20); await hrs("team", 15); await hrs("agency", 10);
await page.reload();
ok("R26: jami 45 soat", (await page.textContent("[data-testid=hours-total]")).trim() === "45");
ok("T66: 40 soatdan oshdi ogohlantirishi", (await page.locator("[data-testid=t66]").count()) === 1 && (await page.textContent("[data-testid=t66]")).includes("45"));
await card("agency").locator("[data-testid=hours-plan]").fill("abc"); await card("agency").locator("[data-testid=hours-save]").click(); await page.waitForTimeout(900);
ok("validatsiya: soat matn → xato", (await card("agency").locator("[data-testid=project-err]").count()) === 1);
await hrs("agency", 5); await page.reload();
ok("40 soat — ogohlantirish yo'q", (await page.locator("[data-testid=t66]").count()) === 0);

// hafta almashtirish: keyingi hafta bo'sh
await page.click("a[aria-label='Keyingi hafta']"); await page.waitForURL(/week=/);
ok("keyingi hafta: fokus bo'sh", (await page.locator("[data-testid=focus-item]").count()) === 0);
await page.click("text=Bu hafta");

// 4-loyiha
await page.click("[data-testid=project-add]"); await page.fill("[data-testid=project-name]", "Mobilografiya kursi"); await page.click("[data-testid=project-save]");
await wait(() => db.prepare("select id from Project where name='Mobilografiya kursi'").get());
await page.reload();
ok("4-loyiha qo'shildi, '+ Loyiha' endi yo'q (≤4)", (await page.locator("[data-testid=project]").count()) === 4 && (await page.locator("[data-testid=project-add]").count()) === 0);

// mobil + ru
const m = await br.newContext({ viewport: { width: 390, height: 844 }, storageState: await ctx.storageState() }); const mp = await m.newPage();
await mp.goto(B + "/loyihalar");
ok("mobil 390 surishsiz", (await mp.evaluate(() => document.documentElement.scrollWidth)) <= 392);
await mp.screenshot({ path: path.join(os.tmpdir(), "f62-mobil.png"), fullPage: true });
await page.click("[data-testid=langsw] button:has-text('RU')"); await page.waitForTimeout(2500);
ok("ru: sarlavha tarjima", (await page.textContent("h1")).includes("Проекты"));
await page.click("[data-testid=langsw] button:has-text('UZ')"); await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(os.tmpdir(), "f62.png"), fullPage: true });
db.prepare("delete from PartnerLead where name like 'L-sinov%'").run();
ok("JS xatosiz", jsErr.length === 0, jsErr.join(" | "));
await br.close();
for (const r of res) console.log(r.join(" | "));
console.log(`${res.filter((r) => r[0] === "PASS").length}/${res.length}`);
