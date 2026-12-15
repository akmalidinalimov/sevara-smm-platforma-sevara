/** v2.7-port P3: shriftlar banki (OFL) — caption jonli ko'rinishi uchun @font-face */
import fs from "node:fs";
import path from "node:path";
import { PACK_DIR } from "@/lib/agent/paths";
import { currentUser } from "@/lib/auth";

export async function GET(_req: Request, ctx: RouteContext<"/api/montaj/font/[file]">) {
  if (!(await currentUser())) return new Response("auth", { status: 401 });
  const { file } = await ctx.params;
  if (!/^[A-Za-z0-9_-]+\.ttf$/.test(file)) return new Response("topilmadi", { status: 404 });
  const f = path.join(PACK_DIR, "fonts", file);
  if (!fs.existsSync(f)) return new Response("topilmadi", { status: 404 });
  return new Response(fs.readFileSync(f), { headers: { "Content-Type": "font/ttf", "Cache-Control": "public, max-age=604800" } });
}
