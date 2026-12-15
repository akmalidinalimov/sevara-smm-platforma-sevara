/** D48 Tizim: zaxira (JSON, barcha jadvallar; sessiyalarsiz) va tiklash; sozlamalar shabloni (F49: kind ai-smm-settings-template, v 1) */
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { db } from "@/lib/db";
import { DATA_DIR } from "@/lib/agent/paths";

const SKIP = new Set(["_prisma_migrations", "Session"]);

function dbFile() {
  const url = process.env.DATABASE_URL ?? "file:./data/app.db";
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), url.replace(/^file:/, ""));
}
function tables(conn: Database.Database) {
  return (conn.prepare("select name from sqlite_master where type='table' and name not like 'sqlite_%'").all() as { name: string }[])
    .map((t) => t.name).filter((n) => !SKIP.has(n));
}

export async function backupJson() {
  const conn = new Database(dbFile(), { readonly: true });
  try {
    const data: Record<string, unknown[]> = {};
    for (const t of tables(conn)) data[t] = conn.prepare(`select * from "${t}"`).all();
    return JSON.stringify({ kind: "ai-smm-backup", v: 1, createdAt: new Date().toISOString(), tables: data });
  } finally { conn.close(); }
}

export async function makeBackup() {
  const dir = path.join(DATA_DIR, "backups");
  fs.mkdirSync(dir, { recursive: true });
  const file = `backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  fs.writeFileSync(path.join(dir, file), await backupJson());
  // oxirgi 20 ta qoladi
  const all = fs.readdirSync(dir).filter((f) => f.startsWith("backup-")).sort();
  for (const f of all.slice(0, Math.max(0, all.length - 20))) fs.unlinkSync(path.join(dir, f));
  return { file };
}

export async function restoreBackup(text: string): Promise<{ rows?: number; error?: string }> {
  let j: { kind?: string; v?: number; tables?: Record<string, Record<string, unknown>[]> };
  try { j = JSON.parse(text); } catch { return { error: "Fayl JSON emas" }; }
  if (j.kind !== "ai-smm-backup" || j.v !== 1 || !j.tables) return { error: "Bu platforma zaxirasi emas (kind/v mos emas)" };
  const conn = new Database(dbFile());
  try {
    const have = new Set(tables(conn));
    const cols = (t: string) => new Set((conn.prepare(`pragma table_info("${t}")`).all() as { name: string }[]).map((c) => c.name));
    let rows = 0;
    conn.pragma("foreign_keys = OFF");
    conn.transaction(() => {
      for (const t of have) conn.prepare(`delete from "${t}"`).run();
      for (const [t, list] of Object.entries(j.tables!)) {
        if (!have.has(t) || !Array.isArray(list)) continue;
        const ok = cols(t);
        for (const r of list) {
          const keys = Object.keys(r).filter((k) => ok.has(k));
          if (!keys.length) continue;
          conn.prepare(`insert into "${t}" (${keys.map((k) => `"${k}"`).join(",")}) values (${keys.map(() => "?").join(",")})`).run(...keys.map((k) => r[k] as never));
          rows++;
        }
      }
    })();
    conn.pragma("foreign_keys = ON");
    return { rows };
  } catch (e) {
    return { error: `Tiklab bo'lmadi: ${String(e).slice(0, 160)}` };
  } finally { conn.close(); }
}

const TPL_KEYS = ["pkg_default", "night_from", "night_to", "run_limit", "model_weights"];
const PREF_KEYS = ["theme", "mode", "font", "size", "density", "contrast", "motion", "mentor", "remember", "notifReview", "notifOk", "notifBad", "quietOn", "quietFrom", "quietTo", "cmdK"] as const;

/** Keyingi mijoz nusxasi uchun: ko'rinish, paket, navbat, bildirishnomalar, chegara — kontent va moliyasiz */
export async function templateExport(userId: number) {
  const p = await db.userPrefs.findUnique({ where: { userId } });
  const sys: Record<string, string> = {};
  for (const k of TPL_KEYS) { const r = await db.appMeta.findUnique({ where: { key: k } }); if (r) sys[k] = r.value; }
  const prefs: Record<string, unknown> = {};
  if (p) for (const k of PREF_KEYS) prefs[k] = p[k];
  return JSON.stringify({ kind: "ai-smm-settings-template", v: 1, createdAt: new Date().toISOString(), prefs, system: sys }, null, 2);
}

export async function templateImport(text: string, userId: number): Promise<{ msg?: string; error?: string }> {
  let j: { kind?: string; v?: number; prefs?: Record<string, unknown>; system?: Record<string, string> };
  try { j = JSON.parse(text); } catch { return { error: "Fayl JSON emas" }; }
  if (j.kind !== "ai-smm-settings-template" || j.v !== 1) return { error: "Bu sozlamalar shabloni emas (kind/v mos emas)" };
  const data: Record<string, unknown> = {};
  for (const k of PREF_KEYS) if (j.prefs && k in j.prefs) data[k] = j.prefs[k];
  await db.userPrefs.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  let n = 0;
  for (const k of TPL_KEYS) if (j.system && typeof j.system[k] === "string") { await db.appMeta.upsert({ where: { key: k }, create: { key: k, value: j.system[k] }, update: { value: j.system[k] } }); n++; }
  return { msg: `Shablon qo'llandi: ${Object.keys(data).length} ta ko'rinish sozlamasi, ${n} ta tizim sozlamasi.` };
}
