import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { kick } from "@/lib/agent/chain";

/** Oxirgi brand-analyst ishi holati (F34 foiz) */
export async function GET(_: Request, ctx: RouteContext<"/api/brands/[id]/analyst">) {
  if (!(await currentUser())) return new Response("auth", { status: 401 });
  const { id } = await ctx.params;
  kick();
  const r = await db.agentRun.findFirst({ where: { brandId: Number(id), purpose: "brand" }, orderBy: { id: "desc" } });
  if (!r) return Response.json(null);
  const out = r.outputJson ? JSON.parse(r.outputJson) : null;
  return Response.json({
    id: r.id, status: r.status, progress: r.progress, stage: r.stage, error: r.errorMessage, finishedAt: r.finishedAt,
    gaps: out?.gaps ?? [], conflicts: out?.conflicts ?? [], confidence: out?.confidence ?? null,
  });
}
