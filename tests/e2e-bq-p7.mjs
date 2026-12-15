// v2.7-port P7 "Umumiy studiya": yon panel bandi, «Umumiy studiya | Brend» almashtirgichi, Bosh/Yaratish/Kutubxona/Navbat/Sozlama,
// yangi vositalar (PowerPoint, Post matni + muqova, Uslub olish — fayl va havola, Formatlar) stub bilan oxirigacha, to'xtatish/qayta,
// Kutubxona CRUD (uslub, yuklama, brend-kit, shablon), Sozlama → Videomontaj standarti, Bosh vidjeti, RU, mobil 390, JS xatosiz.
import path from "node:path"; import os from "node:os"; import fs from "node:fs";
import { chromium } from "playwright";
import { spawnSync } from "node:child_process";
const B = process.env.BASE_URL ?? "http://localhost:3100"; const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 220)]);
const D = (await import("better-sqlite3")).default;
const db = new D(process.env.TEST_DB ?? "data/test.db");
const DATA = path.resolve(process.env.DATA_DIR ?? fs.readFileSync(".env", "utf8").match(/^DATA_DIR="?([^"\n]+)"?/m)?.[1] ?? "../ai-smm-data");
const MEDIA = path.join(DATA, "media");
const FF = process.env.FFMPEG_BIN || path.resolve("node_modules/ffmpeg-static/ffmpeg" + (process.platform === "win32" ? ".exe" : ""));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "us-"));
const ff = (...a) => { const r = spawnSync(FF, ["-v", "error", "-y", ...a], { encoding: "utf8" }); if (r.status !== 0) throw new Error(r.stderr); };
const dims = (f) => { const e = spawnSync(FF, ["-hide_banner", "-i", f], { encoding: "utf8" }).stderr; const v = e.match(/Video:[^\n]*?(\d{3,4})x(\d{3,4})/); return v ? `${v[1]}x${v[2]}` : ""; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wait = async (fn, ms = 120000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = fn(); if (v) return v; await sleep(1000); } return null; };
const job = (id) => db.prepare("select * from MjJob where id=?").get(id);
const done = (id, ms) => wait(() => { const j = job(id); return j && (j.status === "done" || j.status === "failed") ? j : null; }, ms);
const files = (j) => (JSON.parse(j?.resultJson || "{}").files ?? []);
const head = (rel, n = 4) => { try { const b = fs.readFileSync(path.join(MEDIA, rel)); return b.subarray(0, n).toString("latin1"); } catch { return ""; } };

// ---------- sinov holati ----------
for (const t of ["UsStyle", "UsKit", "UsTemplate"]) db.prepare(`delete from ${t}`).run();
db.prepare("delete from MjJob where tool in ('deck','post','style','export')").run();
db.prepare("delete from AgentRun where purpose like 'us-%'").run();
fs.rmSync(path.join(DATA, "umumiy-studiya.json"), { force: true });
const sev = db.prepare("select * from Brand where slug='sevara-shuhratbekovna'").get() ?? db.prepare("select * from Brand where status='active' order by id limit 1").get();
const other = db.prepare("select * from Brand where status='active' and id<>? order by id limit 1").get(sev.id);
const user = db.prepare("select * from User where login='sevara'").get();
db.prepare("update UserPrefs set lang='uz' where userId=?").run(user.id);

const vert = path.join(tmp, "us-sinov-video.mp4"), pic = path.join(tmp, "us-sinov-rasm.png");
ff("-f", "lavfi", "-i", "testsrc2=s=720x1280:r=30:d=3", "-f", "lavfi", "-i", "sine=f=220:d=3", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "32", "-c:a", "aac", "-shortest", vert);
ff("-f", "lavfi", "-i", "color=c=0x1DBD10:s=800x800", "-frames:v", "1", pic);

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
const U = (q = "") => `${B}/studio/umumiy${q}`;
const go = async (u) => { await page.goto(u); await page.waitForLoadState("networkidle").catch(() => {}); };
const sheetJob = async (id, ms = 120000) => { await done(id, ms); await go(U(`?tab=navbat&job=${id}`)); return page.locator("[data-testid=us-job-sheet]"); };

// ---------- 1. Yon panel va almashtirgich ----------
await go(`${B}/studio?brand=${sev.slug}`);
const side = page.locator("aside.side a[href='/studio/umumiy']");
ok("yon panel: «Umumiy studiya» bandi", (await side.count()) === 1 && (await side.textContent()).includes("Umumiy studiya"));
ok("Bosh: almashtirgich (Umumiy studiya | Brend)", await page.locator("[data-testid=us-seg-umumiy]").isVisible() && (await page.textContent("[data-testid=us-seg-brand]")).includes(sev.name));
await page.click("[data-testid=us-seg-brand]");
ok("almashtirgich: brendlar menyusi", await page.locator("[data-testid=us-seg-menu]").isVisible() && (await page.locator(`[data-testid=us-seg-b-${sev.slug}]`).count()) === 1 && (!other || (await page.locator(`[data-testid=us-seg-b-${other.slug}]`).count()) === 1));
ok("Bosh: Umumiy studiya vidjeti", await page.locator("[data-testid=st-w-umumiy]").isVisible().catch(() => false));
await page.click("[data-testid=us-seg-umumiy]"); await page.waitForURL((u) => u.pathname === "/studio/umumiy");
await page.waitForLoadState("networkidle").catch(() => {});
ok("Umumiy studiya ochildi: almashtirgich ham bor", await page.locator("[data-testid=us-bosh]").isVisible() && await page.locator("[data-testid=us-seg-brand]").isVisible());
ok("yon panel saqlangan (Sevara)", await page.locator("aside.side").isVisible());
const sub = await page.locator("[data-testid=st-sub]").textContent().catch(() => "");
ok("bo'lim yorliqlari: Bosh/Yaratish/Kutubxona/Navbat/Sozlama", ["Bosh", "Yaratish", "Kutubxona", "Navbat", "Sozlama"].every((x) => sub.includes(x)), sub);

// ---------- 2. Bosh vidjetlari ----------
for (const w of ["video", "navbat", "last", "tools", "styles", "assets", "tpl"]) ok(`Bosh: vidjet ${w}`, await page.locator(`[data-testid=us-w-${w}]`).isVisible());
ok("Videomontaj: 6 rejim tugmasi", (await page.locator("[data-testid=us-w-video] .us-steps a").count()) === 6);
const vmHref = await page.getAttribute("[data-testid=us-vm-caption]", "href");
ok("rejim → Videomontaj (tool + brend)", vmHref.startsWith("/studio/videomontaj?tool=caption&brand="), vmHref);
ok("Vositalar: 7 ilova", (await page.locator("[data-testid=us-w-tools] .us-app").count()) === 7);
ok("bo'sh holat halol", (await page.textContent("[data-testid=us-w-last]")).includes("Hali tayyor natija yo'q"));

// ---------- 3. Yuklamalar (Kutubxona) ----------
await go(U("?tab=kutubxona&lt=yuklamalar"));
ok("Kutubxona: 4 yorliq", (await page.locator("[data-testid=us-lib-tabs] a").count()) === 4);
if (await page.locator("[data-testid=us-lib-upload-brand]").count()) await page.selectOption("[data-testid=us-lib-upload-brand]", String(sev.id));
await page.setInputFiles("[data-testid=us-lib-upload]", vert);
const aV = await wait(() => db.prepare("select * from MjAsset where brandId=? and name='us-sinov-video' order by id desc").get(sev.id), 30000);
ok("UI orqali video yuklandi", !!aV && aV.kind === "video", JSON.stringify(aV ?? {}).slice(0, 120));
const pr = await page.request.put(`${B}/api/montaj/asset?brand=${sev.id}&name=us-sinov-rasm.png`, { data: fs.readFileSync(pic) });
const aI = (await pr.json()).asset;
await go(U("?tab=kutubxona&lt=yuklamalar"));
ok("yuklamalar: video ko'rinadi", await page.locator(`[data-testid=us-asset-${aV.id}]`).isVisible());
await page.click("[data-testid=us-ak-image]");
ok("filtr: faqat rasm", (await page.locator(`[data-testid=us-asset-${aI.id}]`).count()) === 1 && (await page.locator(`[data-testid=us-asset-${aV.id}]`).count()) === 0);
await page.click("[data-testid=us-ak-all]");
if (other) { await page.click(`[data-testid=us-ab-${other.id}]`); ok("filtr: brend bo'yicha", (await page.locator(`[data-testid=us-asset-${aV.id}]`).count()) === 0); await page.click("[data-testid=us-ab-all]"); }

// ---------- 4. Yaratish → PowerPoint ----------
await go(U(`?tab=yaratish&brand=${sev.slug}`));
ok("Yaratish: 7 vosita", (await page.locator("[data-testid=us-yaratish] .us-tile").count()) === 7);
ok("mavjud vosita → Videomontaj havolasi", (await page.getAttribute("[data-testid=us-app-video]", "href")).startsWith("/studio/videomontaj?tool=auto&brand="));
await page.click("[data-testid=us-app-deck]");
ok("deck forma ochildi", await page.locator("[data-testid=us-form-deck]").isVisible());
await sleep(800); const sb = await page.locator("[data-testid=us-sheet]").boundingBox();
ok("varaq butun ekranni qoplaydi", sb && sb.x === 0 && sb.y === 0 && sb.width >= 1440 && sb.height >= 900, JSON.stringify(sb));
await page.click("[data-testid=us-submit]");
ok("deck: mavzusiz — xato matni", (await page.textContent("[data-testid=us-sheet-msg]").catch(() => "")).includes("Taqdimot mavzusini yozing"));
await page.fill("[data-testid=us-f-topic]", "P7 sinov taqdimoti");
await page.fill("[data-testid=us-f-text]", "Maqsad: yangi xizmat. Raqamlar: 40% o'sish.");
await page.click("[data-testid=us-f-count] [data-v='6']");
await page.click("[data-testid=us-f-theme] [data-v='brend']");
// shablon sifatida saqlash
await page.fill("[data-testid=us-tplname]", "P7 deck shabloni");
await page.click("[data-testid=us-tplsave]");
const tpl = await wait(() => db.prepare("select * from UsTemplate where name='P7 deck shabloni'").get(), 15000);
ok("shablon saqlandi (fayl tanlovisiz)", !!tpl && tpl.type === "deck" && JSON.parse(tpl.paramsJson).count === 6 && !("asset" in JSON.parse(tpl.paramsJson)), tpl?.paramsJson);
await page.click("[data-testid=us-submit]");
const dj = await wait(() => db.prepare("select * from MjJob where tool='deck' order by id desc").get(), 15000);
ok("deck ish yaratildi → natija varag'i", !!dj && await page.locator("[data-testid=us-job-sheet]").waitFor({ state: "visible", timeout: 10000 }).then(() => true).catch(() => false));
const djd = await done(dj.id, 180000);
const df = files(djd);
const pptx = df.find((f) => f.path.endsWith(".pptx")), pdf = df.find((f) => f.path.endsWith(".pdf")), prev = df.filter((f) => f.kind === "image");
ok("deck tayyor", djd?.status === "done", djd?.error);
ok("deck: .pptx (zip)", pptx && head(pptx.path, 2) === "PK", JSON.stringify(pptx));
ok("deck: PDF", pdf && head(pdf.path) === "%PDF", JSON.stringify(pdf));
ok("deck: 6 slayd rasmi (PNG)", prev.length === 6 && head(prev[0].path).includes("PNG"), prev.length);
ok("deck: brend-kit mavzusi, Claude stub agent us-deck", JSON.parse(djd.paramsJson).theme === "brend" && db.prepare("select agent from AgentRun where purpose='us-deck' order by id desc").get()?.agent === "us-deck");
let sh = await sheetJob(dj.id);
ok("natija: Tayyor chipi, fayllar, rasmlar, jurnal", (await page.textContent("[data-testid=us-sheet-status]")) === "Tayyor" && (await page.locator("[data-testid=us-file]").count()) >= 2 && (await page.locator("[data-testid=us-sheet-images] img").count()) === 6 && await page.locator("[data-testid=us-log]").isVisible());
const pl = await page.getAttribute("[data-testid=us-file] >> nth=0", "href");
const dl = await page.request.get(B + pl);
ok("fayl yuklab olinadi (media)", dl.status() === 200 && /presentation|pdf/.test(dl.headers()["content-type"] ?? ""), `${dl.status()} ${dl.headers()["content-type"]}`);

// ---------- 5. Xato → do'stona matn → Qayta ----------
await go(U(`?tab=yaratish&tool=deck&brand=${sev.slug}`));
await page.fill("[data-testid=us-f-topic]", "P7 xato-sinov taqdimoti");
await page.click("[data-testid=us-submit]");
const fj = await wait(() => db.prepare("select * from MjJob where tool='deck' and title like '%xato-sinov%' order by id desc").get(), 15000);
const fjd = await done(fj.id);
ok("xato ish: failed", fjd?.status === "failed", fjd?.status);
sh = await sheetJob(fj.id);
ok("xato: do'stona matn + texnik tafsilot", await page.locator("[data-testid=us-sheet-error]").isVisible() && (await page.textContent("[data-testid=us-sheet-error]")).includes("sinov xatosi") && (await page.textContent("[data-testid=us-sheet-error]")).includes("Texnik tafsilot"), await page.textContent("[data-testid=us-sheet-error]").catch(() => ""));
await page.click("[data-testid=us-retry]");
ok("Qayta → yana navbatga", !!(await wait(() => db.prepare("select count(*) n from AgentRun where purpose='us-deck' and paramsJson=?").get(JSON.stringify({ jobId: fj.id })).n >= 2, 15000)));
await done(fj.id);
await go(U(`?tab=navbat&job=${fj.id}`));
await page.click("[data-testid=us-again]");
ok("Sozlab qayta → forma oldingi parametrlar bilan", (await page.inputValue("[data-testid=us-f-topic]")) === "P7 xato-sinov taqdimoti");

// ---------- 6. To'xtatish (navbatdagi ish) ----------
const qid = Number(db.prepare("insert into MjJob (brandId, tool, title, status, stage, paramsJson, assetsJson, resultJson, createdAt, updatedAt) values (?, 'deck', 'P7 navbat sinovi', 'queued', 'navbatda', '{}', '[]', '{}', ?, ?)").run(sev.id, Date.now(), Date.now()).lastInsertRowid);
await go(U(`?tab=navbat&job=${qid}`));
ok("navbatdagi ish: Navbatda chipi + To'xtatish", (await page.textContent("[data-testid=us-sheet-status]")) === "Navbatda" && await page.locator("[data-testid=us-cancel]").isVisible());
await page.click("[data-testid=us-cancel]");
ok("To'xtatish → failed «To'xtatildi»", !!(await wait(() => job(qid)?.status === "failed" && job(qid)?.error === "To'xtatildi", 15000)), JSON.stringify(job(qid)));

// ---------- 7. Post matni + muqova (video) ----------
fs.writeFileSync(path.join(MEDIA, aV.path) + ".transcript.json", JSON.stringify({ engine: "stub", model: "stub", language: "uz", duration: 3, segments: [{ start: 0.2, end: 2.8, text: "Bugun uchta sir aytaman" }], words: [] }));
await go(U(`?tab=yaratish&brand=${sev.slug}`));
await page.click("[data-testid=us-app-post]");
await page.click(`[data-testid=us-pick-${aV.id}]`);
await page.fill("[data-testid=us-f-note]", "kursga chaqiruv");
await page.click("[data-testid=us-submit]");
const pj = await wait(() => db.prepare("select * from MjJob where tool='post' order by id desc").get(), 15000);
const pjd = await done(pj.id, 180000);
const pf = files(pjd);
ok("post tayyor", pjd?.status === "done", pjd?.error);
ok("post: 6 muqova (PNG)", pf.filter((f) => f.kind === "image").length === 6 && pf.filter((f) => f.kind === "image").every((f) => head(f.path).includes("PNG")), pf.length);
ok("post: post-matni.md", pf.some((f) => f.path.endsWith("post-matni.md")));
const pres = JSON.parse(pjd.resultJson);
ok("post: caption, hashtag (#), hooklar", (pres.text ?? "").length > 10 && /#\S+/.test(pres.text) && (pres.hooks ?? []).length >= 1, JSON.stringify(pres).slice(0, 200));
sh = await sheetJob(pj.id);
ok("natija: caption + Nusxa tugmasi + 6 rasm", await page.locator("[data-testid=us-sheet-caption]").isVisible() && (await page.locator("[data-testid=us-sheet-images] img").count()) === 6);
await page.click("[data-testid=us-copy]");
ok("Nusxa → «Nusxa olindi»", (await page.textContent("[data-testid=us-copy]")) === "Nusxa olindi");

// ---------- 8. Uslub olish: fayl ----------
await go(U("?tab=kutubxona&lt=uslublar"));
ok("Uslublar: bo'sh holat", (await page.textContent("[data-testid=us-lib-styles]")).includes("Uslub yo'q"));
await page.click("[data-testid=us-style-new]");
await page.click(`[data-testid=us-pick-${aV.id}]`);
await page.fill("[data-testid=us-f-name]", "P7 uslub");
await page.click("[data-testid=us-submit]");
const sj = await wait(() => db.prepare("select * from MjJob where tool='style' order by id desc").get(), 15000);
const sjd = await done(sj.id, 180000);
ok("uslub (fayl) tayyor", sjd?.status === "done", sjd?.error);
const st = db.prepare("select * from UsStyle order by id desc").get();
ok("UsStyle yozildi: kadrlar varag'i, palitra", !!st && st.sheet && fs.existsSync(path.join(MEDIA, st.sheet)) && (JSON.parse(st.cardJson).palette ?? []).length > 0 && st.brandId === sev.id, JSON.stringify(st ?? {}).slice(0, 200));
ok("uslub nomi foydalanuvchidan", st?.name === "P7 uslub", st?.name);
sh = await sheetJob(sj.id);
await page.click("[data-testid=us-open-style]");
ok("uslub varag'i: palitra, tahlil", await page.locator("[data-testid=us-style-sheet]").isVisible() && (await page.locator("[data-testid=us-style-palette] i").count()) > 0 && await page.locator("[data-testid=us-style-analysis]").isVisible());
await page.click("[data-testid=us-style-mode] [data-v=copy]");
ok("rejim: Nusxa saqlandi", !!(await wait(() => db.prepare("select mode from UsStyle where id=?").get(st.id)?.mode === "copy", 10000)));

// ---------- 9. Uslub olish: havola (sayt ochilmaydi) ----------
await go(U(`?tab=yaratish&tool=style&brand=${sev.slug}`));
await page.fill("[data-testid=us-f-url]", "salom");
await page.click("[data-testid=us-submit]");
ok("havola: noto'g'ri → xato matni", (await page.textContent("[data-testid=us-sheet-msg]").catch(() => "")).includes("Havola yozing yoki fayl tanlang"));
await page.fill("[data-testid=us-f-url]", "https://www.instagram.com/p/p7sinov/");
await page.click("[data-testid=us-submit]");
const lj = await wait(() => db.prepare("select * from MjJob where tool='style' and id>? order by id desc").get(sj.id), 15000);
const ljd = await done(lj.id, 120000);
const ls = db.prepare("select * from UsStyle where id<>? order by id desc").get(st.id);
ok("havola uslubi: tayyor, manba havola, varaqsiz", ljd?.status === "done" && ls?.source === "https://www.instagram.com/p/p7sinov/" && !ls.sheet, `${ljd?.status} ${ljd?.error} ${JSON.stringify(ls ?? {}).slice(0, 160)}`);
await go(U("?tab=kutubxona&lt=uslublar"));
ok("Kutubxona: 2 uslub", (await page.locator("[data-testid^=us-style-]:not([data-testid=us-style-new])").count()) === 2);
await page.click(`[data-testid=us-style-${ls.id}]`);
await page.click("[data-testid=us-style-del]");
ok("uslub o'chirildi", !!(await wait(() => !db.prepare("select id from UsStyle where id=?").get(ls.id), 10000)));

// ---------- 10. Formatlar ----------
await go(U(`?tab=yaratish&brand=${sev.slug}`));
await page.click("[data-testid=us-app-export]");
await page.click(`[data-testid=us-pick-${aV.id}]`);
await page.click("[data-testid=us-f-formats] [data-v='9:16']"); // 9:16 ni olib tashlash → 1:1 va 16:9
await page.click("[data-testid=us-f-formats] [data-v='4:5']");
await page.click("[data-testid=us-f-fit] [data-v=crop]");
await page.click("[data-testid=us-submit]");
const ej = await wait(() => db.prepare("select * from MjJob where tool='export' order by id desc").get(), 15000);
const ejd = await done(ej.id, 240000);
const ef = files(ejd).filter((f) => f.kind === "video");
const dd = ef.map((f) => `${f.label}=${dims(path.join(MEDIA, f.path))}`).sort().join(" ");
ok("Formatlar: 1:1, 16:9, 4:5 — o'lchamlar to'g'ri", ejd?.status === "done" && dd === "Video 16:9=1920x1080 Video 1:1=1080x1080 Video 4:5=1080x1350", `${ejd?.status} ${ejd?.error} ${dd}`);
sh = await sheetJob(ej.id);
ok("natija: 3 video yuklab olish", (await page.locator("[data-testid=us-dl-video]").count()) === 3);

// ---------- 11. Navbat ----------
await go(U("?tab=navbat"));
const rows = await page.$$eval("[data-testid^=us-job-]", (e) => e.filter((x) => /^us-job-\d+$/.test(x.dataset.testid)).map((x) => x.dataset.status));
ok("Navbat: hamma ishlar, holat chiplari", rows.length >= 6 && rows.includes("done") && rows.includes("failed"), rows.join(","));
await page.click("[data-testid=us-jf-failed]");
const fr = await page.$$eval("[data-testid^=us-job-]", (e) => e.filter((x) => /^us-job-\d+$/.test(x.dataset.testid)).map((x) => x.dataset.status));
ok("filtr: faqat Xato", fr.length >= 1 && fr.every((s) => s === "failed"), fr.join(","));
await go(U(`?tab=navbat&job=${qid}`));
await page.click("[data-testid=us-delete]");
ok("ish o'chirildi", !!(await wait(() => !job(qid), 10000)));
await go(U("?tab=bosh"));
ok("Bosh: oxirgi natija + tayyor soni", (await page.locator("[data-testid=us-w-last] .us-thumb").count()) === 1 && /\d+/.test(await page.textContent("[data-testid=us-w-navbat]")));

// ---------- 12. Shablonlar ----------
await go(U("?tab=kutubxona&lt=shablonlar"));
ok("Kutubxona: shablon ko'rinadi", await page.locator(`[data-testid=us-tpl-${tpl.id}]`).isVisible());
await page.click(`[data-testid=us-tpl-open-${tpl.id}]`);
ok("shablon ochildi: parametrlar qo'llangan", (await page.inputValue("[data-testid=us-f-topic]")) === "P7 sinov taqdimoti" && (await page.getAttribute("[data-testid=us-f-count] [data-v='6']", "class")).includes("on"));
await page.click("[data-testid=us-sheet-close]");
await go(U(`?tab=yaratish&tool=deck&brand=${sev.slug}`));
await page.click(`[data-testid=us-tplapply-${tpl.id}]`);
ok("formada shablonni qo'llash", (await page.inputValue("[data-testid=us-f-topic]")) === "P7 sinov taqdimoti");
await go(U("?tab=yaratish"));
ok("Yaratish: shablondan ishga tushirish tugmasi", await page.locator(`[data-testid=us-tplrun-${tpl.id}]`).isVisible());
await go(U("?tab=kutubxona&lt=shablonlar"));
await page.click(`[data-testid=us-tpl-del-${tpl.id}]`);
ok("shablon o'chirildi", !!(await wait(() => !db.prepare("select id from UsTemplate where id=?").get(tpl.id), 10000)));

// ---------- 13. Brend-kit ----------
await go(U("?tab=kutubxona&lt=kitlar"));
await page.click(`[data-testid=us-kit-${sev.slug}]`);
ok("brend-kit varag'i", await page.locator("[data-testid=us-kit-sheet]").isVisible());
await page.fill("[data-testid=us-kit-handle]", "@p7sinov");
await page.locator("[data-testid=us-kit-accent]").evaluate((el) => { const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; s.call(el, "#ff3366"); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); });
await page.selectOption("[data-testid=us-kit-fhead]", "Lora").catch(() => {});
await page.click("[data-testid=us-kit-save]");
const kit = await wait(() => db.prepare("select * from UsKit where brandId=?").get(sev.id), 10000);
ok("brend-kit saqlandi", kit?.handle === "@p7sinov" && kit?.accent === "#FF3366", JSON.stringify(kit ?? {}));
await go(U("?tab=kutubxona&lt=kitlar"));
ok("ro'yxatda yangi handle", (await page.textContent(`[data-testid=us-kit-${sev.slug}]`)).includes("@p7sinov"));
await page.click(`[data-testid=us-kit-${sev.slug}]`);
await page.click("[data-testid=us-kit-reset]");
ok("brend profilidagiga qaytarildi", !!(await wait(() => !db.prepare("select id from UsKit where brandId=?").get(sev.id), 10000)));

// ---------- 14. Sozlama → Videomontaj standarti ----------
await go(U("?tab=sozlama"));
const capOpts = await page.$$eval("[data-testid=us-set-caption] option", (o) => o.map((x) => x.value));
const cap = capOpts.find((v) => v !== "none" && v !== "bold") ?? "none";
await page.selectOption("[data-testid=us-set-caption]", cap);
await page.selectOption("[data-testid=us-set-brand]", String(sev.id));
await page.click("[data-testid=us-set-save]");
const sf = path.join(DATA, "umumiy-studiya.json");
ok("sozlama saqlandi", !!(await wait(() => fs.existsSync(sf) && JSON.parse(fs.readFileSync(sf, "utf8")).caption === cap, 10000)) && JSON.parse(fs.readFileSync(sf, "utf8")).defaultBrand === sev.id, fs.existsSync(sf) ? fs.readFileSync(sf, "utf8") : "yo'q");
await go(`${B}/studio/videomontaj?tool=caption&brand=${sev.slug}`);
const onCap = await page.locator("[data-testid=mj-chip-caption] .on").first().getAttribute("data-v").catch(() => null)
  ?? await page.locator("[data-testid=mj-chip-caption] button.on").first().textContent().catch(() => "");
ok("Videomontaj: standart caption sozlamadan", onCap === cap || (await page.locator("[data-testid=mj-chip-caption] button.on").count()) === 1 && onCap !== "bold", `${onCap} vs ${cap}`);
await go(U("?tab=sozlama"));
await page.selectOption("[data-testid=us-set-caption]", "bold");
await page.click("[data-testid=us-set-save]");
await wait(() => JSON.parse(fs.readFileSync(sf, "utf8")).caption === "bold", 10000);

// ---------- 15. Bosh vidjeti, RU, mobil ----------
await go(`${B}/studio?brand=${sev.slug}`);
ok("Bosh vidjeti: uslublar soni", (await page.textContent("[data-testid=st-w-umumiy]").catch(() => "")).includes("Uslublar: 1"));
db.prepare("update UserPrefs set lang='ru' where userId=?").run(user.id);
await go(U("?tab=yaratish"));
const ru = await page.textContent("body");
ok("RU: tarjima qilingan", ru.includes("Общая студия") && ru.includes("Текст поста + обложка"), ru.match(/Umumiy studiya|Общая студия/)?.[0]);
db.prepare("update UserPrefs set lang='uz' where userId=?").run(user.id);
const mctx = await br.newContext({ viewport: { width: 390, height: 844 }, storageState: await ctx.storageState() });
const mp = await mctx.newPage(); mp.on("pageerror", (e) => jsErr.push("mobil: " + e.message));
for (const t of ["bosh", "yaratish", "kutubxona", "navbat", "sozlama"]) {
  await mp.goto(U(`?tab=${t}`)); await mp.waitForLoadState("networkidle").catch(() => {});
  const ow = await mp.evaluate(() => document.documentElement.scrollWidth);
  ok(`mobil 390: ${t} gorizontal siljimaydi`, ow <= 392, ow);
}
await mp.goto(U(`?tab=yaratish&tool=post&brand=${sev.slug}`));
ok("mobil: forma varag'i ko'rinadi", await mp.locator("[data-testid=us-form-post]").isVisible());
await mctx.close();
ok("JS xatosi yo'q", jsErr.length === 0, jsErr.join(" | "));
await br.close();

// ---------- tozalash ----------
for (const t of ["UsStyle", "UsKit", "UsTemplate"]) db.prepare(`delete from ${t}`).run();
db.prepare("delete from MjJob where tool in ('deck','post','style','export')").run();
db.prepare("delete from AgentRun where purpose like 'us-%'").run();
fs.rmSync(sf, { force: true });

const pass = res.filter((r) => r[0] === "PASS").length;
for (const r of res) console.log(r[0], r[1], r[0] === "FAIL" ? "— " + r[2] : "");
console.log(`\n${pass}/${res.length} PASS`);
