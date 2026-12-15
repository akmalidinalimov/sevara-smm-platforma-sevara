import fs from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { audit } from "@/lib/settings";
import { MEDIA_DIR, ensureDir } from "@/lib/agent/paths";
import { startFactoryRun } from "@/lib/factory/core";
import { mustTrack } from "@/lib/kuzatuv-data";

const MAGIC: Record<string, string[]> = { ".png": ["89504e47"], ".jpg": ["ffd8ff"], ".jpeg": ["ffd8ff"], ".webp": ["52494646"] };
const MAX = 6;

/** v2.7-port P5: kuzatuv akkaunti skrinshotlari (1–6 ta) → rival-scan (Claude o'qiydi). Fayl vaqtincha: o'qilgandan keyin o'chiriladi. */
export async function POST(req: Request) {
  const u = await currentUser();
  if (!u) return new Response("auth", { status: 401 });
  const fd = await req.formData();
  const brand = await db.brand.findUnique({ where: { id: Number(fd.get("brandId")) } });
  if (!brand) return Response.json({ error: "Brend topilmadi" }, { status: 404 });
  let h: string;
  try { h = await mustTrack(brand.id, String(fd.get("handle") ?? "")); } catch (e) { return Response.json({ error: (e as Error).message }, { status: 400 }); }
  const files = fd.getAll("shot").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return Response.json({ error: "Skrinshot tanlang" }, { status: 400 });
  if (files.length > MAX) return Response.json({ error: `Ko'pi bilan ${MAX} ta skrinshot` }, { status: 400 });
  const ex = await db.agentRun.findMany({ where: { brandId: brand.id, purpose: "cf-kz-scan", status: { in: ["queued", "running"] } }, select: { paramsJson: true } });
  if (ex.some((r) => r.paramsJson.includes(`"${h}"`))) return Response.json({ error: "Skrinshotlar o'qilmoqda — tugashini kuting" }, { status: 409 });
  const dir = `kuzatuv/${brand.id}`;
  ensureDir(path.join(MEDIA_DIR, dir));
  const saved: string[] = [];
  for (const f of files) {
    const ext = path.extname(f.name).toLowerCase();
    if (!MAGIC[ext]) return Response.json({ error: "Faqat PNG, JPG yoki WEBP" }, { status: 400 });
    if (f.size > 10 * 1024 * 1024) return Response.json({ error: "Skrinshot 10 MB dan katta" }, { status: 400 });
    const buf = Buffer.from(await f.arrayBuffer());
    if (!MAGIC[ext].some((m) => buf.subarray(0, 4).toString("hex").startsWith(m))) return Response.json({ error: `${f.name}: rasm fayli emas` }, { status: 400 });
    const rel = `${dir}/${h}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}${ext}`;
    fs.writeFileSync(path.join(MEDIA_DIR, rel), buf);
    saved.push(rel);
  }
  await startFactoryRun(brand.id, "cf-kz-scan", { handle: h, files: saved }, { dedupe: false });
  await audit(u.name, "kz_screens", String(brand.id), `${h}: ${saved.length}`);
  return Response.json({ ok: true, count: saved.length });
}
