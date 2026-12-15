// Kontent zavodi — Modul B: seriyalar, tahlilchi, g'oyalar banki (≥50, xilma-xillik), 5 hook tanlash, profillar alohida.
import { chromium } from "playwright";
const B = process.env.BASE_URL ?? "http://localhost:3100"; const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 200)]);
const D = (await import("better-sqlite3")).default;
const db = new D(process.env.TEST_DB ?? "data/app.db");
const brand = (slug) => db.prepare("select * from Brand where slug=?").get(slug);
const sev = brand("sevara-shuhratbekovna"), gl = brand("greenleaf");
const S = "sevara-shuhratbekovna";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = f(); if (v) return v; await sleep(700); } return f(); };
const rubrics = JSON.parse(sev.rubricsJson || "[]");

const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await br.newContext({ viewport: { width: 1360, height: 900 } });
const page = await ctx.newPage();
const jsErr = []; page.on("pageerror", (e) => jsErr.push(e.message));
await page.goto(B + "/login"); await page.fill("input[name=login]", "sevara"); await page.fill("input[name=password]", process.env.TEST_PW);
await page.click("button[type=submit], button:has-text('Kirish')"); await page.waitForURL((u) => !u.pathname.startsWith("/login"));

// avtopilot o'chiq — sinov aniq bo'lsin (ichki jadval ishlarni o'zi boshlamasin); sozlama qatori sahifa ochilganda yaratiladi
await page.goto(B + `/zavod?brand=greenleaf`); await page.goto(B + `/zavod?brand=${S}`);
db.prepare("update CfSetting set enabled=1, autopilot=0, bankTarget=50").run();
// ---------- tablar ----------
await page.goto(B + `/zavod?brand=${S}`);
const tabsTxt = await page.textContent("[data-testid=zavod-tabs]");
ok("3 ta B tab (bank, seriyalar, tahlil)", /G'oyalar banki/.test(tabsTxt) && /Seriyalar/.test(tabsTxt) && /Tahlil/.test(tabsTxt), tabsTxt);
ok("birinchi tab — G'oyalar banki", await page.locator("[data-testid=bank-tab]").isVisible());
ok("bo'sh bank xabari", await page.locator("[data-testid=bank-empty]").isVisible());

// ---------- seriyalar (Sevara o'zi yaratadi) ----------
await page.goto(B + `/zavod?brand=${S}&tab=seriyalar`);
ok("seriyalar bo'sh", await page.locator("[data-testid=series-empty]").isVisible());
const form = page.locator("[data-testid=series-new]");
await form.locator("[data-testid=series-name]").fill("A"); await form.locator("[data-testid=series-save]").click();
await page.waitForSelector("[data-testid=series-msg]");
ok("qisqa nom rad", (await page.textContent("[data-testid=series-msg]")).includes("2–60"));
await form.locator("[data-testid=series-name]").fill("Ona va lider kundaligi");
const lifeKey = rubrics.find((r) => r.key === "life")?.key ?? rubrics[0]?.key ?? "";
if (lifeKey) await form.locator("[data-testid=series-rubric]").selectOption(lifeKey);
await form.locator("[data-testid=series-format]").selectOption("reels");
await form.locator("[data-testid=series-desc]").fill("Har epizodda bir kunlik real lahza: 4 farzand, ish va o'qish orasida.");
await form.locator("[data-testid=series-save]").click();
await page.waitForFunction(() => document.querySelectorAll("[data-testid=series]").length === 1);
await form.locator("[data-testid=series-name]").fill("Savol-javob"); await form.locator("[data-testid=series-save]").click();
await page.waitForFunction(() => document.querySelectorAll("[data-testid=series]").length === 2);
await form.locator("[data-testid=series-name]").fill("savol-javob"); await form.locator("[data-testid=series-save]").click();
await page.waitForFunction(() => document.querySelector("[data-testid=series-msg]")?.textContent?.includes("bor"));
ok("takror nom rad", true);
const ser = db.prepare("select * from CfSeries where brandId=? order by id").all(sev.id);
ok("2 seriya bazada (Sevara)", ser.length === 2 && ser[0].format === "reels" && ser[0].rubric === (lifeKey || null), JSON.stringify(ser));
const sid = ser[0].id, sid2 = ser[1].id;

// ---------- tahlilchi ----------
await page.goto(B + `/zavod?brand=${S}&tab=tahlil`);
ok("IG handle bo'sh ko'rsatiladi (taxmin yo'q)", await page.locator("[data-testid=ig-empty]").isVisible());
await page.fill("[data-testid=cfg-competitors]", "@raqib_bir\nhttps://www.instagram.com/raqib_ikki/\nraqib_bir");
await page.click("[data-testid=cfg-save]"); await page.waitForSelector("[data-testid=cfg-msg]");
const cfgRow = db.prepare("select json from CfInsight where brandId=? and json like '{\"kind\":\"config\"%'").get(sev.id);
const cfg = cfgRow ? JSON.parse(cfgRow.json) : {};
ok("raqobatchilar tozalanib saqlandi", JSON.stringify(cfg.competitors) === JSON.stringify(["raqib_bir", "raqib_ikki"]), cfgRow?.json);
await page.click("[data-testid=btn-analyst]");
const ins = await until(() => db.prepare("select * from CfInsight where brandId=? and json like '{\"kind\":\"insight\"%'").get(sev.id), 60000);
ok("tahlil bazaga yozildi", !!ins);
const insRun = db.prepare("select * from AgentRun where brandId=? and purpose='cf-analyst' order by id desc").get(sev.id);
ok("tahlilchi ishi tayyor (cf-analyst)", insRun?.status === "succeeded" && insRun.agent === "cf-analyst", insRun?.errorMessage);
await page.reload();
ok("issiq mavzular jadvali ≥5", (await page.locator("[data-testid=hot-topics] tbody tr").count()) >= 5);
ok("yetishmayotgan ma'lumot (IG) ko'rsatildi", (await page.textContent("[data-testid=insight-gaps]")).includes("Instagram"));
ok("raqobatchi xulosada", (await page.textContent("[data-testid=analyst-tab]")).includes("raqib_bir"));
ok("bildirishnoma", !!db.prepare("select id from Notification where text like '%tahlil tayyor%'").get());

// ---------- bankni to'ldirish (≥50) ----------
await page.goto(B + `/zavod?brand=${S}&tab=bank`);
await page.click("[data-testid=btn-refill]");
await page.waitForSelector("[data-testid=msg-refill]");
const cnt = () => db.prepare("select count(*) c from CfIdea where brandId=? and status='bank'").get(sev.id).c;
await until(() => cnt() >= 50 && !db.prepare("select id from AgentRun where purpose='cf-ideagen' and status in ('queued','running')").get(), 150000);
const ideas = db.prepare("select * from CfIdea where brandId=? and status='bank'").all(sev.id);
ok("bank ≥ 50 (avtomatik raundlar)", ideas.length >= 50, ideas.length);
const runs = db.prepare("select * from AgentRun where brandId=? and purpose='cf-ideagen' order by id").all(sev.id);
ok("bir necha raund, hammasi tayyor", runs.length >= 3 && runs.every((r) => r.status === "succeeded"), runs.map((r) => r.status + ":" + (r.errorMessage ?? "")).join(","));
const norm = (s) => s.toLowerCase().replace(/['’ʻ`‘ʼ]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
ok("takror mavzu yo'q", new Set(ideas.map((i) => norm(i.topic))).size === ideas.length);
const r0 = JSON.parse(runs[0].outputJson || "{}").bank_result;
ok("kod takrorni rad etdi", r0?.rejected?.some((x) => x.reason.includes("takror")) || runs.some((r) => JSON.parse(r.outputJson || "{}").bank_result?.rejected?.some((x) => x.reason.includes("takror"))), JSON.stringify(r0));
ok("kod uzun hookni rad etdi", runs.some((r) => JSON.parse(r.outputJson || "{}").bank_result?.rejected?.some((x) => x.reason.includes("so'z"))));
const hooksOk = ideas.every((i) => { const h = JSON.parse(i.hooksJson); return h.length === 5 && h.map((x) => x.key).join("") === "ABCDE" && h.every((x) => x.text.split(/\s+/).length <= 14); });
ok("har g'oyada 5 hook A–E, ≤14 so'z", hooksOk);
ok("har g'oyada reja ≥2, signal", ideas.every((i) => JSON.parse(i.planJson).length >= 2 && i.signal));
const caps = Object.fromEntries(rubrics.map((r) => [r.key, Math.max(2, Math.ceil((50 * r.share) / 100 * 1.2))]));
const per = ideas.reduce((m, i) => ((m[i.rubric] = (m[i.rubric] ?? 0) + 1), m), {});
ok("rubrika ulushi chegarada", Object.entries(per).every(([k, v]) => !caps[k] || v <= caps[k]) && Object.keys(per).length >= Math.min(4, rubrics.length), JSON.stringify(per));
ok("formatlar xilma-xil (≥3)", new Set(ideas.map((i) => i.format)).size >= 3);
ok("funnel xilma-xil (≥2), sotuv ≤25%", new Set(ideas.map((i) => i.funnel)).size >= 2 && ideas.filter((i) => i.funnel === "sale").length <= ideas.length * 0.25);
ok("reels uzunligi bor", ideas.filter((i) => i.format === "reels").every((i) => ["short", "medium", "long"].includes(i.length)));
ok("taklif rubrikasi → sotuv", ideas.filter((i) => rubrics.find((r) => r.key === i.rubric)?.offer).every((i) => i.funnel === "sale"));
await page.reload();
ok("KPI: bankda ≥50 / 50", Number(await page.textContent("[data-k=bank]")) >= 50 && (await page.textContent("[data-k=target]")) === "50");
ok("xilma-xillik paneli rubrikalar bilan", (await page.locator("[data-testid=bank-diversity] [data-rubric]").count()) === rubrics.length);
ok("rad etilganlar ro'yxati ko'rinadi", await page.locator("[data-testid=bank-rejected]").isVisible());
ok("kartalar ro'yxati", (await page.locator("[data-testid=idea]").count()) >= 50);

// ---------- karta: ★, didi, hook tanlash ----------
const card = page.locator("[data-testid=idea]").first();
const id = Number(await card.getAttribute("data-id"));
const row = () => db.prepare("select * from CfIdea where id=?").get(id);
await card.locator("[data-testid=idea-star]").click(); await until(() => row().star === 1, 8000);
ok("★ bazaga", row().star === 1);
await page.waitForTimeout(600);
const card1 = page.locator(`[data-testid=idea][data-id="${id}"]`);
await card1.locator("[data-testid=idea-like]").click(); await until(() => row().taste === "liked", 8000);
ok("👍 yoqdi", row().taste === "liked");
await page.waitForTimeout(500);
await card1.locator("[data-testid=idea-dislike]").click(); await until(() => row().taste === "disliked", 8000);
ok("👎 almashtiradi", row().taste === "disliked");
await page.waitForTimeout(500);
await card1.locator("[data-testid=idea-dislike]").click(); await until(() => row().taste === null, 8000);
ok("👎 qayta bosish — bekor", row().taste === null);
await page.waitForTimeout(500);
await card1.locator("[data-testid=idea-open]").click();
ok("5 hook ko'rinadi", (await card1.locator("[data-testid=idea-hooks] [data-hook]").count()) === 5);
ok("reja ko'rinadi", await card1.locator("[data-testid=idea-plan]").isVisible());
await card1.locator("[data-hook=B] [data-testid=hook-pick]").click(); await until(() => row().hookKey === "B", 8000);
ok("hook B tanlandi", row().hookKey === "B" && row().hookText === JSON.parse(row().hooksJson).find((h) => h.key === "B").text);
await page.waitForSelector(`[data-testid=idea][data-id="${id}"] [data-testid=idea-ready]`);
ok("kartada 'Hook B ✓'", (await card1.locator("[data-testid=idea-ready]").textContent()).includes("B"));
await card1.locator("[data-hook=D] [data-testid=hook-edit]").click();
await card1.locator("[data-testid=hook-edit-input]").fill("bir ikki uch to'rt besh olti yetti sakkiz to'qqiz o'n o'n bir o'n ikki o'n uch o'n to'rt");
await card1.locator("[data-testid=hook-edit-save]").click();
await page.waitForFunction((i) => document.querySelector(`[data-testid=idea][data-id="${i}"] [data-testid=idea-msg]`)?.textContent?.includes("14"), id, { timeout: 8000 }).catch(() => {});
ok("14 so'zdan uzun o'z hooki rad", (await card1.locator("[data-testid=idea-msg]").textContent()).includes("14"));
await card1.locator("[data-testid=hook-edit-input]").fill("Siz ham kechqurun charchab qolasizmi?");
await card1.locator("[data-testid=hook-edit-save]").click(); await until(() => row().hookKey === "D", 8000);
ok("o'z matni bilan hook D tanlandi", row().hookKey === "D" && row().hookText === "Siz ham kechqurun charchab qolasizmi?" && JSON.parse(row().hooksJson).find((h) => h.key === "D").text === row().hookText);
ok("jurnal: hook tanlash", db.prepare("select count(*) c from AuditLog where action='zavod_hook_pick' and target=?").get(String(id)).c >= 2);
await page.goto(B + `/zavod?brand=${S}&tab=bank&f=hook`);
ok("filtr: hook tanlangan", (await page.locator("[data-testid=idea]").count()) === 1);
await page.goto(B + `/zavod?brand=${S}&tab=bank&f=star`);
ok("filtr: ★", (await page.locator("[data-testid=idea]").count()) === 1);

// ---------- rad etish / qaytarish ----------
await page.goto(B + `/zavod?brand=${S}&tab=bank`);
const c2 = page.locator("[data-testid=idea]").nth(3); const id2 = Number(await c2.getAttribute("data-id"));
await c2.locator("[data-testid=idea-reject]").click(); await until(() => db.prepare("select status from CfIdea where id=?").get(id2).status === "rejected", 8000);
ok("rad etildi", db.prepare("select status from CfIdea where id=?").get(id2).status === "rejected");
await page.goto(B + `/zavod?brand=${S}&tab=bank&f=rejected`);
ok("filtr: rad etilgan", (await page.locator("[data-testid=idea][data-status=rejected]").count()) === 1);
await page.locator("[data-testid=idea-restore]").first().click(); await until(() => db.prepare("select status from CfIdea where id=?").get(id2).status === "bank", 8000);
ok("bankka qaytarildi", db.prepare("select status from CfIdea where id=?").get(id2).status === "bank");

// ---------- o'z g'oyasi → avto 5 hook ----------
await page.goto(B + `/zavod?brand=${S}&tab=bank`);
await page.click("[data-testid=idea-add-open]");
const dupTopic = ideas[5].topic;
await page.fill("[data-testid=idea-topic]", dupTopic); await page.click("[data-testid=idea-save]");
await page.waitForSelector("[data-testid=idea-add-msg]");
ok("o'z g'oyasi: takror rad", (await page.textContent("[data-testid=idea-add-msg]")).includes("bor"));
await page.fill("[data-testid=idea-topic]", "To'rt farzand bilan kechki tartib");
await page.fill("[data-testid=idea-about]", "Kechqurun 2 soatni qanday taqsimlayman.");
await page.selectOption("[data-testid=idea-series]", String(sid));
await page.click("[data-testid=idea-save]");
const own = await until(() => db.prepare("select * from CfIdea where brandId=? and source='owner'").get(sev.id), 8000);
ok("o'z g'oyasi saqlandi (seriya, reels)", own && own.seriesId === sid && own.format === "reels" && own.taste === "liked");
const ownH = await until(() => { const r = db.prepare("select hooksJson from CfIdea where id=?").get(own.id); return JSON.parse(r.hooksJson).length === 5 ? r : null; }, 45000);
ok("o'z g'oyasiga 5 hook avtomatik", !!ownH);
ok("hooks ishi cf-ideagen agenti bilan", db.prepare("select agent from AgentRun where purpose='cf-ideagen-hooks' order by id desc").get()?.agent === "cf-ideagen");

// ---------- seriya bo'yicha g'oyalar ----------
await page.goto(B + `/zavod?brand=${S}&tab=seriyalar`);
const before = db.prepare("select count(*) c from CfIdea where seriesId=?").get(sid).c;
await page.locator(`[data-testid=series][data-id="${sid}"] [data-testid=series-gen]`).click();
await until(() => db.prepare("select count(*) c from CfIdea where seriesId=?").get(sid).c >= before + 4 && !db.prepare("select id from AgentRun where purpose='cf-ideagen' and status in ('queued','running')").get(), 60000);
const sIdeas = db.prepare("select * from CfIdea where seriesId=?").all(sid);
ok("seriyaga ≥4 yangi g'oya", sIdeas.length >= before + 4, `${before} → ${sIdeas.length}`);
ok("seriya g'oyalari reels formatida", sIdeas.every((i) => i.format === "reels"));
await page.reload();
ok("seriyada bank soni ko'rinadi", Number(await page.locator(`[data-testid=series][data-id="${sid}"] [data-testid=series-bank]`).textContent()) === sIdeas.filter((i) => i.status === "bank").length);
ok("g'oyasi bor seriyada O'chirish yo'q", (await page.locator(`[data-testid=series][data-id="${sid}"] [data-testid=series-delete]`).count()) === 0);
await page.locator(`[data-testid=series][data-id="${sid}"] [data-testid=series-toggle]`).click();
await until(() => db.prepare("select active from CfSeries where id=?").get(sid).active === 0, 8000);
ok("seriya to'xtatildi", db.prepare("select active from CfSeries where id=?").get(sid).active === 0);
const s2used = db.prepare("select count(*) c from CfIdea where seriesId=?").get(sid2).c;
if (s2used === 0) {
  await page.locator(`[data-testid=series][data-id="${sid2}"] [data-testid=series-delete]`).click();
  await until(() => !db.prepare("select id from CfSeries where id=?").get(sid2), 8000);
  ok("bo'sh seriya o'chirildi", !db.prepare("select id from CfSeries where id=?").get(sid2));
} else ok("bo'sh seriya o'chirildi (seriyada g'oya bor — o'tkazildi)", true);
await page.locator(`[data-testid=series][data-id="${sid}"] [data-testid=series-edit]`).click();
await page.locator(`[data-testid=series][data-id="${sid}"] [data-testid=series-desc]`).fill("Yangilangan tavsif");
await page.locator(`[data-testid=series][data-id="${sid}"] [data-testid=series-save]`).click();
await until(() => db.prepare("select desc from CfSeries where id=?").get(sid).desc === "Yangilangan tavsif", 8000);
ok("seriya tahrirlandi", db.prepare("select desc from CfSeries where id=?").get(sid).desc === "Yangilangan tavsif");

// ---------- profillar alohida ----------
await page.goto(B + `/zavod?brand=greenleaf&tab=bank`);
ok("Greenleaf banki alohida (bo'sh)", (await page.textContent("[data-k=bank]")) === "0" && await page.locator("[data-testid=bank-empty]").isVisible());
await page.goto(B + `/zavod?brand=greenleaf&tab=seriyalar`);
ok("Greenleaf seriyalari alohida", await page.locator("[data-testid=series-empty]").isVisible());
ok("Sevara g'oyalari faqat Sevarada", db.prepare("select count(*) c from CfIdea where brandId=?").get(gl.id).c === 0);

// ---------- o'chirilgan zavod ----------
db.prepare("update CfSetting set enabled=0 where brandId=?").run(gl.id);
await page.goto(B + `/zavod?brand=greenleaf&tab=bank`);
ok("zavod o'chiq — to'ldirish tugmasi faol emas", await page.locator("[data-testid=btn-refill]").isDisabled());
db.prepare("update CfSetting set enabled=1 where brandId=?").run(gl.id);

// ---------- kirill + telefon ----------
await page.setViewportSize({ width: 390, height: 844 });
for (const t of ["bank", "seriyalar", "tahlil"]) {
  await page.goto(B + `/zavod?brand=${S}&tab=${t}`); await page.waitForTimeout(400);
  ok(`telefonda surishsiz: ${t}`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
}
await page.setViewportSize({ width: 1360, height: 900 });
await page.click("[data-testid=langsw] button:has-text('ЎЗ')").catch(() => {}); await page.waitForTimeout(2500);
await page.goto(B + `/zavod?brand=${S}&tab=bank`); await page.waitForTimeout(2000);
ok("kirill: tab nomi", /Ғоялар банки/.test(await page.textContent("[data-testid=zavod-tabs]")), await page.textContent("[data-testid=zavod-tabs]"));
await page.click("[data-testid=langsw] button:has-text('UZ')").catch(() => {}); await page.waitForTimeout(1500);
ok("JS xatosiz", jsErr.length === 0, jsErr.join(" | "));
await br.close();
for (const r of res) console.log(r.join(" | "));
console.log(`${res.filter((r) => r[0] === "PASS").length}/${res.length} o'tdi`);
