// v2.7-port P5 — Analitika → Kuzatuv: o'z natijalar KPI (ContentMetric), kuzatuv akkauntlari (qo'shish, handle, takror, qo'lda, video, matn/JSON,
// skrinshot → rival-scan stub, rad etilgan fayl), Tahlilchi sozlamasi bilan bitta ro'yxat, akkaunt tahlili, Hisobot oynasi (bo'sh/yangilash/bo'limlar),
// cf-analyst va G'oya manbasiga uzatish, Bosh vidjeti «Kuzatuv», o'chirish, telefon ko'rinishi, RU tarjima.
import { chromium } from "playwright";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
const B = process.env.BASE_URL ?? "http://localhost:3100"; const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 220)]);
const D = (await import("better-sqlite3")).default;
const db = new D(process.env.TEST_DB ?? "data/app.db");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 30000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = f(); if (v) return v; await sleep(400); } return f(); };
const sev = db.prepare("select * from Brand where slug='sevara-shuhratbekovna'").get();
const cfg = () => { const r = db.prepare(`select json from CfInsight where brandId=? and json like '{"kind":"config"%' order by id desc limit 1`).get(sev.id); return r ? JSON.parse(r.json) : { competitors: [] }; };
const acc = (h) => db.prepare("select * from KzAccount where brandId=? and handle=?").get(sev.id, h);
const lastRun = (p) => db.prepare("select * from AgentRun where brandId=? and purpose=? order by id desc limit 1").get(sev.id, p);

// ---------- sinov ma'lumotlari ----------
db.prepare("delete from KzAccount").run(); db.prepare("delete from KzReport").run();
db.prepare("delete from ContentItem where ideaText like '[kz-test]%'").run();
const now = new Date(); const iso = now.toISOString(); const month = new Date(now.getTime() + 5 * 3600e3).toISOString().slice(0, 7);
const insC = db.prepare("insert into ContentItem(brandId,format,title,ideaText,hook,source,status,chainState,plannedTime,placement,planItem,pillar,publishedAt,createdAt,updatedAt) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
const insM = db.prepare("insert into ContentMetric(itemId,reach,views,likes,comments,saves,shares,profileVisits,follows,dms,updatedAt) values(?,?,?,?,?,?,?,0,0,0,?)");
const pubAt = new Date(Date.now() - 3600e3).toISOString(); // shu oy ichida (bir soat oldin)
const mkPub = (t, f, time, m) => { const id = Number(insC.run(sev.id, f, t, "[kz-test]", "", "agency", "published", "done", time, "organic", 0, "", pubAt, iso, iso).lastInsertRowid); if (m) insM.run(id, ...m, iso); return id; };

const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await br.newContext({ viewport: { width: 1360, height: 900 } });
const page = await ctx.newPage();
const jsErr = []; page.on("pageerror", (e) => jsErr.push(e.message));
await page.goto(B + "/login");
if (page.url().includes("/login")) {
  await page.fill("input[name=login]", "sevara"); await page.fill("input[name=password]", process.env.TEST_PW);
  await page.click("button[type=submit], button:has-text('Kirish')"); await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}
const K = `${B}/analitika?tab=kuzatuv&brand=${sev.slug}&month=${month}`;
const msg = () => page.locator("[data-testid=kz-msg]").innerText().catch(() => "");
const waitMsg = async (re) => { for (let i = 0; i < 40; i++) { const m = await msg(); if (re.test(m)) return m; await sleep(250); } return msg(); };
const card = (h) => page.locator(`[data-testid=kz-card][data-handle="${h}"]`);
const openAcc = async (h) => { await card(h).click(); await page.locator("[data-testid=kz-acc][open]").waitFor({ timeout: 10000 }); };
const closeDlg = async () => { await page.keyboard.press("Escape"); await sleep(250); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "kz-"));
const png = path.join(tmp, "profil.png");
fs.writeFileSync(png, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"));
const fake = path.join(tmp, "soxta.png"); fs.writeFileSync(fake, "bu rasm emas");

try {
  // ---------- tab, brendsiz holat ----------
  await page.goto(`${B}/analitika?tab=kuzatuv`);
  ok("Analitika: «Kuzatuv» yorlig'i", (await page.locator("[data-testid=tab-kuzatuv].on").count()) === 1);
  ok("brend tanlanmagan — halol izoh", (await page.locator("[data-testid=kz-nobrand]").count()) === 1);
  await page.goto(K);
  ok("eski yorliqlar joyida (natijalar, moliya, maqsadlar)", (await page.locator(".tabs a").count()) === 4);

  // ---------- o'z natijalar: bo'sh ----------
  ok("o'z natijalar: natija yo'q — bo'sh holat", (await page.locator("[data-testid=kz-own-empty]").count()) === 1 && (await page.locator(".kz-kpi").count()) === 0);
  ok("kuzatuv: akkaunt yo'q — bo'sh holat", (await page.locator("[data-testid=kz-empty]").count()) === 1 && (await page.locator("[data-testid=kz-card]").count()) === 0);
  await page.click("[data-testid=kz-report-open]");
  await page.locator("[data-testid=kz-rep][open]").waitFor();
  ok("hisobot: ma'lumot yo'q — halol matn, tugma o'chiq", (await page.locator("[data-testid=kz-rep-empty]").innerText()).includes("Hali ma'lumot yo'q") && await page.locator("[data-testid=kz-rep-refresh]").isDisabled());
  ok("hisobot: soxta raqam yo'q (0/0, —)", /0\/0/.test(await page.locator("[data-testid=kz-rep-stats]").innerText()) && (await page.locator("[data-testid=kz-rep-top]").count()) === 0);
  await closeDlg();
  ok("Esc oynani yopadi", (await page.locator("[data-testid=kz-rep][open]").count()) === 0);

  // ---------- o'z natijalar: KPI ----------
  mkPub("KZ reel 1", "reels", "19:00", [1000, 2000, 50, 0, 50, 0]);
  mkPub("KZ reel 2", "reels", "19:30", [3000, 6000, 100, 0, 50, 0]);
  mkPub("KZ karusel", "carousel", "12:30", [500, 1000, 40, 0, 10, 0]);
  mkPub("KZ natijasiz", "post", "10:00", null);
  await page.goto(K);
  const kpi = (k) => page.locator(`.kz-kpi[data-k=${k}] b`).innerText();
  ok("KPI: qamrov 4 500", (await kpi("reach")) === "4 500", await kpi("reach"));
  ok("KPI: ko'rish 9 000", (await kpi("views")) === "9 000", await kpi("views"));
  ok("KPI: o'rtacha ER 8.3%", (await kpi("er")) === "8.3%", await kpi("er"));
  ok("KPI: saqlash 110", (await kpi("saves")) === "110");
  ok("KPI: eng yaxshi format — Karusel (ER 10%)", /Karusel/.test(await kpi("format")) && /ER 10%/.test(await page.locator(".kz-kpi[data-k=format]").innerText()), await page.locator(".kz-kpi[data-k=format]").innerText());
  ok("KPI: eng yaxshi vaqt 19:00–20:00", (await kpi("time")) === "19:00–20:00", await kpi("time"));
  ok("KPI: joylangan 4, natija 3", /joylangan 4 ta, natija kiritilgan 3 ta/.test(await page.locator("[data-testid=kz-own]").innerText()));
  ok("KPI kuzatuvdan tepada", await page.evaluate(() => { const a = document.querySelector("[data-testid=kz-own]"), b = document.querySelector("#kz-rv-h"); return !!a && !!b && !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING); }));

  // ---------- qo'shish ----------
  await page.click("[data-testid=kz-add-open]");
  await page.fill("[data-testid=kz-add-handle]", "bahor kafe yo'q");
  await page.click("[data-testid=kz-add-save]");
  ok("noto'g'ri nom — xato", /akkaunt nomini yozing/.test(await waitMsg(/akkaunt/)), await msg());
  await page.fill("[data-testid=kz-add-handle]", "https://www.instagram.com/Raqib.UZ/?igsh=x1");
  await page.fill("[data-testid=kz-add-note]", "eng yaqin raqobatchi");
  await page.click("[data-testid=kz-add-save]");
  await page.locator("[data-testid=kz-acc][open]").waitFor({ timeout: 15000 });
  ok("havoladan nom: @raqib.uz, oyna ochildi", /@raqib\.uz/.test(await page.locator("#kz-acc-h").innerText()));
  ok("Tahlilchi sozlamasiga yozildi (bitta ro'yxat)", cfg().competitors.includes("raqib.uz"), JSON.stringify(cfg()));
  ok("izoh saqlandi", acc("raqib.uz")?.note === "eng yaqin raqobatchi");
  ok("ma'lumot yo'q: videolar bo'sh holat", (await page.locator("[data-testid=kz-videos-empty]").count()) === 1 && (await page.locator("[data-testid=kz-analyze]").count()) === 0);
  await closeDlg();
  ok("karta: «ma'lumot kutilmoqda»", /ma'lumot kutilmoqda/.test(await card("raqib.uz").innerText()), await card("raqib.uz").innerText());
  await page.click("[data-testid=kz-add-open]");
  await page.fill("[data-testid=kz-add-handle]", "@raqib.uz");
  await page.click("[data-testid=kz-add-save]");
  ok("takror — xato", /allaqachon ro'yxatda/.test(await waitMsg(/allaqachon/)), await msg());
  await closeDlg();

  // ---------- qo'lda ----------
  await openAcc("raqib.uz");
  await page.click("[data-testid=kz-tab-manual]");
  await page.fill("[data-testid=kz-m-followers]", "ko'p");
  await page.click("[data-testid=kz-m-save]");
  ok("qo'lda: noto'g'ri raqam — xato", /Raqam noto'g'ri/.test(await waitMsg(/Raqam/)));
  await page.fill("[data-testid=kz-m-name]", "Raqib");
  await page.fill("[data-testid=kz-m-followers]", "48.2K");
  await page.fill("[data-testid=kz-m-postsTotal]", "312");
  await page.selectOption("[data-testid=kz-m-lang]", "UZ");
  await page.click("[data-testid=kz-m-save]");
  await waitMsg(/Saqlandi/);
  await until(() => acc("raqib.uz")?.followers === 48200, 8000);
  ok("qo'lda: 48.2K → 48 200, post 312, til", acc("raqib.uz").followers === 48200 && acc("raqib.uz").postsTotal === 312 && acc("raqib.uz").lang === "UZ" && acc("raqib.uz").source === "qo'lda", JSON.stringify(acc("raqib.uz")));
  await page.locator("[data-testid=kz-acc-metrics] [data-k=followers]", { hasText: "48.2K" }).waitFor({ timeout: 8000 }).catch(() => {});
  ok("oyna: obunachi 48.2K, post 312", (await page.locator("[data-testid=kz-acc-metrics] [data-k=followers]").innerText()) === "48.2K" && (await page.locator("[data-testid=kz-acc-metrics] [data-k=posts]").innerText()) === "312");
  ok("oyna: oxirgi ma'lumot sanasi (bugun)", /^\d{2}\.\d{2}\.\d{4}$/.test(await page.locator("[data-testid=kz-acc-metrics] [data-k=date]").innerText()));
  await page.fill("[data-testid=kz-v-title]", "Qo'lda: lift qanday ishlaydi");
  await page.fill("[data-testid=kz-v-url]", "https://www.instagram.com/reel/QQ1/");
  await page.fill("[data-testid=kz-v-views]", "1,2 mln");
  await page.fill("[data-testid=kz-v-likes]", "30K");
  await page.click("[data-testid=kz-v-save]");
  await page.locator("[data-testid=kz-video]").first().waitFor({ timeout: 8000 });
  ok("video qo'lda: 1,2 mln → 1.2M", /1\.2M/.test(await page.locator("[data-testid=kz-video]").first().innerText()) && /30 000 like/.test(await page.locator("[data-testid=kz-video]").first().innerText()), await page.locator("[data-testid=kz-video]").first().innerText());
  ok("video: «Videoni ko'rish» havolasi", (await page.locator("[data-testid=kz-video] a[href='https://www.instagram.com/reel/QQ1/']").count()) === 1);
  await page.fill("[data-testid=kz-v-title]", "ko'rishsiz");
  await page.click("[data-testid=kz-v-save]");
  ok("video: ko'rish soni shart", /ko'rishlar soni kerak/.test(await waitMsg(/kerak/)));

  // ---------- matn / JSON ----------
  await page.click("[data-testid=kz-tab-paste]");
  await page.fill("[data-testid=kz-paste]", "shunchaki gap");
  await page.click("[data-testid=kz-paste-save]");
  ok("matn: raqamsiz — tushunarli xato", /Matndan raqam topilmadi/.test(await waitMsg(/topilmadi/)));
  await page.fill("[data-testid=kz-paste]", "https://www.instagram.com/reel/AAA/ 125K views 4.1K likes — 3 ta xato\nErtalabki odat 64K ko'rish");
  await page.click("[data-testid=kz-paste-save]");
  await waitMsg(/2 ta video/);
  await until(() => JSON.parse(acc("raqib.uz").postsJson).length === 3, 8000);
  ok("matn: 2 video qo'shildi (jami 3)", JSON.parse(acc("raqib.uz").postsJson).length === 3 && acc("raqib.uz").source === "matn");
  await page.locator("[data-testid=kz-video]").nth(2).waitFor({ timeout: 8000 }).catch(() => {});
  ok("videolar ko'p ko'rilgan bo'yicha tartibda", (await page.locator("[data-testid=kz-video] .n b").allInnerTexts()).join(",") === "1.2M,125K,64K", (await page.locator("[data-testid=kz-video] .n b").allInnerTexts()).join(","));
  ok("x — o'rtachaga nisbatan (3 video)", /9\.6x/.test(await page.locator("[data-testid=kz-video]").first().innerText()), await page.locator("[data-testid=kz-video]").first().innerText());
  ok("o'rtacha ko'rish = median 125K", (await page.locator("[data-testid=kz-acc-metrics] [data-k=avg]").innerText()) === "125K");
  await page.fill("[data-testid=kz-paste]", JSON.stringify({ followers: "50K", videos: [{ url: "https://www.instagram.com/reel/AAA/", title: "3 ta xato", views: "130K" }] }));
  await page.click("[data-testid=kz-paste-save]");
  await waitMsg(/obunachilar/);
  await until(() => acc("raqib.uz").followers === 50000, 8000);
  ok("JSON: obunachi yangilandi, havola takrorlanmadi", acc("raqib.uz").followers === 50000 && JSON.parse(acc("raqib.uz").postsJson).length === 3 && JSON.parse(acc("raqib.uz").postsJson).some((p) => p.views === 130000));

  // ---------- skrinshot ----------
  await page.click("[data-testid=kz-tab-shots]");
  await page.setInputFiles("[data-testid=kz-shots]", fake);
  await page.click("[data-testid=kz-shots-send]");
  ok("skrinshot: rasm bo'lmagan fayl rad etiladi", /rasm fayli emas/.test(await waitMsg(/rasm|Yuklan/)), await msg());
  await page.setInputFiles("[data-testid=kz-shots]", [png, png]);
  await page.click("[data-testid=kz-shots-send]");
  ok("skrinshot: yuklandi, Claude o'qimoqda", /2 ta skrinshot yuklandi/.test(await waitMsg(/skrinshot yuklandi/)), await msg());
  const scan = await until(() => { const r = lastRun("cf-kz-scan"); return r && ["succeeded", "failed"].includes(r.status) ? r : null; }, 40000);
  ok("rival-scan ishi muvaffaqiyatli (stub skrinshotlarni o'qidi)", scan?.status === "succeeded", scan?.errorMessage ?? scan?.status);
  ok("rival-scan: rasmlar ish papkasidagi screens/ da", (JSON.parse(scan?.outputJson ?? "{}").notes ?? "") === "2 ta skrinshot o'qildi");
  ok("skrinshotdan: nom va obunachi", acc("raqib.uz").name === "raqib.uz rasmiy" && acc("raqib.uz").followers === 48200 && acc("raqib.uz").source === "skrinshot", JSON.stringify(acc("raqib.uz")));
  ok("skrinshotdan: videolar qo'shildi (3 + 3)", JSON.parse(acc("raqib.uz").postsJson).length === 6);
  ok("vaqtinchalik skrinshot fayli o'chirildi", !fs.existsSync(path.join(process.env.DATA_DIR || "../ai-smm-data", "media", "kuzatuv", String(sev.id))) || fs.readdirSync(path.join(process.env.DATA_DIR || "../ai-smm-data", "media", "kuzatuv", String(sev.id))).length === 0);
  await page.locator("[data-testid=kz-video]", { hasText: "Skrinshotdan: 3 ta xato" }).waitFor({ timeout: 15000 }).catch(() => {});
  ok("oyna avtomatik yangilandi (skrinshot videosi ko'rinadi)", (await page.locator("[data-testid=kz-video]", { hasText: "Skrinshotdan: 3 ta xato" }).count()) === 1);

  // ---------- akkaunt tahlili ----------
  await page.click("[data-testid=kz-analyze]");
  await page.locator("[data-testid=kz-analysis]").waitFor({ timeout: 30000 }).catch(() => {});
  ok("Claude tahlili: xulosa, formatlar, biz uchun g'oyalar", /savol bilan boshlanadigan/.test(await page.locator("[data-testid=kz-analysis]").innerText().catch(() => "")) && (await page.locator("[data-testid=kz-analysis] li").count()) === 3);
  ok("tugma «Qayta tahlil» bo'ldi", /Qayta tahlil/.test(await page.locator("[data-testid=kz-analyze]").innerText()));
  await page.locator("[data-testid=kz-video]", { hasText: "Skrinshotdan: savol-javob" }).locator("button").click();
  await until(() => JSON.parse(acc("raqib.uz").postsJson).length === 5, 8000);
  ok("videoni olib tashlash", JSON.parse(acc("raqib.uz").postsJson).length === 5);
  await closeDlg();
  ok("karta: tahlil bor, 50K obunachi", /tahlil bor/.test(await card("raqib.uz").innerText()) && /48\.2K obunachi/.test(await card("raqib.uz").innerText()), await card("raqib.uz").innerText());

  // ---------- bitta ro'yxat: Tahlilchi sozlamasidan qo'shilgan akkaunt ----------
  const c0 = cfg();
  db.prepare(`update CfInsight set json=? where brandId=? and json like '{"kind":"config"%'`).run(JSON.stringify({ kind: "config", competitors: [...c0.competitors, "@Mama.Blog", "Oddiy nom"], directQuestions: c0.directQuestions ?? [] }), sev.id);
  await page.goto(K);
  ok("Tahlilchi sozlamasidagi akkaunt Kuzatuvda ko'rinadi", (await card("mama.blog").count()) === 1);
  ok("handle bo'lmagan nom kartaga chiqmaydi", (await page.locator("[data-testid=kz-card]").count()) === 2);
  await openAcc("mama.blog");
  await page.click("[data-testid=kz-tab-manual]");
  await page.fill("[data-testid=kz-m-avgViews]", "12 500");
  await page.click("[data-testid=kz-m-save]");
  await waitMsg(/Saqlandi/);
  await closeDlg();
  await until(() => acc("mama.blog")?.avgViews === 12500, 8000);
  ok("qo'lda o'rtacha ko'rish (videosiz) kartada", /12\.5K/.test(await card("mama.blog").innerText()), await card("mama.blog").innerText());

  // ---------- uzatish: cf-analyst va G'oya manbasi ----------
  const fr = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", ["tsx", "tests/p5-feed.ts", String(sev.id)], { encoding: "utf8", env: { ...process.env, DATABASE_URL: `file:./${process.env.TEST_DB ?? "data/app.db"}` }, shell: process.platform === "win32" });
  let feed = {}; try { feed = JSON.parse((fr.stdout || "").trim().split("\n").pop()); } catch { /* */ }
  ok("cf-analyst params.tracked_accounts: @raqib.uz videolari bilan", /@raqib\.uz/.test(feed.analyst ?? "") && /ko'rish/.test(feed.analyst ?? "") && /TAHLIL:/.test(feed.analyst ?? ""), (feed.analyst ?? fr.stderr ?? "").slice(0, 200));
  ok("G'oya manbasi (Raqobatchi) ham oladi, «Meniki»da yo'q", /@raqib\.uz/.test(feed.sources ?? "") && feed.mine === null, JSON.stringify(feed).slice(0, 200));

  // ---------- hisobot ----------
  await page.click("[data-testid=kz-report-open]");
  await page.locator("[data-testid=kz-rep][open]").waitFor();
  ok("hisobot: yozilmagan — tugma faol", /hali yozilmagan/.test(await page.locator("[data-testid=kz-rep-empty]").innerText()) && !(await page.locator("[data-testid=kz-rep-refresh]").isDisabled()));
  ok("hisobot: raqamlar (2/2, 5 video)", /2\/2/.test(await page.locator("[data-testid=kz-rep-stats]").innerText()) && /\n?5\n?/.test(await page.locator("[data-testid=kz-rep-stats]").innerText()), await page.locator("[data-testid=kz-rep-stats]").innerText());
  await page.click("[data-testid=kz-rep-refresh]");
  const rep = await until(() => { const r = lastRun("cf-kz-report"); return r && ["succeeded", "failed"].includes(r.status) ? r : null; }, 40000);
  ok("rival-report ishi muvaffaqiyatli", rep?.status === "succeeded", rep?.errorMessage ?? rep?.status);
  await page.locator("[data-testid=kz-rep-summary]").waitFor({ timeout: 15000 }).catch(() => {});
  ok("hisobot: umumiy xulosa (o'z natijalar bilan solishtirildi)", /Bizning natijalar bilan solishtirildi/.test(await page.locator("[data-testid=kz-rep-summary]").innerText().catch(() => "")));
  ok("hisobot: nima ishlayapti (4)", (await page.locator("[data-testid=kz-rep-working] li").count()) === 4);
  ok("hisobot: ro'yxatda yo'q akkaunt tashlab yuborildi", (await page.locator("[data-testid=kz-rep-working] button", { hasText: "begona_akkaunt" }).count()) === 0 && (await page.locator("[data-testid=kz-rep-working] button", { hasText: "@raqib.uz" }).count()) === 2);
  ok("hisobot: mavzu va formatlar", (await page.locator("[data-testid=kz-rep-tf] .kz-tags span").count()) === 8);
  ok("hisobot: eng kuchli videolar (top 5)", (await page.locator("[data-testid=kz-rep-top] .kz-v").count()) === 5 && /1\.2M/.test(await page.locator("[data-testid=kz-rep-top] .kz-v").first().innerText()));
  ok("hisobot: bizga tavsiyalar (4)", (await page.locator("[data-testid=kz-rep-recs] > div").count()) === 4);
  ok("hisobot: akkauntlar bo'yicha taqqoslash", (await page.locator("[data-testid=kz-rep-compare] button").count()) === 2 && (await page.locator("[data-testid=kz-rep-compare] .kz-meter i").first().getAttribute("style")).includes("100%"));
  await page.locator("[data-testid=kz-rep-working] button", { hasText: "@raqib.uz" }).first().click();
  await page.locator("[data-testid=kz-acc][open]").waitFor({ timeout: 5000 }).catch(() => {});
  ok("hisobotdagi @akkaunt tugmasi akkaunt oynasini ochadi", (await page.locator("[data-testid=kz-acc][open]").count()) === 1);
  await closeDlg();
  ok("sahifada «Hisobot bilan tanishish» kartasi", (await page.locator("[data-testid=kz-teaser]").count()) === 1);
  const envP = JSON.parse(db.prepare("select paramsJson from AgentRun where id=?").get(rep.id).paramsJson || "{}");
  ok("hisobot ishi navbatda faqat brend id (ma'lumot serverda)", Object.keys(envP).length === 0);

  // ---------- Bosh vidjeti ----------
  await page.goto(`${B}/studio?brand=${sev.slug}`);
  const w = page.locator("[data-testid=kz-widget]");
  ok("Bosh: «Kuzatuv» vidjeti", (await w.count()) === 1, await page.locator(".bw-grid>.bw").count());
  ok("vidjet: 2 akkaunt + asosiy xulosa", (await page.locator("[data-testid=kz-w-count]").innerText()) === "2" && /Savol bilan boshlash/.test(await page.locator("[data-testid=kz-w-insight]").innerText()));
  ok("vidjet havolasi Kuzatuvga", ((await w.getAttribute("href")) ?? "").includes("tab=kuzatuv"));

  // ---------- o'chirish ----------
  await page.goto(K);
  await openAcc("mama.blog");
  await page.click("[data-testid=kz-remove]");
  await page.click("[data-testid=kz-remove-yes]");
  await until(() => !cfg().competitors.some((c) => c.toLowerCase().includes("mama.blog")), 8000);
  ok("o'chirish: Tahlilchi sozlamasidan ham", !cfg().competitors.some((c) => /mama\.blog/i.test(c)) && cfg().competitors.includes("Oddiy nom") && cfg().competitors.includes("raqib.uz"), JSON.stringify(cfg()));
  ok("o'chirish: ma'lumot ham o'chdi", !acc("mama.blog"));
  await page.locator("[data-testid=kz-card][data-handle='mama.blog']").waitFor({ state: "detached", timeout: 8000 }).catch(() => {});
  ok("o'chirish: karta yo'qoldi", (await card("mama.blog").count()) === 0);

  // ---------- klaviatura, telefon, RU ----------
  await page.goto(K);
  await card("raqib.uz").focus(); await page.keyboard.press("Enter");
  ok("klaviatura: Enter oynani ochadi", (await page.locator("[data-testid=kz-acc][open]").count()) === 1);
  await closeDlg();
  const m = await ctx.newPage();
  await m.setViewportSize({ width: 390, height: 844 });
  await m.goto(K);
  ok("390 px: gorizontal siljish yo'q", (await m.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 1);
  await m.locator(`[data-testid=kz-card][data-handle="raqib.uz"]`).click();
  await m.locator("[data-testid=kz-acc][open]").waitFor();
  const box = await m.locator("[data-testid=kz-acc]").boundingBox();
  ok("390 px: oyna pastdan to'liq kenglikda", box && box.width >= 388 && box.x <= 1, JSON.stringify(box));
  await m.close();
  const ru = await ctx.newPage();
  await ru.goto(B + "/sozlamalar");
  db.prepare("update UserPrefs set lang='ru' where userId=(select id from User where login='sevara')").run();
  await ru.goto(K); await sleep(800);
  const t = await ru.locator("body").innerText();
  ok("RU: sarlavhalar tarjima qilingan", /Отслеживаемые аккаунты/.test(t) && /Наши результаты/.test(t), t.slice(0, 200));
  db.prepare("update UserPrefs set lang='uz'").run();
  await ru.close();
  ok("JS xato yo'q", jsErr.length === 0, jsErr.join(" | "));
} catch (e) {
  ok("sinov to'xtadi", false, e.message);
} finally {
  db.prepare("update UserPrefs set lang='uz'").run();
  db.prepare("delete from ContentItem where ideaText like '[kz-test]%'").run();
  fs.rmSync(tmp, { recursive: true, force: true });
  await br.close();
}
for (const [s, n, x] of res) console.log(`${s} | ${n}${s === "FAIL" ? " | " + x : ""}`);
console.log(`\n${res.filter((r) => r[0] === "PASS").length}/${res.length} o'tdi`);
