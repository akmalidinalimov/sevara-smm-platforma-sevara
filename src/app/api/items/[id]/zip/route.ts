import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import { currentUser } from "@/lib/auth";
import { itemView } from "@/lib/items";
import { MEDIA_DIR } from "@/lib/agent/paths";

export async function GET(_: Request, ctx: RouteContext<"/api/items/[id]/zip">) {
  if (!(await currentUser())) return new Response("auth", { status: 401 });
  const { id } = await ctx.params;
  const v = await itemView(Number(id));
  if (!v?.slides?.slides?.length) return new Response("Slaydlar yo'q", { status: 404 });
  const zip = new JSZip();
  for (const s of v.slides.slides as { png: string }[]) {
    const p = path.join(MEDIA_DIR, s.png);
    if (fs.existsSync(p)) zip.file(path.basename(p), fs.readFileSync(p));
  }
  if (v.caption?.instagram?.caption) {
    zip.file("caption.txt", `${v.caption.instagram.caption}\n\n${(v.caption.instagram.hashtags ?? []).join(" ")}\n`);
  }
  const buf = await zip.generateAsync({ type: "uint8array" });
  return new Response(buf as unknown as BodyInit, {
    headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="kontent-${v.id}.zip"` },
  });
}
