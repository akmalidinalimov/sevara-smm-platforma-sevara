import fs from "node:fs";
import path from "node:path";
import { currentUser } from "@/lib/auth";
import { MEDIA_DIR } from "@/lib/agent/paths";

const TYPES: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".mp4": "video/mp4", ".m4v": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".wav": "audio/wav", ".svg": "image/svg+xml", ".pdf": "application/pdf", ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation", ".md": "text/markdown; charset=utf-8", ".json": "application/json; charset=utf-8" }; // P7: taqdimot, post matni, uslub kartasi

export async function GET(req: Request, ctx: RouteContext<"/media/[...p]">) {
  if (!(await currentUser())) return new Response("auth", { status: 401 });
  const { p } = await ctx.params;
  const file = path.resolve(MEDIA_DIR, ...p);
  if (!file.startsWith(path.resolve(MEDIA_DIR) + path.sep) || !fs.existsSync(file)) return new Response("topilmadi", { status: 404 });
  const type = TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream";
  const size = fs.statSync(file).size;
  const range = req.headers.get("range")?.match(/bytes=(\d*)-(\d*)/);
  if (range) {
    const start = range[1] ? Number(range[1]) : 0;
    // katta video xotiraga to'liq o'qilmasin: ochiq oxirli so'rovga 4 MB bo'lak
    const end = Math.min(range[2] ? Number(range[2]) : start + 4 * 1024 * 1024 - 1, size - 1, start + 16 * 1024 * 1024 - 1);
    const fd = fs.openSync(file, "r");
    const buf = Buffer.alloc(end - start + 1);
    fs.readSync(fd, buf, 0, buf.length, start);
    fs.closeSync(fd);
    return new Response(buf, {
      status: 206,
      headers: { "Content-Type": type, "Content-Range": `bytes ${start}-${end}/${size}`, "Accept-Ranges": "bytes", "Content-Length": String(buf.length) },
    });
  }
  if (size > 32 * 1024 * 1024) {
    const { Readable } = await import("node:stream");
    return new Response(Readable.toWeb(fs.createReadStream(file)) as ReadableStream, { headers: { "Content-Type": type, "Accept-Ranges": "bytes", "Content-Length": String(size) } });
  }
  return new Response(fs.readFileSync(file), {
    headers: {
      "Content-Type": type, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=86400",
      // SVG logo: skript ishlamasin (V7)
      ...(type === "image/svg+xml" ? { "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:", "X-Content-Type-Options": "nosniff" } : {}),
    },
  });
}
