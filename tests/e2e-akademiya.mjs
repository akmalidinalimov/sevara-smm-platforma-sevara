// M14 (SPEC v2.2): F61 Jamoa akademiyasi — seed 7 dars, AI bilan yozish (academy-writer), Tayyor, jamoa a'zolari, R27, Loyihalar kartasi, mobil, ru
import path from "node:path"; import os from "node:os";
import { chromium } from "playwright";
const B = process.env.BASE_URL ?? "http://localhost:3100"; const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 200)]);
const D = (await import("better-sqlite3")).default;
const db = new D(process.env.TEST_DB ?? "data/app.db");
const wait = async (fn, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = fn(); if (v) return v; await new Promise((r) => setTimeout(r, 500)); } return null; };
const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await br.newContext({ viewport: { width: 1360, height: 900 } });
const page = await ctx.newPage();
const jsErr = []; page.on("pageerror", (e) => jsErr.push(e.message));
page.on("dialog", (d) => d.accept());
await page.goto(B + "/login"); await page.fill("input[name=login]", "sevara"); await page.fill("input[name=password]", process.env.TEST_PW);
await page.click("button[type=submit], button:has-text('Kirish')"); await page.waitForURL((u) => !u.pathname.startsWith("/login"));

await page.goto(B + "/dashboard");
ok("menyuda Akademiya", (await page.locator("nav.nav a[href='/akademiya']").count()) === 1);
await page.goto(B + "/akademiya");
const L = db.prepare("select * from Lesson order by sort").all();
ok("seed D70: 7 dars, kunlar 1–7", L.length === 7 && L.map((l) => l.day).join() === "1,2,3,4,5,6,7", L.length);
ok("seed: 1-dars ready, qolganlari draft", L[0].status === "ready" && L.slice(1).every((l) => l.status === "draft"), L.map((l) => l.status).join());
ok("1-dars namunasi ≥400 belgi, 3 savol", [...L[0].bodyMd].length >= 400 && JSON.parse(L[0].questionsJson).length === 3, [...L[0].bodyMd].length);
ok("ro'yxatda 7 qator, 1 tayyor", (await page.locator("[data-testid=lesson-row]").count()) === 7 && (await page.locator("[data-testid=lesson-row][data-status=ready]").count()) === 1);
ok("KPI: tayyor 1/7", (await page.textContent("[data-testid=ak-ready]")).trim() === "1/7");

// 1-dars: matn, nusxa
await page.goto(B + `/akademiya?tab=darslar&lesson=${L[0].id}`);
ok("1-dars ochildi: matn va vazifa", (await page.locator("[data-testid=lesson-body-view]").textContent()).includes("Bugungi vazifa") && (await page.locator("[data-testid=lesson-task]").count()) === 1);
ok("tayyor darsda T67 yo'q, 'AI bilan yozish' yo'q", (await page.locator("[data-testid=t67]").count()) === 0 && (await page.locator("[data-testid=lesson-ai]").count()) === 0);
await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: B });
await page.click("[data-testid=lesson-copy]");
const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => "");
ok("Nusxa: sarlavha + matn + savollar", clip.startsWith("1-kun.") && clip.includes("Savollar:"), clip.slice(0, 40));

// 2-dars: reja → tayyor deb bo'lmaydi → AI bilan yozish
const l2 = L[1];
await page.goto(B + `/akademiya?tab=darslar&lesson=${l2.id}`);
ok("2-dars: matn yo'q, reja ko'rinadi", (await page.locator("[data-testid=lesson-outline] li").count()) >= 3);
await page.click("[data-testid=lesson-ready]");
await page.waitForSelector("[data-testid=lesson-msg]");
ok("validatsiya: matnsiz dars Tayyor bo'lmaydi", (await page.textContent("[data-testid=lesson-msg]")).includes("matnini yozing") && db.prepare("select status from Lesson where id=?").get(l2.id).status === "draft");
const maxRun = db.prepare("select coalesce(max(id),0) m from AgentRun").get().m;
await page.click("[data-testid=lesson-ai]");
const run = await wait(() => db.prepare("select * from AgentRun where purpose='lesson' and id > ? and paramsJson like ? order by id desc").get(maxRun, `%"lessonId":${l2.id}%`));
ok("academy-writer ishga tushdi (Sonnet)", run && run.agent === "academy-writer" && /sonnet/.test(run.model), run?.model);
const done = await wait(() => { const r = db.prepare("select status from AgentRun where id=?").get(run?.id ?? 0); return r && ["succeeded", "failed"].includes(r.status) ? r : null; }, 60000);
ok("agent muvaffaqiyatli", done?.status === "succeeded", done?.status);
const l2b = db.prepare("select * from Lesson where id=?").get(l2.id);
ok("acceptance: matn ≥400 belgi, holat draft", [...l2b.bodyMd].length >= 400 && l2b.status === "draft", [...l2b.bodyMd].length);
ok("acceptance: daromad va'dasi yo'q", !/so'm topasiz|oson pul|daromad kafolat|mln/i.test(l2b.bodyMd));
ok("3 savol va vazifa saqlandi", JSON.parse(l2b.questionsJson).length === 3 && l2b.task.length > 0);
await page.waitForSelector("[data-testid=lesson-body-view]", { timeout: 15000 }).catch(() => {});
await page.reload();
ok("T67: AI qoralamasi ogohlantirishi", (await page.locator("[data-testid=t67]").count()) === 1);

// qo'lda tahrir + validatsiya
await page.click("[data-testid=lesson-edit]");
await page.fill("[data-testid=lesson-minutes]", "99");
await page.click("[data-testid=lesson-save]");
await page.waitForSelector("[data-testid=lesson-msg]");
ok("validatsiya: daqiqa 99 → xato", (await page.textContent("[data-testid=lesson-msg]")).includes("3–60"));
await page.fill("[data-testid=lesson-minutes]", "18");
await page.fill("[data-testid=lesson-body]", l2b.bodyMd + "\n\nQo'shimcha: savolingiz bo'lsa yozing.");
await page.click("[data-testid=lesson-save]");
ok("tahrir saqlandi", !!(await wait(() => { const x = db.prepare("select minutes, bodyMd from Lesson where id=?").get(l2.id); return x.minutes === 18 && x.bodyMd.includes("Qo'shimcha:") ? x : null; })));
await page.waitForSelector("[data-testid=lesson-ready]");
await page.click("[data-testid=lesson-ready]");
ok("Tayyor deb belgilandi", !!(await wait(() => db.prepare("select status from Lesson where id=? and status='ready'").get(l2.id))));
await page.reload();
ok("KPI: tayyor 2/7", (await page.textContent("[data-testid=ak-ready]")).trim() === "2/7");

// Jamoa
await page.goto(B + "/akademiya?tab=jamoa");
await page.click("[data-testid=member-add]");
await page.waitForSelector("[data-testid=member-msg]");
ok("validatsiya: bo'sh ism → xato", (await page.textContent("[data-testid=member-msg]")).includes("2–60"));
await page.fill("[data-testid=member-name]", "A-sinov Dilnoza");
await page.click("[data-testid=member-add]");
await wait(() => db.prepare("select id from TeamMember where name='A-sinov Dilnoza'").get());
await page.fill("[data-testid=member-name]", "A-sinov Malika");
await page.click("[data-testid=member-add]");
await wait(() => db.prepare("select id from TeamMember where name='A-sinov Malika'").get());
await page.reload();
ok("2 a'zo qo'shildi", (await page.locator("[data-testid=member]").count()) === 2);
ok("a'zoda faqat tayyor darslar (2 ta)", (await page.locator("[data-testid=member]").first().locator("[data-testid=member-lesson]").count()) === 2);
const dil = page.locator("[data-testid=member]", { hasText: "A-sinov Dilnoza" });
await dil.locator("[data-testid=member-lesson]").first().click();
await wait(() => JSON.parse(db.prepare("select doneJson from TeamMember where name='A-sinov Dilnoza'").get().doneJson).length === 1 || null);
await page.reload();
ok("acceptance R27: 1 dars / 2 tayyor = 50%", (await dil.locator("[data-testid=member-pct]").textContent()).trim() === "50%");
ok("birinchi dars belgilanganda bosqich Yangi → O'qiyapti", db.prepare("select stage from TeamMember where name='A-sinov Dilnoza'").get().stage === "learning");
ok("o'rtacha progress (50+0)/2 = 25%", (await page.textContent("[data-testid=ak-avg]")).trim() === "25%");
await dil.locator("[data-testid=member-stage]").selectOption("active");
ok("bosqich o'zgardi: Faol", !!(await wait(() => db.prepare("select id from TeamMember where name='A-sinov Dilnoza' and stage='active'").get())));
// dars qoralamaga qaytsa progress qayta hisoblanadi
db.prepare("update Lesson set status='draft' where id=?").run(l2.id);
await page.reload();
ok("R27: tayyor 1 ta qoldi → 100%", (await dil.locator("[data-testid=member-pct]").textContent()).trim() === "100%");
db.prepare("update Lesson set status='ready' where id=?").run(l2.id);
await page.reload();
await page.locator("[data-testid=member]", { hasText: "A-sinov Malika" }).locator("[data-testid=member-del]").click();
ok("a'zo o'chirildi", !!(await wait(() => !db.prepare("select id from TeamMember where name='A-sinov Malika'").get() || null)));

// Loyihalar: jamoa kartasida akademiya
await page.goto(B + "/loyihalar");
const ak = (await page.textContent("[data-testid=pc-academy]")) ?? "";
ok("Loyihalar jamoa kartasi: 1 a'zo, 50%", ak.includes("1") && ak.includes("50%"), ak);

// mobil + ru
const m = await br.newContext({ viewport: { width: 390, height: 844 }, storageState: await ctx.storageState() }); const mp = await m.newPage();
await mp.goto(B + `/akademiya?tab=darslar&lesson=${l2.id}`);
ok("mobil 390 surishsiz (darslar)", (await mp.evaluate(() => document.documentElement.scrollWidth)) <= 392);
await mp.screenshot({ path: path.join(os.tmpdir(), "f61-mobil.png"), fullPage: true });
await mp.goto(B + "/akademiya?tab=jamoa");
ok("mobil 390 surishsiz (jamoa)", (await mp.evaluate(() => document.documentElement.scrollWidth)) <= 392);
await page.goto(B + `/akademiya?tab=darslar&lesson=${l2.id}`);
await page.screenshot({ path: path.join(os.tmpdir(), "f61.png"), fullPage: true });
await page.click("[data-testid=langsw] button:has-text('RU')"); await page.waitForTimeout(2500);
ok("ru: sarlavha tarjima", (await page.textContent("h1")).includes("Академия"));
await page.click("[data-testid=langsw] button:has-text('UZ')"); await page.waitForTimeout(1500);
await page.goto(B + "/akademiya?tab=jamoa");
await page.screenshot({ path: path.join(os.tmpdir(), "f61-jamoa.png"), fullPage: true });
db.prepare("delete from TeamMember where name like 'A-sinov%'").run();
ok("JS xatosiz", jsErr.length === 0, jsErr.join(" | "));
await br.close();
for (const r of res) console.log(r.join(" | "));
console.log(`${res.filter((r) => r[0] === "PASS").length}/${res.length}`);
