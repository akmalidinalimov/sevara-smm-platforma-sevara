/** v2.7-port P3: transkript + reja keshi. Bir xil videoni qayta montaj qilganda Whisper qayta ishlamaydi.
 *  Kalit: fayl hajmi + boshi/oxiridan 1 MB (sha1) — nom/joy o'zgarsa ham bir xil video tanib olinadi. */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DATA_DIR, ensureDir } from "@/lib/agent/paths";

const SAMPLE = 1024 * 1024;
/** Sof: hajm + bosh/oxir baytlari → kalit (16 hex) */
export function videoKeyOf(size: number, head: Uint8Array, tail: Uint8Array): string {
  return crypto.createHash("sha1").update(String(size)).update(head).update(tail).digest("hex").slice(0, 16);
}
export function fileKey(file: string): string {
  const st = fs.statSync(file);
  const fd = fs.openSync(file, "r");
  try {
    const n = Math.min(SAMPLE, st.size);
    const head = Buffer.alloc(n), tail = Buffer.alloc(n);
    fs.readSync(fd, head, 0, n, 0);
    fs.readSync(fd, tail, 0, n, Math.max(0, st.size - n));
    return videoKeyOf(st.size, head, tail);
  } finally {
    fs.closeSync(fd);
  }
}
/** Tartibsiz kalitlarni saralab barqaror JSON */
export function stableJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableJson).join(",")}]`;
  if (v && typeof v === "object") return `{${Object.keys(v as object).sort().filter((k) => (v as Record<string, unknown>)[k] !== undefined).map((k) => `${JSON.stringify(k)}:${stableJson((v as Record<string, unknown>)[k])}`).join(",")}}`;
  return JSON.stringify(v ?? null);
}
export const transcriptKey = (vkey: string, engine: string, lang: string) => `tr-${vkey}-${engine}-${lang}`.replace(/[^a-z0-9._-]/gi, "_");
export const planKey = (vkey: string, tool: string, params: unknown) => `plan-${vkey}-${tool}-${crypto.createHash("sha1").update(stableJson(params)).digest("hex").slice(0, 12)}`;
export const previewKey = (vkey: string, tplId: string, specHash: string) => `pv-${vkey}-${tplId}-${specHash}`.replace(/[^a-z0-9._-]/gi, "_");

const dir = () => ensureDir(path.join(DATA_DIR, "cache", "montaj"));
export function cacheGet<T>(key: string): T | null {
  const f = path.join(dir(), `${key}.json`);
  try { return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, "utf8")) as T) : null; } catch { return null; }
}
export function cachePut(key: string, v: unknown) {
  fs.writeFileSync(path.join(dir(), `${key}.json`), JSON.stringify(v));
}
/** Transkript dvigateli (sinovda stub) — kalitga kiradi */
export const transcriptEngine = () => (process.env.TRANSCRIBE_STUB ? "stub" : process.env.WHISPER_MODEL || "whisper-small");
