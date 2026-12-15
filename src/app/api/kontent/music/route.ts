import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { addTrack } from "@/lib/kontent/flow";

/** v2.7-port P2: musiqa kutubxonasi — brend uchun trek yuklash (DATA_DIR/media/music/<brend>/) */
export async function POST(req: Request) {
  if (!(await currentUser())) return new Response("auth", { status: 401 });
  const fd = await req.formData();
  const brand = await db.brand.findUnique({ where: { id: Number(fd.get("brandId")) } });
  if (!brand) return Response.json({ error: "Brend topilmadi" }, { status: 404 });
  const f = fd.get("file");
  if (!(f instanceof File) || f.size === 0) return Response.json({ error: "Audio faylni tanlang" }, { status: 400 });
  try {
    const t = await addTrack(brand.id, f.name, Buffer.from(await f.arrayBuffer()));
    return Response.json({ ok: true, id: t.id });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 400 });
  }
}
