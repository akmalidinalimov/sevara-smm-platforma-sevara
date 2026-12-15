/** v2.7-port P7: Umumiy studiya sozlamalari — DATA_DIR/umumiy-studiya.json (standart brend, caption, musiqa kayfiyati, oxirgi brend) */
import fs from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { DATA_DIR } from "@/lib/agent/paths";
import { CAPTION_PRESETS } from "@/lib/montaj/captions";
import { MUSIC_MOODS } from "@/lib/montaj/library";
import { cleanSettings, type UsSettings } from "./core";

const FILE = () => path.join(DATA_DIR, "umumiy-studiya.json");

async function ctx() {
  const brands = await db.brand.findMany({ where: { status: "active" }, select: { id: true } });
  return { brandIds: brands.map((b) => b.id), captions: CAPTION_PRESETS.map((c) => c.id), moods: Object.keys(MUSIC_MOODS) };
}
export async function readUsSettings(): Promise<UsSettings> {
  let raw: unknown = {};
  try { raw = JSON.parse(fs.readFileSync(FILE(), "utf8")); } catch { raw = {}; }
  return cleanSettings(raw, await ctx());
}
export async function writeUsSettings(patch: Partial<UsSettings>): Promise<UsSettings> {
  const cur = await readUsSettings();
  const next = cleanSettings({ ...cur, ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) }, await ctx());
  fs.mkdirSync(DATA_DIR, { recursive: true });
  // atomar yozish: o'quvchi hech qachon yarim yozilgan faylni ko'rmaydi
  const tmp = `${FILE()}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(next, null, 1));
  fs.renameSync(tmp, FILE());
  return next;
}
