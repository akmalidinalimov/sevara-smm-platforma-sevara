// v2.5 Studiya rejimi (manba ish uslubi): yoqish/o'chirish, pastki menyu, yashirilgan bo'limlar, Bosh, G'oyalar (hook, ishlab chiqarish),
// Kontent (status, tasdiqlash), Reja (kun oynasi: vaqt, ko'chirish, qo'yish, almashtirish), "Hammasini tasdiqlash", telefon ko'rinishi.
import { chromium } from "playwright";
const B = process.env.BASE_URL ?? "http://localhost:3100"; const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 200)]);
const D = (await import("better-sqlite3")).default;
const db = new D(process.env.TEST_DB ?? "data/app.db");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = f(); if (v) return v; await sleep(400); } return f(); };
const sev = db.prepare("select * from Brand where slug='sevara-shuhratbekovna'").get();
const gl = db.prepare("select * from Brand where slug='greenleaf'").get();
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const base = new Date(); base.setDate(base.getDate() + 3); base.setHours(12);
const D1 = iso(base); const d2 = new Date(base); d2.setDate(d2.getDate() + 1); const D2 = iso(d2);
const now = new Date().toISOString();

// ---------- sinov ma'lumotlari ([demo] — reset o'chiradi) ----------
const ins = db.prepare("insert into ContentItem(brandId,format,title,ideaText,hook,source,status,chainState,plannedDate,plannedTime,placement,planItem,pillar,createdAt,updatedAt) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
const mk = (b, fmt, t, st, date, tm) => Number(ins.run(b, fmt, t, "[demo] studio-sinov", "Sinov hook", "agency", st, "done", date, tm, "organic", 0, "", now, now).lastInsertRowid);
const iA = mk(sev.id, "carousel", "Studio A tasdiq", "in_review", D1, "12:30");
const iB = mk(gl.id, "reels", "Studio B tasdiq", "in_review", D1, "19:00");
const iC = mk(sev.id, "carousel", "Studio C qoralama", "draft", D2, "10:00");
const iE = mk(sev.id, "carousel", "Studio E bo'sh", "draft", null, null);
db.prepare("insert into ContentVersion(itemId,kind,payloadJson,isCurrent,createdBy,createdAt) values(?,?,?,?,?,?)").run(iC, "slides", JSON.stringify({ slides: [{ png: "_demo/yoq.jpg" }] }), 1, "sinov", now);
const iU = mk(sev.id, "post", "Studio U sanasiz", "draft", null, null);
const iU2 = mk(gl.id, "post", "Studio U2 sanasiz", "draft", null, null);
const hooks = JSON.stringify(["A", "B", "C", "D", "E"].map((k) => ({ key: k, type: "savol", text: `Hook ${k} matni` })));
const idea = Number(db.prepare("insert into CfIdea(brandId,topic,format,funnel,ctaType,about,why,signal,planJson,hooksJson,hookKey,hookText,star,status,source,fixes,createdAt,updatedAt) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
  .run(sev.id, "Studio sinov g'oyasi", "carousel", "trust", "save", "[demo] sinov", "Sabab matni", "", "[]", hooks, null, "", 0, "bank", "agent", 0, now, now).lastInsertRowid);
const item = (id) => db.prepare("select * from ContentItem where id=?").get(id);

const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await br.newContext({ viewport: { width: 1360, height: 900 } });
const page = await ctx.newPage();
const jsErr = []; page.on("pageerror", (e) => jsErr.push(e.message));
await page.goto(B + "/login");
if (page.url().includes("/login")) {
  await page.fill("input[name=login]", "sevara"); await page.fill("input[name=password]", process.env.TEST_PW);
  await page.click("button[type=submit], button:has-text('Kirish')"); await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}

// ---------- klassik ko'rinish (reset) → Sozlamalar'dan yoqish ----------
await page.goto(B + "/dashboard");
const navOf = async (pg) => (await pg.locator("nav.nav").first().innerText().catch(() => "")).replace(/\s+/g, " ");
ok("klassik: yon panelda studiya bo'limlari yo'q", !/G'oyalar/.test(await navOf(page)));
await page.goto(B + "/sozlamalar?tab=korinish");
ok("Ko'rinish sozlamasi bor", await page.locator("[data-testid=ui-settings]").isVisible());
await page.click("[data-testid=ui-studio-on]");
await page.waitForFunction(() => document.querySelector(".shell")?.getAttribute("data-ui") === "studio", null, { timeout: 20000 }).catch(() => {});
ok("shell data-ui=studio", (await page.getAttribute(".shell", "data-ui")) === "studio");
for (const k of ["pipeline", "hamkorlar", "akademiya"]) {
  const c = page.locator(`[data-testid=ui-hide-${k}]`);
  if (!(await c.isChecked())) { await c.check(); await page.waitForFunction((s) => document.querySelector(s)?.checked && !document.querySelector(s)?.disabled, `[data-testid=ui-hide-${k}]`, { timeout: 15000 }).catch(() => {}); }
}
await page.goto(B + "/studio");
ok("yon panel joyida (ko'rinadi)", await page.locator("aside.side, .side").first().isVisible());
const side = await navOf(page);
ok("yon panel: Bosh/G'oyalar/Kontent/Reja", ["Bosh", "G'oyalar", "Kontent", "Reja"].every((x) => side.includes(x)), side);
ok("yon panel: Pipeline/Hamkorlar/Akademiya yashirilgan", !/Pipeline|Hamkorlar|Akademiya/.test(side), side);
ok("yon panel: takror bo'lim yo'q (Dashboard/Kalendar/SMM reja/Kontent zavodi/Content Lab)", !/Dashboard|Kalendar|SMM reja|Kontent zavodi|Content Lab|Loyihalar/.test(side), side);
ok("yon panel: Jamoa, Brendlar, Analitika, Sozlamalar", /Jamoa/.test(side) && /Brendlar/.test(side) && /Analitika/.test(side) && /Sozlamalar/.test(side), side);
ok("yon panel: emoji o'rniga SVG ikonlar", (await page.locator(".nav a svg.i").count()) >= 8 && !/[\u{1F300}-\u{1FAFF}\u2699]/u.test(side), side);
ok("tepada Ctrl+K yo'q (studiya)", (await page.locator("[data-testid=cmdk-btn]").count()) === 0);
await page.keyboard.press("Control+k"); await page.waitForTimeout(400);
ok("Ctrl+K oynasi ochilmaydi", (await page.locator("[data-testid=cmdk]").count()) === 0 || !(await page.locator("[data-testid=cmdk]").isVisible()));
ok("Bosh: biznes holati (4 ko'rsatkich)", (await page.locator("[data-testid=st-biz] .st-kpi").count()) === 4, await page.locator("[data-testid=st-biz]").innerText().catch(() => ""));
ok("Bosh: foyda, reja, maqsad, to'lov", await page.locator("[data-testid=st-biz]").innerText().then((t) => /Foyda|Xarajat/.test(t) && /Oylik reja/.test(t) && /Asosiy maqsad/.test(t) && /to'lov/i.test(t)).catch(() => false));
ok("qizil urg'u yo'q (bugun belgisi yashil)", await page.evaluate(() => { const t = document.querySelector(".st-week a.today"); if (!t) return true; const c = getComputedStyle(t).borderTopColor; const m = c.match(/\d+/g).map(Number); return !(m[0] > 180 && m[1] < 90); }));
await page.goto(B + "/dashboard"); ok("/dashboard → /studio (studiyada)", new URL(page.url()).pathname === "/studio", page.url());
await page.goto(B + "/kalendar"); ok("/kalendar → /studio/reja", new URL(page.url()).pathname === "/studio/reja", page.url());
await page.goto(B + "/dashboard?full=1"); ok("eski dashboard ?full=1 bilan ochiladi", new URL(page.url()).pathname === "/dashboard");
await page.goto(B + "/studio/kontent"); const sub = await page.locator("[data-testid=st-sub]").innerText().catch(() => "");
ok("Kontent ichida: faqat Ko'rib chiqish + Video montaj (eski Content Lab yo'q)", /montaj/i.test(sub) && !/Content Lab|Kutubxona/.test(sub), sub);
await page.goto(B + "/yarat"); ok("/yarat → G'oya qo'shish (studiyada)", new URL(page.url()).pathname === "/studio/goyalar", page.url());
await page.goto(B + "/montaj"); ok("Montaj ochiladi, Content Lab yorlig'i ko'rinmaydi", !(await page.locator("[data-testid=lab-tabs]").isVisible().catch(() => false)));
await page.goto(B + "/zavod?tab=trener"); const zs = await page.locator("[data-testid=st-sub]").innerText().catch(() => "");
ok("Zavod tablari G'oyalar yorliqlarida (Trener faol)", /Seriyalar/.test(zs) && /Trener/.test(zs) && (await page.locator("[data-testid=st-sub] a.on").innerText().catch(() => "")) === "Trener", zs);
await page.goto(B + "/studio/reja"); const rs = await page.locator("[data-testid=st-sub]").innerText().catch(() => "");
ok("Reja ichida: Oylik SMM reja, Loyihalar, eski kalendar yo'q", /Oylik SMM reja/.test(rs) && /Loyihalar/.test(rs) && !/Haftalik ro'yxat/.test(rs), rs);
ok("suzuvchi pastki menyu yo'q", (await page.locator("[data-testid=st-nav]").count()) === 0);
ok("tugmalar Sevara uslubida (radius 12px)", await page.evaluate(() => { const b = document.querySelector(".st-btn:not(.sm)"); return !b || getComputedStyle(b).borderRadius === "12px"; }));
const pr = await page.request.get(B + "/pipeline");
ok("yashirilgan bo'lim o'chirilmagan (/pipeline ochiladi)", pr.status() === 200, pr.status());
const rr = await page.request.get(B + "/", { maxRedirects: 0 });
ok("/ → /studio", (rr.headers()["location"] || "").includes("/studio"), rr.status() + " " + rr.headers()["location"]);

// ---------- Bosh ----------
await page.goto(B + "/studio");
const need = await page.textContent("[data-testid=st-need]").catch(() => "");
ok("Bosh: tasdiq kutayotganlar soni", /\d+\s*ta kontent tasdiq kutyapti/.test(need), need);
ok("Bosh: profil tanlovi", (await page.locator("[data-testid=st-profile]").count()) === 1);
ok("Bosh: shu hafta", (await page.locator("[data-testid=st-week]").count()) === 1);
await page.click(`[data-testid=st-profile] a:has-text("${gl.name}")`); await page.waitForURL(/brand=greenleaf/);
ok("profil tanlash URL ga yoziladi", page.url().includes("brand=greenleaf"));

// ---------- G'oyalar: hook tanlash, ishlab chiqarish ----------
await page.goto(B + "/studio/goyalar?brand=sevara-shuhratbekovna&f=hook");
const card = page.locator("[data-testid=st-idea]", { hasText: "Studio sinov g'oyasi" });
ok("g'oya kartasi (hook tanlang)", (await card.count()) === 1);
await card.click(); await page.waitForSelector("[data-testid=st-idea-sheet]");
ok("5 ta hook varianti", (await page.locator("[data-testid=st-hook]").count()) === 5);
ok("hook tanlanmaguncha Yaratish o'chiq", await page.locator("[data-testid=st-produce]").isDisabled());
await page.click("[data-testid=st-hook][data-k=C]");
const hk = await until(() => db.prepare("select hookKey from CfIdea where id=?").get(idea).hookKey === "C");
ok("hook C saqlandi", hk);
await page.waitForFunction(() => !document.querySelector("[data-testid=st-produce]")?.disabled, null, { timeout: 15000 }).catch(() => {});
await page.click("[data-testid=st-produce]");
const prod = await until(() => db.prepare("select status from CfIdea where id=?").get(idea).status !== "bank", 30000);
ok("Yaratish: g'oya ishlab chiqarishga o'tdi", prod, db.prepare("select status from CfIdea where id=?").get(idea).status);
// qo'shish
await page.goto(B + "/studio/goyalar?brand=sevara-shuhratbekovna&add=1");
await page.fill("[data-testid=st-add-topic]", "Studio qo'lda g'oya");
await page.click("[data-testid=st-add-save]");
ok("qo'lda g'oya qo'shildi", await until(() => db.prepare("select id from CfIdea where topic=? and brandId=?").get("Studio qo'lda g'oya", sev.id)));

// ---------- Kontent: status o'zgartirish ----------
await page.goto(B + `/studio/kontent?f=wait`);
ok("Tasdiq kutyapti filtri: A va B ko'rinadi", (await page.locator("[data-testid=st-item]", { hasText: "Studio A" }).count()) === 1 && (await page.locator("[data-testid=st-item]", { hasText: "Studio B" }).count()) === 1);
ok("filtrda qoralama yo'q", (await page.locator("[data-testid=st-item]", { hasText: "Studio C" }).count()) === 0);
await page.goto(B + `/studio/kontent?id=${iA}`);
await page.waitForSelector("[data-testid=st-item-sheet]");
await page.click("[data-testid=st-to-approved]");
ok("Tasdiqlash: A → approved", await until(() => item(iA).status === "approved"), item(iA).status);
await page.goto(B + `/studio/kontent?id=${iC}`);
await page.waitForSelector("[data-testid=st-item-sheet]");
await page.click("[data-testid=st-to-in_review]");
ok("Qoralama → tasdiqqa", await until(() => item(iC).status === "in_review"), item(iC).status);

// kontentsiz qoralama tasdiqqa yuborilmaydi — xato xabari ko'rinadi
await page.goto(B + `/studio/kontent?id=${iE}`);
await page.waitForSelector("[data-testid=st-item-sheet]");
await page.click("[data-testid=st-to-in_review]");
const te = await page.waitForSelector("[data-testid=st-toast]", { timeout: 10000 }).then((h) => h.textContent()).catch(() => "");
ok("kontentsiz qoralama rad + xabar", /Avval kontent/.test(te) && item(iE).status === "draft", te);

// ---------- Hammasini tasdiqlash (Bosh) ----------
await page.goto(B + "/studio?brand=greenleaf");
await page.click("[data-testid=st-approve-all]");
await page.click("[data-testid=st-approve-yes]");
ok("Hammasini tasdiqlash (Greenleaf): B → approved", await until(() => item(iB).status === "approved"), item(iB).status);
ok("boshqa profilga tegmadi (Sevara C hali in_review)", item(iC).status === "in_review", item(iC).status);

// ---------- Reja: kalendar va kun oynasi ----------
const m = D1.slice(0, 7);
await page.goto(B + `/studio/reja?m=${m}`);
ok("kalendar ko'rinadi", await page.locator("[data-testid=st-cal]").isVisible());
const dayCls = await page.getAttribute(`[data-day="${D1}"]`, "class");
ok("kun doirasi holat rangida (tasdiqlangan → c-ok)", /c-ok/.test(dayCls || ""), dayCls);
await page.click(`[data-day="${D1}"]`); await page.waitForSelector("[data-testid=st-day]");
ok("kun oynasi: 2 ta kontent", (await page.locator("[data-testid=st-day-item]").count()) === 2);
// vaqt
const t0 = page.locator("[data-testid=st-day-item]", { hasText: "Studio A" }).locator("[data-testid=st-time]");
await t0.fill("09:15"); await t0.blur();
ok("vaqt o'zgardi (09:15)", await until(() => item(iA).plannedTime === "09:15"), item(iA).plannedTime);
// almashtirish: A ↔ sanasiz U
await page.locator("[data-testid=st-day-item]", { hasText: "Studio A" }).locator("[data-testid=st-swap]").click();
await page.click(`[data-testid=st-pick]:has-text("#${iU} ")`);
ok("almashtirish: U shu kunga, A sanasiz", await until(() => item(iU).plannedDate === D1 && item(iA).plannedDate === null), JSON.stringify([item(iU).plannedDate, item(iA).plannedDate]));
// qo'yish: U2 → D1
await page.goto(B + `/studio/reja?m=${m}&day=${D1}`); await page.waitForSelector("[data-testid=st-day]");
await page.click("[data-testid=st-place]");
await page.click(`[data-testid=st-pick]:has-text("#${iU2} ")`);
ok("sanasiz kontent shu kunga qo'yildi", await until(() => item(iU2).plannedDate === D1), item(iU2).plannedDate);
// ko'chirish: U → D2
await page.goto(B + `/studio/reja?m=${m}&day=${D1}`); await page.waitForSelector("[data-testid=st-day]");
await page.waitForLoadState("networkidle"); await sleep(1500); // React ulanib bo'lsin (hydration), aks holda hodisa yo'qoladi
// sana tanlagich: qiymat + change hodisasi (Windows Chrome'da fill yashirin maydonda onChange chaqirmaydi)
await page.locator("[data-testid=st-day-item]", { hasText: "Studio U sanasiz" }).locator("[data-testid=st-move]").evaluate((el, v) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v);
  el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
}, D2);
ok("boshqa kunga ko'chirildi", await until(() => item(iU).plannedDate === D2), item(iU).plannedDate);

// ---------- Jamoa ----------
await page.goto(B + "/studio/jamoa");
ok("Jamoa: 5 bosqichli zanjir", (await page.locator("[data-testid=st-stage]").count()) === 5);
ok("Jamoa: agent kartalari bor", (await page.locator("[data-testid=st-agent]").count()) >= 5);

// ---------- telefon ----------
const tel = await br.newContext({ viewport: { width: 390, height: 844 }, storageState: await ctx.storageState() });
const tp = await tel.newPage(); tp.on("pageerror", (e) => jsErr.push(e.message));
let over = [];
for (const u of ["/studio", "/studio/goyalar", "/studio/kontent", `/studio/reja?m=${m}`, "/studio/jamoa", "/analitika"]) {
  await tp.goto(B + u); await tp.waitForLoadState("networkidle");
  if (await tp.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) over.push(u);
}
ok("telefon: gorizontal toshish yo'q", over.length === 0, over.join(","));
ok("telefon: Sevara pastki paneli (Bosh/G'oyalar/Reja)", await tp.locator("[data-testid=tabbar]").isVisible() && /G'oyalar/.test(await tp.locator("[data-testid=tabbar]").innerText()) && /Reja/.test(await tp.locator("[data-testid=tabbar]").innerText()));

// ---------- Eski ko'rinishga qaytish ----------
await page.goto(B + "/sozlamalar?tab=korinish");
await page.click("[data-testid=ui-studio-off]");
await page.waitForFunction(() => !document.querySelector(".shell")?.getAttribute("data-ui"), null, { timeout: 20000 }).catch(() => {});
ok("Eski ko'rinish: studiya o'chdi", !(await page.getAttribute(".shell", "data-ui")));
await page.goto(B + "/dashboard");
ok("Eski ko'rinish: dashboard ishlaydi", (await page.locator("main").count()) > 0);
ok("JS xatolari yo'q", jsErr.length === 0, jsErr.join(" | "));

await br.close();
for (const [s, n, x] of res) console.log(`${s} | ${n}${x && s === "FAIL" ? " — " + x : ""}`);
const p = res.filter((r) => r[0] === "PASS").length; console.log(`${p}/${res.length}`);
