import fs from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { MEDIA_DIR, ensureDir } from "@/lib/agent/paths";
import { kick, startProductCurator } from "@/lib/agent/chain";
import { listProducts } from "@/lib/products";

const EXT: Record<string, string> = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };
const MAX = 15 * 1024 * 1024;

export async function GET(_: Request, ctx: RouteContext<"/api/brands/[id]/products">) {
  if (!(await currentUser())) return new Response("auth", { status: 401 });
  const { id } = await ctx.params;
  kick();
  return Response.json(await listProducts(Number(id)));
}

/** F52: bir nechta rasmni birdan yuklash; nom/turkum/tavsif ixtiyoriy */
export async function POST(req: Request, ctx: RouteContext<"/api/brands/[id]/products">) {
  if (!(await currentUser())) return new Response("auth", { status: 401 });
  const { id } = await ctx.params;
  const brand = await db.brand.findUnique({ where: { id: Number(id) } });
  if (!brand) return Response.json({ error: "Brend topilmadi" }, { status: 404 });
  const fd = await req.formData();
  const files = fd.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length === 0) return Response.json({ error: "Kamida bitta rasm tanlang" }, { status: 400 });
  if (files.length > 20) return Response.json({ error: "Bir martada ko'pi bilan 20 ta rasm" }, { status: 400 });
  for (const f of files) {
    if (!EXT[f.type]) return Response.json({ error: `${f.name}: faqat JPG, PNG yoki WEBP` }, { status: 400 });
    if (f.size > MAX) return Response.json({ error: `${f.name}: 15 MB dan katta` }, { status: 400 });
  }
  const single = files.length === 1;
  const name = single ? String(fd.get("name") ?? "").trim().slice(0, 120) : "";
  const category = single ? String(fd.get("category") ?? "").trim().slice(0, 80) : "";
  const ownerText = single ? String(fd.get("ownerText") ?? "").trim().slice(0, 2000) : "";
  const pageUrl = single ? String(fd.get("pageUrl") ?? "").trim().slice(0, 500) : "";
  if (pageUrl && !/^https?:\/\//i.test(pageUrl)) return Response.json({ error: "Sahifa havolasi http(s):// bilan boshlansin" }, { status: 400 });

  const ids: number[] = [];
  for (const [i, f] of files.entries()) {
    const code = `p${Date.now().toString(36)}${i}`;
    const rel = `${brand.slug}/products/${code}/orig${EXT[f.type]}`;
    ensureDir(path.dirname(path.join(MEDIA_DIR, rel)));
    fs.writeFileSync(path.join(MEDIA_DIR, rel), Buffer.from(await f.arrayBuffer()));
    const p = await db.product.create({
      data: { brandId: brand.id, code, name, category, ownerText, pageUrl, nameSource: name ? "owner" : "label", origPath: rel, status: "processing" },
    });
    ids.push(p.id);
    await startProductCurator(p.id);
  }
  return Response.json({ ok: true, ids });
}
