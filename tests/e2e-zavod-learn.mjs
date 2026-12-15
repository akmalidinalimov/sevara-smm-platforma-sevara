// Modul D (v2.4): natijadan o'rganish + trener. Qo'lda kiritilgan metrikalar → statistika → qoida takliflari →
// Sevara tasdiqlaydi/tahrirlaydi/rad etadi → CfRule (profil bo'yicha) → arxiv/qaytarish; trener (soxta claude) xulosasi.
import { chromium } from "playwright";
const B = process.env.BASE_URL ?? "http://localhost:3100"; const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 200)]);
const D = (await import("better-sqlite3")).default;
const db = new D(process.env.TEST_DB ?? "data/app.db");
const brand = (slug) => db.prepare("select * from Brand where slug=?").get(slug);
const sev = brand("sevara-shuhratbekovna"), gl = brand("greenleaf");
const now = () => new Date().toISOString();

// ── ma'lumot: Sevara uchun 5 ta zavod kontenti (4 tasi metrikali, 1 tasini UI orqali kiritamiz), Greenleaf — 1 ta ──
const mk = (b, title, format, hook, length, m) => {
  const idea = db.prepare("insert into CfIdea (brandId, topic, format, length, funnel, hookKey, status, updatedAt) values (?,?,?,?,?,?, 'done', ?)").run(b.id, title, format, length, "trust", hook, now()).lastInsertRowid;
  const item = db.prepare("insert into ContentItem (brandId, format, title, ideaText, status, purpose, publishedAt, updatedAt) values (?,?,?,?, 'published', 'engagement', ?, ?)").run(b.id, format, title, `[zavod:g${idea}] ${title}`, now(), now()).lastInsertRowid;
  db.prepare("update CfIdea set itemId=? where id=?").run(item, idea);
  if (m) db.prepare("insert into ContentMetric (itemId, views, reach, likes, saves, shares, updatedAt) values (?,?,?,?,?,?,?)").run(item, m.views, m.views, m.likes ?? 0, m.saves ?? 0, m.shares ?? 0, now());
  return Number(item);
};
const ids = {
  c1: mk(sev, "D-sinov Karusel 1", "carousel", "B", null, { views: 4000, saves: 120, shares: 20 }),
  c2: mk(sev, "D-sinov Karusel 2", "carousel", "B", null, { views: 3500, saves: 90, shares: 10 }),
  r1: mk(sev, "D-sinov Reels 1", "reels", "D", "long", { views: 900 }),
  r2: mk(sev, "D-sinov Reels 2", "reels", "D", "long", null), // UI orqali
  r3: mk(sev, "D-sinov Reels 3", "reels", "D", "long", { views: 600 }),
  g1: mk(gl, "D-sinov Greenleaf", "post", "A", null, { views: 700 }),
};

const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const page = await (await br.newContext({ viewport: { width: 1360, height: 900 } })).newPage();
const jsErr = []; page.on("pageerror", (e) => jsErr.push(e.message));
await page.goto(B + "/login"); await page.fill("input[name=login]", "sevara"); await page.fill("input[name=password]", process.env.TEST_PW);
await page.click("button[type=submit], button:has-text('Kirish')"); await page.waitForURL((u) => !u.pathname.startsWith("/login"));

// 1. Tablar
await page.goto(B + "/zavod?brand=sevara-shuhratbekovna&tab=natija");
ok("Natija va Trener tablari", (await page.locator("[data-testid=zavod-tabs] a", { hasText: "Natija" }).count()) === 1 && (await page.locator("[data-testid=zavod-tabs] a", { hasText: "Trener" }).count()) === 1);
ok("Natija tabi ochildi", await page.locator("[data-testid=learn-natija]").isVisible());
const n0 = (await page.textContent("[data-testid=learn-n]")).trim(); ok("4 ta natija sanaldi", n0 === "4", n0);
ok("natijasi yo'q kontent ro'yxatda", (await page.locator("[data-testid=learn-missing]").textContent()).includes("Reels 2"));
ok("Greenleaf kontenti Sevarada ko'rinmaydi", !(await page.locator("[data-testid=learn-natija]").textContent()).includes("Greenleaf"));

// 2. Metrikani mavjud kontent sahifasida qo'lda kiritish → sahifa qayta hisoblaydi
await page.goto(B + `/kontent/${ids.r2}`);
await page.fill("#m-views", "500"); await page.fill("#m-reach", "480");
await page.click("[data-testid=metrics] button:has-text('Saqlash')");
await page.waitForFunction(() => document.querySelector("[data-testid=metrics] [role=status]")?.textContent?.includes("saqlandi"));
await page.goto(B + "/zavod?brand=sevara-shuhratbekovna&tab=natija");
const n1 = (await page.textContent("[data-testid=learn-n]")).trim(); ok("yangi metrika avtomatik hisobga olindi", n1 === "5", n1);
ok("o'lchamlar jadvali", (await page.locator("[data-testid=learn-dims]").textContent()).includes("Karusel"));
ok("eng yaxshi — karusel", (await page.locator("[data-testid=learn-top]").textContent()).includes("Karusel 1"));
ok("sust ro'yxati", (await page.locator("[data-testid=learn-bottom]").textContent()).includes("Reels"));
const st = JSON.parse(db.prepare("select learnJson from CfSetting where brandId=?").get(sev.id).learnJson);
ok("learnJson saqlandi", st.stats?.n === 5 && !!st.metricsSig, JSON.stringify(st).slice(0, 150));
ok("takliflar chiqdi", (await page.locator("[data-testid=learn-proposal]").count()) >= 2, await page.locator("[data-testid=learn-proposal]").count());

// 3. Taklifni tahrirlab tasdiqlash
const nProps = await page.locator("[data-testid=learn-proposal]").count();
const first = page.locator("[data-testid=learn-proposal]").first();
await first.locator("[data-testid=proposal-edit]").click();
await first.locator("[data-testid=proposal-text]").fill("Karusellar bu profilda kuchli — haftasiga kamida 3 ta karusel g'oyasi bering (sinov)");
await first.locator("[data-testid=proposal-approve]").click();
await page.waitForFunction((n) => document.querySelectorAll("[data-testid=learn-proposal]").length === n - 1, nProps);
let rule = db.prepare("select * from CfRule where text like '%(sinov)'").get();
ok("tahrirlangan qoida bazaga yozildi", !!rule && rule.archived === 0);
ok("qoida Sevara profiliga bog'langan", rule?.source.startsWith(`@${sev.id}|natija|`));
ok("qoida agenti — g'oya beruvchi yoki tanqidchi", ["cf-ideagen", "cf-critic"].includes(rule?.agent));

// 4. Rad etish — qayta chiqmaydi
const dismissKey = JSON.parse(db.prepare("select learnJson from CfSetting where brandId=?").get(sev.id).learnJson).proposals[0]?.key;
await page.locator("[data-testid=learn-proposal]").first().locator("[data-testid=proposal-dismiss]").click();
await page.waitForFunction((n) => document.querySelectorAll("[data-testid=learn-proposal]").length === n - 2, nProps);
await page.click("[data-testid=learn-recompute]"); await page.waitForSelector("[data-testid=learn-msg]");
const st2 = JSON.parse(db.prepare("select learnJson from CfSetting where brandId=?").get(sev.id).learnJson);
ok("rad etilgan taklif qayta chiqmadi", st2.dismissed.includes(dismissKey) && !st2.proposals.some((p) => p.key === dismissKey));
ok("tasdiqlangan taklif qayta chiqmadi", !st2.proposals.some((p) => p.key === rule.source.split("|")[2]));

// 5. Trener
await page.goto(B + "/zavod?brand=sevara-shuhratbekovna&tab=trener");
ok("Trener tabi", await page.locator("[data-testid=learn-trener]").isVisible());
ok("hali xulosa yo'q", await page.locator("[data-testid=trainer-empty]").isVisible());
ok("qoida ro'yxatda", (await page.locator("[data-testid=rule-row]").count()) === 1);
await page.click("[data-testid=trainer-start]");
await page.waitForSelector("[data-testid=trainer-report]", { timeout: 60000 }).catch(() => {});
ok("trener xulosasi chiqdi", await page.locator("[data-testid=trainer-summary]").isVisible());
ok("xulosa oddiy o'zbekcha, eng yaxshisi nomi bilan", (await page.textContent("[data-testid=trainer-summary]").catch(() => "")).includes("Karusel 1"));
ok("takrorlang / qoching bloklari", (await page.locator("[data-testid=trainer-repeat] li").count()) >= 1 && (await page.locator("[data-testid=trainer-avoid] li").count()) >= 1);
ok("kontent bo'yicha baho havolalari", (await page.locator(`[data-testid=trainer-items] a[href='/kontent/${ids.c1}']`).count()) === 1);
ok("keyingi qadam", await page.locator("[data-testid=trainer-next]").isVisible());
const run = db.prepare("select * from AgentRun where purpose='cf-trainer' order by id desc").get();
ok("AgentRun cf-trainer muvaffaqiyatli", run?.status === "succeeded" && run.agent === "cf-trainer");
ok("bildirishnoma", db.prepare("select count(*) c from Notification where text like '%trener xulosasi tayyor%'").get().c >= 1);
const tp = page.locator("[data-testid=learn-proposal]");
ok("trener 2 ta qoida taklif qildi (tasdiqsiz qo'llanmaydi)", (await tp.count()) === 2 && db.prepare("select count(*) c from CfRule where text like '%(trener)'").get().c === 0);
await tp.first().locator("[data-testid=proposal-approve]").click();
await page.waitForFunction(() => document.querySelectorAll("[data-testid=rule-row]").length === 2);
ok("trener qoidasi tasdiqlandi", db.prepare("select source from CfRule where text like '%(trener)'").get()?.source.startsWith(`@${sev.id}|trener|`));

// 6. Qoidani qo'lda qo'shish, tahrirlash, o'chirish (arxiv) va qaytarish
await page.fill("[data-testid=rule-add-text]", "qisqa");
await page.click("[data-testid=rule-add-save]"); await page.waitForSelector("[data-testid=rule-add-msg]");
ok("qisqa qoida rad etildi", (await page.textContent("[data-testid=rule-add-msg]")).includes("8–300"));
await page.selectOption("[data-testid=rule-add-agent]", "cf-critic");
await page.fill("[data-testid=rule-add-text]", "Har karuselda oxirgi slayd Direct'ga chaqiruv bo'lsin (ega)");
await page.click("[data-testid=rule-add-save]");
await page.waitForFunction(() => document.querySelectorAll("[data-testid=rule-row]").length === 3);
const own = db.prepare("select * from CfRule where text like '%(ega)'").get();
ok("ega qoidasi tanqidchiga", own?.agent === "cf-critic" && own.source.startsWith(`@${sev.id}|ega|`));
const row = page.locator("[data-testid=rule-row]").first(); // eng yangisi tepada
await row.locator("[data-testid=rule-edit]").click();
await row.locator("[data-testid=rule-text]").fill("Har karuselda oxirgi slayd Direct'ga aniq chaqiruv bo'lsin (ega, tahrir)");
await row.locator("[data-testid=rule-save]").click();
await row.locator("[data-testid=rule-edit]").waitFor();
ok("qoida tahrirlandi", db.prepare("select text from CfRule where id=?").get(own.id).text.includes("tahrir"));
await page.locator("[data-testid=rule-row]", { hasText: "ega, tahrir" }).locator("[data-testid=rule-archive]").click();
await page.waitForFunction(() => document.querySelectorAll("[data-testid=rule-row]").length === 2);
ok("o'chirilgan qoida arxivda (bazadan o'chmadi)", db.prepare("select archived from CfRule where id=?").get(own.id).archived === 1);
await page.click("[data-testid=rules-archive] summary");
await page.locator("[data-testid=rule-archived]", { hasText: "ega, tahrir" }).locator("[data-testid=rule-restore]").click();
await page.waitForFunction(() => document.querySelectorAll("[data-testid=rule-row]").length === 3);
ok("qoida qaytarildi", db.prepare("select archived from CfRule where id=?").get(own.id).archived === 0);
ok("jurnalga yozildi", db.prepare("select count(*) c from AuditLog where action like 'zavod_rule_%'").get().c >= 5);

// 7. Profillar alohida: Greenleaf'da Sevara qoidalari va natijalari yo'q; trener 3 tadan kam natijada ishlamaydi
await page.goto(B + "/zavod?brand=greenleaf&tab=trener");
ok("Greenleaf qoidalari bo'sh", await page.locator("[data-testid=rules-empty]").isVisible());
await page.click("[data-testid=trainer-start]"); await page.waitForSelector("[data-testid=trainer-msg]");
ok("Greenleaf: kam natija — trener ishga tushmadi", (await page.textContent("[data-testid=trainer-msg]")).includes("kamida 3"));
await page.goto(B + "/zavod?brand=greenleaf&tab=natija");
ok("Greenleaf: 1 natija, ogohlantirish", (await page.textContent("[data-testid=learn-n]")).trim() === "1" && await page.locator("[data-testid=learn-few]").isVisible());

// 8. Telefonda, JS xatosiz
await page.setViewportSize({ width: 390, height: 844 });
for (const tab of ["natija", "trener"]) {
  await page.goto(B + `/zavod?brand=sevara-shuhratbekovna&tab=${tab}`);
  ok(`telefonda surishsiz (${tab})`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
}
ok("JS xatosiz", jsErr.length === 0, jsErr.join(" | "));
await br.close();
for (const r of res) console.log(r.join(" | "));
console.log(`${res.filter((r) => r[0] === "PASS").length}/${res.length} o'tdi`);
