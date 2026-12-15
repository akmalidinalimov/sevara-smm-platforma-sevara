// Kontent zavodi — modul E: yordamchi chat, tezkor javoblar, tasdiqli amallar, ovozli buyruq, profil ajratish, MCP konnektor.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import path from "node:path";
const B = process.env.BASE_URL ?? "http://localhost:3100"; const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 200)]);
const D = (await import("better-sqlite3")).default;
const DBF = process.env.TEST_DB ?? "data/app.db";
const db = new D(DBF);
const brand = (slug) => db.prepare("select * from Brand where slug=?").get(slug);
const sev = brand("sevara-shuhratbekovna"), gl = brand("greenleaf");
const T = Date.now();

// ── Sinov ma'lumoti: bank g'oyalari (hook bilan), ssenariy kutayotgan kontent, haftalik reja
db.prepare("delete from CfMessage where brandId in (?, ?)").run(sev.id, gl.id);
db.prepare("insert or replace into CfSetting (brandId, enabled, autopilot, bankTarget, lastJson, learnJson, updatedAt) values (?, 1, 0, 50, '{}', '{}', ?)").run(sev.id, T);
const hooks = JSON.stringify(["A", "B", "C", "D", "E"].map((k) => ({ key: k, type: "t", text: `${k} hook matni` })));
const addIdea = (topic, extra = {}) => db.prepare("insert into CfIdea (brandId, topic, format, length, hooksJson, status, source, star, createdAt, updatedAt) values (?, ?, ?, ?, ?, 'bank', 'agent', 0, ?, ?)").run(extra.brandId ?? sev.id, topic, extra.format ?? "reels", "short", extra.hooks ?? hooks, T, T).lastInsertRowid;
const i1 = Number(addIdea("Uyda o'tirgan onaning birinchi daromadi"));
const i2 = Number(addIdea("4 farzand bilan vaqtni boshqarish", { hooks: "[]" }));
const i3 = Number(addIdea("Greenleaf shampunini tanlash", { brandId: gl.id }));
const item = Number(db.prepare("insert into ContentItem (brandId, format, title, ideaText, status, chainState, source, planItem, pillar, placement, createdAt, updatedAt) values (?, 'reels', 'Zavod ssenariy sinovi', ?, 'draft', 'awaiting_script', 'agency', 0, '', 'organic', ?, ?)").run(sev.id, `[zavod:g${i1}] sinov`, T, T).lastInsertRowid);
db.prepare("insert into CfWeek (brandId, weekStart, ideaIds, status, createdAt) values (?, '2026-12-14', ?, 'draft', ?)").run(sev.id, JSON.stringify([i1, i2]), T);

const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const ctx = await br.newContext({ viewport: { width: 1360, height: 900 }, permissions: ["microphone"] });
const page = await ctx.newPage();
const jsErr = []; page.on("pageerror", (e) => jsErr.push(e.message));
await page.goto(B + "/login"); await page.fill("input[name=login]", "sevara"); await page.fill("input[name=password]", process.env.TEST_PW);
await page.click("button[type=submit], button:has-text('Kirish')"); await page.waitForURL((u) => !u.pathname.startsWith("/login"));

const U = `/zavod?brand=${sev.slug}&tab=yordamchi`;
const replies = () => page.locator("[data-testid=ya-reply]");
const lastReply = () => replies().last();
async function say(text) {
  const n = await replies().count();
  await page.fill("[data-testid=ya-input]", text); await page.click("[data-testid=ya-send]");
  await page.waitForFunction((k) => document.querySelectorAll("[data-testid=ya-reply]").length > k || !!document.querySelector("[data-testid=ya-err]"), n, { timeout: 30000 }).catch(() => {});
  return (await replies().count()) > n ? await lastReply().textContent() : "";
}
const msgs = (role) => db.prepare("select * from CfMessage where brandId=? and role=? order by id").all(sev.id, role);

await page.goto(B + U);
ok("Yordamchi tabi bor", (await page.locator("[data-testid=zavod-tabs] a", { hasText: "Yordamchi" }).count()) === 1);
ok("chat ochildi, bo'sh holat", await page.locator("[data-testid=ya-empty]").isVisible());
ok("mikrofon tugmasi", await page.locator("[data-testid=ya-mic]").isVisible());
ok("tezkor tugmalar", (await page.locator("[data-testid=ya-quick]").count()) >= 3);

// 1. Tezkor javob: nima kutyapti (Claude'siz)
await page.locator("[data-testid=ya-quick]", { hasText: "Nima kutyapti" }).click();
await page.waitForSelector("[data-testid=ya-reply]");
let t = await lastReply().textContent();
ok("kutyapti: haftalik reja", t.includes("Haftalik reja") && t.includes("2026-12-14"), t);
ok("kutyapti: hook tanlanmagan", t.includes("hook tanlanmagan") && t.includes(`#${i1}`), t);
ok("kutyapti: ssenariy tasdig'i", t.includes("ssenariy tasdiq") && t.includes("Zavod ssenariy sinovi"), t);
ok("kutyapti: havolalar", (await lastReply().locator("[data-testid=ya-open]").count()) >= 3);
ok("ssenariy havolasi to'g'ri", (await lastReply().locator(`a[href='/kontent/${item}']`).count()) === 1);
ok("tezkor javob agentsiz", db.prepare("select count(*) c from AgentRun where purpose='cf-assistant'").get().c === 0);

// 2. Haftalik reja
t = await say("Haftalik rejani ko'rsat");
ok("hafta: 2 g'oya ro'yxati", t.includes("2026-12-14") && t.includes("1. Uyda o'tirgan") && t.includes("2. 4 farzand"), t);

// 3. Tezkor g'oya qo'shish — tasdiqsiz qo'shilmaydi
const before = db.prepare("select count(*) c from CfIdea where brandId=?").get(sev.id).c;
t = await say("G'oya qo'sh: Ona va biznes — kun tartibi");
ok("g'oya taklifi tasdiq so'raydi", t.includes("Tasdiqlasangiz") && (await lastReply().locator("[data-testid=ya-do]").count()) === 1, t);
ok("tasdiqsiz bazaga yozilmadi", db.prepare("select count(*) c from CfIdea where brandId=?").get(sev.id).c === before);
await lastReply().locator("[data-testid=ya-do]").click();
await page.waitForFunction(() => [...document.querySelectorAll("[data-testid=ya-status]")].some((e) => e.textContent.includes("bajarildi")));
const added = db.prepare("select * from CfIdea where brandId=? order by id desc limit 1").get(sev.id);
ok("Bajarish → bankka qo'shildi (+5 hook ishi)", db.prepare("select count(*) c from AgentRun where purpose='cf-ideagen-hooks'").get().c >= 1 && added.topic === "Ona va biznes — kun tartibi" && added.status === "bank" && added.source === "assistant", JSON.stringify(added));
ok("amal holati saqlandi", JSON.parse(msgs("assistant").at(-1).actionsJson)[0].status === "done");

// 4. Erkin savol → cf-assistant agenti (stub)
t = await say("Kredit haqida g'oya yaratib qo'sh");
ok("agent javobi keldi", t.includes("bankka qo'shishni taklif"), t);
ok("agent params (A kelishuvi: dnk, insight, series, bank)", !t.includes("PARAMS_XATO"), t);
ok("agent ishi jurnalda", db.prepare("select count(*) c from AgentRun where purpose='cf-assistant' and status='succeeded'").get().c >= 1);
const run = db.prepare("select * from AgentRun where purpose='cf-assistant' order by id desc").get();
const env = JSON.parse(run.outputJson ?? "{}");
ok("agent natijasi saqlandi", env.reply?.length > 0 && Array.isArray(env.actions));
await lastReply().locator("[data-testid=ya-do]").click();
await page.waitForFunction(() => document.querySelectorAll("[data-testid=ya-status]").length >= 2);
ok("agent taklifi bajarildi", !!db.prepare("select id from CfIdea where brandId=? and topic like 'Stub g''oya:%'").get(sev.id));

// 5. Xavfli/noto'g'ri amallar filtrlanadi
t = await say("Birinchi g'oyani yulduz bilan navbatga qo'y");
const acts = await lastReply().locator("[data-testid=ya-action]").count();
ok("noma'lum va yo'q g'oya amallari tashlandi", acts === 1, `amallar=${acts}`);
const topId = db.prepare("select id from CfIdea where brandId=? and status='bank' order by star desc, id desc").get(sev.id).id;
await lastReply().locator("[data-testid=ya-do]").click();
await page.waitForFunction(() => document.querySelectorAll("[data-testid=ya-status]").length >= 3);
ok("★ qo'yildi", db.prepare("select star from CfIdea where id=?").get(topId).star === 1);
ok("publish amali yo'q", !msgs("assistant").some((m) => m.actionsJson.includes("publish")));

// 6. Bekor
t = await say("Shu g'oyani rad et");
const rejId = JSON.parse(msgs("assistant").at(-1).actionsJson)[0]?.idea_id;
await lastReply().locator("[data-testid=ya-cancel]").click();
await page.waitForFunction(() => [...document.querySelectorAll("[data-testid=ya-status]")].some((e) => e.textContent.includes("bekor")));
ok("Bekor → g'oya bankda qoldi", rejId && db.prepare("select status from CfIdea where id=?").get(rejId).status === "bank");
ok("ikkinchi marta bosib bo'lmaydi", (await lastReply().locator("[data-testid=ya-do]").count()) === 0);

// 7. Hook tanlash
await say("Qaysi hook yaxshi? Tanlab ber");
const hookId = JSON.parse(msgs("assistant").at(-1).actionsJson)[0]?.idea_id;
await lastReply().locator("[data-testid=ya-do]").click();
await page.waitForFunction(() => [...document.querySelectorAll("[data-testid=ya-status]")].length >= 5);
const hi = db.prepare("select * from CfIdea where id=?").get(hookId);
// integratsiya: yordamchidagi tasdiq = 1-tasdiq → g'oya darhol ishlab chiqarishga (C modul)
ok("hook B tanlandi va ishlab chiqarishga berildi", hi.hookKey === "B" && hi.hookText === JSON.parse(hi.hooksJson).find((h) => h.key === "B")?.text && hi.status === "production" && !!hi.itemId, JSON.stringify({ k: hi.hookKey, s: hi.status }));

// 7b. Seriya qo'shish va haftani tasdiqlash (Hafta tabiga havola)
await say("Yangi seriya qo'sh");
await lastReply().locator("[data-testid=ya-do]").click();
await page.waitForFunction(() => [...document.querySelectorAll("[data-testid=ya-status]")].length >= 6);
ok("seriya qo'shildi", !!db.prepare("select id from CfSeries where brandId=? and name='Ona va biznes' and format='reels'").get(sev.id));
await say("Haftani tasdiqla");
ok("hafta tasdig'i — faqat Hafta tabiga havola, yo'q hafta tashlandi", (await lastReply().locator("[data-testid=ya-open]").count()) === 1 && (await lastReply().locator("[data-testid=ya-do]").count()) === 0 && (await lastReply().locator("a[href*='tab=hafta']").count()) === 1);
ok("hafta o'zgarmadi", db.prepare("select status from CfWeek where brandId=? order by id desc").get(sev.id).status === "draft");

// 8. Bankni to'ldirish: tashqi havola tashlanadi, ichki qoladi
await say("Bankni to'ldir");
ok("tashqi havola tashlandi", (await lastReply().locator("a[href^='http']").count()) === 0 && (await lastReply().locator("[data-testid=ya-open]").count()) === 1);
await lastReply().locator("[data-testid=ya-do]").click();
await page.waitForFunction(() => [...document.querySelectorAll("[data-testid=ya-status]")].length >= 7);
const bf = JSON.parse(msgs("assistant").at(-1).actionsJson)[0];
ok("bank_fill: modul ulangan bo'lsa ishga tushadi, aks holda aniq xabar", (bf.status === "done" && db.prepare("select count(*) c from AgentRun where purpose='cf-ideagen'").get().c >= 1) || (bf.status === "failed" && bf.result.includes("ulanmagan")), JSON.stringify(bf));

// 9. Xato holati
await page.fill("[data-testid=ya-input]", "STUB_XATO"); await page.click("[data-testid=ya-send]");
await page.waitForFunction(() => document.querySelector("[data-testid=ya-err]")?.textContent?.includes("Javob olinmadi"), null, { timeout: 30000 }).catch(() => {});
ok("agent xatosi ko'rsatiladi", ((await page.locator("[data-testid=ya-err]").textContent().catch(() => "")) ?? "").includes("Javob olinmadi"));

// 10. Ovoz API
const wav = (() => { const sr = 16000, n = sr; const b = Buffer.alloc(44 + n * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 8) * 8000), 44 + i * 2); return b; })();
let r = await page.request.post(B + "/api/zavod/voice", { headers: { "content-type": "audio/wav" }, data: wav });
let j = await r.json();
ok("ovoz → matn", r.status() === 200 && j.text?.length > 5, JSON.stringify(j));
r = await page.request.post(B + "/api/zavod/voice", { headers: { "content-type": "text/plain" }, data: "salom" });
ok("noto'g'ri format rad etildi", r.status() === 400);
const anon = await br.newContext();
r = await anon.request.post(B + "/api/zavod/voice", { headers: { "content-type": "audio/wav" }, data: wav });
ok("kirishsiz ovoz yo'q", r.status() === 401);
await anon.close();

// 11. Brauzerda mikrofon (soxta qurilma) → matn → yordamchi
const nU = msgs("user").length;
await page.click("[data-testid=ya-mic]");
await page.waitForSelector("[data-testid=ya-rec]", { timeout: 5000 }).catch(() => {});
ok("yozish boshlandi", await page.locator("[data-testid=ya-rec]").isVisible().catch(() => false));
await page.waitForTimeout(1500);
await page.click("[data-testid=ya-mic]");
await page.waitForFunction((k) => document.querySelectorAll("[data-testid=ya-user]").length > k, nU, { timeout: 120000 }) /* Whisper birinchi yuklanishi sekin */.catch(() => {});
await page.waitForFunction(() => !document.querySelector("[data-testid=ya-typing]"), null, { timeout: 30000 }).catch(() => {});
const vu = msgs("user").at(-1);
ok("ovozli xabar saqlandi (🎙)", vu && vu.voice === 1 && (await page.locator("[data-testid=ya-voice]").count()) >= 1, JSON.stringify(vu?.text));
ok("ovozli javob qisqa uslubda", (msgs("assistant").at(-1)?.text ?? "").startsWith("Ovozli savolingizga javob"), msgs("assistant").at(-1)?.text);

// 12. Profillar alohida
await page.goto(B + `/zavod?brand=${gl.slug}&tab=yordamchi`);
ok("Greenleaf suhbati alohida (bo'sh)", await page.locator("[data-testid=ya-empty]").isVisible());
t = await say("Bankda nima bor?");
ok("Greenleaf banki faqat o'ziniki", t.includes("Greenleaf shampunini") && !t.includes("Uyda o'tirgan"), t);
await page.goto(B + U);
ok("Sevara suhbati joyida", (await replies().count()) >= 10);

// 13. Zavod o'chiq bo'lsa
db.prepare("update CfSetting set enabled=0 where brandId=?").run(sev.id);
t = await say("Ertangi reja qanday?");
ok("o'chiq zavodda agent chaqirilmaydi", t.includes("o'chirilgan"), t);
db.prepare("update CfSetting set enabled=1 where brandId=?").run(sev.id);

// 14. Yangi suhbat
const total = db.prepare("select count(*) c from CfMessage where brandId=?").get(sev.id).c;
await page.click("[data-testid=ya-new]");
await page.waitForSelector("[data-testid=ya-empty]");
ok("yangi suhbat: ekran tozalandi, tarix o'chirilmadi", db.prepare("select count(*) c from CfMessage where brandId=?").get(sev.id).c === total + 1);
ok("jurnal yozildi", db.prepare("select count(*) c from AuditLog where action='zavod_assistant_action'").get().c >= 4);

// 15. Telefon
await page.setViewportSize({ width: 390, height: 844 }); await page.reload();
ok("telefonda surishsiz", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
ok("JS xatosiz", jsErr.length === 0, jsErr.join(" | "));
await br.close();

// 16. MCP konnektor (stdio)
async function mcp(calls, envx = {}) {
  const ch = spawn(process.execPath, [path.resolve("scripts/zavod-mcp.mjs")], { env: { ...process.env, ZAVOD_DB: path.resolve(DBF), ...envx } });
  let buf = ""; const out = [];
  ch.stdout.on("data", (d) => { buf += d; let k; while ((k = buf.indexOf("\n")) >= 0) { out.push(JSON.parse(buf.slice(0, k))); buf = buf.slice(k + 1); } });
  for (const [i, c] of calls.entries()) ch.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: i + 1, ...c }) + "\n");
  ch.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
  for (let w = 0; w < 100 && out.length < calls.length; w++) await new Promise((r) => setTimeout(r, 50));
  ch.kill();
  return out.sort((a, b) => a.id - b.id);
}
const call = (name, args = {}) => ({ method: "tools/call", params: { name, arguments: args } });
const body = (o) => { try { return JSON.parse(o.result.content[0].text); } catch { return o?.result?.content?.[0]?.text; } };
const m = await mcp([
  { method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } },
  { method: "tools/list" },
  call("zavod_overview"), call("list_ideas", { profile: "sevara", query: "uyda o'tirgan" }), call("get_idea", { id: i1 }), call("pending_approvals", { profile: sev.slug }),
  call("week_plan", { profile: sev.slug }), call("add_idea", { profile: "greenleaf", topic: "MCP sinov g'oyasi", format: "carousel" }), call("star_idea", { id: i3 }),
  call("approve_hook", { id: i1, key: "A" }), call("list_ideas", { profile: "yoq-profil" }),
]);
ok("MCP initialize", m[0]?.result?.serverInfo?.name === "sevara-kontent-zavodi" && m[0].result.protocolVersion === "2025-06-18");
const names = (m[1]?.result?.tools ?? []).map((x) => x.name);
ok("MCP 8 vosita, joylash/tasdiq yo'q", names.length === 8 && !names.some((n) => /publish|approve|delete|joyla/.test(n)), names.join(","));
const ov = body(m[2]);
ok("MCP overview 2 profil", ov?.profillar?.length >= 2 && ov.profillar.find((p) => p.slug === sev.slug)?.kutyapti?.ssenariy >= 1, JSON.stringify(ov).slice(0, 200));
ok("MCP list_ideas (nom bo'yicha profil)", body(m[3])?.ideas?.some((i) => i.id === i1) && !body(m[3]).ideas.some((i) => i.id === i3));
ok("MCP get_idea 5 hook", body(m[4])?.hooks_full?.length === 5);
ok("MCP pending_approvals", body(m[5])?.ssenariy_tasdigi?.[0]?.item_id === item && body(m[5]).haftalik_reja?.ideas === 2);
ok("MCP week_plan", body(m[6])?.ideas?.length === 2 && body(m[6]).status === "draft");
const mi = db.prepare("select * from CfIdea where topic='MCP sinov g''oyasi'").get();
ok("MCP add_idea → bank (Greenleaf)", mi && mi.brandId === gl.id && mi.status === "bank" && mi.format === "carousel");
ok("MCP bildirishnoma", db.prepare("select count(*) c from Notification where text like 'Claude ilovasidan%'").get().c >= 1);
ok("MCP star_idea", db.prepare("select star from CfIdea where id=?").get(i3).star === 1);
ok("MCP tasdiqlash vositasi yo'q", m[9]?.result?.isError === true);
ok("MCP noto'g'ri profil xatosi", m[10]?.result?.isError === true && String(m[10].result.content[0].text).includes("topilmadi"));
const ro = await mcp([{ method: "tools/list" }, call("add_idea", { topic: "o'qish rejimi" })], { ZAVOD_MCP_READONLY: "1" });
ok("MCP faqat-o'qish rejimi", ro[0]?.result?.tools?.length === 6 && ro[1]?.result?.isError === true);

for (const x of res) console.log(x.join(" | "));
console.log(`${res.filter((x) => x[0] === "PASS").length}/${res.length} o'tdi`);
