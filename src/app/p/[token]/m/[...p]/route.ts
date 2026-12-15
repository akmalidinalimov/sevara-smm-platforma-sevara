import fs from "node:fs";
import path from "node:path";
import { MEDIA_DIR } from "@/lib/agent/paths";
import { linkByToken } from "@/lib/workflow";

const TYPES: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".mp4": "video/mp4" };

/** S14 media: faqat havoladagi kontentlarning fayllari (MEDIA_DIR/<brend>/<item>/...) */
export async function GET(req: Request, ctx: RouteContext<"/p/[token]/m/[...p]">) {
  const { token, p } = await ctx.params;
  const link = await linkByToken(token);
  if (!link) return new Response("topilmadi", { status: 404 });
  const ids = (JSON.parse(link.itemIds) as number[]).map(String);
  if (p.length < 3 || p[0] !== link.brand.slug || !ids.includes(p[1])) return new Response("topilmadi", { status: 404 });
  const file = path.resolve(MEDIA_DIR, ...p);
  const type = TYPES[path.extname(file).toLowerCase()];
  if (!type || !file.startsWith(path.resolve(MEDIA_DIR) + path.sep) || !fs.existsSync(file)) return new Response("topilmadi", { status: 404 });
  const size = fs.statSync(file).size;
  const range = req.headers.get("range")?.match(/bytes=(\d*)-(\d*)/);
  if (range) {
    const start = range[1] ? Number(range[1]) : 0;
    const end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    const fd = fs.openSync(file, "r");
    const buf = Buffer.alloc(end - start + 1);
    fs.readSync(fd, buf, 0, buf.length, start);
    fs.closeSync(fd);
    return new Response(buf, { status: 206, headers: { "Content-Type": type, "Content-Range": `bytes ${start}-${end}/${size}`, "Accept-Ranges": "bytes", "Content-Length": String(buf.length) } });
  }
  return new Response(fs.readFileSync(file), { headers: { "Content-Type": type, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600", "X-Robots-Tag": "noindex" } });
}
