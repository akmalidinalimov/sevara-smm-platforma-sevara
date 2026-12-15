// M0 tizim tekshiruvlari. Ham `npm run doctor` (CLI), ham /api/health ishlatadi.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();
const ok = (id, title, detail) => ({ id, title, ok: true, detail });
const bad = (id, title, detail, fix) => ({ id, title, ok: false, detail, fix });

export function checkNode() {
  const major = Number(process.versions.node.split(".")[0]);
  const t = "Node.js versiyasi";
  if (major >= 24) return ok("node", t, `v${process.versions.node}`);
  if (major >= 22) return ok("node", t, `v${process.versions.node} (ishlaydi; tavsiya: 24 LTS)`);
  return bad("node", t, `v${process.versions.node}`, "nodejs.org dan Node.js 24 LTS ni o'rnating");
}

export function checkEnv() {
  const t = ".env fayli";
  if (!existsSync(/*turbopackIgnore: true*/ join(ROOT, ".env"))) return bad("env", t, "topilmadi", ".env.example faylidan nusxa oling va nomini .env qiling");
  const need = ["DATABASE_URL", "DATA_DIR", "AGENT_RUNNER"];
  const miss = need.filter((k) => !process.env[k]);
  if (miss.length) return bad("env", t, "bo'sh: " + miss.join(", "), ".env ichida shu qatorlarni to'ldiring");
  const par = Number(process.env.MAX_PARALLEL_RUNS || 2);
  if (!(par >= 1 && par <= 3)) return bad("env", t, `MAX_PARALLEL_RUNS=${process.env.MAX_PARALLEL_RUNS}`, "1 dan 3 gacha son yozing (standart 2)");
  return ok("env", t, `bor · agent rejimi: ${process.env.AGENT_RUNNER} · parallel: ${par} · DATA_DIR: ${process.env.DATA_DIR}`);
}

export function checkAgentsPack() {
  const t = "Agentlar jamoasi (agents-pack)";
  const dir = join(ROOT, "agents-pack", ".claude", "agents");
  const sch = join(ROOT, "agents-pack", "schemas");
  if (!existsSync(dir)) return bad("agents", t, "papka topilmadi", "agents-pack papkasini loyiha ildiziga qo'ying");
  const a = readdirSync(/*turbopackIgnore: true*/ dir).filter((f) => f.endsWith(".md")).length;
  const s = existsSync(sch) ? readdirSync(/*turbopackIgnore: true*/ sch).filter((f) => f.endsWith(".json")).length : 0;
  if (a < 14 || s < 14) return bad("agents", t, `${a} agent, ${s} sxema (14 tadan bo'lishi kerak)`, "agents-pack ni qayta nusxalang");
  return ok("agents", t, `${a} agent, ${s} sxema`);
}

export function checkSpec() {
  const t = "Spec va prototip";
  const s = existsSync(/*turbopackIgnore: true*/ join(ROOT, "spec", "SPEC.md")), p = existsSync(/*turbopackIgnore: true*/ join(ROOT, "spec", "prototype.html"));
  return s && p ? ok("spec", t, "spec/SPEC.md + spec/prototype.html") : bad("spec", t, `${s ? "" : "SPEC.md "}${p ? "" : "prototype.html "}yo'q`, "spec/ papkasiga ikkala faylni qo'ying");
}

export function checkChromium() {
  const t = "Playwright Chromium (slayd PNG/PDF uchun)";
  try {
    const exe = spawnSync(/*turbopackIgnore: true*/ process.execPath, ["-e", "console.log(require('playwright').chromium.executablePath())"], { encoding: "utf8", timeout: 20000 }).stdout.trim();
    if (exe && existsSync(exe)) return ok("chromium", t, "o'rnatilgan");
    return bad("chromium", t, "o'rnatilmagan", "npx playwright install chromium");
  } catch { return bad("chromium", t, "tekshirib bo'lmadi", "npx playwright install chromium"); }
}

export function checkClaude({ ping = false } = {}) {
  const t = "Claude Code (agentlar shu orqali ishlaydi)";
  const rawBin = process.env.CLAUDE_BIN || "claude";
  // .mjs/.js (sinov stub'i) — node orqali; aks holda Windows'da shell orqali (claude.cmd/.exe)
  const isScript = /\.(mjs|cjs|js)$/i.test(rawBin);
  const bin = isScript ? process.execPath : rawBin;
  const pre = isScript ? [rawBin] : [];
  const sh = !isScript && process.platform === "win32";
  const v = spawnSync(/*turbopackIgnore: true*/ bin, [...pre, "--version"], { encoding: "utf8", timeout: 20000, shell: sh });
  if (v.status !== 0) return bad("claude", t, "claude buyrug'i topilmadi", "Claude Code ni o'rnating: docs.claude.com/claude-code");
  const ver = (v.stdout || "").trim();
  // SPEC D30: kimning hisobida ishlayapti (kalit qiymati hech qachon chiqarilmaydi)
  const mode = process.env.ANTHROPIC_API_KEY ? "API kaliti (.env)" : "obuna (claude /login)";
  if (!ping) return ok("claude", t, `${ver} · hisob: ${mode} · login tekshiruvi: npm run doctor`);
  const r = spawnSync(/*turbopackIgnore: true*/ bin, [...pre, "-p", sh ? '"Reply with exactly: pong"' : "Reply with exactly: pong", "--output-format", "json", "--strict-mcp-config", "--setting-sources", "project"], { encoding: "utf8", timeout: 90000, shell: sh });
  let j = null; try { j = JSON.parse(r.stdout); } catch { /* bo'sh */ }
  if (j && !j.is_error && /pong/i.test(String(j.result))) return ok("claude", t, `${ver} · hisob: ${mode} · javob: pong. Eslatma: real ish faqat agentlikning o'z hisobi bilan (SPEC D30)`);
  const msg = (j && j.result) || (r.stderr || r.stdout || "").slice(0, 160);
  return bad("claude", t, `${ver} · javob olinmadi: ${String(msg).trim()}`, process.env.ANTHROPIC_API_KEY ? ".env dagi ANTHROPIC_API_KEY ni tekshiring (Claude Console → API keys)" : "Terminalda `claude` ni ishga tushiring va obuna bilan kiring (/login)");
}

export async function checkDb() {
  const t = "Ma'lumotlar bazasi (SQLite)";
  const f = (process.env.DATABASE_URL || "").replace(/^file:/, "");
  if (!f) return bad("db", t, "DATABASE_URL bo'sh", ".env ni to'ldiring");
  if (!existsSync(/*turbopackIgnore: true*/ process.cwd() + "/" + f)) return bad("db", t, "baza fayli yaratilmagan", "npm run db:migrate");
  return ok("db", t, f);
}

export function checkFfmpeg() {
  const t = "ffmpeg (reels MP4 video uchun)";
  let bin = process.env.FFMPEG_BIN || "";
  if (!bin) { try { const r = spawnSync(/*turbopackIgnore: true*/ process.execPath, ["-e", "console.log(require('ffmpeg-static'))"], { encoding: "utf8", timeout: 20000 }); bin = r.stdout.trim(); } catch { /* yo'q */ } }
  if (!bin) bin = "ffmpeg";
  const v = spawnSync(/*turbopackIgnore: true*/ bin, ["-version"], { encoding: "utf8", timeout: 20000 });
  return v.status === 0 ? ok("ffmpeg", t, (v.stdout || "").split("\n")[0].slice(0, 60)) : bad("ffmpeg", t, "topilmadi", "npm install (ffmpeg-static paketi o'rnatiladi)");
}

export async function runAll({ ping = false } = {}) {
  return [checkNode(), checkEnv(), await checkDb(), checkSpec(), checkAgentsPack(), checkChromium(), checkFfmpeg(), checkClaude({ ping })];
}
