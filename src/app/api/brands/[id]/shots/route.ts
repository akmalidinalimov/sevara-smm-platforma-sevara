import fs from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { MEDIA_DIR, ensureDir } from "@/lib/agent/paths";

const MAGIC: Record<string, string[]> = { ".png": ["89504e47"], ".jpg": ["ffd8ff"], ".jpeg": ["ffd8ff"], ".webp": ["52494646"] };

/** F57: Instagram profil skrinshotlari (0–6 ta, MediaAsset type=profile_shot) */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await currentUser())) return new Response("auth", { status: 401 });
  const { id } = await ctx.params;
  const brand = await db.brand.findUnique({ where: { id: Number(id) } });
  if (!brand) return Response.json({ error: "Brend topilmadi" }, { status: 404 });
  const files = (await req.formData()).getAll("shot").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return Response.json({ error: "Skrinshot tanlang" }, { status: 400 });
  const have = await db.mediaAsset.count({ where: { brandId: brand.id, type: "profile_shot" } });
  if (have + files.length > 6) return Response.json({ error: `Ko'pi bilan 6 ta skrinshot (hozir ${have} ta)` }, { status: 400 });
  ensureDir(path.join(MEDIA_DIR, brand.slug, "profile"));
  for (const f of files) {
    const ext = path.extname(f.name).toLowerCase();
    if (!MAGIC[ext]) return Response.json({ error: "Faqat PNG, JPG yoki WEBP" }, { status: 400 });
    if (f.size > 10 * 1024 * 1024) return Response.json({ error: "Skrinshot 10 MB dan katta" }, { status: 400 });
    const buf = Buffer.from(await f.arrayBuffer());
    if (!MAGIC[ext].some((m) => buf.subarray(0, 4).toString("hex").startsWith(m))) return Response.json({ error: `${f.name}: rasm fayli emas` }, { status: 400 });
    const rel = `${brand.slug}/profile/shot-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}${ext}`;
    fs.writeFileSync(path.join(MEDIA_DIR, rel), buf);
    await db.mediaAsset.create({ data: { brandId: brand.id, type: "profile_shot", source: "upload", filename: f.name.slice(0, 120), path: rel, mime: ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg" } });
  }
  return Response.json({ ok: true, count: have + files.length });
}
