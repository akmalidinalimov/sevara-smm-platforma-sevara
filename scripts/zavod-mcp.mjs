#!/usr/bin/env node
/**
 * Kontent zavodi — MCP konnektor (modul E). Claude ilovasidan (ovozli rejim ham) zavodni ko'rish va xavfsiz amallar.
 * Transport: stdio (JSON-RPC, har qator bitta xabar). Platforma bazasini to'g'ridan-to'g'ri o'qiydi.
 *
 * Faqat: ko'rish (profillar, g'oyalar, hooklar, tasdiq kutayotganlar, haftalik reja) + xavfsiz yozish (g'oya qo'shish, ★).
 * YO'Q: joylash, ssenariy/kontent/hafta tasdig'i, o'chirish — bular faqat platformada Sevara tomonidan.
 *
 * Claude Desktop (Windows) → Settings → Developer → Edit config → claude_desktop_config.json:
 *   "mcpServers": { "sevara-zavod": { "command": "node",
 *     "args": ["C:\\SEVARA SHUHRATBEKOVNA\\platforma\\app\\scripts\\zavod-mcp.mjs"],
 *     "env": { "ZAVOD_DB": "C:\\SEVARA SHUHRATBEKOVNA\\platforma\\app\\data\\app.db" } } }
 * ZAVOD_DB berilmasa: .env dagi DATABASE_URL (file:./data/app.db) app papkasiga nisbatan.
 * ZAVOD_MCP_READONLY=1 — yozish vositalari umuman ko'rsatilmaydi.
 */
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(APP, "package.json"));
const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const READONLY = process.env.ZAVOD_MCP_READONLY === "1";

function dbPath() {
  if (process.env.ZAVOD_DB) return path.resolve(process.env.ZAVOD_DB);
  let url = process.env.DATABASE_URL;
  if (!url) {
    try { url = fs.readFileSync(path.join(APP, ".env"), "utf8").match(/^DATABASE_URL\s*=\s*"?([^"\n]+)"?/m)?.[1]; } catch { /* .env yo'q */ }
  }
  url = (url || "file:./data/app.db").replace(/^file:/, "");
  return path.isAbsolute(url) ? url : path.resolve(APP, url);
}

let DB = null;
function db() {
  if (DB) return DB;
  const file = dbPath();
  if (!fs.existsSync(file)) throw new Error(`Baza topilmadi: ${file}`);
  const Database = require("better-sqlite3");
  DB = new Database(file, { readonly: READONLY, fileMustExist: true });
  DB.pragma("busy_timeout = 4000");
  return DB;
}

const pj = (s, d) => { try { return s ? JSON.parse(s) : d; } catch { return d; } };
const WD = ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"];
const now = () => { const t = new Date(Date.now() + 5 * 3600e3); return { date: t.toISOString().slice(0, 10), time: t.toISOString().slice(11, 16), weekday: WD[t.getUTCDay()] }; };

function brandOf(slug) {
  const rows = db().prepare("select id, slug, name, contentLang from Brand where status='active' order by id").all();
  if (!rows.length) throw new Error("Faol profil yo'q");
  if (!slug) return rows[0];
  const s = String(slug).toLowerCase();
  const b = rows.find((r) => r.slug === s) ?? rows.find((r) => r.name.toLowerCase().includes(s) || r.slug.includes(s));
  if (!b) throw new Error(`Profil topilmadi: ${slug}. Mavjud: ${rows.map((r) => r.slug).join(", ")}`);
  return b;
}
const short = (i) => ({
  id: i.id, topic: i.topic, format: i.format, length: i.length, funnel: i.funnel, star: !!i.star, status: i.status,
  hooks: pj(i.hooksJson, []).map((h) => `${h.key}: ${h.text}`), hook: i.hookKey ? `${i.hookKey}: ${i.hookText}` : null,
});

function pending(b) {
  const d = db();
  const bank = d.prepare("select * from CfIdea where brandId=? and status='bank' and hookKey is null order by star desc, id desc").all(b.id).filter((i) => pj(i.hooksJson, []).length);
  const scripts = d.prepare("select id, title, format from ContentItem where brandId=? and chainState='awaiting_script' order by id").all(b.id);
  const content = d.prepare("select id, title, format from ContentItem where brandId=? and status='in_review' order by id").all(b.id);
  const week = d.prepare("select * from CfWeek where brandId=? order by id desc limit 1").get(b.id);
  return {
    profile: b.slug,
    hook_tanlash: bank.slice(0, 15).map(short),
    ssenariy_tasdigi: scripts.map((s) => ({ item_id: s.id, title: s.title, format: s.format })),
    kontent_tasdigi: content.map((s) => ({ item_id: s.id, title: s.title, format: s.format })),
    haftalik_reja: week && week.status === "draft" ? { id: week.id, week_start: week.weekStart, ideas: pj(week.ideaIds, []).length } : null,
    eslatma: "Tasdiqlash faqat platformada (Kontent zavodi sahifasi) — bu konnektor tasdiqlamaydi.",
  };
}

const S = { type: "string" };
const P = { type: "string", description: "Profil slug yoki nomi (masalan sevara-shuhratbekovna). Bo'sh — birinchi profil." };
const TOOLS = [
  { name: "zavod_overview", description: "Kontent zavodi holati: bugungi sana (Toshkent), profillar, har profilda bank, ★, ishlab chiqarish, tasdiq kutayotganlar soni. Suhbat boshida shuni chaqiring.", inputSchema: { type: "object", properties: {} }, annotations: { readOnlyHint: true }, run: () => {
    const d = db();
    const brands = d.prepare("select id, slug, name from Brand where status='active' order by id").all();
    return { hozir: now(), profillar: brands.map((b) => {
      const c = (st) => d.prepare("select count(*) c from CfIdea where brandId=? and status=?").get(b.id, st).c;
      const p = pending(b);
      return { slug: b.slug, nom: b.name, bank: c("bank"), star: d.prepare("select count(*) c from CfIdea where brandId=? and status='bank' and star=1").get(b.id).c, ishlab_chiqarishda: c("production"), tayyor: c("done"),
        kutyapti: { hook: p.hook_tanlash.length, ssenariy: p.ssenariy_tasdigi.length, kontent: p.kontent_tasdigi.length, hafta: p.haftalik_reja ? 1 : 0 } };
    }) };
  } },
  { name: "list_ideas", description: "G'oyalar ro'yxati (id, mavzu, format, ★, hooklar). status: bank | production | done | rejected | all. query — mavzu bo'yicha qidiruv.", inputSchema: { type: "object", properties: { profile: P, status: S, query: S, limit: { type: "integer" } } }, annotations: { readOnlyHint: true }, run: (a) => {
    const b = brandOf(a.profile); const st = a.status || "bank"; const q = String(a.query || "").toLowerCase(); const lim = Math.min(Math.max(Number(a.limit) || 30, 1), 80);
    const rows = db().prepare(`select * from CfIdea where brandId=? ${st === "all" ? "" : "and status=?"} order by star desc, id desc`).all(...(st === "all" ? [b.id] : [b.id, st]));
    const out = rows.filter((i) => !q || (i.topic + " " + i.about).toLowerCase().includes(q)).slice(0, lim).map(short);
    return { profile: b.slug, count: out.length, ideas: out };
  } },
  { name: "get_idea", description: "Bitta g'oya to'liq: mavzu, nega ishlaydi, 5 bandli reja, 5 hook (A–E), tanlangan hook, holat.", inputSchema: { type: "object", properties: { id: { type: "integer" } }, required: ["id"] }, annotations: { readOnlyHint: true }, run: (a) => {
    const i = db().prepare("select * from CfIdea where id=?").get(Number(a.id));
    if (!i) throw new Error(`#${a.id} g'oya topilmadi`);
    return { ...short(i), about: i.about, why: i.why, signal: i.signal, cta: i.ctaType, plan: pj(i.planJson, []), hooks_full: pj(i.hooksJson, []), critic: pj(i.criticJson, null), item_id: i.itemId };
  } },
  { name: "list_hooks", description: "Hook tanlashni kutayotgan g'oyalar va ularning 5 ta hooki (A provokatsiya, B shok raqam, C 'siz' muammosi, D savol, E kinoya).", inputSchema: { type: "object", properties: { profile: P } }, annotations: { readOnlyHint: true }, run: (a) => { const b = brandOf(a.profile); return { profile: b.slug, ideas: pending(b).hook_tanlash }; } },
  { name: "pending_approvals", description: "Sevara tasdig'ini kutayotganlar: hook tanlash, ssenariy, tayyor kontent, haftalik reja.", inputSchema: { type: "object", properties: { profile: P } }, annotations: { readOnlyHint: true }, run: (a) => pending(brandOf(a.profile)) },
  { name: "week_plan", description: "Oxirgi haftalik reja: hafta boshi, holat (draft/approved/rejected), 7 g'oya.", inputSchema: { type: "object", properties: { profile: P } }, annotations: { readOnlyHint: true }, run: (a) => {
    const b = brandOf(a.profile); const w = db().prepare("select * from CfWeek where brandId=? order by id desc limit 1").get(b.id);
    if (!w) return { profile: b.slug, week: null, eslatma: "Haftalik reja hali tuzilmagan." };
    const ids = pj(w.ideaIds, []); const ideas = ids.map((id) => db().prepare("select * from CfIdea where id=?").get(id)).filter(Boolean).map(short);
    return { profile: b.slug, week_start: w.weekStart, status: w.status, ideas };
  } },
  { name: "add_idea", description: "G'oyalar bankiga yangi g'oya qo'shish (hook va ssenariyni keyin zavod yozadi). Xavfsiz: hech narsa joylanmaydi. Qo'shishdan oldin mavzuni foydalanuvchiga bir gapda takrorlang.", inputSchema: { type: "object", properties: { profile: P, topic: S, about: S, format: { type: "string", enum: ["reels", "carousel", "post", "stories"] } }, required: ["topic"] }, write: true, run: (a) => {
    const b = brandOf(a.profile); const topic = String(a.topic || "").trim().slice(0, 200);
    if (topic.length < 3) throw new Error("Mavzu juda qisqa");
    const fmt = ["reels", "carousel", "post", "stories"].includes(a.format) ? a.format : "reels"; const t = Date.now();
    const id = db().prepare("insert into CfIdea (brandId, topic, about, format, source, status, createdAt, updatedAt) values (?, ?, ?, ?, 'assistant', 'bank', ?, ?)").run(b.id, topic, String(a.about || "").slice(0, 1000), fmt, t, t).lastInsertRowid;
    notify(b, `Claude ilovasidan g'oya qo'shildi: #${id} ${topic}`, `/zavod?brand=${b.slug}&tab=bank`);
    return { ok: true, id: Number(id), profile: b.slug, topic };
  } },
  { name: "star_idea", description: "Bankdagi g'oyani ★ navbatga qo'yish yoki olib tashlash (star=false). Tasdiq emas — faqat belgi.", inputSchema: { type: "object", properties: { id: { type: "integer" }, star: { type: "boolean" } }, required: ["id"] }, write: true, run: (a) => {
    const i = db().prepare("select * from CfIdea where id=?").get(Number(a.id));
    if (!i) throw new Error(`#${a.id} g'oya topilmadi`);
    if (i.status !== "bank") throw new Error("Faqat bankdagi g'oyaga ★ qo'yiladi");
    db().prepare("update CfIdea set star=?, updatedAt=? where id=?").run(a.star === false ? 0 : 1, Date.now(), i.id);
    return { ok: true, id: i.id, star: a.star !== false };
  } },
];

function notify(b, text, link) {
  const d = db(); const t = Date.now();
  for (const u of d.prepare("select id from User where status='active'").all()) d.prepare("insert into Notification (userId, brandId, kind, text, link, createdAt) values (?, ?, 'ok', ?, ?, ?)").run(u.id, b.id, text, link, t);
}

const visible = () => TOOLS.filter((t) => !(READONLY && t.write));
export async function rpc(msg) {
  const { id, method, params: p = {} } = msg ?? {};
  if (id === undefined || id === null) return null;
  try {
    let result;
    if (method === "initialize") {
      result = { protocolVersion: VERSIONS.includes(p.protocolVersion) ? p.protocolVersion : VERSIONS[0], capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "sevara-kontent-zavodi", version: "1.0" },
        instructions: "Sevaraning Kontent zavodi. Doim o'zbek tilida (lotin), qisqa javob bering. Avval zavod_overview chaqiring. Faqat ko'rish va g'oya qo'shish/★ mumkin; tasdiqlash va joylash faqat platformada — shuni ayting." };
    } else if (method === "ping") result = {};
    else if (method === "tools/list") result = { tools: visible().map(({ run, write, ...t }) => ({ ...t, annotations: t.annotations ?? (write ? { destructiveHint: false, readOnlyHint: false } : undefined) })) };
    else if (method === "tools/call") {
      const t = visible().find((x) => x.name === p.name);
      if (!t) result = { content: [{ type: "text", text: `Noma'lum yoki ruxsat etilmagan vosita: ${p.name}` }], isError: true };
      else {
        try { result = { content: [{ type: "text", text: JSON.stringify(await t.run(p.arguments ?? {}), null, 1) }], isError: false }; }
        catch (e) { result = { content: [{ type: "text", text: String(e?.message ?? e) }], isError: true }; }
      }
    } else if (method === "resources/list" || method === "prompts/list") result = { [method.split("/")[0]]: [] };
    else return { jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } };
    return { jsonrpc: "2.0", id, result };
  } catch (e) {
    return { jsonrpc: "2.0", id, error: { code: -32603, message: String(e?.message ?? e).slice(0, 300) } };
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rl = readline.createInterface({ input: process.stdin });
  rl.on("line", async (line) => {
    if (!line.trim()) return;
    let msg; try { msg = JSON.parse(line); } catch { return process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }) + "\n"); }
    const outs = (await Promise.all((Array.isArray(msg) ? msg : [msg]).map(rpc))).filter(Boolean);
    if (outs.length) process.stdout.write(JSON.stringify(Array.isArray(msg) ? outs : outs[0]) + "\n");
  });
}
