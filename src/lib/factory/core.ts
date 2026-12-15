import fs from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { runClaude } from "@/lib/agent/claude-runner";
import { prepareChainDir } from "@/lib/agent/workdir";
import { PACK_DIR, ensureDir, readAgentsConfig, skillsFor } from "@/lib/agent/paths";
import { brandExport, kick, tashkentToday } from "@/lib/agent/chain";
import { weightFor } from "@/lib/finance";
import { modelFor } from "@/lib/settings";
import { pushNotification } from "@/lib/notify";

/**
 * Kontent zavodi (SPEC v2.4, F70–F78) — umumiy asos.
 * Har modul (bank, ishlab, learn, yordamchi) o'z handler va job'larini registry.ts orqali beradi.
 * Mavjud zanjir navbatidan foydalaniladi (AgentRun, max_parallel_runs, kechki navbat) — purpose "cf-*".
 */

export type Brand = Awaited<ReturnType<typeof db.brand.findUniqueOrThrow>>;
export type Run = Awaited<ReturnType<typeof db.agentRun.findUniqueOrThrow>>;
export type Json = Record<string, unknown>;

export type FactoryHandler = {
  /** agents-pack/.claude/agents/<agent>.md va schemas/<agent>.json */
  agent: string;
  /** egaga ko'rinadigan nom: "g'oyalar banki" */
  label: string;
  /** natija tayyor bo'lganda bildirishnoma havolasi */
  link: (b: Brand) => string;
  /** true — WebSearch ruxsat (tahlilchi, trener) */
  webSearch?: boolean;
  /** envelope.params */
  params: (ctx: { brand: Brand; run: Run; params: Json }) => Promise<Json>;
  /** natijani tekshirish: muammolar ro'yxati (bo'sh = yaxshi). Bitta qayta urinish feedback bilan. */
  verify?: (out: Json, ctx: { brand: Brand; params: Json; envParams: Json }) => string[] | Promise<string[]>;
  /** natijani bazaga yozish */
  save: (ctx: { brand: Brand; run: Run; params: Json; envParams: Json; out: Json; issues: string[] }) => Promise<string | void>;
  /** bildirishnoma yubormaslik (masalan yordamchi javobi) */
  silent?: boolean;
};

export type FactoryJob = {
  name: string;
  /** "minute" — har daqiqa; "daily" — har kuni `at` (Toshkent) dan keyin bir marta; "weekly" — `weekday` (0=yakshanba) kuni `at` dan keyin */
  every: "minute" | "daily" | "weekly";
  at?: string;
  weekday?: number;
  /** faqat autopilot yoqilgan brendlarda */
  autopilot?: boolean;
  /** true — brendlar bo'yicha emas, bir marta (trener) */
  global?: boolean;
  run: (brand: Brand, setting: CfSettingRow) => Promise<void>;
};

export type CfSettingRow = Awaited<ReturnType<typeof getSetting>>;

/** Modul sozlamasi (yo'q bo'lsa yaratiladi). enabled=false — brendda zavod butunlay o'chiq. */
export async function getSetting(brandId: number) {
  return db.cfSetting.upsert({ where: { brandId }, create: { brandId }, update: {} });
}

export function lastOf(s: { lastJson: string }): Record<string, string> {
  try { return JSON.parse(s.lastJson || "{}"); } catch { return {}; }
}
export async function stampLast(brandId: number, key: string, val: string) {
  const s = await getSetting(brandId);
  await db.cfSetting.update({ where: { brandId }, data: { lastJson: JSON.stringify({ ...lastOf(s), [key]: val }) } });
}

/** Toshkent vaqti (UTC+5) */
export function tashkentNow(now = new Date()) {
  const t = new Date(now.getTime() + 5 * 3600e3);
  return { date: t.toISOString().slice(0, 10), hm: t.toISOString().slice(11, 16), weekday: t.getUTCDay() };
}
export { tashkentToday };

/** Dushanba (YYYY-MM-DD) — berilgan kundan keyingi hafta boshi */
export function nextMonday(date: string) {
  const d = new Date(date + "T00:00:00Z");
  const add = ((8 - d.getUTCDay()) % 7) || 7;
  d.setUTCDate(d.getUTCDate() + add);
  return d.toISOString().slice(0, 10);
}

export function parseJson<T>(s: string | null | undefined, d: T): T {
  if (!s) return d;
  try { return JSON.parse(s) as T; } catch { return d; }
}

/**
 * Trener qoidalari (faol, eng yangisi tepada) — agent envelope'iga qo'shiladi.
 * Brendga xos qoida: CfRule.source "@<brandId>|..." (modul D kelishuvi); prefikssiz qoida — umumiy, hamma brendga.
 */
export async function rulesFor(agent: string, brandId?: number) {
  const rows = await db.cfRule.findMany({
    where: {
      archived: false, agent: { in: [agent, "all"] },
      ...(brandId === undefined ? {} : { OR: [{ source: { startsWith: `@${brandId}|` } }, { NOT: { source: { startsWith: "@" } } }] }),
    },
    orderBy: { id: "desc" }, take: 25,
  });
  return rows.map((r) => r.text);
}

const isFactory = (p: string) => p.startsWith("cf-");
export { isFactory };

let HANDLERS: Record<string, FactoryHandler> | null = null;
async function handlers() {
  if (!HANDLERS) HANDLERS = (await import("./registry")).HANDLERS;
  return HANDLERS;
}

/** Zavod ishini navbatga qo'yish. Shu brend+purpose bo'yicha ish bor bo'lsa — o'shani qaytaradi. */
export async function startFactoryRun(brandId: number, purpose: string, params: Json = {}, opts: { dedupe?: boolean } = {}) {
  const h = (await handlers())[purpose];
  if (!h) throw new Error(`Noma'lum zavod ishi: ${purpose}`);
  if (opts.dedupe !== false) {
    const running = await db.agentRun.findFirst({ where: { brandId, purpose, status: { in: ["queued", "running"] } } });
    if (running) return running.id;
  }
  const r = await db.agentRun.create({
    data: {
      brandId,
      chainId: `${purpose}-${brandId}-${Date.now().toString(36)}`,
      chainStep: 1,
      agent: h.agent,
      model: await modelFor(h.agent, "sonnet"),
      purpose,
      paramsJson: JSON.stringify(params),
      stage: "navbatda",
    },
  });
  kick();
  return r.id;
}

/** chain.ts execute() dan chaqiriladi (purpose "cf-*") */
export async function executeFactory(runId: number) {
  const run = await db.agentRun.findUniqueOrThrow({ where: { id: runId }, include: { brand: true } });
  const h = (await handlers())[run.purpose];
  const b = run.brand;
  const set = (progress: number, stage: string) => db.agentRun.update({ where: { id: runId }, data: { progress, stage } }).catch(() => {});
  await db.agentRun.update({ where: { id: runId }, data: { status: "running", startedAt: new Date(), modelWeight: await weightFor(run.model), progress: 3, stage: "ish papkasi tayyorlanmoqda" } });
  try {
    if (!h) throw new Error(`Noma'lum zavod ishi: ${run.purpose}`);
    const cfg = readAgentsConfig();
    const params = parseJson<Json>(run.paramsJson, {});
    const skills = skillsFor(run.agent, b.slug);
    const dir = prepareChainDir(`zavod-${run.purpose}-${b.id}-${run.id}`, await brandExport(b.id), skills);
    const outDir = ensureDir(path.join(dir, "output", String(run.id)));
    const envParams = await h.params({ brand: b, run, params });
    envParams.rules = await rulesFor(run.agent, b.id);
    // Brend DNK (modul A): agents-pack/brands/<slug>/dnk.md → ish papkasi + params.dnk (mavjud workdir.ts ga tegmasdan)
    const dnk = brandDnk(b.slug);
    if (dnk) { fs.writeFileSync(path.join(ensureDir(path.join(dir, "brands", b.slug)), "dnk.md"), dnk); envParams.dnk ??= dnk; }
    const envelope = {
      run_id: String(run.id), agent: run.agent, brand: b.slug, content_lang: b.contentLang,
      today: tashkentToday(), item: null, previous_version: null, feedback: null as string | null,
      params: envParams, skills,
    };
    await set(10, h.label);
    let lastT = 0;
    const attempt = () =>
      runClaude({
        cwd: dir, agent: run.agent, model: run.model,
        schemaPath: path.join(dir, "schemas", `${run.agent}.json`),
        envelope, canWrite: false,
        webDomains: h.webSearch ? ["instagram.com"] : undefined,
        timeoutSec: cfg.timeout_sec || 600,
        logFile: path.join(outDir, `${run.agent}.log.jsonl`),
        onProgress: ({ progress, stage }) => {
          const now = Date.now();
          if (now - lastT < 700) return;
          lastT = now;
          void set(Math.min(85, 15 + Math.round(progress * 0.7)), stage);
        },
      });
    const check = async (o: Json) => (h.verify ? await h.verify(o, { brand: b, params, envParams }) : []);
    let res = await attempt();
    let iss = res.ok ? await check(res.output as Json) : [];
    if ((!res.ok && !res.limit) || iss.length) {
      envelope.feedback = iss.length ? `Fix: ${iss.join("; ")}.` : "Return only valid JSON per schema.";
      await set(12, "qayta urinish");
      res = await attempt();
      iss = res.ok ? await check(res.output as Json) : [];
    }
    if (!res.ok) throw new Error(res.limit ? "Claude limiti tugadi — keyinroq qayta urinib ko'ring" : res.error);
    const out = res.output as Json;
    await set(92, "natija saqlanmoqda");
    const note = await h.save({ brand: b, run, params, envParams, out, issues: iss });
    await db.agentRun.update({
      where: { id: runId },
      data: { status: "succeeded", progress: 100, stage: "tayyor", finishedAt: new Date(), sessionId: res.sessionId, costUsd: res.costUsd, durationMs: res.durationMs, outputJson: JSON.stringify(out) },
    });
    if (!h.silent) await pushNotification({ brandId: b.id, kind: "ok", text: note || `${b.name}: ${h.label} tayyor`, link: h.link(b) });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await db.agentRun.update({ where: { id: runId }, data: { status: "failed", finishedAt: new Date(), errorMessage: msg.slice(0, 1000), stage: "xato" } });
    await pushNotification({ brandId: b.id, kind: "bad", text: `${b.name}: ${h?.label ?? run.purpose} — xato: ${msg.slice(0, 120)}`, link: h ? h.link(b) : `/zavod?brand=${b.slug}` });
  }
}

/** Brend DNK matni (bo'lmasa bo'sh) — modul A fayli */
export function brandDnk(slug: string) {
  const f = path.join(PACK_DIR, "brands", slug, "dnk.md");
  return fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "";
}

/** Oxirgi ish holati (UI uchun) */
export async function lastRun(brandId: number, purpose: string) {
  const r = await db.agentRun.findFirst({ where: { brandId, purpose }, orderBy: { id: "desc" } });
  return r ? { id: r.id, status: r.status, progress: r.progress, stage: r.stage, error: r.errorMessage, at: r.createdAt.toISOString() } : null;
}
