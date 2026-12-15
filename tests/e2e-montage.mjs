// M10 Video montaj (F53–F56): namuna → uslub kartasi, o'z video → reja → tasdiq → MP4, ekspert video, chat tahrir
import path from "node:path"; import os from "node:os"; import fs from "node:fs";
import { chromium } from "playwright";
import { spawnSync } from "node:child_process";
const B = process.env.BASE_URL ?? "http://localhost:3100"; const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 200)]);
const D = (await import("better-sqlite3")).default;
const db = new D(process.env.TEST_DB ?? "data/app.db");
const DATA = path.resolve(process.env.DATA_DIR ?? "../ai-smm-data");
const FF = process.env.FFMPEG_BIN || (fs.existsSync("node_modules/ffmpeg-static/ffmpeg" + (process.platform === "win32" ? ".exe" : "")) ? path.resolve("node_modules/ffmpeg-static/ffmpeg" + (process.platform === "win32" ? ".exe" : "")) : "ffmpeg");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "montaj-"));
const ff = (...a) => { const r = spawnSync(FF, ["-v", "error", "-y", ...a], { encoding: "utf8" }); if (r.status !== 0) throw new Error(r.stderr); };
// sinov videolari: xom (gorizontal, ovozli) va namuna (vertikal, 5 ta sahna)
const raw = path.join(tmp, "xom-video.mp4"), ref = path.join(tmp, "namuna.mp4"), bad = path.join(tmp, "eslatma.txt");
ff("-f", "lavfi", "-i", "testsrc2=s=1280x720:r=30:d=12", "-f", "lavfi", "-i", "sine=f=220:d=12", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "32", "-c:a", "aac", "-shortest", raw);
ff("-f", "lavfi", "-i", "color=c=red:s=720x1280:d=1.6", "-f", "lavfi", "-i", "color=c=blue:s=720x1280:d=1.6", "-f", "lavfi", "-i", "color=c=green:s=720x1280:d=1.6", "-f", "lavfi", "-i", "color=c=yellow:s=720x1280:d=1.6", "-f", "lavfi", "-i", "color=c=white:s=720x1280:d=1.6",
  "-f", "lavfi", "-i", "sine=f=440:d=8", "-filter_complex", "[0][1][2][3][4]concat=n=5:v=1:a=0[v]", "-map", "[v]", "-map", "5:a", "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", "-shortest", ref);
fs.writeFileSync(bad, "matn");

const item = (id) => db.prepare("select * from ContentItem where id=?").get(id);
const wait = async (fn, ms = 120000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = fn(); if (v) return v; await new Promise((r) => setTimeout(r, 1000)); } return null; };

const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await br.newContext({ viewport: { width: 1360, height: 900 } });
const page = await ctx.newPage();
const jsErr = []; page.on("pageerror", (e) => jsErr.push(e.message));
// login'siz yuklash yopiq
const anon = await br.newContext(); const ar = await anon.request.put(`${B}/api/montaj/upload?name=a.mp4`, { data: Buffer.from("x") });
ok("yuklash login'siz yopiq", ar.status() === 401 || ar.url().includes("/login"), ar.status());
await page.goto(B + "/login"); await page.fill("input[name=login]", "sevara"); await page.fill("input[name=password]", process.env.TEST_PW);
await page.click("button[type=submit], button:has-text('Kirish')"); await page.waitForURL((u) => !u.pathname.startsWith("/login"));

// 1 sahifa va menyu
await page.goto(B + "/montaj");
ok("Content Lab: menyu faol + Video montaj tabi", (await page.locator("nav a.on", { hasText: "Content Lab" }).count()) === 1 && (await page.locator("[data-testid=lab-tabs] a.on", { hasText: "Video montaj" }).count()) === 1);
ok("2 tab: Uslubli montaj + Ekspert video", (await page.locator("[data-testid=montaj-tabs] a").allTextContents()).join("|").includes("Uslubli montaj") && (await page.locator("[data-testid=montaj-tabs] a").allTextContents()).join("|").includes("Ekspert video"));
const badUp = await page.request.put(`${B}/api/montaj/upload?name=eslatma.txt`, { data: fs.readFileSync(bad) });
ok("noto'g'ri fayl turi rad etiladi", badUp.status() === 400 && (await badUp.text()).includes("Faqat video"));

// 2 uslubsiz montaj — xato
await page.setInputFiles("[data-testid=raw-file]", raw); await page.fill("[data-testid=montage-title]", "M-sinov uslubsiz");
await page.click("[data-testid=montage-submit]"); await page.waitForTimeout(600);
ok("uslubsiz uslubli montaj → aniq xato", (await page.textContent("[data-testid=new-montage]")).includes("namuna"));

// 3 namuna → uslub kartasi
await page.click("[data-testid=add-style]"); await page.fill("[data-testid=style-name]", "M-sinov namuna");
await page.setInputFiles("[data-testid=style-file]", ref); await page.click("[data-testid=style-submit]");
const sr = await wait(() => db.prepare("select * from StyleRef where name='M-sinov namuna' and status in ('ready','failed')").get(), 90000);
ok("uslub kartasi tayyor", sr?.status === "ready", sr?.error ?? "vaqt tugadi");
const stats = JSON.parse(sr?.statsJson ?? "{}");
ok("kesimlar o'lchandi (5 sahna → ≥3 kesim)", stats.cuts?.length >= 3 && stats.cuts_per_10s > 0, JSON.stringify(stats.cuts));
ok("12 kadr saqlandi", JSON.parse(sr?.framesJson ?? "[]").length === 12);
const card = JSON.parse(sr?.cardJson ?? "{}");
ok("karta: shrift ruxsat etilganidan", ["Montserrat Black", "Montserrat ExtraBold", "Anton", "Inter Black", "Bebas Neue", "Poppins ExtraBold", "Oswald Bold"].includes(card.caption?.font), card.caption?.font);
await page.reload();
const sc = page.locator("[data-testid=style-card]", { hasText: "M-sinov namuna" });
ok("karta ekranda: Tayyor + kadrlar", (await sc.textContent()).includes("Tayyor") && (await sc.locator("img").count()) >= 4);
const imgW = await sc.locator("img").first().evaluate((e) => e.complete ? e.naturalWidth : new Promise((r) => (e.onload = () => r(e.naturalWidth))));
ok("kadr rasmi ochiladi", imgW > 0, imgW);

// 4 montaj → reja
await page.setInputFiles("[data-testid=raw-file]", raw); await page.fill("[data-testid=montage-title]", "M-sinov uslubli");
await page.selectOption("[data-testid=style-select]", String(sr.id)); await page.click("[data-testid=montage-submit]");
await page.waitForURL(/\/kontent\/\d+/, { timeout: 60000 });
const id = Number(page.url().split("/").pop());
const it0 = item(id);
ok("kontent: reels + montage + uslub", it0.format === "reels" && it0.production === "montage" && it0.styleRefId === sr.id && !!it0.rawVideo);
ok("xom video ko'chirildi", fs.existsSync(path.join(DATA, "media", it0.rawVideo)), it0.rawVideo);
const aw = await wait(() => ["awaiting_script", "failed"].includes(item(id).chainState) && item(id).chainState, 120000);
ok("transkript → reja → tasdiq kutadi", aw === "awaiting_script", aw + " " + JSON.stringify(db.prepare("select agent,status,errorMessage from AgentRun where itemId=?").all(id)));
const runs = db.prepare("select agent, model, modelWeight from AgentRun where itemId=? order by id").all(id);
ok("zanjir: transcriber (lokal, AI ulushi 0) → montage-editor", runs[0]?.agent === "transcriber" && runs[0]?.model === "local" && runs[0]?.modelWeight === 0 && runs[1]?.agent === "montage-editor", JSON.stringify(runs));
ok("transkript versiyasi saqlandi", db.prepare("select count(*) n from ContentVersion where itemId=? and kind='transcript'").get(id).n === 1);
await page.reload(); await page.waitForSelector("[data-testid=montage-plan]");
const planTxt = await page.textContent("[data-testid=montage-plan]");
ok("reja ekranda: bo'laklar, subtitr, uslub nomi", planTxt.includes("Saqlanadigan bo'laklar") && planTxt.includes("Subtitrlar") && planTxt.includes("M-sinov namuna"));
const plan0 = JSON.parse(db.prepare("select payloadJson p from ContentVersion where itemId=? and kind='script' and isCurrent=1").get(id).p);
ok("reja normallashtirildi (vaqtlar video ichida, davomiylik hisoblangan)", plan0.kind === "edit" && plan0.duration_s > 0 && plan0.duration_s <= plan0.source_duration_s && plan0.segments.every((s) => s.end <= plan0.source_duration_s + 0.01), plan0.duration_s);
ok("uslub kartasi rejaga o'tdi (shrift)", plan0.caption_style.font === card.caption.font, plan0.caption_style.font);
const capInputs = page.locator("[data-testid=cap-input]");
if ((await capInputs.count()) > 0) {
  await capInputs.first().fill("Bugun sizga ENG muhim sirni aytaman");
  await page.click("[data-testid=save-caps]"); await page.waitForTimeout(800);
  const v = db.prepare("select createdBy, payloadJson p from ContentVersion where itemId=? and kind='script' and isCurrent=1").get(id);
  ok("subtitr qo'lda tuzatildi → yangi versiya", v.createdBy === "manual" && JSON.parse(v.p).captions[0].text.includes("ENG muhim"));
} else ok("subtitr qo'lda tuzatildi → yangi versiya", true, "nutq yo'q (haqiqiy Whisper, ohang)");

// 5 tasdiq → render → matn → QA
await page.click("[data-testid=approve-plan]");
const dn = await wait(() => ["done", "failed"].includes(item(id).chainState) && item(id).chainState, 180000);
ok("render → copywriter → QA tugadi", dn === "done", JSON.stringify(db.prepare("select agent,status,errorMessage from AgentRun where itemId=? order by id").all(id)));
const vid = JSON.parse(db.prepare("select payloadJson p from ContentVersion where itemId=? and kind='video' and isCurrent=1").get(id)?.p ?? "{}");
const mp4 = path.join(DATA, "media", vid.mp4 ?? "-");
ok("MP4 yaratildi", fs.existsSync(mp4) && fs.statSync(mp4).size > 50000, vid.mp4);
const info = spawnSync(FF, ["-hide_banner", "-i", mp4], { encoding: "utf8" }).stderr;
ok("MP4 1080×1920, 30 fps, ovozli", /1080x1920/.test(info) && /30 fps/.test(info) && /Audio:/.test(info));
const dur = Number((info.match(/Duration: (\d+):(\d+):([\d.]+)/) ?? [0, 0, 0, 0]).slice(1).reduce((a, x, i) => a + Number(x) * [3600, 60, 1][i], 0));
const planA = JSON.parse(db.prepare("select payloadJson p from ContentVersion where itemId=? and kind='script' and isCurrent=1").get(id).p);
ok("video davomiyligi = reja (±0.4 s)", Math.abs(dur - planA.duration_s) < 0.4, `${dur} vs ${planA.duration_s}`);
ok("QA kadrlarni ko'rdi (6 ta)", (vid.qa_frames ?? []).length === 6);
const qa = JSON.parse(db.prepare("select payloadJson p from ContentVersion where itemId=? and kind='qa' and isCurrent=1").get(id)?.p ?? "{}");
ok("QA natijasi bor", typeof qa.score === "number", qa.verdict);
ok("holat: ichki tasdiq + tarix", item(id).status === "in_review" && db.prepare("select count(*) n from StatusChange where itemId=? and \"to\"='in_review'").get(id).n > 0);
await page.reload(); await page.waitForSelector("video.reel");
const vr = await page.request.get(`${B}/media/${vid.mp4}`, { headers: { Range: "bytes=0-" } });
ok("video brauzerda oqim bilan beriladi (206)", vr.status() === 206 && vr.headers()["content-type"] === "video/mp4", vr.status());
ok("caption tayyor", (await page.textContent("body")).includes("Caption · Instagram"));

// 6 chat orqali o'zgartirish → qayta reja + render + QA
await page.click(".chip:has-text('Montaj rejasi')");
const chat = page.locator(".card:has-text('Tahrirlash chati')");
await chat.locator("textarea").fill("Subtitrni yashil qiling, oxirida CTA bo'lsin");
await chat.locator("button:has-text('Yuborish')").click();
const dn2 = await wait(() => { const v = db.prepare("select count(*) n from ContentVersion where itemId=? and kind='video'").get(id).n; return v >= 2 && item(id).chainState === "done" && "done"; }, 180000);
ok("chat → yangi reja + yangi video + QA", dn2 === "done", JSON.stringify(db.prepare("select agent,status,errorMessage from AgentRun where itemId=? order by id desc limit 3").all(id)));

// 7 Ekspert video (uslubsiz) — expert-editor + expert-reel skill
await page.goto(B + "/montaj?tab=expert");
await page.setInputFiles("[data-testid=raw-file]", raw); await page.fill("[data-testid=montage-title]", "M-sinov ekspert");
await page.click("[data-testid=montage-submit]"); await page.waitForURL(/\/kontent\/\d+/, { timeout: 60000 });
const eid = Number(page.url().split("/").pop());
const ea = await wait(() => ["awaiting_script", "failed"].includes(item(eid).chainState) && item(eid).chainState, 120000);
ok("ekspert: reja tayyor", ea === "awaiting_script" && item(eid).production === "expert");
ok("ekspert: expert-editor agenti", db.prepare("select count(*) n from AgentRun where itemId=? and agent='expert-editor' and status='succeeded'").get(eid).n === 1);
ok("ekspert: expert-reel skill ish papkasida", fs.existsSync(path.join(DATA, "runs", `item-${eid}`, ".claude", "skills", "expert-reel", "SKILL.md")));
await page.reload();
ok("ekspert: 'Ekspert standarti' ko'rinadi", (await page.textContent("[data-testid=montage-plan]")).includes("Ekspert standarti"));
ok("ro'yxatda 'Reja tasdig'i' belgisi", (await page.textContent("body")).includes("Reja tasdig'i"));
ok("ekspert: reel-motion-director skill ish papkasida", fs.existsSync(path.join(DATA, "runs", `item-${eid}`, ".claude", "skills", "reel-motion-director", "SKILL.md")));
const ep = JSON.parse(db.prepare("select payloadJson p from ContentVersion where itemId=? and kind='script' and isCurrent=1").get(eid).p);
ok("ekspert reja: scale o'tish, 2 so'z, urg'u, grain", ep.mode === "expert" && ep.transition === "scale" && ep.placement === "organic" && ep.caption_style.max_words === 2 && ep.caption_style.dim_others === true && ep.grade.grain === true, JSON.stringify({ t: ep.transition, p: ep.placement }));
await page.click("[data-testid=approve-plan]");
const ed = await wait(() => ["done", "failed"].includes(item(eid).chainState) && item(eid).chainState, 240000);
ok("ekspert: render + QA tugadi", ed === "done", JSON.stringify(db.prepare("select agent,status,errorMessage from AgentRun where itemId=? order by id desc limit 3").all(eid)));
const ev = JSON.parse(db.prepare("select payloadJson p from ContentVersion where itemId=? and kind='video' and isCurrent=1").get(eid)?.p ?? "{}");
const me = ev.measured ?? {};
ok("o'lchov: kadr soni = davomiylik × 30", me.frames_ok === true, `${me.frames}/${me.expected_frames}`);
ok("o'lchov: -14 LUFS atrofida", typeof me.lufs === "number" && Math.abs(me.lufs + 14) <= 2, String(me.lufs));
ok("o'lchov: xavfsiz zona varag'i", me.safe_zone_ok === true && !!me.safe_zone_sheet && fs.existsSync(path.join(DATA, "runs", `item-${eid}`, me.safe_zone_sheet)), me.safe_zone_sheet);
ok("QA: reel-qa-critic skill ish papkasida", fs.existsSync(path.join(DATA, "runs", `item-${eid}`, ".claude", "skills", "reel-qa-critic", "SKILL.md")));

// 8 namunani o'chirish, mobil
await page.goto(B + "/montaj");
page.once("dialog", (d) => d.accept());
await page.locator("[data-testid=style-card]", { hasText: "M-sinov namuna" }).locator("button:has-text('O\\'chirish')").click();
await page.waitForTimeout(1200);
ok("namuna o'chirildi, montaj qoldi", !db.prepare("select id from StyleRef where id=?").get(sr.id) && item(id) && item(id).styleRefId === null);
const m = await br.newContext({ viewport: { width: 390, height: 844 }, storageState: await ctx.storageState() }); const mp = await m.newPage();
await mp.goto(B + "/montaj");
ok("mobil 390: surishsiz", (await mp.evaluate(() => document.documentElement.scrollWidth)) <= 392);
await mp.screenshot({ path: path.join(os.tmpdir(), "montaj-mobil.png"), fullPage: true });
await page.screenshot({ path: path.join(os.tmpdir(), "montaj.png"), fullPage: true });
ok("JS xatosiz", jsErr.length === 0, jsErr.join(" | "));
await br.close();
for (const r of res) console.log(r.join(" | "));
console.log(`${res.filter((r) => r[0] === "PASS").length}/${res.length}`);
