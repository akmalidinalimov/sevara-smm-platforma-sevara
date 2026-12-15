import path from "node:path"; import os from "node:os"; import { fileURLToPath } from "node:url";
// I e2e — Sozlamalar (D48/F49), D50 login/parol faqat Admin, D51 modellar + jurnal, F44 Claude ping, zaxira/tiklash/shablon, Ctrl+K (F50), oxirgi joy, kechki navbat (D31)
import { chromium } from "playwright";
import fs from "node:fs";
const B = (process.env.BASE_URL ?? "http://localhost:3100"); const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 200)]);
const D = (await import("better-sqlite3")).default;
const db = new D((process.env.TEST_DB ?? "data/app.db"));
const PW = process.env.TEST_PW;
// tayyorlov
db.prepare("delete from UserPrefs").run();
db.prepare("delete from AppMeta where key in ('agent_models','pkg_default','night_from','night_to','run_limit','claude_ping')").run();
db.prepare("delete from AuditLog").run();
db.prepare("delete from ContentItem where title like 'I-sinov%'").run();
db.prepare("delete from Brand where slug like 'i-sinov%'").run();
const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const mk = async (w = 1360) => { const c = await br.newContext({ viewport: { width: w, height: 900 }, acceptDownloads: true }); const p = await c.newPage(); p.on("pageerror", (e) => res.push(["FAIL", "JS xato", e.message.slice(0, 200)])); return p; };
const login = async (p, u, pw = PW) => { await p.goto(B + "/login"); await p.fill("input[name=login]", u); await p.fill("input[name=password]", pw); await p.click("button[type=submit], button:has-text('Kirish')"); await p.waitForURL((x) => !x.pathname.startsWith("/login"), { timeout: 15000 }); };
const attr = (p, a) => p.evaluate((a) => document.documentElement.getAttribute(a), a);
const page = await mk();
await login(page, "sevara");

// 1. Ko'rinish
await page.goto(`${B}/sozlamalar?tab=korinish`);
await page.click("[data-theme-pick=okean]"); await page.waitForTimeout(900);
await page.reload();
ok("mavzu Okean saqlandi", (await attr(page, "data-theme")) === "okean");
ok("Okean --accent", (await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim())).toUpperCase() === "#0EA5C6", await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent")));
await page.click("button:has-text('Qorong')"); await page.waitForTimeout(900); await page.reload();
const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
ok("qorong'i rejim", (await attr(page, "data-mode")) === "dark" && bg === "rgb(14, 19, 13)", bg);
await page.screenshot({ path: path.join(os.tmpdir(), "i-dark.png") });
await page.click("button:has-text('Montserrat')"); await page.click("button:has-text('Katta')"); await page.click("button:has-text('Ixcham')");
await page.click("label:has-text('Yuqori kontrast') input"); await page.click("label:has-text('Animatsiyalar') input"); await page.click("label:has-text('Mentor') input");
await page.waitForTimeout(1200); await page.reload();
const a = await page.evaluate(() => ["data-font", "data-size", "data-density", "data-contrast", "data-motion", "data-mentor"].map((x) => document.documentElement.getAttribute(x)).join(","));
ok("shrift/o'lcham/zichlik/kontrast/animatsiya/mentor", a === "montserrat,l,compact,on,off,off", a);
ok("Montserrat qo'llandi", (await page.evaluate(() => getComputedStyle(document.body).fontFamily)).includes("Montserrat"));
await page.goto(`${B}/dashboard`);
ok("Mentor o'chiq → Dashboard'da yo'q", (await page.locator(".mentor:visible").count()) === 0);
await page.goto(`${B}/sozlamalar?tab=korinish`);
await page.click("button:has-text('Standartga qaytarish')"); await page.waitForTimeout(1000); await page.reload();
ok("standartga qaytdi", (await attr(page, "data-theme")) === "greenleaf" && (await attr(page, "data-mode")) === "light" && (await attr(page, "data-size")) === "m");

// 2. Til va valyuta
await page.goto(`${B}/sozlamalar?tab=valyuta`);
await page.locator("[data-testid=rates] tr").last().locator("input").fill("12900");
await page.locator("[data-testid=rates] tr").last().locator("button").click(); await page.waitForTimeout(1000);
const m = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 7);
ok("oylik kurs saqlandi", db.prepare("select rate from ExchangeRate where month=?").get(m)?.rate === 12900);
await page.reload();
ok("kalkulyator $100 = 1 290 000", (await page.textContent("[data-testid=calc-out]")).includes("1 290 000"), await page.textContent("[data-testid=calc-out]"));

// 3. Profil (Rahbar — login/parol yo'q)
await page.goto(`${B}/sozlamalar?tab=profil`);
ok("Rahbar profilida parol maydoni yo'q (D50)", (await page.locator("input[type=password]").count()) === 0 && (await page.textContent("[data-testid=cred-note]")).includes("administrator o'zgartiradi"));
await page.fill("#pt", "Agentlik rahbari");
await page.setInputFiles("input[name=avatar]", "tests/fixtures/slides/slide-01.png");
await page.click("form:has(#pn) button:has-text('Saqlash')"); await page.waitForTimeout(1500); await page.reload();
ok("lavozim menyu pastida", (await page.textContent(".side .me")).includes("Agentlik rahbari"));
const av = await page.locator(".side .me img").evaluate((e) => [e.naturalWidth, e.naturalHeight]).catch(() => [0, 0]);
ok("avatar 160×160", av[0] === 160 && av[1] === 160, av.join("×"));
ok("Rahbarda Tizim tabi yo'q", (await page.locator("[data-tab=tizim]").count()) === 0);
await page.goto(`${B}/sozlamalar?tab=tizim`);
ok("Rahbar ?tab=tizim → ko'rinmaydi", (await page.locator("[data-testid=claude]").count()) === 0);
const bk = await page.request.get(`${B}/api/admin/backup`);
ok("Rahbar zaxira API → 403", bk.status() === 403, bk.status());

// 4. Ish tartibi
await page.goto(`${B}/sozlamalar?tab=ish`);
await page.fill("#wp", "6"); await page.fill("#wr", "3"); await page.fill("#ws", "9"); await page.fill("#nf", "23:00"); await page.fill("#nt", "06:30");
await page.click("form:has(#wp) button:has-text('Saqlash')"); await page.waitForTimeout(1000);
ok("paket va kechki navbat saqlandi", db.prepare("select value from AppMeta where key='pkg_default'").get()?.value === '{"posts":6,"reels":3,"stories":9}' && db.prepare("select value from AppMeta where key='night_from'").get()?.value === "23:00");
await page.click("label:has-text('Agent natijasi tayyor') input"); await page.waitForTimeout(800);
ok("bildirishnoma turi o'chdi", db.prepare("select notifOk from UserPrefs where userId=2").get()?.notifOk === 0);
await page.click("label:has-text('Agent natijasi tayyor') input"); await page.waitForTimeout(600);
await page.goto(`${B}/brendlar`); await page.click("text=+ Yangi brend"); await page.fill(".modal input[name=name]", "I-sinov kafe");
await page.click(".modal button:has-text('Saqlash')"); await page.waitForURL(/brendlar\/i-sinov/);
const nb = db.prepare("select pkgPosts, pkgReels, pkgStories from Brand where slug like 'i-sinov%'").get();
ok("yangi brendga standart paket 6/3/9", nb && nb.pkgPosts === 6 && nb.pkgReels === 3 && nb.pkgStories === 9, JSON.stringify(nb));

// 5. Kechki navbat (D31)
const gl = db.prepare("select id from Brand where slug='greenleaf'").get().id;
const now = new Date().toISOString();
const ins = db.prepare("insert into ContentItem (brandId, format, title, status, chainState, plannedDate, plannedTime, createdAt, updatedAt, source, planItem, planMonth, pillar) values (?, 'carousel', ?, 'idea', 'none', '2027-02-10', '12:30', ?, ?, 'plan', 1, '2027-02', '')");
const it1 = Number(ins.run(gl, "I-sinov kechki 1", now, now).lastInsertRowid);
{ // sinov vaqtga bog'liq bo'lmasin: kechki oyna hozirdan 2–3 soat keyin
  const h = (new Date().getUTCHours() + 5) % 24, f = (x) => String((h + x) % 24).padStart(2, "0") + ":00";
  db.prepare("insert or replace into AppMeta (key, value, updatedAt) values ('night_from', ?, ?)").run(f(2), now);
  db.prepare("insert or replace into AppMeta (key, value, updatedAt) values ('night_to', ?, ?)").run(f(3), now); }
await page.goto(`${B}/smm?brand=greenleaf&month=2027-02`);
await page.locator("tr:has-text('I-sinov kechki 1') input[type=checkbox]").check();
await page.click("button:has-text('Kechasi')"); await page.waitForTimeout(2500);
const nr = db.prepare("select status, scheduledFor from AgentRun where itemId=? and chainStep=1").get(it1);
ok("Kechasi → navbatda, scheduledFor bor, boshlanmadi", nr && nr.status === "queued" && !!nr.scheduledFor, JSON.stringify(nr));
db.prepare("delete from ContentItem where id=?").run(it1);

// 6. Ctrl+K
await page.goto(`${B}/dashboard`); await page.waitForLoadState("networkidle"); await page.waitForTimeout(800);
await page.keyboard.press("Control+k"); await page.waitForTimeout(300);
ok("Ctrl+K palitra ochildi", (await page.locator("[data-testid=cmdk]").count()) === 1);
await page.keyboard.type("Greenleaf"); await page.waitForTimeout(700);
ok("server qidiruvi: brend topildi", (await page.textContent("[data-testid=cmdk]")).includes("🏷 Greenleaf"));
await page.keyboard.press("Enter"); await page.waitForURL(/brendlar\/greenleaf/); await page.waitForLoadState("networkidle"); await page.waitForTimeout(800);
ok("Enter → brend profili", page.url().includes("/brendlar/greenleaf"));
await page.keyboard.press("Control+k"); await page.waitForTimeout(300); await page.keyboard.type("qorong"); await page.waitForTimeout(300); await page.keyboard.press("Enter"); await page.waitForTimeout(1200);
ok("Ctrl+K amal: qorong'i rejim", (await attr(page, "data-mode")) === "dark");
await page.keyboard.press("Control+k"); await page.waitForTimeout(300); await page.keyboard.type("yorug"); await page.waitForTimeout(300); await page.keyboard.press("Enter"); await page.waitForTimeout(1000);
await page.keyboard.press("Control+k"); await page.waitForTimeout(300); await page.keyboard.press("Escape"); await page.waitForTimeout(300);
ok("Esc yopadi", (await page.locator("[data-testid=cmdk]").count()) === 0);

// 7. Oxirgi joy (D49)
await page.goto(`${B}/kalendar?brand=greenleaf`); await page.waitForTimeout(1500);
await page.click(".foot button:has-text('Chiqish')"); await page.waitForURL(/login/);
await login(page, "sevara");
ok("qayta kirganda oxirgi joy", page.url().includes("/kalendar?brand=greenleaf"), page.url());

// 8. Admin — Tizim
const ad = await mk();
await login(ad, "admin");
await ad.goto(`${B}/sozlamalar?tab=tizim`);
await ad.click("[data-testid=claude] button:has-text('Tekshirish')"); await ad.waitForTimeout(3000);
ok("F44 Claude ping → ishlayapti", (await ad.textContent("[data-testid=claude]")).includes("ishlayapti"), (await ad.textContent("[data-testid=claude]")).slice(0, 160));
ok("API kaliti qiymati ko'rinmaydi", !/sk-ant/.test(await ad.content()));
await ad.fill("#rl", "500"); await ad.click("form:has(#rl) button:has-text('Saqlash')"); await ad.waitForTimeout(1000);
ok("AI chegarasi saqlandi", db.prepare("select value from AppMeta where key='run_limit'").get()?.value === "500");
await ad.selectOption("[data-agent=carousel-designer] select", "opus");
ok("Opus ogohlantirishi", (await ad.textContent(".modal")).includes("5×"));
await ad.click(".modal button:has-text('Ha, Opus')"); await ad.waitForTimeout(1200);
ok("D51 model o'zgardi + jurnal", JSON.parse(db.prepare("select value from AppMeta where key='agent_models'").get().value)["carousel-designer"] === "opus" && db.prepare("select count(*) c from AuditLog where action='model_change'").get().c === 1);
await ad.reload();
ok("'o'zgartirilgan' belgisi", (await ad.textContent("[data-agent=carousel-designer]")).includes("o'zgartirilgan"));
await ad.selectOption("[data-agent=carousel-designer] select", "sonnet"); await ad.waitForTimeout(1000);
ok("standartga qaytganda override o'chadi", !("carousel-designer" in JSON.parse(db.prepare("select value from AppMeta where key='agent_models'").get().value)));
// D50 login/parol
await ad.click("[data-cred=sevara]"); await ad.fill(".modal input[name=password]", "qisqa"); await ad.click(".modal button:has-text('Saqlash')"); await ad.waitForTimeout(800);
ok("zaif parol rad etildi", (await ad.textContent("body")).includes("kamida 10 belgi"));
await ad.fill(".modal input[name=password]", ""); await ad.click(".modal button:has-text('Saqlash')"); await ad.waitForSelector("[data-testid=temp-pw]");
const temp = (await ad.textContent("[data-testid=temp-pw] b")).trim();
ok("T22 vaqtinchalik parol bir marta ko'rsatildi", temp.length >= 10, temp.length);
await ad.click(".modal button:has-text('Yopish')");
const lg = db.prepare("select detail from AuditLog where action='credentials'").get();
ok("audit: parol logga yozilmadi", lg && !lg.detail.includes(temp), lg?.detail);
await page.goto(`${B}/dashboard`);
ok("Rahbarning eski sessiyasi yopildi", page.url().includes("/login"));
await login(page, "sevara", temp);
ok("vaqtinchalik parol bilan kirildi", !page.url().includes("/login"));
await ad.reload(); await ad.click("[data-cred=sevara]"); await ad.fill(".modal input[name=password]", PW); await ad.click(".modal button:has-text('Saqlash')"); await ad.waitForTimeout(1000);
// sessiyalar
await login(page, "sevara");
await ad.reload();
const before = db.prepare("select count(*) c from Session where userId=2").get().c;
await ad.locator("[data-testid=sessions] tr:has-text('sevara') button:has-text('Chiqarish')").first().click(); await ad.waitForTimeout(1000);
ok("sessiyani chiqarish", db.prepare("select count(*) c from Session where userId=2").get().c === before - 1);
// zaxira / tiklash / shablon
const [dl] = await Promise.all([ad.waitForEvent("download"), ad.click("[data-testid=backup]")]);
const bpath = path.join(os.tmpdir(), "i-backup.json"); await dl.saveAs(bpath);
const bj = JSON.parse(fs.readFileSync(bpath, "utf8"));
ok("zaxira JSON: jadvallar bor, sessiyasiz", bj.kind === "ai-smm-backup" && bj.tables.Brand?.length >= 2 && !bj.tables.Session, Object.keys(bj.tables).length);
const brandsBefore = db.prepare("select count(*) c from Brand").get().c;
const descBefore = db.prepare("select description from Brand where slug='greenleaf'").get().description;
db.prepare("update Brand set description=? where slug='greenleaf'").run("I-sinov o'zgardi " + Date.now());
await ad.click("button:has-text('Zaxiradan tiklash')"); await ad.setInputFiles(".modal input[type=file]", bpath);
await ad.fill("#rc", "noto'g'ri"); await ad.click(".modal button:has-text('Tiklash')"); await ad.waitForTimeout(800);
ok("TIKLASH yozilmasa rad", (await ad.textContent("body")).includes("TIKLASH deb yozing"));
await ad.fill("#rc", "TIKLASH"); await ad.click(".modal button:has-text('Tiklash')"); await ad.waitForTimeout(2500);
ok("tiklandi: o'zgarish qaytdi", db.prepare("select description from Brand where slug='greenleaf'").get().description === descBefore && db.prepare("select count(*) c from Brand").get().c === brandsBefore);
ok("tiklashdan oldin avto nusxa", (await ad.textContent("body")).includes("Oldingi holat saqlandi"));
ok("admin sessiyasi saqlandi", !(await ad.url()).includes("/login"));
const [tl] = await Promise.all([ad.waitForEvent("download"), ad.click("[data-testid=tpl-export]")]);
const tpath = path.join(os.tmpdir(), "i-tpl.json"); await tl.saveAs(tpath);
const tj = JSON.parse(fs.readFileSync(tpath, "utf8"));
ok("shablon: kind/v, kontent va moliyasiz", tj.kind === "ai-smm-settings-template" && tj.v === 1 && !JSON.stringify(tj).includes("IncomeEntry") && tj.system.pkg_default);
tj.prefs.theme = "terrakota"; fs.writeFileSync(tpath, JSON.stringify(tj));
await ad.reload(); await ad.setInputFiles("[data-testid=tpl-file]", tpath); await ad.click("button:has-text('Shablonni qo')"); await ad.waitForTimeout(1500); await ad.reload();
ok("shablon import → Terrakota", (await attr(ad, "data-theme")) === "terrakota");
ok("jurnalda yozuvlar", (await ad.textContent("[data-testid=audit]")).includes("Login/parol"));
await ad.screenshot({ path: path.join(os.tmpdir(), "i-admin.png"), fullPage: true });

// 9. Mobil
const mo = await mk(390);
await login(mo, "admin");
for (const t of ["korinish", "valyuta", "profil", "ish", "tizim"]) {
  await mo.goto(`${B}/sozlamalar?tab=${t}`);
  const w = await mo.evaluate(() => document.documentElement.scrollWidth);
  ok(`mobil surishsiz ${t}`, w <= 392, w);
}
// tozalash
db.prepare("update UserPrefs set theme='greenleaf', lastView=null").run();
db.prepare("delete from Brand where slug like 'i-sinov%'").run();
await br.close();
for (const r of res) console.log(r.join(" | "));
console.log(`\n${res.filter((r) => r[0] === "PASS").length}/${res.length} o'tdi`);
