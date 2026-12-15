import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { kick } from "@/lib/agent/chain";

export async function GET(req: Request, ctx: RouteContext<"/api/brands/[id]/plan">) {
  if (!(await currentUser())) return new Response("auth", { status: 401 });
  const { id } = await ctx.params;
  kick();
  const r = await db.agentRun.findFirst({ where: { brandId: Number(id), purpose: "plan" }, orderBy: { id: "desc" } });
  if (!r) return Response.json(null);
  return Response.json({ id: r.id, status: r.status, progress: r.progress, stage: r.stage, error: r.errorMessage, month: JSON.parse(r.paramsJson || "{}").month });
}
