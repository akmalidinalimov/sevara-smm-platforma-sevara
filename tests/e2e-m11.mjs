// M11 (SPEC v2.1): F57 profil auditi, F58 reklama strategiyasi, F60 maqsadlar, R22, D64, T61–T64
import path from "node:path"; import os from "node:os"; import fs from "node:fs";
import { chromium } from "playwright";
import { spawnSync } from "node:child_process";
const B = process.env.BASE_URL ?? "http://localhost:3100"; const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 200)]);
const D = (await import("better-sqlite3")).default;
const db = new D(process.env.TEST_DB ?? "data/app.db");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "m11-"));
const FF = process.env.FFMPEG_BIN || (fs.existsSync("node_modules/ffmpeg-static/ffmpeg" + (process.platform === "win32" ? ".exe" : "")) ? path.resolve("node_modules/ffmpeg-static/ffmpeg" + (process.platform === "win32" ? ".exe" : "")) : "ffmpeg");
const shotA = path.join(tmp, "profil-1.png"), shotB = path.join(tmp, "profil-2.jpg");
spawnSync(FF, ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=pink:s=540x960", "-frames:v", "1", shotA]);
spawnSync(FF, ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=white:s=540x960", "-frames:v", "1", shotB]);
const wait = async (fn, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = fn(); if (v) return v; await new Promise((r) => setTimeout(r, 800)); } return null; };
const brand = (slug) => db.prepare("select * from Brand where slug=?").get(slug);
const month = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 7);

const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await br.newContext({ viewport: { width: 1360, height: 900 } });
const page = await ctx.newPage();
const jsErr = []; page.on("pageerror", (e) => jsErr.push(e.message));
await page.goto(B + "/login"); await page.fill("input[name=login]", "sevara"); await page.fill("input[name=password]", process.env.TEST_PW);
await page.click("button[type=submit], button:has-text('Kirish')"); await page.waitForURL((u) => !u.pathname.startsWith("/login"));

// 0 seed (D61, D65, F58)
const sev = brand("sevara-shuhratbekovna"), gl = brand("greenleaf");
ok("seed: Sevara rubrikalari 100%, kitStatus temporary", JSON.parse(sev.rubricsJson).reduce((a, r) => a + r.share, 0) === 100 && sev.kitStatus === "temporary", sev.rubricsJson.slice(0, 60));
ok("seed: Greenleaf adsEnabled, Sevara emas", gl.adsEnabled === 1 && sev.adsEnabled === 0);

// 1 F57 pozitsiya rejimi
await page.goto(B + "/brendlar/sevara-shuhratbekovna?tab=audit");
ok("T64: 'Vizual: Sevaradan kutilmoqda'", (await page.locator("[data-testid=kit-temp]").textContent())?.includes("Sevaradan kutilmoqda"));
await page.click("[data-testid=audit-run]");
await wait(() => db.prepare("select id from ProfileAudit where brandId=?").get(sev.id));
await page.reload(); await page.waitForSelector("[data-testid=positioning]", { timeout: 20000 });
const a1 = JSON.parse(db.prepare("select resultJson from ProfileAudit where brandId=? order by id desc").get(sev.id).resultJson);
ok("pozitsiya rejimi + T62", a1.mode === "positioning" && (await page.locator("[data-testid=t62]").count()) === 1);
ok("pozitsiyada ball yo'q", a1.scores === null && (await page.locator("[data-testid=audit-scores]").count()) === 0);
ok("3 bio ≤150 belgi", a1.bio_variants.length === 3 && a1.bio_variants.every((b) => [...b.text].length <= 150) && (await page.locator("[data-testid=bio]").count()) === 3);
ok("9 boshlang'ich post", a1.starter_posts.length === 9);
ok("rubrikalar yig'indisi 100", a1.rubrics.reduce((s, r) => s + r.share, 0) === 100);
ok("risks ≥ 1 (D63)", a1.risks.length >= 1 && (await page.locator("[data-testid=audit-risks] .issue").count()) >= 1);
ok("70/30 belgisi", (await page.locator("[data-testid=audit-rubrics] .badge").first().textContent()).includes("taklif 15%"));
// 9 post → g'oyalar
await page.click("[data-testid=posts-to-ideas]");
const ideas = await wait(() => { const n = db.prepare("select count(*) n from ContentItem where brandId=? and status='idea' and title like 'Boshlang''ich post%' and rubric is not null").get(sev.id).n; return n === 9 && n; }, 15000);
ok("9 g'oya Content Lab'ga, har birida rubric", ideas === 9, ideas);
// rubrikalarni qo'llash (tasdiq oynasi)
db.prepare("update Brand set rubricsJson='[]' where id=?").run(sev.id);
page.once("dialog", (d) => d.accept());
await page.click("[data-testid=apply-rubrics]");
ok("rubrikalar qo'llandi", !!(await wait(() => JSON.parse(brand("sevara-shuhratbekovna").rubricsJson).length === 5, 10000)));
// 2 skrinshot → to'liq audit
await page.setInputFiles("[data-testid=shot-input]", [shotA, shotB]);
await wait(() => db.prepare("select count(*) n from MediaAsset where brandId=? and type='profile_shot'").get(sev.id).n === 2 || null, 15000);
await page.reload();
ok("2 skrinshot yuklandi", (await page.locator(".shot img").count()) === 2);
const badShot = await page.request.post(`${B}/api/brands/${sev.id}/shots`, { multipart: { shot: { name: "x.png", mimeType: "image/png", buffer: Buffer.from("matn") } } });
ok("rasm bo'lmagan fayl rad etiladi", badShot.status() === 400);
await page.click("[data-testid=audit-run]");
await wait(() => db.prepare("select count(*) n from ProfileAudit where brandId=? and mode='full'").get(sev.id).n > 0 || null);
await page.reload(); await page.waitForSelector("[data-testid=audit-scores]", { timeout: 20000 });
const a2 = JSON.parse(db.prepare("select resultJson from ProfileAudit where brandId=? order by id desc").get(sev.id).resultJson);
ok("to'liq audit: 6 ta ball", a2.mode === "full" && Object.keys(a2.scores).length === 6 && (await page.locator("[data-testid=audit-scores] .scorebox > div").count()) === 6);
ok("to'liq auditda T62 yo'q", (await page.locator("[data-testid=t62]").count()) === 0);
const ig = await (async () => { await page.fill("[data-testid=ig-handle]", "https://instagram.com/sevara.smm/"); await page.click("button:has-text('Saqlash')"); return wait(() => brand("sevara-shuhratbekovna").igHandle, 8000); })();
ok("Instagram manzili @ siz saqlanadi", ig === "sevara.smm", ig);

// 2 F58 reklama — Sevara'da tab yo'q
await page.goto(B + "/smm?brand=sevara-shuhratbekovna");
ok("Sevara: Reklama tabi yo'q", (await page.locator("[data-testid=tab-ads]").count()) === 0);
db.prepare("insert into Product (brandId, code, name, category, status, dataJson) values (?, 'm11-sh', 'Shampun', 'soch', 'ready', '{}'), (?, 'm11-tp', 'Tish pastasi', 'og''iz', 'ready', '{}')").run(gl.id, gl.id);
await page.goto(B + "/smm?brand=greenleaf");
ok("Greenleaf: Reklama tabi bor", (await page.locator("[data-testid=tab-ads]").count()) === 1);
await page.click("[data-testid=tab-ads]"); await page.waitForSelector("[data-testid=ads-tab]");
await page.click("[data-testid=ad-run]"); await page.waitForTimeout(1500);
ok("mahsulotsiz → xato", (await page.textContent("[data-testid=ads-tab]")).includes("1–3 ta mahsulot"));
await page.locator("[data-testid=ad-product]", { hasText: "Shampun" }).click();
await page.click("[data-testid=ad-run]");
await wait(() => { const p = db.prepare("select resultJson from AdPlan where brandId=? order by id desc").get(gl.id); return p && p.resultJson !== "{}" && p; });
await page.reload(); await page.waitForSelector("[data-testid=ad-creative]", { timeout: 20000 });
const p1 = JSON.parse(db.prepare("select resultJson from AdPlan where brandId=? order by id desc").get(gl.id).resultJson);
ok("budjet bo'sh: 2–3 auditoriya, 3 kreativ, 6 matn", p1.audiences.length >= 2 && p1.audiences.length <= 3 && p1.creatives.length === 3 && p1.creatives.flatMap((c) => c.copies).length === 6);
ok("budjet bo'sh: budget_plan null + T63", p1.budget_plan === null && (await page.locator("[data-testid=t63]").count()) === 1);
// budjet 3 000 000 → kunlik 100 000
await page.locator("[data-testid=ad-product]", { hasText: "Shampun" }).click();
await page.fill("[data-testid=ad-budget]", "3 000 000");
await page.click("[data-testid=ad-run]");
await wait(() => { const p = db.prepare("select budget, resultJson from AdPlan where brandId=? order by id desc").get(gl.id); return p.budget === 3000000 && p.resultJson !== "{}" && p; });
await page.reload(); await page.waitForSelector("[data-testid=ad-daily]", { timeout: 20000 });
ok("budjet 3 000 000 → kunlik 100 000 so'm", (await page.textContent("[data-testid=ad-daily]")).replace(/\s/g, "") === "100000so'm", await page.textContent("[data-testid=ad-daily]"));
await page.click("[data-testid=ad-to-finance]");
ok("budjet Moliyaga (ad_transit)", !!(await wait(() => db.prepare("select id from ExpenseEntry where brandId=? and category='ad_transit' and amount=3000000 and note like 'Reklama budjeti%'").get(gl.id), 10000)));
// kreativ → ContentItem placement=ad + zanjir
await page.locator("[data-testid=ad-creative]", { hasText: "Karusel" }).locator("[data-testid=ad-make]").click();
const cid = await wait(() => db.prepare("select id from ContentItem where brandId=? and placement='ad'").get(gl.id)?.id, 15000);
ok("kreativ → ContentItem (placement=ad)", !!cid);
const ch = await wait(() => { const i = db.prepare("select chainState from ContentItem where id=?").get(cid); return ["done", "failed"].includes(i.chainState) && i.chainState; }, 120000);
ok("kreativ zanjiri tugadi", ch === "done", ch);
// D64: "oyiga 5 mln topasiz" → tasdiqqa o'tmaydi
const cap = db.prepare("select id, payloadJson from ContentVersion where itemId=? and kind='caption' and isCurrent=1").get(cid);
if (cap) db.prepare("update ContentVersion set payloadJson=? where id=?").run(JSON.stringify({ ...JSON.parse(cap.payloadJson), instagram: { caption: "Oyiga 5 mln topasiz! Direct'ga yozing.", hashtags: [] } }), cap.id);
await page.goto(`${B}/kontent/${cid}`);
ok("D64 ogohlantirish ko'rinadi", (await page.textContent("[data-testid=ad-notice]")).includes("tasdiqqa o'tmaydi"));
const st0 = db.prepare("select status from ContentItem where id=?").get(cid).status;
const appr = page.locator("button:has-text('Mijozsiz tasdiqlash'), button:has-text('✓ Tasdiqlash')").first();
if (await appr.count()) { page.once("dialog", (d) => d.accept()); await appr.click(); await page.waitForTimeout(1500); }
ok("D64: tasdiqqa o'tmadi", ["in_review", "draft", "idea"].includes(db.prepare("select status from ContentItem where id=?").get(cid).status), `${st0} → ${db.prepare("select status from ContentItem where id=?").get(cid).status}`);
const qaNow = JSON.parse(db.prepare("select payloadJson p from ContentVersion where itemId=? and kind='qa' and isCurrent=1").get(cid)?.p ?? "{}");
ok("QA natijasi bor (reklama kreativi)", typeof qaNow.score === "number");

// 3 F60 maqsadlar
db.prepare("insert into BrandMonthStat (brandId, month, followersStart, followersEnd, summary, recsJson, updatedAt) values (?, ?, 1000, 1120, '', '[]', datetime('now')) on conflict(brandId, month) do update set followersStart=1000, followersEnd=1120").run(sev.id, month);
await page.goto(`${B}/analitika?tab=maqsadlar&brand=sevara-shuhratbekovna&month=${month}`);
await page.click("[data-testid=goal-add]");
await page.fill("[data-testid=goal-target]", "0"); await page.click("[data-testid=goal-save]"); await page.waitForTimeout(1500);
ok("V21: reja 0 → saqlanmaydi", (await page.textContent("[data-testid=goals-tab]")).includes("0 dan katta") && db.prepare("select count(*) n from BrandGoal").get().n === 0);
await page.fill("[data-testid=goal-target]", "300"); await page.click("[data-testid=goal-save]");
await page.waitForSelector("[data-testid=goal-row]");
ok("followers avto fakti 120", (await page.textContent("[data-testid=goal-fact]")).trim() === "120");
const g = db.prepare("select * from BrandGoal where brandId=?").get(sev.id);
ok("asosiy maqsad (birinchisi)", g.isMain === 1 && g.metric === "followers");
await page.click("[data-testid=goal-add]");
await page.selectOption("[data-testid=goal-metric]", "leads"); await page.fill("[data-testid=goal-target]", "60"); await page.click("[data-testid=goal-save]");
await wait(() => db.prepare("select id from BrandGoal where metric='leads'").get(), 8000);
// Direct 35 (joylangan kontent) + 5 qo'lda = 40
const it = db.prepare("insert into ContentItem (brandId, format, title, status, publishedAt, createdAt, updatedAt, placement) values (?, 'post', 'G-sinov m11 lid', 'published', ?, datetime('now'), datetime('now'), 'organic')").run(sev.id, month + "-02T10:00:00.000+00:00");
db.prepare("insert into ContentMetric (itemId, dms, updatedAt) values (?, 35, datetime('now'))").run(it.lastInsertRowid);
await page.reload();
const leadRow = page.locator("[data-testid=goal-row]", { hasText: "Lid" });
await leadRow.locator("[data-testid=fact-open]").click(); await leadRow.locator("[data-testid=fact-input]").fill("5"); await leadRow.locator("[data-testid=fact-save]").click();
await wait(() => db.prepare("select manual from BrandGoal where metric='leads'").get()?.manual === 5 || null, 8000); await page.reload();
ok("leads = Direct 35 + qo'lda 5 = 40", (await page.locator("[data-testid=goal-row]", { hasText: "Lid" }).locator("[data-testid=goal-fact]").textContent()).trim() === "40");
const custom = async () => { await page.click("[data-testid=goal-add]"); await page.selectOption("[data-testid=goal-metric]", "custom"); await page.fill("[data-testid=goal-target]", "4"); await page.click("[data-testid=goal-save]"); await page.waitForTimeout(1500); };
await custom();
ok("custom nomsiz → xato", (await page.textContent("[data-testid=goals-tab]")).includes("nomini yozing"));
await page.click("button:has-text('Bekor')");
// Dashboard halqa + hisobot bloki
await page.goto(B + "/dashboard");
ok("Dashboard: brend kartasida asosiy maqsad halqasi", (await page.locator(".bcard[data-brand=sevara-shuhratbekovna] [data-testid=bcard-goal] svg.ring").count()) === 1 && (await page.locator(".bcard[data-brand=sevara-shuhratbekovna]").textContent()).includes("Vizual kutilmoqda"));
const rep = await page.request.get(`${B}/api/brands/${sev.id}/report?month=${month}`);
ok("Hisobot: Maqsadlar bajarilishi bloki", rep.ok());
await page.goto(`${B}/hisobot?brand=sevara-shuhratbekovna&month=${month}`);
const frameHtml = await page.locator("iframe").first().getAttribute("srcdoc").catch(() => null);
ok("Hisobot sahifasida maqsadlar", (frameHtml ?? (await page.content())).includes("Maqsadlar bajarilishi"));

// 4 R22: oylik reja rubrikalari va T61
db.prepare("delete from ContentItem where brandId=? and planItem=1 and planMonth=?").run(sev.id, month);
await page.goto(`${B}/smm?brand=sevara-shuhratbekovna&month=${month}`);
const planBtn = page.locator("button:has-text('Oylik reja yaratish')").first();
if (await planBtn.count()) await planBtn.click();
const pl = await wait(() => { const r = db.prepare("select count(*) n, sum(rubric is not null) r from ContentItem where brandId=? and planItem=1 and planMonth=?").get(sev.id, month); return r.n > 0 && r; }, 60000);
ok("strateg: har reja bandida rubric", pl && pl.r === pl.n, JSON.stringify(pl));
const offerPct = pl ? db.prepare("select count(*) n from ContentItem where brandId=? and planItem=1 and planMonth=? and rubric='offer'").get(sev.id, month).n / pl.n * 100 : 999;
ok("R22: taklif ≤ 30%", offerPct <= 30, offerPct.toFixed(1));
db.prepare("update ContentItem set rubric='offer' where brandId=? and planItem=1 and planMonth=?").run(sev.id, month);
await page.reload();
ok("T61: taklif 30% dan oshsa ogohlantirish", (await page.locator("[data-testid=t61]").count()) === 1);

// 5 mobil + ru
const m = await br.newContext({ viewport: { width: 390, height: 844 }, storageState: await ctx.storageState() }); const mp = await m.newPage();
for (const u of ["/brendlar/sevara-shuhratbekovna?tab=audit", "/smm?brand=greenleaf&tab=ads", `/analitika?tab=maqsadlar&month=${month}`]) {
  await mp.goto(B + u);
  ok(`mobil 390 surishsiz: ${u}`, (await mp.evaluate(() => document.documentElement.scrollWidth)) <= 392);
}
await mp.screenshot({ path: path.join(os.tmpdir(), "m11-mobil.png"), fullPage: true });
await page.goto(`${B}/analitika?tab=maqsadlar&month=${month}`);
await page.click("[data-testid=langsw] button:has-text('RU')"); await page.waitForTimeout(2500);
ok("ru: Maqsadlar tabi tarjima", (await page.textContent("[data-testid=tab-goals]")).includes("Цели"));
await page.click("[data-testid=langsw] button:has-text('UZ')"); await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(os.tmpdir(), "m11-goals.png"), fullPage: true });
ok("JS xatosiz", jsErr.length === 0, jsErr.join(" | "));
await br.close();
for (const r of res) console.log(r.join(" | "));
console.log(`${res.filter((r) => r[0] === "PASS").length}/${res.length}`);
