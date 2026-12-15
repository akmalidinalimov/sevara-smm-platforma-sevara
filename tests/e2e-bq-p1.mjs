// v2.7-port P1 — G'oyalar va Reja: tablar, qidiruv, rubrika, ⚡, mavsum, seriya N/M, ssenariy (yozish, izohli mukammallashtirish, qo'lda tahrir),
// davomiylik, o'z hooki, ko'p g'oyaga ssenariy, surib o'chirish + Qaytarish, sabab bilan o'chirish, G'oya manbasi, 10 mavzuli reja (Video/Karusel, tasdiq),
// kalendarda sudrash, brend savolnomasi (yangi brend, DNK qoralamasi, saqlash, zanjir), telefon ko'rinishi.
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
const B = process.env.BASE_URL ?? "http://localhost:3100"; const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 200)]);
const D = (await import("better-sqlite3")).default;
const db = new D(process.env.TEST_DB ?? "data/app.db");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const seen = (loc) => loc.first().waitFor({ timeout: 10000 }).then(() => true).catch(() => false);
const until = async (f, ms = 25000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = f(); if (v) return v; await sleep(400); } return f(); };
const sev = db.prepare("select * from Brand where slug='sevara-shuhratbekovna'").get();
const now = new Date().toISOString();
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const idea = (id) => db.prepare("select * from CfIdea where id=?").get(id);

// ---------- sinov ma'lumotlari (reset Cf* jadvallarini tozalaydi) ----------
const sid = Number(db.prepare("insert into CfSeries(brandId,name,rubric,format,desc,active,createdAt) values(?,?,?,?,?,?,?)").run(sev.id, "P1 seriya", null, "any", "", 1, now).lastInsertRowid);
const H = (t) => JSON.stringify(["A", "B", "C", "D", "E"].map((k) => ({ key: k, type: "savol", text: `${t}: hook ${k}` })));
const ins = db.prepare("insert into CfIdea(brandId,seriesId,topic,rubric,format,length,funnel,ctaType,about,why,signal,planJson,hooksJson,hookKey,hookText,star,status,source,fixes,season,createdAt,updatedAt) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
const mk = (t, o = {}) => Number(ins.run(sev.id, o.ser ?? null, t, o.rubric ?? "story", o.format ?? "reels", o.length ?? "short", "trust", "save", `${t} haqida qisqa video.`, "Har bir ona o'zini ko'radi", o.signal ?? "raqobatchi 120K",
  "[]", o.hooks === false ? "[]" : H(t), null, "", o.star ?? 0, o.status ?? "bank", o.source ?? "agent", 0, o.season ?? "", now, now).lastInsertRowid);
mk("P1 seriya birinchi qism", { ser: sid });
mk("P1 seriya ikkinchi qism", { ser: sid, rubric: "results" });
const iWinter = mk("Qishda uyda tartib", { season: "qish", rubric: "learn" });
const iOwn = mk("P1 mening g'oyam ssenariysiz", { hooks: false, source: "owner" });
const iSwipe = mk("P1 surib o'chiriladigan", { rubric: "results" });
const iWhy = mk("P1 sabab bilan o'chiriladigan", { rubric: "learn" });
const iM1 = mk("P1 belgilanadigan bir", { format: "carousel", length: null });
const iM2 = mk("P1 belgilanadigan ikki", { format: "carousel", length: null });
// kalendar uchun ikki kontent (shu oy ichida, keyingi kunlar)
const t0 = new Date(); t0.setHours(12);
const dA = new Date(t0); dA.setDate(Math.min(t0.getDate() + 2, 25)); const dB = new Date(dA); dB.setDate(dA.getDate() + 1);
if (dA.getMonth() !== t0.getMonth()) { dA.setDate(1); }
const DA = iso(dA), DB = iso(dB), M = DA.slice(0, 7);
const insC = db.prepare("insert into ContentItem(brandId,format,title,ideaText,hook,source,status,chainState,plannedDate,plannedTime,placement,planItem,pillar,createdAt,updatedAt) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
const cA = Number(insC.run(sev.id, "reels", "P1 kalendar A", "[demo] p1", "h", "agency", "draft", "done", DA, "19:00", "organic", 0, "", now, now).lastInsertRowid);
const cB = Number(insC.run(sev.id, "carousel", "P1 kalendar B", "[demo] p1", "h", "agency", "draft", "done", DB, "12:30", "organic", 0, "", now, now).lastInsertRowid);
const item = (id) => db.prepare("select * from ContentItem where id=?").get(id);
const dnkNew = path.join("agents-pack", "brands", "bahor-kafesi", "dnk.md");
const sevDnk = path.join("agents-pack", "brands", sev.slug, "dnk.md");
const sevDnk0 = fs.existsSync(sevDnk) ? fs.readFileSync(sevDnk, "utf8") : null;

const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await br.newContext({ viewport: { width: 1360, height: 900 } });
const page = await ctx.newPage();
const jsErr = []; page.on("pageerror", (e) => jsErr.push(e.message));
await page.goto(B + "/login");
if (page.url().includes("/login")) {
  await page.fill("input[name=login]", "sevara"); await page.fill("input[name=password]", process.env.TEST_PW);
  await page.click("button[type=submit], button:has-text('Kirish')"); await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}
const G = B + "/studio/goyalar?brand=sevara-shuhratbekovna";
const card = (t) => page.locator("[data-testid=st-idea]", { hasText: t });
const openIdea = async (id) => { await page.goto(`${G}&id=${id}`); await page.waitForSelector("[data-testid=st-idea-sheet]"); };

try {
  // ---------- G'oyalar: tablar, qidiruv, rubrika, belgilar ----------
  await page.goto(G);
  ok("6 ta tab (Yangi…O'chirilgan + Seriyalar)", (await page.locator("[data-testid=p1-tab]").count()) === 6);
  ok("Yangi tabda 8 g'oya", (await page.locator("[data-testid=st-idea]").count()) === 8, await page.locator("[data-testid=st-idea]").count());
  ok("⚡ kuch belgisi", (await card("Qishda uyda tartib").locator("[data-testid=p1-power]").count()) === 1);
  ok("mavsum: Qish · hozir", /Qish · hozir/.test(await card("Qishda uyda tartib").innerText()), await card("Qishda uyda tartib").innerText());
  ok("seriya N/M belgisi (1/2, 2/2)", (await card("P1 seriya birinchi qism").locator("[data-testid=p1-part]").innerText()) === "1/2" && (await card("P1 seriya ikkinchi qism").locator("[data-testid=p1-part]").innerText()) === "2/2");
  ok("«Sizniki» belgisi (egasi g'oyasi)", /Sizniki/.test(await card("P1 mening g'oyam").innerText()));
  await page.fill("[data-testid=p1-search]", "belgilanadigan");
  ok("qidiruv: 2 ta topildi", (await page.locator("[data-testid=st-idea]").count()) === 2);
  await page.fill("[data-testid=p1-search]", "zzzz");
  ok("qidiruv: «Hech narsa topilmadi»", /Hech narsa topilmadi/.test(await page.textContent("[data-testid=p1-empty]")));
  await page.fill("[data-testid=p1-search]", "");
  ok("rubrika chiplari bir qatorda", (await page.locator("[data-testid=p1-cat]").count()) >= 3);
  await page.locator("[data-testid=p1-cat]", { hasText: "Green Leaf natijalari" }).click();
  ok("rubrika filtri", (await page.locator("[data-testid=st-idea]").count()) === 2);
  await page.click("[data-testid=p1-tab][data-k=series]");
  ok("Seriyalar: qismlar 1/2 va 2/2", (await page.locator("[data-testid=p1-series-part]").count()) === 2 && /1\/2/.test(await page.locator("[data-testid=p1-series-part]").first().innerText()));
  ok("Seriyalar: URL ga yoziladi", page.url().includes("f=series"));
  await page.click("[data-testid=p1-tab][data-k=sel]");
  ok("Tanlanganlar: bo'sh holat matni", /Hali tanlanmagan/.test(await page.textContent("[data-testid=p1-empty]")));

  // ---------- ssenariy: faqat tugma bilan ----------
  ok("egasi g'oyasiga avtomatik hook/ssenariy yozilmagan", idea(iOwn).hooksJson === "[]" && idea(iOwn).scriptsJson === "[]");
  await openIdea(iOwn);
  ok("«Hook va ssenariy yozish» tugmasi", /Hook va ssenariy yozish/.test(await page.textContent("[data-testid=p1-write]")));
  await page.click("[data-testid=p1-write]");
  const wrote = await until(() => JSON.parse(idea(iOwn).scriptsJson).length === 1 && JSON.parse(idea(iOwn).hooksJson).length === 5);
  ok("ssenariy v1 + 5 hook yozildi (cf-scripter)", wrote, idea(iOwn).scriptsJson.slice(0, 120));
  await openIdea(iOwn);
  ok("ssenariy bloklari ko'rinadi", (await page.locator("[data-testid=p1-sc-block]").count()) >= 2);
  await page.fill("[data-testid=p1-note]", "oxiri qisqaroq bo'lsin");
  await page.click("[data-testid=p1-improve]");
  const imp = await until(() => JSON.parse(idea(iOwn).scriptsJson).length === 2);
  ok("izohli mukammallashtirish → v2, izoh saqlandi", imp && JSON.parse(idea(iOwn).scriptsJson)[1].note === "oxiri qisqaroq bo'lsin", idea(iOwn).scriptsJson.slice(-200));
  const lastRun = db.prepare("select paramsJson from AgentRun where purpose='cf-scripter' order by id desc").get();
  ok("agentga izoh va oldingi ssenariy berildi (mode improve)", /oxiri qisqaroq/.test(lastRun.paramsJson));
  await openIdea(iOwn);
  await page.click("[data-testid=p1-sc-edit]");
  await page.locator("[data-testid=p1-sc-voice]").first().fill("Qo'lda yozilgan birinchi blok matni");
  await page.click("[data-testid=p1-sc-save]");
  const man = await until(() => { const s = JSON.parse(idea(iOwn).scriptsJson); return s.length === 3 && s[2].manual && s[2].blocks[0].voice.startsWith("Qo'lda yozilgan"); });
  ok("qo'lda tahrir → v3 «Qo‘lda tahrir»", man);
  await page.click("[data-testid=p1-fresh]");
  ok("Butunlay yangi variant → v4", await until(() => JSON.parse(idea(iOwn).scriptsJson).length === 4));

  // davomiylik, matn tahriri, o'z hooki
  await openIdea(iWinter);
  ok("Nega ishlaydi: kutilayotgan kuch va mavsum", /Kutilayotgan kuch/.test(await page.textContent("[data-testid=p1-why]")) && /Mavsum:\s*Qish/.test(await page.textContent("[data-testid=p1-why]")));
  await page.click("[data-testid=p1-len-btn][data-k=long]");
  ok("davomiylik: Uzun (qo'lda)", await until(() => idea(iWinter).length === "long" && idea(iWinter).lengthManual === 1));
  await page.click("[data-testid=p1-len-btn][data-k=auto]");
  ok("davomiylik: Avto", await until(() => idea(iWinter).lengthManual === 0));
  await page.click("[data-testid=p1-edit-open]");
  await page.fill("[data-testid=p1-edit-about]", "Qishda uy tartibi haqida yangi tavsif");
  await page.click("[data-testid=p1-edit-save]");
  ok("«Video nima haqida» tahriri", await until(() => idea(iWinter).about === "Qishda uy tartibi haqida yangi tavsif"));
  await page.fill("[data-testid=p1-own-hook]", "Qishda uyda 3 ta oddiy qoida");
  await page.click("[data-testid=p1-own-hook-save]");
  ok("o'z hook varianti saqlandi va tanlandi", await until(() => idea(iWinter).hookText === "Qishda uyda 3 ta oddiy qoida" && !!idea(iWinter).hookKey));

  // ko'p g'oyaga ssenariy
  await page.goto(G);
  await page.click("[data-testid=p1-msel]");
  ok("Belgilash: «G'oyalarni belgilang»", /G'oyalarni belgilang/.test(await page.textContent("[data-testid=p1-mrun]")));
  await card("P1 belgilanadigan bir").locator("button.main").click();
  await card("P1 belgilanadigan ikki").locator("button.main").click();
  ok("«2 ta g'oyaga ssenariy yozish»", /2 ta g'oyaga ssenariy yozish/.test(await page.textContent("[data-testid=p1-mrun]")));
  await page.click("[data-testid=p1-mrun]");
  ok("ikkalasiga ssenariy yozildi", await until(() => JSON.parse(idea(iM1).scriptsJson).length === 1 && JSON.parse(idea(iM2).scriptsJson).length === 1, 40000));

  // surib o'chirish + Qaytarish
  await page.goto(G);
  const sw = await card("P1 surib o'chiriladigan").boundingBox();
  await page.mouse.move(sw.x + sw.width - 40, sw.y + sw.height / 2); await page.mouse.down();
  for (let k = 1; k <= 12; k++) { await page.mouse.move(sw.x + sw.width - 40 - k * 18, sw.y + sw.height / 2); await sleep(16); }
  await page.mouse.up();
  ok("toast «Qaytarish» chiqdi", await seen(page.locator("[data-testid=p1-undo]")));
  ok("surib o'chirish → rad etildi", await until(() => idea(iSwipe).status === "rejected"));
  await page.click("[data-testid=p1-undo]");
  ok("Qaytarish → bankka qaytdi", await until(() => idea(iSwipe).status === "bank"));
  await page.goto(G);
  await card("P1 surib o'chiriladigan").locator("button.main").click();
  ok("oddiy bosish surish emas — oyna ochiladi", await page.locator("[data-testid=st-idea-sheet]").isVisible());

  // sabab bilan o'chirish
  await openIdea(iWhy);
  await page.click("[data-testid=st-reject]");
  await page.locator("[data-testid=p1-rsn]", { hasText: "Zerikarli" }).click();
  await page.click("[data-testid=p1-del]");
  ok("sabab bilan o'chirildi", await until(() => idea(iWhy).status === "rejected" && idea(iWhy).rejectReason === "Zerikarli"), idea(iWhy).rejectReason);
  await page.goto(G + "&f=rad");
  ok("O'chirilgan tabida sabab ko'rinadi", /Sabab: Zerikarli/.test(await card("P1 sabab bilan").innerText()));

  // ---------- G'oya manbasi → 10 mavzu ----------
  await page.goto(G);
  await page.click("[data-testid=p1-src-open]");
  await page.click("[data-testid=p1-src-mode][data-k=mine]");
  await page.fill("[data-testid=p1-src-note]", "");
  await page.click("[data-testid=p1-src-go]");
  ok("Meniki izohsiz — xato matni", await seen(page.locator("[data-testid=st-toast]", { hasText: "shu oy nima qilmoqchi" })));
  await page.fill("[data-testid=p1-src-note]", "Shu oy onalar uchun vaqt rejalash");
  await page.click("[data-testid=p1-src-go]");
  const srcDone = await until(() => db.prepare("select status from AgentRun where purpose='cf-ideagen-sources' order by id desc").get()?.status === "succeeded", 40000);
  ok("manba ishi bajarildi (cf-ideagen sources)", srcDone, JSON.stringify(db.prepare("select status,errorMessage from AgentRun where purpose='cf-ideagen-sources' order by id desc").get()));
  const nSrc = db.prepare("select count(*) n from CfIdea where brandId=? and source='sources'").get(sev.id).n;
  ok("bankka yangi g'oyalar (≥5)", nSrc >= 5, nSrc);
  ok("manba belgisi «Reja: meniki»", db.prepare("select count(*) n from CfIdea where source='sources' and signal='Reja: meniki'").get().n >= 1);
  const wk = db.prepare("select * from CfWeek where brandId=? and status='draft' order by id desc").get(sev.id);
  ok("10 mavzuli reja: 7 kun + 3 zaxira", wk && JSON.parse(wk.ideaIds).length === 7 && JSON.parse(wk.spareIds).length === 3, wk && wk.ideaIds + " " + wk.spareIds);
  ok("manba tanlovi saqlandi", JSON.parse(db.prepare("select sourcesJson from CfBrandProfile where brandId=?").get(sev.id).sourcesJson).mode === "mine");

  // ---------- Reja ----------
  await page.goto(B + `/studio/reja?brand=sevara-shuhratbekovna&m=${M}`);
  ok("Reja: kalendar tepada", await page.evaluate(() => { const c = document.querySelector("[data-testid=st-cal]"), w = document.querySelector("[data-testid=st-week-card]"); return !!c && !!w && c.getBoundingClientRect().top < w.getBoundingClientRect().top; }));
  ok("10 mavzu ro'yxati", (await page.locator("[data-testid=p1-topic]").count()) === 10);
  ok("1, 2, 3-o'rin tartibida", (await page.locator("[data-testid=p1-topic]").evaluateAll((els) => els.map((e) => e.dataset.rank).join(","))) === "1,2,3,4,5,6,7,8,9,10");
  ok("3/3/1 aralashma kartasi", (await page.locator("[data-testid=p1-mix]").count()) === 1);
  ok("«Haftalik avtopilot nima?» izohi", (await page.locator("[data-testid=p1-info]").count()) === 1);
  const spare = JSON.parse(wk.spareIds)[0];
  const spareRow = page.locator("[data-testid=p1-topic]").filter({ hasText: idea(spare).topic });
  await spareRow.locator("[data-testid=p1-topic-open]").click();
  ok("mavzuni bosish → nima haqida", /haqida|misol/.test(await spareRow.locator("[data-testid=p1-topic-det]").innerText()));
  await spareRow.locator("[data-testid=p1-make-video]").click();
  ok("zaxiradan bitta tugma bilan Video → ishlab chiqarish", await until(() => idea(spare).status === "production" && idea(spare).format === "reels"));
  const dayIds = JSON.parse(wk.ideaIds);
  await page.goto(B + `/studio/reja?brand=sevara-shuhratbekovna&m=${M}`);
  await page.click("[data-testid=p1-week-approve]");
  ok("hafta tasdiqlandi", await until(() => db.prepare("select status from CfWeek where id=?").get(wk.id).status === "approved", 30000));
  ok("faqat 7 kun mavzulari ishlab chiqarishga", await until(() => dayIds.every((id) => idea(id).status !== "bank")) && JSON.parse(wk.spareIds).slice(1).every((id) => idea(id).status === "bank"));

  // kalendar: sudrash
  await page.goto(B + `/studio/reja?brand=sevara-shuhratbekovna&m=${M}`);
  const drag = async (from, to) => {
    const a = await page.locator(`[data-day="${from}"]`).boundingBox(), b = await page.locator(`[data-day="${to}"]`).boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
    for (let k = 1; k <= 10; k++) { await page.mouse.move(a.x + a.width / 2 + ((b.x - a.x) * k) / 10, a.y + a.height / 2 + ((b.y - a.y) * k) / 10); await sleep(20); }
    await page.mouse.up();
  };
  const freeDay = (() => { for (let k = 1; k <= 28; k++) { const d = `${M}-${pad(k)}`; if (!db.prepare("select id from ContentItem where brandId=? and plannedDate=?").get(sev.id, d) && d !== DA && d !== DB) return d; } return null; })();
  await drag(DA, freeDay);
  ok("sudrash: bo'sh kunga ko'chdi, vaqt saqlandi", await until(() => item(cA).plannedDate === freeDay && item(cA).plannedTime === "19:00"), item(cA).plannedDate + " → " + freeDay);
  await page.waitForTimeout(800);
  await drag(freeDay, DB);
  ok("sudrash: band kunga — kunlar almashdi", await until(() => item(cA).plannedDate === DB && item(cB).plannedDate === freeDay), `${item(cA).plannedDate} ${item(cB).plannedDate}`);
  await page.goto(B + `/studio/reja?brand=sevara-shuhratbekovna&m=${M}`);
  await page.click(`[data-day="${DB}"]`); await page.waitForSelector("[data-testid=st-day]");
  ok("kunni bosish — kun oynasi (o'zgarmadi)", (await page.locator("[data-testid=st-day-item]", { hasText: "P1 kalendar A" }).count()) === 1);

  // ---------- Brend savolnomasi ----------
  await page.goto(B + `/brendlar/${sev.slug}`);
  ok("brend sahifasida savolnoma havolasi", (await page.locator("[data-testid=brand-q]").count()) === 1);
  await page.goto(B + "/studio/savolnoma?new=1");
  ok("7 qadam", (await page.locator("[data-testid=p1-step]").count()) === 7);
  await page.click("[data-testid=p1-q-save]");
  ok("majburiy maydon xatosi", await seen(page.locator("[data-testid=st-toast]", { hasText: "Brend nomi — yozing" })));
  await page.fill("[data-testid=p1-q-name]", "Bahor kafesi");
  await page.fill("[data-testid=p1-q-about]", "Oilaviy kafe: taomlar va mehmonlar hikoyasi");
  await page.locator("[data-testid=p1-q-niche]", { hasText: "Restoran / kafe" }).click();
  await page.click("[data-testid=p1-next]");
  await page.locator("[data-testid=p1-q-goal]", { hasText: "Mijoz / sotuv" }).click();
  await page.locator("[data-testid=p1-q-goal]", { hasText: "Brend ishonchi" }).click();
  await page.click("[data-testid=p1-q-save]");
  await page.waitForURL(/brand=bahor-kafesi/, { timeout: 20000 }).catch(() => {});
  const nb = db.prepare("select * from Brand where slug like 'bahor-kafesi%'").get();
  ok("yangi brend ochildi", !!nb && page.url().includes(nb.slug), page.url());
  const prof = nb && db.prepare("select * from CfBrandProfile where brandId=?").get(nb.id);
  ok("javoblar saqlandi (ko'p tanlov vergul bilan)", prof && JSON.parse(prof.answersJson).goal === "Mijoz / sotuv, Brend ishonchi" && JSON.parse(prof.answersJson).niche === "Restoran / kafe");
  ok("yangi brend zanjiri pauzada", nb && db.prepare("select enabled from CfSetting where brandId=?").get(nb.id).enabled === 0);
  ok("DNK qoralamasi yozildi (cf-dnk)", await until(() => db.prepare("select dnkDraft from CfBrandProfile where brandId=?").get(nb.id).dnkDraft.length > 400, 30000));
  ok("qoralama tasdiqsiz dnk.md ga yozilmagan", !fs.existsSync(dnkNew));
  await page.goto(B + `/studio/savolnoma?brand=${nb.slug}`);
  ok("qoralama ko'rinadi", /Taqiqlar/.test(await page.textContent("[data-testid=p1-dnk-draft]")));
  await page.click("[data-testid=p1-dnk-save]");
  ok("Saqlash → dnk.md yozildi", await until(() => fs.existsSync(dnkNew) && /Bahor kafesi/.test(fs.readFileSync(dnkNew, "utf8"))));
  await page.click("[data-testid=p1-chain-toggle]");
  ok("Zanjirni yoqish", await until(() => db.prepare("select enabled from CfSetting where brandId=?").get(nb.id).enabled === 1));
  // mavjud brend: javob saqlash, DNK'ni qayta yozish, bekor qilish (Sevara dnk.md o'zgarmaydi)
  await page.goto(B + `/studio/savolnoma?brand=${sev.slug}`);
  await page.fill("[data-testid=p1-q-about]", "Ona, lider va o'rganuvchi — ayollarga yo'l ko'rsataman");
  await page.click("[data-testid=p1-q-save]");
  ok("mavjud brend javoblari saqlandi", await until(() => /lider/.test(db.prepare("select answersJson from CfBrandProfile where brandId=?").get(sev.id)?.answersJson ?? "")));
  await page.click("[data-testid=p1-dnk-redo]");
  ok("DNK'ni qayta yozish → qoralama", await until(() => (db.prepare("select dnkDraft from CfBrandProfile where brandId=?").get(sev.id).dnkDraft || "").length > 400, 30000));
  await page.goto(B + `/studio/savolnoma?brand=${sev.slug}`);
  await page.click("[data-testid=p1-dnk-discard]");
  ok("qoralama bekor qilindi, dnk.md o'zgarmadi", await until(() => db.prepare("select dnkDraft from CfBrandProfile where brandId=?").get(sev.id).dnkDraft === "") && (fs.existsSync(sevDnk) ? fs.readFileSync(sevDnk, "utf8") : null) === sevDnk0);
  await page.click("[data-testid=p1-chain-toggle]");
  ok("pauza: zanjir pauzada — ssenariy yozilmaydi", await until(() => db.prepare("select enabled from CfSetting where brandId=?").get(sev.id).enabled === 0));
  const bankLeft = JSON.parse(wk.spareIds)[1];
  await openIdea(bankLeft);
  await page.click("[data-testid=p1-write]");
  ok("pauzada xato matni", await seen(page.locator("[data-testid=st-toast]", { hasText: "zanjir pauzada" })));
  db.prepare("update CfSetting set enabled=1 where brandId=?").run(sev.id);

  // ---------- telefon ----------
  const m = await br.newContext({ viewport: { width: 390, height: 844 }, storageState: await ctx.storageState() });
  const mp = await m.newPage(); mp.on("pageerror", (e) => jsErr.push(e.message));
  for (const u of ["/studio/goyalar?brand=sevara-shuhratbekovna", `/studio/reja?brand=sevara-shuhratbekovna&m=${M}`, `/studio/savolnoma?brand=${sev.slug}`, `/studio/goyalar?brand=sevara-shuhratbekovna&id=${iOwn}`]) {
    await mp.goto(B + u); await mp.waitForTimeout(700);
    const ov = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(`390 px: gorizontal siljish yo'q ${u.split("?")[0]}`, ov <= 1, ov);
  }
  await m.close();
  ok("JS xato yo'q", jsErr.length === 0, jsErr.join(" | "));
} catch (e) {
  ok("sinov to'xtadi", false, e.message);
} finally {
  // DNK fayllarini tiklash (git kuzatadigan agents-pack)
  if (fs.existsSync(path.dirname(dnkNew))) fs.rmSync(path.dirname(dnkNew), { recursive: true, force: true });
  if (sevDnk0 !== null && fs.existsSync(sevDnk) && fs.readFileSync(sevDnk, "utf8") !== sevDnk0) fs.writeFileSync(sevDnk, sevDnk0);
  db.prepare("delete from ContentItem where ideaText like '[demo] p1%'").run();
  await br.close();
}
for (const [s, n, x] of res) console.log(`${s} | ${n}${s === "FAIL" ? " | " + x : ""}`);
console.log(`\n${res.filter((r) => r[0] === "PASS").length}/${res.length} o'tdi`);
