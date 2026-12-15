import fs from "node:fs";
import path from "node:path";
import { MEDIA_DIR, ensureDir } from "@/lib/agent/paths";

export const VIDEO_EXT = [".mp4", ".mov", ".m4v", ".webm"];
export const AUDIO_EXT = [".mp3", ".m4a", ".wav", ".aac"];
export const UPLOAD_MAX = 600 * 1024 * 1024;

/** Yuklangan vaqtinchalik faylni (token) doimiy joyga ko'chiradi; MEDIA_DIR ga nisbiy yo'l qaytaradi */
export function takeUpload(token: string, kind: "video" | "audio", destNoExt: string): string {
  const m = token.match(/^[0-9a-f-]{36}(\.[a-z0-9]{2,4})$/);
  if (!m) throw new Error("Fayl topilmadi — qayta yuklang");
  const ext = m[1];
  if (!(kind === "video" ? VIDEO_EXT : AUDIO_EXT).includes(ext)) throw new Error(kind === "video" ? "Bu video fayl emas" : "Bu musiqa fayli emas");
  const src = path.join(MEDIA_DIR, "_uploads", token);
  if (!fs.existsSync(src)) throw new Error("Fayl topilmadi — qayta yuklang");
  const rel = (destNoExt + ext).replaceAll("\\", "/");
  ensureDir(path.dirname(path.join(MEDIA_DIR, rel)));
  fs.renameSync(src, path.join(MEDIA_DIR, rel));
  return rel;
}
