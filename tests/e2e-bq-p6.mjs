// v2.7-port P6 "Jamoa": zanjir kartasi (12 bo'g'in, haqiqiy sonlar), a'zolar (tavsif, model), lenta, trener (dars → har bo'g'in,
// prompt tahriri tasdiq/rad/qaytarish, darslarni qaytarish, haftalik o'chiq), Nazoratchi (tavsiya, o'zi o'zgartirmaydi),
// yordamchi [[OCH]]/[[SOZ]] (Bosh chizig'i va to'liq ekran), Bosh "Jamoa lentasi", Tizim: kod versiyasi + zanjir xaritasi.
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
const B = process.env.BASE_URL ?? "http://localhost:3100"; const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 200)]);
const D = (await import("better-sqlite3")).default;
const db = new D(process.env.TEST_DB ?? "data/app.db");
const DD = path.resolve(process.env.DATA_DIR || "../ai-smm-data");
const OVR = path.join(DD, "agent-overrides", "cf-assistant.md");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const waitFor = async (f, ms = 60e3, step = 500) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (f()) return true; } catch { /* */ } await sleep(step); } return false; };
const sev = db.prepare("select * from Brand where slug='sevara-shuhratbekovna'").get();
const user = db.prepare("select * from User where login='sevara'").get();
const T = Date.now();

// ---------- sinov holati ----------
for (const t of ["JmEvent", "JmEdit"]) db.prepare(`delete from ${t}`).run();
db.prepare("delete from AppMeta where key like 'jamoa_%'").run();
db.prepare("delete from CfRule where source like 'jamoa|%'").run();
db.prepare("delete from CfMessage where brandId=?").run(sev.id);
db.prepare("delete from ContentItem where title like 'P6 dars sinovi%'").run();
fs.rmSync(path.join(DD, "agent-overrides"), { recursive: true, force: true });
db.prepare("insert or replace into CfSetting (brandId, enabled, autopilot, bankTarget, lastJson, learnJson, updatedAt) values (?, 1, 1, 40, '{}', '{}', ?)").run(sev.id, T);
db.prepare("update UserPrefs set mode='light' where userId=?").run(user.id);
const addIdea = (topic) => db.prepare("insert into CfIdea (brandId, topic, format, length, hooksJson, status, source, star, rubric, createdAt, updatedAt) values (?, ?, 'reels', 'short', '[]', 'bank', 'agent', 0, ?, ?, ?)").run(sev.id, topic, "foyda", T, T);
addIdea("P6 bank g'oyasi 1"); addIdea("P6 bank g'oyasi 2"); addIdea("P6 bank g'oyasi 3");
const bankN = db.prepare("select count(*) n from CfIdea where brandId=? and status='bank'").get(sev.id).n;
// qotib qolgan ish (45 daqiqa) — Nazoratchi uchun
const iso = (ms) => new Date(ms).toISOString();
const stuck = Number(db.prepare("insert into AgentRun (purpose, paramsJson, brandId, agent, model, status, startedAt, createdAt) values ('cf-analyst', '{}', ?, 'cf-analyst', 'sonnet', 'running', ?, ?)").run(sev.id, iso(T - 45 * 60e3), iso(T - 45 * 60e3)).lastInsertRowid);
// ketma-ket 3 xato (cf-ideagen) — "ishlamayapti" + Opus tavsiyasi (faqat Admin)
for (let i = 3; i >= 1; i--) db.prepare("insert into AgentRun (purpose, paramsJson, brandId, agent, model, status, errorMessage, startedAt, finishedAt, createdAt) values ('cf-ideagen', '{}', ?, 'cf-ideagen', 'sonnet', 'failed', 'P6 sinov xatosi', ?, ?, ?)").run(sev.id, iso(T - i * 60e3), iso(T - i * 60e3 + 1000), iso(T - i * 60e3));
// lenta uchun voqealar (5 tadan ko'p bo'lishi uchun)
for (let i = 1; i <= 4; i++) db.prepare("insert into JmEvent (agent, event, text, brandId, createdAt) values ('nazoratchi', 'done', ?, ?, ?)").run(`P6 sinov voqeasi ${i}`, sev.id, iso(T - (10 + i) * 60e3));
const origPrompt = fs.readFileSync("agents-pack/.claude/agents/cf-assistant.md", "utf8");

const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await br.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const jsErr = []; page.on("pageerror", (e) => jsErr.push(e.message));
async function login(p, who) {
  await p.goto(B + "/login");
  if (p.url().includes("/login")) {
    await p.fill("input[name=login]", who); await p.fill("input[name=password]", process.env.TEST_PW);
    await p.click("button[type=submit], button:has-text('Kirish')"); await p.waitForURL((u) => !u.pathname.startsWith("/login"));
  }
}
await login(page, "sevara");
await page.goto(B + "/sozlamalar?tab=korinish");
if (await page.locator("[data-testid=ui-studio-on]").isEnabled().catch(() => false)) {
  await page.click("[data-testid=ui-studio-on]");
  await page.waitForFunction(() => document.querySelector(".shell")?.getAttribute("data-ui") === "studio", null, { timeout: 20000 }).catch(() => {});
}
const J = `/studio/jamoa?brand=${sev.slug}`;
const msg = async () => { await page.waitForSelector("[data-testid=jm-msg]", { timeout: 30e3 }).catch(() => {}); return (await page.locator("[data-testid=jm-msg]").first().textContent().catch(() => "")) ?? ""; };

// ---------- 1. Jamoa: zanjir, a'zolar, lenta, orqaga ----------
await page.goto(B + J); await page.waitForLoadState("networkidle");
ok("yon panel saqlangan", await page.locator("aside.side").isVisible());
ok("orqaga: Bosh havolasi", ((await page.getAttribute("[data-testid=jm-back]", "href")) ?? "").startsWith("/studio"));
const links = await page.$$eval("[data-testid=jm-link]", (e) => e.map((x) => x.dataset.link));
ok("zanjir: 12 bo'g'in, manba tartibida", links.join(",") === "trener,uslubchi,tahlilchi,goya,ssenarist,tanqidchi,sevara,prodyuser,karusel,joylash,profil,nazoratchi", links.join(","));
const goya = await page.locator("[data-testid=jm-link][data-link=goya]").innerText();
ok("zanjir: bank soni haqiqiy (bazadan)", goya.includes(`bank ${bankN}/40`), goya);
ok("zanjir: bank < 80% → ogohlantirish", (await page.getAttribute("[data-testid=jm-link][data-link=goya]", "data-ok")) === (bankN >= 32 ? "1" : "0"));
ok("zanjir: trener hali dars bermagan → ogohlantirish", (await page.getAttribute("[data-testid=jm-link][data-link=trener]", "data-ok")) === "0");
ok("zanjir: Sizning tasdig'ingiz bo'g'ini", /Sizning tasdig|kutyapti/.test(await page.locator("[data-testid=jm-link][data-link=sevara]").innerText()));
ok("eski oqim kartalari saqlangan (5 bosqich)", (await page.locator("[data-testid=st-flow] .st-stage").count()) === 5);
ok("agent kartasida model darajasi", (await page.locator("[data-testid=jm-tier]").count()) >= 3);
const mem = await page.$$eval("[data-testid=jm-member]", (e) => e.map((x) => x.dataset.member));
ok("jamoa a'zolari: trener, tanqidchi, profil, nazoratchi, yordamchi", ["trener", "tanqidchi", "profil", "nazoratchi", "yordamchi"].every((m) => mem.includes(m)), mem.join(","));
await page.locator("[data-testid=jm-member][data-member=tanqidchi] [data-testid=jm-member-open]").click();
const crit = await page.locator("[data-testid=jm-member][data-member=tanqidchi]").innerText();
ok("tanqidchi: tavsif + batafsil + modellar", (await page.locator("[data-testid=jm-member][data-member=tanqidchi] [data-testid=jm-more]").count()) === 1 && /Opus|Sonnet|Haiku/.test(crit), crit.slice(0, 160));
ok("kf-gate — Opus (manba xaritasi)", /kf-gate[\s\S]{0,80}Opus|Opus[\s\S]{0,80}kf-gate/.test(crit), crit.slice(0, 300));
ok("lenta: 3 xato ko'rinadi", (await page.locator("[data-testid=jm-feed] [data-testid=jm-fe][data-event=error]").count()) >= 1);
const feed5 = await page.locator("[data-testid=jm-feed] [data-testid=jm-fe]").count();
ok("lenta: 5 ta, «Hammasi» bilan ko'proq", feed5 === 5 && (await page.locator("[data-testid=jm-feed-all]").count()) === 1, feed5);
await page.click("[data-testid=jm-feed-all]");
ok("lenta: Hammasi → ko'proq qator", (await page.locator("[data-testid=jm-feed] [data-testid=jm-fe]").count()) > 5);

// ---------- 2. Trener ----------
ok("haftalik trener standart o'chiq", !(await page.isChecked("[data-testid=jm-weekly]")));
await page.click("[data-testid=jm-weekly]"); await msg();
await waitFor(() => db.prepare("select value from AppMeta where key='jamoa_trainer_weekly'").get()?.value === "1", 10e3);
ok("haftalik yoqildi (bazada)", db.prepare("select value from AppMeta where key='jamoa_trainer_weekly'").get()?.value === "1");
await page.click("[data-testid=jm-weekly]");
await waitFor(() => db.prepare("select value from AppMeta where key='jamoa_trainer_weekly'").get()?.value === "0", 10e3);
ok("haftalik qayta o'chirildi", db.prepare("select value from AppMeta where key='jamoa_trainer_weekly'").get()?.value === "0");
ok("FACTORY_SCHEDULER=0 haqida ogohlantirish", /FACTORY_SCHEDULER=0/.test(await page.locator("[data-testid=jm-trainer]").innerText()));

await page.fill("[data-testid=jm-note]", "Instagram yangi Edits funksiyasi");
await page.click("[data-testid=jm-train]");
const tm = await msg();
ok("Hozir o'qitish → ishga tushdi", !/xato|kerak/i.test(tm) || /ishga tushdi|o'qit/i.test(tm), tm);
await waitFor(() => db.prepare("select status from AgentRun where purpose='cf-jamoa-trener' order by id desc").get()?.status === "succeeded", 90e3);
const tr = db.prepare("select * from AgentRun where purpose='cf-jamoa-trener' order by id desc").get();
ok("trener ishi muvaffaqiyatli (cf-trainer, stub)", tr?.status === "succeeded" && tr.agent === "cf-trainer", tr?.status + " " + (tr?.errorMessage ?? ""));
const trOut = JSON.parse(tr?.outputJson ?? "{}");
ok("trenerga hamma agent va prompt'lar berildi (3 bo'g'inga dars, prompt tahriri)", /3 ta agentga dars/.test(trOut.summary ?? "") && (trOut.skill_edits ?? []).some((e) => e.agent === "cf-assistant"), trOut.summary);
const rules = db.prepare("select * from CfRule where source like ? and archived=0").all(`jamoa|trener|${tr.id}:%`);
ok("darslar CfRule ga yozildi (3 ta, noma'lum agent tashlandi)", rules.length === 3 && rules.every((r) => ["cf-ideagen", "reels-writer", "cf-critic"].includes(r.agent)), rules.map((r) => r.agent).join(","));
ok("dars hamma brendga (global, @ yo'q)", rules.every((r) => !r.source.startsWith("@")));
await page.goto(B + J); await page.waitForLoadState("networkidle");
ok("UI: oxirgi o'qitish, 3 dars", (await page.locator("[data-testid=jm-lesson]").count()) === 3 && /yangilik/.test(await page.locator("[data-testid=jm-trainer-last]").innerText()));
ok("zanjir: trener endi yashil", (await page.getAttribute("[data-testid=jm-link][data-link=trener]", "data-ok")) === "1");
ok("lenta: trener voqeasi", /trener|o'qitildi/i.test(await page.locator("[data-testid=jm-feed]").innerText()));
const ed = db.prepare("select * from JmEdit where runId=?").all(tr.id);
ok("prompt tahriri taklifi (tasdiq kutyapti)", ed.length === 1 && ed[0].agent === "cf-assistant" && ed[0].status === "proposed", JSON.stringify(ed.map((e) => e.status)));
ok("UI: tahrir farqi (+/−) va izoh", (await page.locator("[data-testid=jm-edit][data-status=proposed]").count()) === 1 && /P6 trener/.test(await page.locator("[data-testid=jm-edit][data-status=proposed] .jm-diff").innerText()));
ok("tasdiqsiz — prompt o'zgarmagan", !fs.existsSync(OVR));

// dars zanjir bo'g'iniga yetadi: yangi Reels (reels-writer) konvertida trainer_rules
await page.goto(B + `/yarat?full=1&brand=${sev.slug}`);
await page.locator("button.chip", { hasText: "Reels" }).click().catch(() => {});
await page.fill("textarea[name=topic], input[name=topic]", "P6 dars sinovi: uyda ishlaydigan ona");
await page.click("button:has-text('Yaratish')");
await waitFor(() => db.prepare("select id from ContentItem where title like 'P6 dars sinovi%'").get(), 20e3);
const it = db.prepare("select * from ContentItem where title like 'P6 dars sinovi%' order by id desc").get();
await waitFor(() => db.prepare("select count(*) n from AgentRun where itemId=? and agent='reels-writer' and status in ('succeeded','failed')").get(it?.id ?? 0).n > 0, 120e3);
const mark = path.join(DD, "runs", `item-${it?.id}`, "p6-trainer-rules.json");
const got = fs.existsSync(mark) ? fs.readFileSync(mark, "utf8") : "";
ok("trener darsi zanjirdagi reels-writer'ga yetdi (trainer_rules)", /P6 sinov darsi/.test(got) && /reels-writer/.test(got), got.slice(0, 120) || "fayl yo'q");

// tasdiqlash → ustqatlama, keyingi ishda yangi prompt
await page.goto(B + J); await page.waitForLoadState("networkidle");
await page.click("[data-testid=jm-edit][data-status=proposed] [data-testid=jm-edit-ok]"); await msg();
await waitFor(() => db.prepare("select status from JmEdit where id=?").get(ed[0].id).status === "applied", 10e3);
const ov = fs.existsSync(OVR) ? fs.readFileSync(OVR, "utf8") : "";
ok("tasdiq → prompt yangilandi (ustqatlama)", db.prepare("select status from JmEdit where id=?").get(ed[0].id).status === "applied" && ov.includes("(P6 trener: tugma nomini aniq ayting.)"));
ok("repo fayli o'zgarmagan", fs.readFileSync("agents-pack/.claude/agents/cf-assistant.md", "utf8") === origPrompt);
ok("arxivda oldingi versiya saqlangan", db.prepare("select before from JmEdit where id=?").get(ed[0].id).before === origPrompt);

// ---------- 3. Yordamchi: OCH/SOZ (to'liq ekran) ----------
const replies = () => page.locator("[data-testid=ya-reply]");
async function say(text) {
  const n = await replies().count();
  await page.fill("[data-testid=ya-input]", text); await page.click("[data-testid=ya-send]");
  await page.waitForFunction((k) => document.querySelectorAll("[data-testid=ya-reply]").length > k || !!document.querySelector("[data-testid=ya-err]"), n, { timeout: 60000 }).catch(() => {});
  return (await replies().count()) > n ? (await replies().last().textContent()) ?? "" : "";
}
await page.goto(B + `/zavod?brand=${sev.slug}&tab=yordamchi`); await page.waitForLoadState("networkidle");
let t = await say("p6: reja oynasini och");
ok("yordamchi prompt'ida platforma xaritasi", t.startsWith("Xarita bor."), t.slice(0, 80));
ok("OCH → ekranni ochish tugmasi (/studio/reja)", (await replies().last().locator("a[data-testid=ya-open][href='/studio/reja']").count()) === 1);
ok("OCH: tashqi havola tashlandi, belgi matnda yo'q", (await replies().last().locator("a[href^='http']").count()) === 0 && !/\[\[/.test(t), t);
const asr = db.prepare("select * from AgentRun where agent='cf-assistant' order by id desc").get();
const adir = path.join(DD, "runs", `zavod-${asr.purpose}-${sev.id}-${asr.id}`, ".claude", "agents", "cf-assistant.md");
ok("tasdiqlangan prompt keyingi ishda ishlatildi", fs.existsSync(adir) && fs.readFileSync(adir, "utf8").includes("P6 trener"), adir);
t = await say("p6: yomon havolalar");
ok("OCH: //evil va noma'lum yo'l rad", (await replies().last().locator("[data-testid=ya-open]").count()) === 0, t);
t = await say("p6: tun rejimini yoq");
const setRows = replies().last().locator("[data-testid=ya-action][data-kind=setting]");
ok("SOZ → tasdiq kartasi (faqat oq ro'yxat: hack/giant tashlandi)", (await setRows.count()) === 1 && /Kun\/Tun|Tun/.test(await setRows.innerText()), await setRows.count());
ok("tasdiqsiz o'zgarmagan", db.prepare("select mode from UserPrefs where userId=?").get(user.id).mode === "light");
await replies().last().locator("[data-testid=ya-do]").click();
await waitFor(() => db.prepare("select mode from UserPrefs where userId=?").get(user.id).mode === "dark", 15e3);
ok("Bajarish → Tun rejimi (bazada va sahifada)", db.prepare("select mode from UserPrefs where userId=?").get(user.id).mode === "dark" && (await page.getAttribute("html", "data-mode")) === "dark");
await page.waitForFunction(() => [...document.querySelectorAll("[data-testid=ya-status]")].some((e) => /bajarildi/i.test(e.textContent)), null, { timeout: 10e3 }).catch(() => {});
ok("holat: bajarildi, qayta bosib bo'lmaydi", (await replies().last().locator("[data-testid=ya-do]").count()) === 0);

// ---------- 4. Bosh: yordamchi chizig'i, fab yashirin, Jamoa lentasi ----------
await page.goto(B + `/studio?brand=${sev.slug}`); await page.waitForLoadState("networkidle");
ok("Bosh: chiziq bor, suzuvchi tugma yashirin", (await page.locator("[data-testid=st-assist]").count()) === 1 && !(await page.locator("[data-testid=assistant-fab]").first().isVisible().catch(() => false)));
ok("Bosh: Jamoa lentasi vidjeti (5 ta)", (await page.locator("[data-testid=st-jamoa-feed] [data-testid=jm-fe]").count()) === 5);
await page.click("[data-testid=st-assist-open]");
await page.waitForSelector("[data-testid=st-assist] [data-testid=ya-input]");
const n0 = await page.locator("[data-testid=st-assist] [data-testid=ya-reply]").count();
await page.fill("[data-testid=st-assist] [data-testid=ya-input]", "p6: avtopilotni o'chir"); await page.click("[data-testid=st-assist] [data-testid=ya-send]");
await page.waitForFunction((k) => document.querySelectorAll("[data-testid=st-assist] [data-testid=ya-reply]").length > k, n0, { timeout: 60e3 }).catch(() => {});
const lastB = page.locator("[data-testid=st-assist] [data-testid=ya-reply]").last();
ok("Bosh chizig'ida SOZ kartasi", (await lastB.locator("[data-testid=ya-action][data-kind=setting]").count()) === 1);
await lastB.locator("[data-testid=ya-do]").click();
await waitFor(() => db.prepare("select autopilot from CfSetting where brandId=?").get(sev.id).autopilot === 0, 15e3);
ok("Bajarish → avtopilot o'chdi (bazada)", db.prepare("select autopilot from CfSetting where brandId=?").get(sev.id).autopilot === 0);
await page.goto(B + "/dashboard?full=1"); await page.waitForLoadState("networkidle");
ok("boshqa sahifada suzuvchi tugma ko'rinadi", await page.locator("[data-testid=assistant-fab]").first().isVisible().catch(() => false));

// ---------- 5. Qaytarish, rad etish, darslarni qaytarish ----------
await page.goto(B + J); await page.waitForLoadState("networkidle");
await page.locator("[data-testid=jm-archive] summary").click();
await page.click("[data-testid=jm-archive] [data-testid=jm-edit-undo]"); await msg();
await waitFor(() => db.prepare("select status from JmEdit where id=?").get(ed[0].id).status === "reverted", 10e3);
ok("Qaytarish → oldingi prompt tiklandi", db.prepare("select status from JmEdit where id=?").get(ed[0].id).status === "reverted" && !fs.existsSync(OVR));
// ikkinchi o'qitish — yangi taklif, rad etish
await page.click("[data-testid=jm-train]"); await msg();
await waitFor(() => db.prepare("select count(*) n from AgentRun where purpose='cf-jamoa-trener' and status='succeeded'").get().n >= 2, 90e3);
const tr2 = db.prepare("select * from AgentRun where purpose='cf-jamoa-trener' order by id desc").get();
await page.goto(B + J); await page.waitForLoadState("networkidle");
await page.waitForSelector("[data-testid=jm-edit][data-status=proposed]", { timeout: 15e3 }).catch(() => {});
await page.click("[data-testid=jm-edit][data-status=proposed] [data-testid=jm-edit-no]"); await msg();
await waitFor(() => db.prepare("select status from JmEdit where runId=?").get(tr2.id)?.status === "rejected", 10e3);
ok("Rad etish → prompt o'zgarmaydi", db.prepare("select status from JmEdit where runId=?").get(tr2.id)?.status === "rejected" && !fs.existsSync(OVR));
await page.goto(B + J); await page.waitForLoadState("networkidle");
await page.click("[data-testid=jm-lessons-undo]"); await msg();
await waitFor(() => db.prepare("select count(*) n from CfRule where source like ? and archived=0").get(`jamoa|trener|${tr2.id}:%`).n === 0, 10e3);
ok("Darslarni qaytarish → shu o'qitish darslari arxivda", db.prepare("select count(*) n from CfRule where source like ? and archived=0").get(`jamoa|trener|${tr2.id}:%`).n === 0 && db.prepare("select count(*) n from CfRule where source like ? and archived=0").get(`jamoa|trener|${tr.id}:%`).n === 3);
// noto'g'ri tahrir → qayta urinish (feedback) va tahrirsiz natija
await page.fill("[data-testid=jm-note]", "XATO_EDIT sinovi"); await page.click("[data-testid=jm-train]"); await msg();
await waitFor(() => db.prepare("select count(*) n from AgentRun where purpose='cf-jamoa-trener' and status in ('succeeded','failed')").get().n >= 3, 120e3);
const tr3 = db.prepare("select * from AgentRun where purpose='cf-jamoa-trener' order by id desc").get();
ok("faylda yo'q parcha → tahrir qabul qilinmaydi", tr3.status === "succeeded" && db.prepare("select count(*) n from JmEdit where runId=? and agent='cf-critic'").get(tr3.id).n === 0, tr3.status + " " + (tr3.errorMessage ?? ""));

// ---------- 6. Nazoratchi ----------
await page.goto(B + J); await page.waitForLoadState("networkidle");
const before = JSON.stringify(db.prepare("select id, status from AgentRun where id=?").get(stuck));
await page.click("[data-testid=jm-hr-check]"); await msg();
await page.goto(B + J); await page.waitForLoadState("networkidle");
const keys = await page.$$eval("[data-testid=jm-issue]", (e) => e.map((x) => x.dataset.key));
ok("Nazoratchi: qotgan ish topildi", keys.includes(`stuck:${stuck}`), keys.join(","));
ok("Nazoratchi: ketma-ket xato → ishlamayapti", keys.includes("down:cf-ideagen"), keys.join(","));
ok("Nazoratchi o'zi hech narsani o'zgartirmadi", JSON.stringify(db.prepare("select id, status from AgentRun where id=?").get(stuck)) === before);
ok("Opus tavsiyasi Sevaraga ko'rinmaydi (faqat Admin)", (await page.locator("[data-testid=jm-issue][data-key='down:cf-ideagen'] [data-testid=jm-fix][data-fix=opus]").count()) === 0 && (await page.locator("[data-testid=jm-issue][data-key='down:cf-ideagen'] [data-testid=jm-fix][data-fix=rerun]").count()) === 1);
ok("haftalik salomatlik jadvali", (await page.locator("[data-testid=jm-health] .jm-hl").count()) >= 2);
ok("lenta: Nazoratchi voqeasi", db.prepare("select count(*) n from JmEvent where agent='nazoratchi'").get().n >= 1);
await page.click(`[data-testid=jm-issue][data-key='stuck:${stuck}'] [data-testid=jm-fix][data-fix=reset]`); await msg();
await waitFor(() => db.prepare("select status from AgentRun where id=?").get(stuck).status === "failed", 10e3);
ok("tavsiya tasdiqlangach: qotgan ish to'xtatildi", db.prepare("select status from AgentRun where id=?").get(stuck).status === "failed");
ok("amal audit jurnalida", db.prepare("select count(*) n from AuditLog where action='jamoa_hr_reset'").get().n >= 1);

// ---------- 7. Admin: Opus tugmasi, Tizim — kod versiyasi + zanjir xaritasi ----------
const ctx2 = await br.newContext({ viewport: { width: 1440, height: 900 } });
const ap = await ctx2.newPage(); ap.on("pageerror", (e) => jsErr.push("admin: " + e.message));
await login(ap, "admin");
await ap.goto(B + J); await ap.waitForLoadState("networkidle");
ok("Admin: Opus tavsiyasi ko'rinadi", (await ap.locator("[data-testid=jm-issue][data-key='down:cf-ideagen'] [data-testid=jm-fix][data-fix=opus]").count()) === 1);
await ap.goto(B + "/sozlamalar?tab=tizim"); await ap.waitForLoadState("networkidle");
const rev = ((await ap.locator("[data-testid=jm-rev]").textContent().catch(() => "")) ?? "").trim();
ok("Tizim: kod versiyasi (git sha yoki paket versiyasi)", /^[0-9a-f]{7,}$|^\d+\.\d+/.test(rev), rev);
ok("Tizim: zanjir xaritasi (13 qator)", (await ap.locator("[data-testid=jm-chain-map] tbody tr").count()) === 13);

ok("JS xatosi yo'q", jsErr.length === 0, jsErr.join(" | "));
await br.close();

// ---------- tozalash ----------
db.prepare("update UserPrefs set mode='light' where userId=?").run(user.id);
db.prepare("delete from AgentRun where id=? or (agent='cf-ideagen' and errorMessage='P6 sinov xatosi')").run(stuck);
db.prepare("delete from CfIdea where topic like 'P6 bank%'").run();
db.prepare("delete from CfRule where source like 'jamoa|%'").run();
for (const t of ["JmEvent", "JmEdit"]) db.prepare(`delete from ${t}`).run();
db.prepare("delete from AppMeta where key like 'jamoa_%'").run();
if (it) db.prepare("delete from ContentItem where id=?").run(it.id);
fs.rmSync(path.join(DD, "agent-overrides"), { recursive: true, force: true });

for (const [s, n, x] of res) console.log(`${s} | ${n}${x && s === "FAIL" ? " | " + x : ""}`);
console.log(`\n${res.filter((r) => r[0] === "PASS").length}/${res.length} o'tdi`);
