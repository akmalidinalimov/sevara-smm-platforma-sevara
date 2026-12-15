// D10.1: o'zbek kirill interfeysi (UZ · ЎЗ · RU)
import { chromium } from "playwright";
const B = process.env.BASE_URL ?? "http://localhost:3100"; const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 200)]);
const D = (await import("better-sqlite3")).default;
const db = new D(process.env.TEST_DB ?? "data/app.db");

const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await br.newContext({ viewport: { width: 1360, height: 900 } });
const page = await ctx.newPage();
const jsErr = []; page.on("pageerror", (e) => jsErr.push(e.message));

// login sahifasida 3 til
await page.goto(B + "/login");
ok("login: 3 til tugmasi", (await page.locator("[data-testid=langsw] button").count()) === 3);
await page.click("[data-testid=langsw] button:has-text('ЎЗ')"); await page.waitForTimeout(2500);
ok("login: kirill", (await page.getAttribute("html", "lang")) === "uz-Cyrl" && /[А-Яа-яЎўҚқҒғҲҳ]/.test(await page.textContent("body")), await page.textContent("body"));
await page.fill("input[name=login]", "sevara"); await page.fill("input[name=password]", process.env.TEST_PW);
await page.click("form button.btn"); await page.waitForURL((u) => !u.pathname.startsWith("/login"));
await page.waitForTimeout(1500);
const u = db.prepare("select p.lang from UserPrefs p join User u on u.id=p.userId where u.login='sevara'").get();
// login cookie'dan prefs'ga o'tmasligi mumkin — topbar orqali aniq tanlaymiz
await page.click("[data-testid=langsw] button:has-text('ЎЗ')").catch(() => {}); await page.waitForTimeout(2500);
ok("prefs.lang = uzc saqlanadi", db.prepare("select p.lang from UserPrefs p join User u on u.id=p.userId where u.login='sevara'").get()?.lang === "uzc", JSON.stringify(u));

const LATIN_UI = /\b(Sozlamalar|Brendlar|Kalendar|Analitika|Vazifalar|Chiqish|Yaratish|Kutubxona|Tasdiqlash|Saqlash|Bekor qilish)\b/;
const pages = ["/dashboard", "/smm", "/kalendar", "/yarat", "/kutubxona", "/vazifalar", "/pipeline", "/brendlar", "/analitika", "/sozlamalar", "/brendlar/sevara-shuhratbekovna?tab=audit", "/analitika?tab=maqsadlar"];
for (const p of pages) {
  const r = await page.goto(B + p); await page.waitForTimeout(1800);
  if (!r || r.status() >= 400) { ok(`${p}: ochiladi`, r?.status() === 404 && p === r?.status()); continue; }
  const nav = await page.textContent("nav, aside, .side").catch(() => "") ?? "";
  const body = await page.evaluate(() => { const c = document.body.cloneNode(true); c.querySelectorAll("textarea,input,script,style,[data-notr],.caption,.md,code,pre").forEach((e) => e.remove()); return c.innerText; });
  const left = body.match(LATIN_UI);
  ok(`${p}: kirill, lotin UI so'zi qolmagan`, (await page.getAttribute("html", "lang")) === "uz-Cyrl" && /[ЎўҚқҒғҲҳ]/.test(body) && !left, left?.[0] ?? nav.slice(0, 80));
}
const side = await page.evaluate(() => document.body.innerText);
ok("menyu: Созламалар, Брендлар", side.includes("Созламалар") && side.includes("Брендлар"));
ok("texnik nomlar o'zgarmaydi: Content Lab, SMM", side.includes("Content Lab") && side.includes("SMM"));

// foydalanuvchi matni (input qiymati) tegilmaydi
await page.goto(B + "/sozlamalar"); await page.waitForTimeout(1500);
const vals = await page.$$eval("input[type=text], input:not([type])", (xs) => xs.map((x) => x.value).filter(Boolean));
ok("input qiymatlari lotinda qoladi", vals.every((v) => !/[ЎўҚқҒғҲҳ]/.test(v)), vals.slice(0, 4).join(", "));
await page.goto(B + "/sozlamalar?tab=valyuta"); await page.waitForTimeout(1500);
ok("sozlamalar: Ўзбекча varianti", (await page.textContent("[data-testid=lang-row]")).includes("Ўзбекча"));

// mobil 390
const m = await br.newContext({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true, storageState: await ctx.storageState() });
const mp = await m.newPage();
for (const p of ["/dashboard", "/smm", "/analitika"]) {
  await mp.goto(B + p); await mp.waitForTimeout(1800);
  const ov = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(`mobil 390 surishsiz (kirill): ${p}`, ov <= 1, ov);
}
await m.close();

// RU va UZ ga qaytish
await page.click("[data-testid=langsw] button:has-text('RU')"); await page.waitForTimeout(2500);
ok("RU ga o'tish ishlaydi", (await page.getAttribute("html", "lang")) === "ru");
await page.click("[data-testid=langsw] button:has-text('UZ')"); await page.waitForTimeout(2000);
ok("UZ lotinga qaytish", (await page.getAttribute("html", "lang")) === "uz" && (await page.evaluate(() => document.body.innerText)).includes("Sozlamalar"));
ok("JS xatosiz", jsErr.length === 0, jsErr.join(" | "));
await br.close();
for (const r of res) console.log(r.join(" | "));
console.log(`${res.filter((r) => r[0] === "PASS").length}/${res.length}`);
