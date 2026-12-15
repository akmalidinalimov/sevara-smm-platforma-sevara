// v2.7-port P3: Videomontaj markazi (asboblar, galereya, chiplar, caption/expert/karusel galereyalari, natijalar),
// Uslub o'rgatish (namuna → dosye → savollar → shablon + SKILL.md), Bosh vidjeti, haqiqiy qisqa render (TRANSCRIBE_STUB=1) ffmpeg bilan tekshiriladi.
import path from "node:path"; import os from "node:os"; import fs from "node:fs";
import { chromium } from "playwright";
import { spawnSync } from "node:child_process";
const B = process.env.BASE_URL ?? "http://localhost:3100"; const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 220)]);
const D = (await import("better-sqlite3")).default;
const db = new D(process.env.TEST_DB ?? "data/test.db");
const DATA = path.resolve(process.env.DATA_DIR ?? fs.readFileSync(".env", "utf8").match(/^DATA_DIR="?([^"\n]+)"?/m)?.[1] ?? "../ai-smm-data");
const MEDIA = path.join(DATA, "media");
const FF = process.env.FFMPEG_BIN || path.resolve("node_modules/ffmpeg-static/ffmpeg" + (process.platform === "win32" ? ".exe" : ""));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "mj-"));
const ff = (...a) => { const r = spawnSync(FF, ["-v", "error", "-y", ...a], { encoding: "utf8" }); if (r.status !== 0) throw new Error(r.stderr); };
const info = (f) => { const e = spawnSync(FF, ["-hide_banner", "-i", f], { encoding: "utf8" }).stderr; const d = e.match(/Duration:\s*(\d+):(\d+):([\d.]+)/); const v = e.match(/Video:[^\n]*?(\d{3,4})x(\d{3,4})/); return { dur: d ? +d[1] * 3600 + +d[2] * 60 + +d[3] : 0, w: v ? +v[1] : 0, h: v ? +v[2] : 0, audio: /Audio:/.test(e) }; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wait = async (fn, ms = 150000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = fn(); if (v) return v; await sleep(1000); } return null; };

// sinov videolari: vertikal 3 s (ovozli), gorizontal 2 s, ikki klip (avto)
const vert = path.join(tmp, "sinov-vertikal.mp4"), land = path.join(tmp, "sinov-gorizontal.mp4"), c1 = path.join(tmp, "klip-bir.mp4"), c2 = path.join(tmp, "klip-ikki.mp4");
ff("-f", "lavfi", "-i", "testsrc2=s=720x1280:r=30:d=3", "-f", "lavfi", "-i", "sine=f=220:d=3", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "32", "-c:a", "aac", "-shortest", vert);
ff("-f", "lavfi", "-i", "testsrc2=s=1280x720:r=30:d=2", "-f", "lavfi", "-i", "sine=f=330:d=2", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "32", "-c:a", "aac", "-shortest", land);
ff("-f", "lavfi", "-i", "color=c=0x1DBD10:s=720x1280:r=30:d=2", "-f", "lavfi", "-i", "sine=f=440:d=2", "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", "-shortest", c1);
ff("-f", "lavfi", "-i", "color=c=0x223344:s=720x1280:r=30:d=2.5", "-f", "lavfi", "-i", "sine=f=550:d=2.5", "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", "-shortest", c2);
// transkript (stub): tinish belgilari bilan — ekranda bo'lmasligi kerak
const TR = { engine: "stub", model: "stub", language: "uz", duration: 3, segments: [{ start: 0.2, end: 1.4, text: "Bugun 3 ta sir!" }, { start: 1.5, end: 2.8, text: "Sotuv, albatta, oshadi." }],
  words: [["Bugun", 0.2, 0.5], ["3", 0.55, 0.7], ["ta", 0.72, 0.85], ["sir!", 0.9, 1.4], ["Sotuv,", 1.5, 1.9], ["albatta,", 1.95, 2.3], ["oshadi.", 2.35, 2.8]].map(([w, s, e]) => ({ w, s, e })) };

const sev = db.prepare("select * from Brand where slug='sevara-shuhratbekovna'").get() ?? db.prepare("select * from Brand where status='active' order by id limit 1").get();
const lastJob = (tool) => db.prepare("select * from MjJob where tool=? order by id desc limit 1").get(tool);

const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const anon = await br.newContext(); const ar = await anon.request.put(`${B}/api/montaj/asset?brand=${sev.id}&name=a.mp4`, { data: Buffer.from("x"), maxRedirects: 0 });
ok("galereya yuklash login'siz yopiq", ar.status() === 401, ar.status());
const fr = await anon.request.get(`${B}/api/montaj/font/Unbounded-Black.ttf`, { maxRedirects: 0 });
ok("shrift login'siz yopiq", fr.status() === 401, fr.status());
const ctx = await br.newContext({ viewport: { width: 1360, height: 900 } });
const page = await ctx.newPage();
const jsErr = []; page.on("pageerror", (e) => jsErr.push(e.message));
await page.goto(B + "/login"); await page.fill("input[name=login]", "sevara"); await page.fill("input[name=password]", process.env.TEST_PW);
await page.click("button[type=submit], button:has-text('Kirish')"); await page.waitForURL((u) => !u.pathname.startsWith("/login"));
const put = async (file) => { const r = await page.request.put(`${B}/api/montaj/asset?brand=${sev.id}&name=${encodeURIComponent(path.basename(file))}`, { data: fs.readFileSync(file) }); return (await r.json()).asset; };

// ---------- 1. Markaz ochiladi ----------
const C = (q = "") => `${B}/studio/videomontaj?brand=${sev.slug}${q}`;
await page.goto(C());
ok("markaz ochildi", await page.locator("[data-testid=mj-center]").isVisible(), page.url());
const tools = await page.locator("[data-testid=mj-tools] a").count();
ok("7 asbob (Avto, Expert, Montaj, Caption, Format, Motion, Karusel)", tools === 7, tools);
const bad = await page.locator("[data-testid=mj-tools]").textContent();
ok("asboblar nomi", ["Avto", "Expert", "Montaj", "Caption", "Format", "Motion", "Karusel"].every((t) => bad.includes(t)), bad.slice(0, 120));
ok("galereya bo'sh holati halol", (await page.textContent("[data-testid=mj-gallery]")).includes("Hali fayl yo'q"));

// ---------- 2. UI orqali yuklash ----------
await page.setInputFiles("[data-testid=mj-upload]", vert);
const aV = await wait(() => db.prepare("select * from MjAsset where brandId=? and name='sinov-vertikal' order by id desc").get(sev.id), 30000);
ok("video yuklandi (MjAsset, poster)", aV && aV.kind === "video" && aV.thumb && fs.existsSync(path.join(MEDIA, aV.thumb)) && Math.abs(aV.durS - 3) < 0.2, JSON.stringify(aV ?? {}).slice(0, 160));
fs.writeFileSync(path.join(MEDIA, aV.path) + ".transcript.json", JSON.stringify(TR));
await page.waitForURL((u) => u.search.includes(`a=${aV.id}`), { timeout: 15000 }).catch(() => {});

// ---------- 3. Caption: galereya, jonli ko'rinish, shaffof plashka, joy → haqiqiy render ----------
await page.goto(C(`&tool=caption&a=${aV.id}`));
const caps = await page.locator("[data-testid=mj-caption-gallery] .mj-capcard").count();
ok("caption galereyasi: 9+ uslub", caps >= 9, caps);
ok("jonli ko'rinish video ustida", (await page.locator("[data-testid=mj-caption-gallery] .mj-tv").first().getAttribute("style") ?? "").includes(aV.thumb));
await page.click("[data-testid=mj-cap-plashka]");
await page.click("[data-testid=mj-chip-pos] button[data-v=tepa]");
await page.check("[data-testid=mj-transparent]");
const capStyle = await page.locator("[data-testid=mj-cap-plashka] [data-testid=mj-cap-line] > span").getAttribute("style");
ok("shaffof plashka ko'rinishda (rgba ≤ 0.35)", /rgba\([^)]*0\.(3|35|2)\d*\)/.test(capStyle ?? ""), capStyle);
ok("joy: tepa", (await page.locator("[data-testid=mj-cap-plashka] [data-testid=mj-cap-line]").getAttribute("class")).includes("mj-cap-tepa"));
await page.click("[data-testid=mj-run]");
const jc = await wait(() => { const j = lastJob("caption"); return j && ["done", "failed"].includes(j.status) ? j : null; });
ok("caption ishi tayyor", jc?.status === "done", jc?.error ?? jc?.status);
const rc = JSON.parse(jc?.resultJson || "{}");
const mp4c = rc.mp4 ? path.join(MEDIA, rc.mp4) : "";
const ic = mp4c && fs.existsSync(mp4c) ? info(mp4c) : {};
ok("haqiqiy render: 3 s, 1080×1920, ovozli (ffmpeg)", Math.abs(ic.dur - 3) < 0.3 && ic.w === 1080 && ic.h === 1920 && ic.audio, JSON.stringify(ic));
ok("720p ko'rish nusxasi", rc.preview && info(path.join(MEDIA, rc.preview)).w === 720, rc.preview);
const ass = fs.existsSync(path.join(path.dirname(mp4c), "w", "subs.ass")) ? fs.readFileSync(path.join(path.dirname(mp4c), "w", "subs.ass"), "utf8") : "";
const capLines = ass.split("\n").filter((l) => l.startsWith("Dialogue:") && l.includes(",Cap,"));
const capText = capLines.map((l) => l.split(",").slice(9).join(",").replace(/\{[^}]*\}/g, "")).join(" ");
ok("ekranda tinish belgisi yo'q", capLines.length > 0 && !/[!.,]/.test(capText) && /Sotuv/.test(capText), capText.slice(0, 120));
const cst = ((ass.match(/^Style: Cap,[^\n]*/m) ?? [""])[0]).slice(7).split(",");
ok("plashka (BorderStyle 3), joy y ulushidan (MarginV), yuz ustiga tushmaydi", cst[15] === "3" && Number(cst[21]) > 300 && Number(cst[21]) <= 1344, cst.join(",").slice(0, 160));
ok("transkript keshi (DATA_DIR/cache/montaj)", fs.readdirSync(path.join(DATA, "cache", "montaj")).some((f) => f.startsWith("tr-")));
await page.goto(C(`&tool=caption&a=${aV.id}`));
const card = page.locator(`[data-testid=mj-job-${jc.id}]`);
ok("natija kartasi: Tayyor", (await card.locator("[data-testid=mj-job-status]").textContent()) === "Tayyor");
await card.locator("[data-testid=mj-job-play]").click();
const vsrc = await card.locator("[data-testid=mj-job-video]").getAttribute("src");
ok("bosganda 720p nusxa o'ynaydi (qotmaydi)", vsrc?.includes("-720.mp4"), vsrc);
const t0 = Date.now(); await page.click("[data-testid=mj-tool-expert]"); await page.waitForURL((u) => u.search.includes("tool=expert"));
ok("sahifa javob beradi (video bosilgandan keyin)", Date.now() - t0 < 15000, Date.now() - t0);
await page.goto(C(`&tool=caption&a=${aV.id}`));
ok("MP4 yuklab olish havolasi", (await page.locator(`[data-testid=mj-job-${jc.id}] [data-testid=mj-download]`).getAttribute("href"))?.endsWith("video.mp4"));

// ---------- 4. O'z caption uslubi: yaratish va tahrirlash ----------
await page.click("[data-testid=mj-cap-new]");
await page.fill("[data-testid=mj-cap-name]", "Mening uslubim");
await page.selectOption("[data-testid=mj-cap-font]", "Unbounded");
await page.check("[data-testid=mj-cap-box]");
await page.click("[data-testid=mj-cap-save]");
const own = await wait(() => db.prepare("select * from MjTemplate where brandId=? and kind='caption' and name='Mening uslubim'").get(sev.id), 15000);
ok("o'z caption shabloni saqlandi", own && JSON.parse(own.specJson).font === "Unbounded" && JSON.parse(own.specJson).box === true, own?.specJson?.slice(0, 120));
await page.waitForSelector(`[data-testid="mj-cap-mj:${own.id}"]`, { timeout: 15000 }).catch(() => {});
await page.click(`[data-testid="mj-cap-edit-mj:${own.id}"]`);
await page.fill("[data-testid=mj-cap-name]", "Mening uslubim 2");
await page.click("[data-testid=mj-cap-save]");
ok("o'z caption shabloni tahrirlandi", !!(await wait(() => db.prepare("select * from MjTemplate where id=? and name='Mening uslubim 2'").get(own.id), 15000)));
ok("shriftlar banki: 20 shrift", (await page.locator("[data-testid=mj-fonts] .mj-fgrid > div").count()) === 20);

// ---------- 5. Format: 9:16 reframe ----------
const aL = await put(land);
await page.goto(C(`&tool=format&a=${aL.id}`));
await page.click("[data-testid=mj-run]");
const jf = await wait(() => { const j = lastJob("format"); return j && ["done", "failed"].includes(j.status) ? j : null; });
const rf = JSON.parse(jf?.resultJson || "{}"); const iff = rf.mp4 ? info(path.join(MEDIA, rf.mp4)) : {};
ok("format: gorizontal → 1080×1920", jf?.status === "done" && iff.w === 1080 && iff.h === 1920 && Math.abs(iff.dur - 2) < 0.3, jf?.error ?? JSON.stringify(iff));
ok("format: kuzatuv izohi", typeof rf.note === "string" && rf.note.length > 5, rf.note);

// ---------- 6. Expert: 15 shablon (neytral nomlar), videoda ko'rinish (bir marta, kesh), qo'llash → reja → video + QA ----------
await page.goto(C(`&tool=expert&a=${aV.id}`));
const tpls = await page.locator("[data-testid=mj-expert-gallery] .mj-tpl").count();
ok("expert galereyasi: 15 shablon", tpls >= 15, tpls);
const gtxt = await page.textContent("[data-testid=mj-expert-gallery]");
ok("shablon nomlari neytral (odam/brend nomi yo'q)", !new RegExp(Buffer.from("YmVrem9kfGJxaXxhc2xhbnxiYXJzb2x8c3VtaXR8bmlraGlsfGRpdnlhbnNo", "base64").toString(), "i").test(gtxt), gtxt.match(new RegExp(Buffer.from("YmVrem9kfGJxaQ==", "base64").toString(), "i"))?.[0]);
await page.click("[data-testid=mj-make-previews]");
const pv = await wait(() => db.prepare("select * from AgentRun where purpose='mj-preview' order by id desc").get()?.status === "succeeded" ? 1 : null, 240000);
const pvDir = path.join(MEDIA, sev.slug, "mj", "pv");
const pvFiles = fs.existsSync(pvDir) ? fs.readdirSync(pvDir).filter((f) => f.endsWith(".mp4")) : [];
ok("shablon ko'rinishlari render qilindi (DATA_DIR)", pv && pvFiles.length >= 15, pvFiles.length);
const pv1 = pvFiles[0] ? info(path.join(pvDir, pvFiles[0])) : {};
ok("ko'rinish qisqa (≤ 2,6 s)", pv1.dur > 1 && pv1.dur <= 2.6, JSON.stringify(pv1));
const mt = pvFiles[0] ? fs.statSync(path.join(pvDir, pvFiles[0])).mtimeMs : 0;
await page.goto(C(`&tool=expert&a=${aV.id}`));
const vids = await page.locator("[data-testid=mj-tpl-video]").count();
ok("galereyada jonli (animatsion) ko'rinishlar", vids >= 15, vids);
await page.click("[data-testid=mj-make-previews]");
await wait(() => db.prepare("select * from AgentRun where purpose='mj-preview' order by id desc").get()?.status === "succeeded" ? 1 : null, 60000);
ok("ikkinchi marta keshdan (qayta render yo'q)", fs.statSync(path.join(pvDir, pvFiles[0])).mtimeMs === mt);
await page.fill("[data-testid=mj-title]", "[mj-test] expert");
await page.click("[data-testid=mj-chip-broll] button[data-v=motion]");
await page.click("[data-testid=mj-apply-qizil-lenta]");
const je = await wait(() => { const j = lastJob("expert"); return j?.itemId ? j : null; }, 20000);
const it0 = je && db.prepare("select * from ContentItem where id=?").get(je.itemId);
ok("expert → kontent (production expert, video nusxa)", it0?.production === "expert" && it0.rawVideo && fs.existsSync(path.join(MEDIA, it0.rawVideo)), JSON.stringify(it0 ?? {}).slice(0, 120));
const plan = await wait(() => { const i = db.prepare("select chainState from ContentItem where id=?").get(je.itemId); if (i?.chainState === "awaiting_script") return JSON.parse(db.prepare("select payloadJson p from ContentVersion where itemId=? and kind='script' and isCurrent=1").get(je.itemId).p); if (i?.chainState === "failed") return { failed: true }; return null; });
ok("reja: zoom standart o'chiq", plan && !plan.failed && (plan.zooms ?? []).length === 0, JSON.stringify(plan?.zooms));
ok("reja: FX qatlami (shablon) va yuz chizig'i", (plan?.fx ?? []).length > 0 && Array.isArray(plan?.face_band), JSON.stringify((plan?.fx ?? []).map((x) => x.kind)));
ok("reja: shablon caption uslubi (y ulushi, yuzdan past)", typeof plan?.caption_style?.y === "number" && plan.caption_style.y > (plan.face_band?.[1] ?? 0), JSON.stringify(plan?.caption_style ?? {}).slice(0, 140));
ok("reja: nutq himoyasi hisoboti", plan?.mj_report?.speech && typeof plan.mj_report.speech.coverage === "number", JSON.stringify(plan?.mj_report?.speech));
await page.goto(C(`&tool=expert&a=${aV.id}`));
const ecard = page.locator(`[data-testid=mj-job-${je.id}]`);
ok("natijada: reja tasdig'i kutilmoqda", (await ecard.getAttribute("data-status")) === "awaiting_plan");
await ecard.locator("[data-testid=mj-approve]").click();
const vid = await wait(() => { const v = db.prepare("select payloadJson p from ContentVersion where itemId=? and kind='video' and isCurrent=1").get(je.itemId); return v ? JSON.parse(v.p) : null; }, 240000);
const iv = vid?.mp4 ? info(path.join(MEDIA, vid.mp4)) : {};
ok("expert video render (FX + caption): 1080×1920", iv.w === 1080 && iv.h === 1920 && iv.dur > 1, JSON.stringify(iv));
ok("QA hisoboti: kontakt varag'i, LUFS, pauzalar", vid?.qa_report?.contact_sheet && fs.existsSync(path.join(MEDIA, vid.qa_report.contact_sheet)) && "lufs" in vid.qa_report && Array.isArray(vid.qa_report.long_pauses), JSON.stringify(vid?.qa_report ?? {}).slice(0, 160));
ok("expert: 720p nusxa", vid?.preview && fs.existsSync(path.join(MEDIA, vid.preview)), vid?.preview);
await wait(() => db.prepare("select chainState from ContentItem where id=?").get(je.itemId)?.chainState === "done", 120000);
await page.goto(C(`&tool=expert&a=${aV.id}`));
ok("UI: QA hisoboti ko'rinadi", await page.locator(`[data-testid=mj-job-${je.id}] [data-testid=mj-qa]`).isVisible());

// ---------- 7. Avto: 2 klip → bitta video (rejissyor) ----------
const k1 = await put(c1), k2 = await put(c2);
await page.goto(C("&tool=auto"));
const isOn = async (id) => (await page.locator(`[data-testid=mj-asset-${id}]`).getAttribute("class")).includes("on");
for (const a of await page.locator("[data-testid^=mj-asset-]").all()) { const id = Number((await a.getAttribute("data-testid")).slice(9)); const want = id === k1.id || id === k2.id; if ((await isOn(id)) !== want) await a.locator("button").first().click(); }
await page.click("[data-testid=mj-run]");
const ja = await wait(() => { const j = lastJob("auto"); return j && ["done", "failed"].includes(j.status) ? j : null; }, 180000);
const ra = JSON.parse(ja?.resultJson || "{}"); const ia = ra.mp4 ? info(path.join(MEDIA, ra.mp4)) : {};
ok("avto: bitta video (crossfade bilan)", ja?.status === "done" && ia.w === 1080 && ia.h === 1920 && ia.dur > 2 && ia.dur < 3.6, ja?.error ?? JSON.stringify(ia));
ok("avto: rejissyor tartibi (2 bo'lak)", (ra.order ?? []).length === 2, JSON.stringify(ra.order));

// ---------- 8. Karusel: uslub galereyasi (10), janr, rasm manbasi → kontent ----------
await page.goto(C("&tool=karusel"));
ok("karusel: 10 uslub", (await page.locator("[data-testid=mj-karusel-gallery] .mj-ks").count()) >= 10);
ok("karusel: 6 janr", (await page.locator("[data-testid=mj-chip-genre] button").count()) === 6);
await page.click("[data-testid=mj-kar-neon]");
await page.click("[data-testid=mj-chip-genre] button[data-v=fakt]");
await page.fill("[data-testid=mj-note]", "[mj-test] karusel: 5 ta fakt");
await page.click("[data-testid=mj-run]");
const jk = await wait(() => { const j = lastJob("karusel"); return j?.itemId ? j : null; }, 20000);
const ik = jk && db.prepare("select * from ContentItem where id=?").get(jk.itemId);
ok("karusel → kontent (carousel) + uslub parametri", ik?.format === "carousel" && JSON.parse(jk.paramsJson).template === "neon" && JSON.parse(jk.paramsJson).pace === "fakt", JSON.stringify(jk?.paramsJson));

// ---------- 9. Uslub o'rgatish ----------
await page.goto(`${B}/studio/uslub?brand=${sev.slug}`);
ok("Uslub o'rgatish ochildi (5 kutubxona)", (await page.locator(".uk-kinds button").count()) === 5);
const sV = await put(vert);
await page.reload();
await page.click("[data-testid=uk-kind-caption]");
await page.click(`[data-testid=uk-asset-${sV.id}] button`);
await page.fill("[data-testid=uk-note]", "Subtitr ko'rinishi yoqdi");
await page.click("[data-testid=uk-submit]");
const sm = await wait(() => { const s = db.prepare("select * from MjSample where brandId=? order by id desc").get(sev.id); return s && ["asking", "failed", "learned"].includes(s.status) ? s : null; }, 120000);
ok("namuna o'lchandi va savol berildi", sm?.status === "asking" && JSON.parse(sm.analysisJson).questions.length >= 2, sm?.error ?? sm?.status);
const dos = JSON.parse(sm?.dossierJson || "{}");
ok("kadr-kadr dosye (kadrlar, kesim, palitra)", (dos.frames ?? []).length >= 3 && typeof dos.metrics?.cuts_per_10s === "number" && (dos.metrics?.palette ?? []).length > 0, JSON.stringify(dos.metrics ?? {}).slice(0, 140));
await page.reload();
const sc = page.locator(`[data-testid=uk-sample-${sm.id}]`);
ok("UI: dosye kadrlari va savollar", (await sc.locator("[data-testid=uk-dossier] img").count()) >= 3 && await sc.locator("[data-testid=uk-questions]").isVisible());
await sc.locator("[data-testid=uk-opt-qism]").first().click();
await sc.locator("[data-testid=uk-name]").fill("Sariq ritm sinov");
await sc.locator("[data-testid=uk-finalize]").click();
const ln = await wait(() => { const s = db.prepare("select * from MjSample where id=?").get(sm.id); return s && ["learned", "failed"].includes(s.status) ? s : null; }, 120000);
const lt = ln?.templateId && db.prepare("select * from MjTemplate where id=?").get(ln.templateId);
ok("o'rganildi → caption kutubxonasida shablon", ln?.status === "learned" && lt?.kind === "caption" && lt.source === "learned" && lt.name === "Sariq ritm sinov", ln?.error ?? lt?.name);
const skill = lt && path.resolve("agents-pack/.claude/skills", lt.skill, "SKILL.md");
ok("o'z SKILL.md fayli", skill && fs.existsSync(skill) && fs.readFileSync(skill, "utf8").includes("name: learned-"), skill);
// to'liq ko'chirish — savolsiz
const sK = await put(c1);
await page.reload();
await page.click("[data-testid=uk-kind-karusel]");
await page.click(`[data-testid=uk-asset-${sK.id}] button`);
await page.fill("[data-testid=uk-note]", "to'liq ko'chir");
await page.click("[data-testid=uk-submit]");
const cp = await wait(() => { const s = db.prepare("select * from MjSample where brandId=? and kind='karusel' order by id desc").get(sev.id); return s && ["learned", "failed"].includes(s.status) ? s : null; }, 120000);
ok("«to'liq ko'chir» — savolsiz o'rganildi (karusel)", cp?.status === "learned", cp?.error ?? cp?.status);
await page.reload();
ok("o'rganilgan ro'yxat va hisoblagich", (await page.locator("[data-testid=uk-learned] .uk-s").count()) >= 2 && (await page.textContent("[data-testid=uk-total-t]")) === "2", await page.textContent("[data-testid=uk-counts]"));
// generatorlar ishlatadi: markaz caption galereyasida va karusel galereyasida
await page.goto(C(`&tool=caption&a=${aV.id}`));
ok("o'rganilgan caption markazda", await page.locator(`[data-testid="mj-cap-mj:${lt.id}"]`).isVisible());
await page.goto(C("&tool=karusel"));
ok("o'rganilgan karusel markazda", await page.locator(`[data-testid="mj-kar-mj:${cp.templateId}"]`).isVisible());

// ---------- 10. Bosh vidjeti, navigatsiya, RU ----------
db.prepare("delete from StudioUi").run();
await page.goto(`${B}/studio?brand=${sev.slug}`);
const w = page.locator("[data-testid=st-w-uslub]");
ok("Bosh: «Uslub o'rgatish» vidjeti (N shablon · M namuna)", await w.isVisible() && /2\s*shablon\s*·\s*\d+\s*namuna/.test(await w.textContent()), await w.textContent().catch(() => ""));
await page.goto(`${B}/studio/kontent?brand=${sev.slug}`);
ok("Kontent: markazga havola", await page.locator("[data-testid=st-to-videomontaj]").isVisible());
await page.goto(`${B}/montaj`);
ok("Content Lab: Videomontaj markazi yorlig'i", (await page.textContent("[data-testid=lab-tabs]")).includes("Videomontaj markazi"));
const user = db.prepare("select * from User where login='sevara'").get();
db.prepare("update UserPrefs set lang='ru' where userId=?").run(user.id);
await page.goto(C(`&tool=caption&a=${aV.id}`));
await sleep(800);
const ru = await page.textContent("body");
ok("RU: markaz tarjima qilingan", ru.includes("Центр видеомонтажа") && ru.includes("Стили субтитров"), ru.match(/Videomontaj markazi|Центр видеомонтажа/)?.[0]);
db.prepare("update UserPrefs set lang='uz' where userId=?").run(user.id);
ok("JS xatosi yo'q", jsErr.length === 0, jsErr.join(" | "));

await br.close();
const pass = res.filter((r) => r[0] === "PASS").length;
for (const r of res) console.log(r[0], r[1], r[0] === "FAIL" ? "— " + r[2] : "");
console.log(`\n${pass}/${res.length} PASS`);
fs.rmSync(tmp, { recursive: true, force: true });
process.exit(pass === res.length ? 0 : 1);
