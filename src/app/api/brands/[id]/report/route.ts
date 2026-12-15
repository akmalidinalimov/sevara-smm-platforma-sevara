import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { reportData, reportHtml } from "@/lib/report";
import { renderPdf } from "@/lib/agent/render";

/** F19/F40: oylik hisobot PDF — `{brand-slug}-hisobot-{YYYY-MM}.pdf` */
export async function GET(req: Request, ctx: RouteContext<"/api/brands/[id]/report">) {
  if (!(await currentUser())) return new Response("Kirish kerak", { status: 401 });
  const id = Number((await ctx.params).id);
  const month = new URL(req.url).searchParams.get("month") ?? "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return new Response("Oy noto'g'ri", { status: 400 });
  const b = await db.brand.findUnique({ where: { id }, select: { id: true, slug: true } });
  if (!b) return new Response("Topilmadi", { status: 404 });
  const pdf = await renderPdf(reportHtml(await reportData(b.id, month)));
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${b.slug}-hisobot-${month}.pdf"`, "Cache-Control": "no-store" },
  });
}
