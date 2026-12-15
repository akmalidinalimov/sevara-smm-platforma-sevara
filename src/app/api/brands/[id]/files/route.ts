import fs from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { MEDIA_DIR, ensureDir } from "@/lib/agent/paths";
import { SOURCE_EXT, SOURCE_MAX, SOURCE_MAX_COUNT, extractText, safeName } from "@/lib/brand-files";

export async function GET(_: Request, ctx: RouteContext<"/api/brands/[id]/files">) {
  if (!(await currentUser())) return new Response("auth", { status: 401 });
  const { id } = await ctx.params;
  const files = await db.sourceFile.findMany({
    where: { brandId: Number(id) },
    orderBy: { id: "desc" },
    select: { id: true, filename: true, mime: true, sizeBytes: true, uploadedAt: true, extractedText: true },
  });
  return Response.json(files.map(({ extractedText, ...f }) => ({ ...f, chars: extractedText?.length ?? 0 })));
}

/** V5: .srt .txt .md .pdf .docx, ≤ 20 MB, bir vaqtda ≤ 10 fayl; matn darhol ajratiladi (F6) */
export async function POST(req: Request, ctx: RouteContext<"/api/brands/[id]/files">) {
  if (!(await currentUser())) return new Response("auth", { status: 401 });
  const { id } = await ctx.params;
  const brand = await db.brand.findUnique({ where: { id: Number(id) } });
  if (!brand) return Response.json({ error: "Brend topilmadi" }, { status: 404 });
  const fd = await req.formData();
  const files = fd.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length === 0) return Response.json({ error: "Kamida bitta fayl tanlang" }, { status: 400 });
  if (files.length > SOURCE_MAX_COUNT) return Response.json({ error: `Bir vaqtda ko'pi bilan ${SOURCE_MAX_COUNT} ta fayl` }, { status: 400 });
  for (const f of files) {
    if (!SOURCE_EXT.includes(path.extname(f.name).toLowerCase()))
      return Response.json({ error: `${f.name}: faqat .srt, .txt, .md, .pdf, .docx` }, { status: 400 });
    if (f.size > SOURCE_MAX) return Response.json({ error: `${f.name}: 20 MB dan katta` }, { status: 400 });
  }
  const warnings: string[] = [];
  for (const f of files) {
    const name = safeName(f.name);
    const rel = `${brand.slug}/files/${Date.now().toString(36)}-${name}`;
    const abs = path.join(MEDIA_DIR, rel);
    ensureDir(path.dirname(abs));
    fs.writeFileSync(abs, Buffer.from(await f.arrayBuffer()));
    let text: string | null = null;
    try {
      text = (await extractText(abs)).slice(0, 2_000_000);
      if (!text.trim()) warnings.push(`${f.name}: ichida matn topilmadi (skanerlangan PDF bo'lishi mumkin)`);
    } catch {
      warnings.push(`${f.name}: matnni o'qib bo'lmadi`);
    }
    await db.sourceFile.create({
      data: { brandId: brand.id, filename: name, mime: f.type || "application/octet-stream", sizeBytes: f.size, path: rel, extractedText: text },
    });
  }
  return Response.json({ ok: true, warnings });
}
