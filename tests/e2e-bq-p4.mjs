// v2.7-port P4 "Dizayn": Bosh bento vidjetlari (haqiqiy ma'lumot), tahrir rejimi (yashirish, tartib, o'lcham, surish) qayta
// yuklashdan keyin saqlanadi, Kun/Tun, interaktiv sarlavha (kanvas + 3D obyekt, bo'lim almashishi), Profil, telefon 390px.
// Skrinshotlar: tests/shots-p4/after-*.png ("before-*" — P4 dan oldingi Bosh).
import { chromium } from "playwright";
import fs from "node:fs";
const B = process.env.BASE_URL ?? "http://localhost:3100"; const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 200)]);
const D = (await import("better-sqlite3")).default;
const db = new D(process.env.TEST_DB ?? "data/app.db");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SH = "tests/shots-p4"; fs.mkdirSync(SH, { recursive: true });
const sev = db.prepare("select * from Brand where slug='sevara-shuhratbekovna'").get();
const user = db.prepare("select * from User where login='sevara'").get();
const pad = (n) => String(n).padStart(2, "0");
const tk = new Date(Date.now() + 5 * 3600e3); const today = tk.toISOString().slice(0, 10);
const d2 = new Date(tk.getTime() + 2 * 864e5).toISOString().slice(0, 10);
const now = new Date().toISOString();

// ---------- sinov ma'lumotlari ([demo] — reset o'chiradi) ----------
db.prepare("delete from StudioUi").run();
db.prepare("update UserPrefs set mode='light' where userId=?").run(user.id);
const ins = db.prepare("insert into ContentItem(brandId,format,title,ideaText,hook,source,status,chainState,plannedDate,plannedTime,placement,planItem,pillar,publishedAt,createdAt,updatedAt) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
const mk = (fmt, t, st, date, tm, pubAt = null) => Number(ins.run(sev.id, fmt, t, "[demo] p4-sinov", "Sinov hook", "agency", st, "done", date, tm, "organic", 0, "", pubAt, now, now).lastInsertRowid);
mk("carousel", "P4 tasdiq kutyapti", "in_review", d2, "12:30");
mk("reels", "P4 rejada", "draft", d2, "23:30");
mk("post", "P4 joylandi", "published", today, "09:00", now);
const waitN = db.prepare("select count(*) n from ContentItem c join Brand b on b.id=c.brandId where b.status='active' and c.status in ('in_review','client_review')").get().n;

const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await br.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const jsErr = []; page.on("pageerror", (e) => jsErr.push(e.message));
await page.goto(B + "/login");
if (page.url().includes("/login")) {
  await page.fill("input[name=login]", "sevara"); await page.fill("input[name=password]", process.env.TEST_PW);
  await page.click("button[type=submit], button:has-text('Kirish')"); await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}
await page.goto(B + "/sozlamalar?tab=korinish");
if (await page.locator("[data-testid=ui-studio-on]").isEnabled().catch(() => false)) {
  await page.click("[data-testid=ui-studio-on]");
  await page.waitForFunction(() => document.querySelector(".shell")?.getAttribute("data-ui") === "studio", null, { timeout: 20000 }).catch(() => {});
}
const order = () => page.evaluate(() => [...document.querySelectorAll(".bw-grid>.bw")].sort((a, b) => +getComputedStyle(a).order - +getComputedStyle(b).order).map((e) => e.dataset.w));

// ---------- Bosh: vidjetlar haqiqiy ma'lumot bilan ----------
await page.goto(B + "/studio"); await page.waitForLoadState("networkidle");
ok("yon panel kompyuterda ko'rinadi", await page.locator("aside.side").isVisible());
ok("Bosh: kamida 12 vidjet", (await page.locator(".bw-grid>.bw").count()) >= 12, await page.locator(".bw-grid>.bw").count());
const ids = await order();
ok("standart tartib: Yordamchi, Kontent yaratish birinchi", ids[0] === "assist" && ids[1] === "create", ids.join(","));
ok("profil almashtirgich (Hammasi + brendlar)", /Hammasi/.test(await page.locator("[data-testid=st-profile]").innerText()) && (await page.locator("[data-testid=st-profile] a").count()) >= 3);
ok("tasdiq kutyapti: haqiqiy son", (await page.textContent("[data-testid=st-need]")).includes(`${waitN}ta kontent tasdiq kutyapti`) || (await page.textContent("[data-testid=st-need]")).replace(/\s+/g, "").includes(`${waitN}takontent`), await page.textContent("[data-testid=st-need]"));
ok("Tez ko'rib chiqish + Hammasini tasdiqlash", (await page.locator("[data-testid=st-review]").count()) === 1 && (await page.locator("[data-testid=st-approve-all]").count()) === 1);
const wk = await page.locator("[data-testid=st-week]").innerText();
ok("Shu hafta: 7 kun, rejadagi kontent nomi", (await page.locator("[data-testid=st-week] a").count()) === 7 && /P4 tasdiq kutyapti|P4 rejada/.test(wk), wk.slice(0, 120));
ok("Shu hafta: soxta rasm yo'q (muqovasiz kun — rasm emas)", (await page.locator("[data-testid=st-week] .th.img").count()) === 0);
ok("Navbatdagi joylash: kelgusi kontent", /qoldi/.test(await page.locator("[data-testid=st-next]").innerText().catch(() => "")));
ok("Ketma-ket: bugun joylangan → 1 kun", /1\s*kun ketma-ket/.test(await page.locator("[data-testid=st-streak]").innerText()), await page.locator("[data-testid=st-streak]").innerText());
const lim = await page.locator("[data-testid=st-limits]").innerText();
ok("Limitlar: faqat Claude (Flow/ElevenLabs yo'q)", /Claude/.test(lim) && !/Flow|ElevenLabs/.test(lim) && /chaqiruv/.test(lim), lim);
ok("Zanjir: 6 bosqich", (await page.locator(".st-chain a").count()) === 6);
await page.click("[data-testid=st-team-toggle]");
ok("Butun jamoani ko'rish ochiladi", (await page.locator("[data-testid=st-team] > div").count()) >= 5);
ok("Biznes holati: 4 ko'rsatkich", (await page.locator("[data-testid=st-biz] .st-kpi").count()) === 4);
await page.click("[data-testid=st-assist-open]");
ok("Yordamchi: mavjud suhbat ochiladi", await page.locator("[data-testid=st-assist] .chat textarea, [data-testid=st-assist] .chat input").first().isVisible().catch(() => false));
await page.click("[data-testid=st-assist-open]");
ok("Kontent yaratish → G'oya qo'shish", (await page.getAttribute("[data-testid=st-create]", "href"))?.includes("/studio/goyalar?add=1"));
ok("qator: bir qatordagi vidjetlar bir xil balandlikda", await page.evaluate(() => {
  const rows = new Map(); document.querySelectorAll(".bw-grid>.bw").forEach((e) => { const r = e.getBoundingClientRect(); const k = Math.round(r.top); rows.set(k, [...(rows.get(k) ?? []), Math.round(r.height)]); });
  return [...rows.values()].every((hs) => Math.max(...hs) - Math.min(...hs) <= 1);
}));
ok("qator: bo'sh joy qolmaydi (har qator to'liq)", await page.evaluate(() => {
  const g = document.querySelector(".bw-grid").getBoundingClientRect().width, m = new Map();
  document.querySelectorAll(".bw-grid>.bw").forEach((e) => { const r = e.getBoundingClientRect(), k = Math.round(r.top); m.set(k, (m.get(k) ?? 0) + r.width); });
  return Array.from(m.values()).every((w) => w > g - 60);
}));
ok("sarlavha Manrope", /Manrope/.test(await page.evaluate(() => getComputedStyle(document.querySelector(".st-title")).fontFamily)));
ok("tugmalar Sevara uslubida (radius 12px)", await page.evaluate(() => getComputedStyle(document.querySelector(".st-btn:not(.sm)")).borderRadius === "12px"));
ok("hero: kanvas va 3D obyekt", (await page.locator("[data-testid=st-hero] canvas").count()) === 1 && (await page.locator("[data-testid=st-hero-obj]").count()) === 1);
ok("To'liq ekran tugmasi", (await page.locator("[data-testid=st-full]").count()) === 1);
await page.mouse.move(700, 160); await page.mouse.move(900, 200, { steps: 5 }); await sleep(300);
await page.screenshot({ path: `${SH}/after-desktop.png`, fullPage: true });

// ---------- tahrir rejimi ----------
await page.click("[data-testid=st-pen]");
ok("qalamcha → tahrir rejimi (qimirlash)", (await page.locator(".bwrap.bw-editing").count()) === 1 && await page.locator("[data-testid=st-wbar]").isVisible());
await page.click("[data-testid=st-wrm-limits]", { force: true });
await page.click("[data-testid=st-wup-create]", { force: true });
await page.click("[data-testid=st-wsz-create]", { force: true });
await sleep(300); await page.screenshot({ path: `${SH}/after-edit.png` });
await page.click("[data-testid=st-wdone]", { force: true }); await sleep(900);
await page.reload(); await page.waitForLoadState("networkidle");
const o2 = await order();
ok("yashirish qayta yuklashdan keyin saqlanadi", !o2.includes("limits"), o2.join(","));
ok("tartib saqlanadi (Kontent yaratish birinchi)", o2[0] === "create" && o2[1] === "assist", o2.join(","));
ok("o'lcham saqlanadi (create → L)", (await page.getAttribute(".bw[data-w=create]", "data-sz")) === "l");
const saved = JSON.parse(db.prepare("select layoutJson from StudioUi where userId=?").get(user.id)?.layoutJson ?? "{}");
ok("joylashuv bazada (StudioUi)", saved.hidden?.includes("limits") && saved.size?.create === "l", JSON.stringify(saved).slice(0, 150));
// surish (sichqoncha bilan) — ikkala vidjet ekranda bo'lsin
await page.setViewportSize({ width: 1440, height: 1800 }); await page.evaluate(() => scrollTo(0, 0));
await page.click("[data-testid=st-pen]"); await sleep(400);
const a = await page.locator(".bw[data-w=plan]").boundingBox(), t = await page.locator(".bw[data-w=create]").boundingBox();
await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
await page.mouse.move(a.x + a.width / 2 + 20, a.y + a.height / 2 + 20, { steps: 4 });
const t2 = await page.locator(".bw[data-w=create]").boundingBox();
await page.mouse.move(t2.x + 40, t2.y + 20, { steps: 12 }); await sleep(200);
await page.mouse.up(); await sleep(900);
await page.click("[data-testid=st-wdone]", { force: true }); await page.setViewportSize({ width: 1440, height: 900 });
await page.reload(); await page.waitForLoadState("networkidle");
const o3 = await order();
ok("surib joy almashtirish saqlanadi (Reja birinchi)", o3[0] === "plan", o3.join(",") + ` from ${JSON.stringify(t)}`);
// galereyadan qaytarish
await page.click("[data-testid=st-pen]"); await page.click("[data-testid=st-wadd]", { force: true });
ok("galereyada yashirilgan vidjet", (await page.locator("[data-testid=st-wpick-limits]").count()) === 1);
await page.click("[data-testid=st-wpick-limits]", { force: true }); await sleep(900); await page.click("[data-testid=st-wdone]", { force: true });
await page.reload(); await page.waitForLoadState("networkidle");
ok("galereyadan qaytarilgan vidjet ko'rinadi", (await order()).includes("limits"));
await page.click("[data-testid=st-pen]"); await page.click("[data-testid=st-wadd]", { force: true }); await page.click("[data-testid=st-wreset]", { force: true }); await sleep(900);
await page.reload(); await page.waitForLoadState("networkidle");
const o4 = await order();
ok("standart joylashuvga qaytarish", o4[0] === "assist" && o4[1] === "create" && (await page.getAttribute(".bw[data-w=create]", "data-sz")) === "m", o4.join(","));

// ---------- Kun / Tun ----------
await page.click("[data-testid=st-mode-dark]");
ok("Tun: darhol qorong'i", (await page.getAttribute("html", "data-mode")) === "dark");
await sleep(800); await page.reload(); await page.waitForLoadState("networkidle");
ok("Tun saqlanadi (qayta yuklash)", (await page.getAttribute("html", "data-mode")) === "dark");
await page.screenshot({ path: `${SH}/after-dark.png`, fullPage: true });
await page.click("[data-testid=st-mode-light]"); await sleep(800);
ok("Kun: qaytadi", (await page.getAttribute("html", "data-mode")) === "light");

// ---------- hero: bo'lim almashishi ----------
await page.click("nav.nav a[href='/studio/goyalar']"); await page.waitForURL(/studio\/goyalar/);
await page.waitForSelector("[data-testid=st-hero-obj].bh-bulb", { timeout: 10000 }).catch(() => {});
ok("G'oyalar: o'z 3D obyekti (lampa)", (await page.locator("[data-testid=st-hero-obj].bh-bulb").count()) === 1);
await page.click("nav.nav a[href='/studio/kontent']"); await page.waitForURL(/studio\/kontent/);
await page.waitForSelector("[data-testid=st-hero-obj].bh-film", { timeout: 10000 }).catch(() => {});
ok("Kontent: o'z 3D obyekti (video)", (await page.locator("[data-testid=st-hero-obj].bh-film").count()) === 1);
await page.goto(B + "/analitika");
ok("studiyadan tashqarida hero yo'q", (await page.locator("[data-testid=st-hero]").count()) === 0);

// ---------- Profil ----------
await page.goto(B + "/studio/profil"); await page.waitForLoadState("networkidle");
ok("Profil kartasi Sozlamalarga olib boradi", (await page.getAttribute("[data-testid=st-profile-card]", "href")) === "/sozlamalar?tab=profil");
ok("Profil: Profil/Sozlamalar yorliqlari", /Profil/.test(await page.locator("[data-testid=st-sub]").innerText()) && /Sozlamalar/.test(await page.locator("[data-testid=st-sub]").innerText()));
ok("Profil: faqat o'rnatilgan shriftlar (4)", (await page.locator("[data-testid=st-fonts] button").count()) === 4);
await page.click("[data-testid=st-font-inter]"); await sleep(900);
await page.goto(B + "/studio"); await page.waitForLoadState("networkidle");
ok("sarlavha shrifti saqlanadi (Inter)", /Inter/.test(await page.evaluate(() => getComputedStyle(document.querySelector(".st-title")).fontFamily)));
await page.goto(B + "/studio/profil"); await page.waitForLoadState("networkidle"); await page.click("[data-testid=st-font-manrope]"); await sleep(700);
ok("yon paneldagi profil → studiya Profili", (await page.getAttribute("aside.side a.me", "href")) === "/studio/profil");

// ---------- telefon 390px ----------
const tel = await br.newContext({ viewport: { width: 390, height: 844 }, storageState: await ctx.storageState(), hasTouch: true, isMobile: true });
const tp = await tel.newPage(); tp.on("pageerror", (e) => jsErr.push(e.message));
const over = [];
for (const u of ["/studio", "/studio/profil", "/studio/goyalar", "/studio/reja"]) {
  await tp.goto(B + u); await tp.waitForLoadState("networkidle");
  if (await tp.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) over.push(u);
}
ok("telefon: gorizontal toshish yo'q", over.length === 0, over.join(","));
await tp.goto(B + "/studio"); await tp.waitForLoadState("networkidle");
ok("telefon: Sevara pastki paneli", await tp.locator("[data-testid=tabbar]").isVisible());
ok("telefon: 2 ustunli vidjetlar", await tp.evaluate(() => getComputedStyle(document.querySelector(".bw-grid")).gridTemplateColumns.split(" ").length === 2));
await tp.screenshot({ path: `${SH}/after-phone.png`, fullPage: true });
ok("JS xatolari yo'q", jsErr.length === 0, jsErr.join(" | "));

await br.close();
db.prepare("update UserPrefs set mode='light' where userId=?").run(user.id);
db.prepare("delete from StudioUi").run();
db.prepare("delete from ContentItem where ideaText like '[demo] p4-%'").run();
let pass = 0; for (const [s, n, x] of res) { if (s === "PASS") pass++; console.log(`${s} | ${n}${x && s === "FAIL" ? " — " + x : ""}`); }
console.log(`${pass}/${res.length}`);
