/** v2.7-port P3: Videomontaj markazi galereyasi — video / rasm / musiqa yuklash (xom oqim, xotiraga to'liq o'qilmaydi). Javob: MjAsset */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { MEDIA_DIR, ensureDir } from "@/lib/agent/paths";
import { VIDEO_EXT, AUDIO_EXT, UPLOAD_MAX as MAX } from "@/lib/media/uploads";
import { probe } from "@/lib/media/ffmpeg";
import { thumb } from "@/lib/montaj/media";

const IMAGE_EXT = [".png", ".jpg", ".jpeg", ".webp"];

export async function PUT(req: Request) {
  if (!(await currentUser())) return new Response("auth", { status: 401 });
  const u = new URL(req.url);
  const brand = await db.brand.findUnique({ where: { id: Number(u.searchParams.get("brand")) || 0 } });
  if (!brand || brand.status !== "active") return Response.json({ error: "Brendni tanlang" }, { status: 400 });
  const name = (u.searchParams.get("name") ?? "").slice(0, 120);
  const ext = path.extname(name).toLowerCase();
  const kind = VIDEO_EXT.includes(ext) ? "video" : IMAGE_EXT.includes(ext) ? "image" : AUDIO_EXT.includes(ext) ? "audio" : null;
  if (!kind) return Response.json({ error: "Faqat video (MP4, MOV, M4V, WEBM), rasm (PNG, JPG, WEBP) yoki musiqa (MP3, M4A, WAV, AAC)" }, { status: 400 });
  if (Number(req.headers.get("content-length") || 0) > MAX) return Response.json({ error: "Fayl 600 MB dan katta" }, { status: 400 });
  if (!req.body) return Response.json({ error: "Fayl bo'sh" }, { status: 400 });
  const relDir = `${brand.slug}/mj/assets`;
  const dir = ensureDir(path.join(MEDIA_DIR, relDir));
  const base = crypto.randomUUID();
  const file = path.join(dir, base + ext);
  let size = 0;
  const limit = new Transform({ transform(chunk: Buffer, _e, cb) { size += chunk.length; if (size > MAX) return cb(new Error("Fayl 600 MB dan katta")); cb(null, chunk); } });
  try {
    await pipeline(Readable.fromWeb(req.body as import("node:stream/web").ReadableStream), limit, fs.createWriteStream(file));
  } catch (e) {
    fs.rmSync(file, { force: true });
    return Response.json({ error: e instanceof Error ? e.message : "Yuklashda xato" }, { status: 400 });
  }
  if (size === 0) { fs.rmSync(file, { force: true }); return Response.json({ error: "Fayl bo'sh" }, { status: 400 }); }
  let durS: number | null = null, width: number | null = null, height: number | null = null, th: string | null = null;
  if (kind === "video") {
    try { const p = await probe(file); durS = +p.duration.toFixed(2); width = p.width; height = p.height; }
    catch { fs.rmSync(file, { force: true }); return Response.json({ error: "Video o'qilmadi (fayl buzilgan yoki video emas)" }, { status: 400 }); }
    const t = await thumb(file, path.join(dir, base + ".jpg"), Math.min(0.5, (durS ?? 1) / 2));
    th = t ? `${relDir}/${base}.jpg` : null;
  }
  if (kind === "image") th = `${relDir}/${base}${ext}`;
  const a = await db.mjAsset.create({ data: { brandId: brand.id, kind, name: path.basename(name, ext).slice(0, 80) || "fayl", path: `${relDir}/${base}${ext}`, thumb: th, durS, width, height } });
  return Response.json({ ok: true, asset: a });
}
