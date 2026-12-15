import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { currentUser } from "@/lib/auth";
import { MEDIA_DIR, ensureDir } from "@/lib/agent/paths";

import { VIDEO_EXT, AUDIO_EXT, UPLOAD_MAX as MAX } from "@/lib/media/uploads";

/** F54: katta video — xom oqim bilan diskka (xotiraga to'liq yuklanmaydi). Javob: { token } */
export async function PUT(req: Request) {
  if (!(await currentUser())) return new Response("auth", { status: 401 });
  const name = new URL(req.url).searchParams.get("name") ?? "";
  const ext = path.extname(name).toLowerCase();
  if (![...VIDEO_EXT, ...AUDIO_EXT].includes(ext)) return Response.json({ error: "Faqat video (MP4, MOV, M4V, WEBM) yoki musiqa (MP3, M4A, WAV, AAC)" }, { status: 400 });
  const len = Number(req.headers.get("content-length") || 0);
  if (len > MAX) return Response.json({ error: "Fayl 600 MB dan katta" }, { status: 400 });
  if (!req.body) return Response.json({ error: "Fayl bo'sh" }, { status: 400 });
  const dir = ensureDir(path.join(MEDIA_DIR, "_uploads"));
  const token = crypto.randomUUID() + ext;
  const file = path.join(dir, token);
  let size = 0;
  const limit = new Transform({
    transform(chunk: Buffer, _e, cb) {
      size += chunk.length;
      if (size > MAX) return cb(new Error("Fayl 600 MB dan katta"));
      cb(null, chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(req.body as import("node:stream/web").ReadableStream), limit, fs.createWriteStream(file));
  } catch (e) {
    fs.rmSync(file, { force: true });
    return Response.json({ error: e instanceof Error ? e.message : "Yuklashda xato" }, { status: 400 });
  }
  if (size === 0) {
    fs.rmSync(file, { force: true });
    return Response.json({ error: "Fayl bo'sh" }, { status: 400 });
  }
  return Response.json({ ok: true, token, size });
}
