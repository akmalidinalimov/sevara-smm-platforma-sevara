import path from "node:path"; import os from "node:os"; import { fileURLToPath } from "node:url";
// J e2e — Mobil (D52/F51): 360/390/430 px da har ekran gorizontal surishsiz, tab-bar, yon panel, jadval→karta, kalendar hafta-ro'yxat, to'liq ekran modal, ≥44px bosish zonalari
import { chromium } from "playwright";
import fs from "node:fs";
const B = (process.env.BASE_URL ?? "http://localhost:3100"); const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 200)]);
const D = (await import("better-sqlite3")).default;
const db = new D((process.env.TEST_DB ?? "data/app.db"));
const PW = process.env.TEST_PW;
const SHOTS = path.join(os.tmpdir(), "j-shots"); fs.mkdirSync(SHOTS, { recursive: true });
const item = db.prepare("select id from ContentItem order by id desc limit 1").get();
const link = db.prepare("select token from ClientLink where revokedAt is null order by id desc limit 1").get();
const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const mk = async (w) => {
  const c = await br.newContext({ viewport: { width: w, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const p = await c.newPage(); p.on("pageerror", (e) => res.push(["FAIL", `JS xato ${w}`, e.message.slice(0, 200)])); return p;
};
const login = async (p, u) => { await p.goto(B + "/login"); await p.fill("input[name=login]", u); await p.fill("input[name=password]", PW); await p.click("button[type=submit], button:has-text('Kirish')"); await p.waitForURL((x) => !x.pathname.startsWith("/login"), { timeout: 15000 }); };
const over = (p) => p.evaluate(() => {
  const w = window.innerWidth;
  const bad = [...document.querySelectorAll("body *")].filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); if (cs.position === "fixed" || r.width === 0) return false; let a = e.parentElement; while (a) { const s = getComputedStyle(a); if (/(auto|scroll|hidden)/.test(s.overflowX)) return false; if (s.position === "fixed") return false; a = a.parentElement; } return r.right > w + 1; }).slice(0, 3).map((e) => `${e.tagName}.${e.className}`.slice(0, 60));
  return { sw: document.documentElement.scrollWidth, w, bad };
});

const PAGES = [
  "/dashboard", "/vazifalar", "/yarat", "/smm?brand=greenleaf", "/kalendar?view=month", "/kalendar?view=week", "/pipeline", "/kutubxona", "/brendlar",
  "/brendlar/greenleaf?tab=files", "/brendlar/greenleaf?tab=instr", "/brendlar/greenleaf?tab=kit", "/brendlar/greenleaf?tab=kb", "/brendlar/greenleaf?tab=products",
  "/analitika", "/analitika?brand=greenleaf", "/analitika?tab=natijalar", "/hisobot?brand=greenleaf",
  "/sozlamalar?tab=korinish", "/sozlamalar?tab=valyuta", "/sozlamalar?tab=profil", "/sozlamalar?tab=ish", "/sozlamalar?tab=tizim",
  ...(item ? [`/kontent/${item.id}`] : []),
];

for (const w of [360, 390, 430]) {
  const p = await mk(w);
  await login(p, "admin");
  let fails = [];
  for (const u of PAGES) {
    await p.goto(B + u); await p.waitForLoadState("networkidle"); await p.waitForTimeout(250);
    const o = await over(p);
    if (o.sw > o.w || o.bad.length) fails.push(`${u}: ${o.sw}/${o.w} ${o.bad.join(",")}`);
    if (w === 390) await p.screenshot({ path: `${SHOTS}/${u.replace(/[/?=&]+/g, "_")}.png`, fullPage: false });
  }
  ok(`${w}px: ${PAGES.length} ekran surishsiz`, fails.length === 0, fails.join(" | "));
  if (w !== 390) { await p.context().close(); continue; }

  // tab-bar va yon panel
  await p.goto(B + "/dashboard"); await p.waitForLoadState("networkidle");
  const tb = await p.locator("[data-testid=tabbar]").boundingBox();
  ok("tab-bar pastda ko'rinadi", tb && tb.y + tb.height >= 795, JSON.stringify(tb));
  ok("tab-bar 5 ta: Bosh, Pipeline, Yarat, Kalendar, Menyu", (await p.textContent("[data-testid=tabbar]")).replace(/[^A-Za-z]/g, "").includes("BoshPipelineYaratKalendarMenyu"), await p.textContent("[data-testid=tabbar]"));
  const sideX = async () => (await p.locator("aside.side").boundingBox())?.x ?? -999;
  ok("yon panel yopiq", (await sideX()) < -100);
  await p.click("[data-testid=menu-btn]"); await p.waitForTimeout(400);
  ok("Menyu → yon panel ochildi", (await sideX()) >= 0);
  await p.click("aside.side >> text=Brendlar"); await p.waitForURL(/brendlar/); await p.waitForTimeout(400);
  ok("menyudan o'tish + panel yopildi", (await sideX()) < -100);
  await p.click("[data-testid=tabbar] >> text=Kalendar"); await p.waitForURL(/kalendar/); await p.waitForTimeout(1200);
  ok("telefonda kalendar standarti — Hafta", p.url().includes("view=week"), p.url());
  ok("hafta = kunlar ro'yxati (bir ustun)", await p.evaluate(() => { const d = [...document.querySelectorAll(".wk .day")]; return d.length >= 7 && d[0].getBoundingClientRect().x === d[1].getBoundingClientRect().x; }));
  await p.goto(B + "/kalendar?view=month"); await p.waitForTimeout(600);
  ok("Oy tanlansa — ixcham 7 ustun", await p.evaluate(() => getComputedStyle(document.querySelector(".cal.month")).gridTemplateColumns.split(" ").length === 7));

  // jadval → karta
  await p.goto(B + "/analitika"); await p.waitForLoadState("networkidle"); await p.waitForTimeout(400);
  const lab = await p.evaluate(() => { const td = document.querySelector("[data-testid=brand-table] tbody td:nth-child(2)"); return td ? [td.getAttribute("data-label"), getComputedStyle(td, "::before").content] : null; });
  ok("jadval → karta, ustun nomi yorliq", lab && lab[0] && lab[1].includes(lab[0]), JSON.stringify(lab));
  ok("jadval sarlavhasi yashirin", await p.evaluate(() => getComputedStyle(document.querySelector("[data-testid=brand-table] thead")).display === "none"));

  // modal to'liq ekran
  await p.goto(B + "/brendlar"); await p.waitForLoadState("networkidle");
  await p.click("text=+ Yangi brend"); await p.waitForTimeout(400);
  const mb = await p.locator(".modal").boundingBox();
  ok("modal to'liq ekran", mb && mb.width >= 389 && mb.height >= 790, JSON.stringify(mb));
  await p.keyboard.press("Escape").catch(() => {});

  // bosish zonalari va 16px
  await p.goto(B + "/sozlamalar?tab=ish"); await p.waitForLoadState("networkidle");
  const small = await p.evaluate(() => [...document.querySelectorAll("main .btn:not(.sm), .tabbar a, .tabbar button, .tb-btn")].filter((e) => e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().height < 44).map((e) => e.textContent.trim().slice(0, 20)));
  ok("bosish zonalari ≥44px", small.length === 0, small.join(", "));
  const fs16 = await p.evaluate(() => [...document.querySelectorAll("main input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=color]), main select, main textarea")].filter((e) => parseFloat(getComputedStyle(e).fontSize) < 16).length);
  ok("kiritish maydonlari ≥16px (iOS zoom yo'q)", fs16 === 0, fs16);

  // Ctrl+K o'rniga 🔎 tugma — to'liq ekran
  await p.click("[data-testid=cmdk-btn]"); await p.waitForTimeout(300);
  const ck = await p.locator("[data-testid=cmdk] > div").boundingBox();
  ok("qidiruv to'liq ekran", ck && ck.width >= 389, JSON.stringify(ck));
  await p.context().close();
}

// mijoz havolasi (login'siz)
if (link) {
  for (const w of [360, 430]) {
    const p = await mk(w); await p.goto(`${B}/p/${link.token}`); await p.waitForLoadState("networkidle");
    const o = await over(p); ok(`${w}px: mijoz havolasi surishsiz`, o.sw <= o.w && !o.bad.length, JSON.stringify(o));
    ok(`${w}px: mijoz sahifasida tab-bar yo'q`, (await p.locator("[data-testid=tabbar]").count()) === 0);
    await p.context().close();
  }
}

// desktop: tab-bar ko'rinmaydi, yon menyu joyida
const d = await br.newPage({ viewport: { width: 1360, height: 900 } });
await login(d, "admin");
ok("desktop: tab-bar yashirin", !(await d.locator("[data-testid=tabbar]").isVisible()));
ok("desktop: yon menyu ko'rinadi", ((await d.locator("aside.side").boundingBox())?.x ?? -1) === 0);

// ── D10: interfeys tili uz/ru ──
db.prepare("update UserPrefs set lang='uz'").run();
const L = await br.newContext({ viewport: { width: 1360, height: 900 } });
const lp = await L.newPage(); lp.on("pageerror", (e) => res.push(["FAIL", "JS xato (til)", e.message.slice(0, 200)]));
await lp.goto(B + "/login");
await lp.click("[data-testid=langsw] button:has-text('RU')"); await lp.waitForTimeout(2500);
ok("login sahifasi ruscha", (await lp.textContent("body")).includes("Войти") && (await lp.getAttribute("html", "lang")) === "ru");
await lp.click("[data-testid=langsw] button:has-text('UZ')"); await lp.waitForTimeout(2500);
ok("login sahifasi o'zbekcha qaytdi", (await lp.textContent("body")).includes("Kirish"));
await login(lp, "sevara");
await lp.goto(B + "/dashboard"); await lp.click("[data-testid=langsw] button:has-text('RU')"); await lp.waitForTimeout(2500); await lp.waitForLoadState("networkidle");
const body = await lp.textContent("body");
ok("tepadagi RU → html lang=ru", (await lp.getAttribute("html", "lang")) === "ru");
ok("menyu ruscha", ["Дашборд", "Календарь", "Бренды", "Аналитика", "Настройки"].every((x) => body.includes(x)), body.slice(0, 200));
ok("so'm → сум, sana ruscha", /\d сум/.test(body) && /\d+ (января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)/.test(body));
ok("brend nomi tarjima qilinmaydi", body.includes("Greenleaf") && body.includes("Sevara Shuhratbekovna"));
ok("prefs.lang saqlandi", db.prepare("select p.lang from UserPrefs p join User u on u.id=p.userId where u.login='sevara'").get()?.lang === "ru");
await lp.goto(B + "/analitika"); await lp.waitForLoadState("networkidle"); await lp.waitForTimeout(400);
ok("Analitika ruscha", (await lp.textContent("main")).includes("Общий доход"));
await lp.goto(B + "/kalendar?view=week"); await lp.waitForLoadState("networkidle"); await lp.waitForTimeout(400);
ok("kalendar hafta kunlari ruscha", (await lp.textContent("main")).includes("Понедельник"));
// klient navigatsiyasi (yangi render) ham tarjima bo'ladi
await lp.click("aside >> text=Пайплайн"); await lp.waitForURL(/pipeline/); await lp.waitForTimeout(800);
ok("sahifa o'tishida ham ruscha", (await lp.textContent("main")).includes("Все бренды"));
// qayta kirish — til saqlanadi
await lp.context().clearCookies(); await login(lp, "sevara"); await lp.waitForTimeout(800);
ok("qayta kirganda ruscha qoladi", (await lp.getAttribute("html", "lang")) === "ru");
await lp.goto(B + "/sozlamalar?tab=valyuta"); await lp.waitForLoadState("networkidle");
await lp.click("[data-testid=lang-row] button:has-text(\"O'zbekcha\")"); await lp.waitForTimeout(2500);
ok("Sozlamalar → O'zbekcha", (await lp.getAttribute("html", "lang")) === "uz" && (await lp.textContent("main")).includes("Interfeys tili"));
await L.close();
db.prepare("update UserPrefs set lang='uz'").run();

await br.close();
for (const r of res) console.log(r.join(" | "));
console.log(`${res.filter((r) => r[0] === "PASS").length}/${res.length} o'tdi`);
