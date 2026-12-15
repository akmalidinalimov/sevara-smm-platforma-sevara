import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { currentUser } from "@/lib/auth";
import { MEDIA_DIR, ensureDir } from "@/lib/agent/paths";
import { transcribe } from "@/lib/media/ffmpeg";

/**
 * Modul E — ovozli buyruq: brauzer yozgan audio (webm/ogg/mp4/wav) → lokal Whisper (montajdagi transcribe.mjs) → matn.
 * Audio saqlanmaydi: matn olingach fayl o'chiriladi. Javob: { text } yoki { error }.
 */
export const runtime = "nodejs";
const EXT: Record<string, string> = { "audio/webm": ".webm", "audio/ogg": ".ogg", "audio/mp4": ".m4a", "audio/mpeg": ".mp3", "audio/wav": ".wav", "audio/x-wav": ".wav", "video/webm": ".webm" };
const MAX = 15 * 1024 * 1024;

export async function POST(req: Request) {
  if (!(await currentUser())) return Response.json({ error: "Kirish kerak" }, { status: 401 });
  const type = (req.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  const ext = EXT[type];
  if (!ext) return Response.json({ error: "Audio formati qo'llanmaydi" }, { status: 400 });
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length < 200) return Response.json({ error: "Ovoz juda qisqa — qayta yozing" }, { status: 400 });
  if (buf.length > MAX) return Response.json({ error: "Ovoz juda uzun (15 MB dan oshmasin)" }, { status: 400 });
  const dir = ensureDir(path.join(MEDIA_DIR, "_voice"));
  const id = crypto.randomUUID();
  const file = path.join(dir, id + ext), out = path.join(dir, id + ".json");
  fs.writeFileSync(file, buf);
  try {
    const t = await transcribe(file, out);
    const text = t.segments.map((s) => s.text.trim()).filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
    if (!text) return Response.json({ error: "Ovozda gap topilmadi — aniqroq gapiring" }, { status: 422 });
    return Response.json({ text, duration: t.duration });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message.slice(0, 300) : "Ovozni matnga o'girib bo'lmadi" }, { status: 500 });
  } finally {
    fs.rmSync(file, { force: true });
    fs.rmSync(out, { force: true });
  }
}
