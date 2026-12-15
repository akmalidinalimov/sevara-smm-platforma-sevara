import fs from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { MEDIA_DIR, ensureDir } from "@/lib/agent/paths";
import { parseKit } from "@/lib/brands";

/** SVG sanitizatsiya (V7): skript, hodisa atributlari, tashqi havolalar olib tashlanadi */
function cleanSvg(svg: string): string | null {
  if (!/<svg[\s>]/i.test(svg)) return null;
  return svg
    .replace(/<\?xml[^>]*>|<!DOCTYPE[^>]*>/gi, "")
    .replace(/<(script|foreignObject|iframe|embed|object)[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<(script|foreignObject|iframe|embed|object)[^>]*\/?>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\s(xlink:)?href\s*=\s*("(?!#|data:image\/)[^"]*"|'(?!#|data:image\/)[^']*')/gi, "")
    .replace(/javascript:/gi, "");
}

export async function POST(req: Request, ctx: RouteContext<"/api/brands/[id]/logo">) {
  if (!(await currentUser())) return new Response("auth", { status: 401 });
  const { id } = await ctx.params;
  const brand = await db.brand.findUnique({ where: { id: Number(id) } });
  if (!brand) return Response.json({ error: "Brend topilmadi" }, { status: 404 });
  const f = (await req.formData()).get("logo");
  if (!(f instanceof File) || f.size === 0) return Response.json({ error: "Logo faylini tanlang" }, { status: 400 });
  const ext = path.extname(f.name).toLowerCase();
  if (![".png", ".svg"].includes(ext)) return Response.json({ error: "Logo faqat PNG yoki SVG" }, { status: 400 });
  if (f.size > 5 * 1024 * 1024) return Response.json({ error: "Logo 5 MB dan katta" }, { status: 400 });
  let buf: Buffer = Buffer.from(await f.arrayBuffer());
  if (ext === ".png" && buf.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") return Response.json({ error: "Bu PNG fayl emas" }, { status: 400 });
  if (ext === ".svg") {
    const clean = cleanSvg(buf.toString("utf8"));
    if (!clean) return Response.json({ error: "Bu SVG fayl emas" }, { status: 400 });
    buf = Buffer.from(clean, "utf8");
  }
  const rel = `${brand.slug}/logo-${Date.now().toString(36)}${ext}`;
  ensureDir(path.join(MEDIA_DIR, brand.slug));
  fs.writeFileSync(path.join(MEDIA_DIR, rel), buf);
  if (brand.logoPath && fs.existsSync(path.join(MEDIA_DIR, brand.logoPath))) fs.rmSync(path.join(MEDIA_DIR, brand.logoPath));
  const kit = parseKit(brand.kitJson, brand.name);
  await db.brand.update({ where: { id: brand.id }, data: { logoPath: rel, kitJson: JSON.stringify({ ...kit, logo: `logo${ext}` }) } });
  return Response.json({ ok: true, logo: `/media/${rel}` });
}
