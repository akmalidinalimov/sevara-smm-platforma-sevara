import { currentUser } from "@/lib/auth";
import { itemView } from "@/lib/items";
import { kick } from "@/lib/agent/chain";

export async function GET(_: Request, ctx: RouteContext<"/api/items/[id]">) {
  if (!(await currentUser())) return Response.json({ error: "auth" }, { status: 401 });
  const { id } = await ctx.params;
  kick(); // navbat jonli tursin
  const v = await itemView(Number(id));
  if (!v) return Response.json({ error: "topilmadi" }, { status: 404 });
  return Response.json(v);
}
