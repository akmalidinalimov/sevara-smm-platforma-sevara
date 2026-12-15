import { db } from "@/lib/db";

function view(p: Awaited<ReturnType<typeof db.product.findMany>>[number], run?: { progress: number; stage: string | null; status: string } | null) {
  const d = JSON.parse(p.dataJson || "{}");
  return {
    id: p.id,
    code: p.code,
    name: p.name,
    nameSource: p.nameSource,
    labelText: d.label_text ?? null,
    category: p.category,
    description: p.description,
    descriptionRu: d.description_ru ?? null,
    usage: d.usage_uz ?? "",
    facts: (d.facts ?? []) as { text: string; source_url: string }[],
    source: d.source ?? null,
    adAngles: (d.ad_angles ?? []) as string[],
    photo: d.photo ?? null,
    notes: d.notes ?? "",
    status: p.status,
    question: p.question,
    error: p.error,
    orig: p.origPath,
    cut: p.imagePath,
    img1x1: p.img1x1,
    img4x5: p.img4x5,
    ownerText: p.ownerText,
    pageUrl: p.pageUrl,
    run: run ?? null,
  };
}
export type ProductView = ReturnType<typeof view>;

export async function listProducts(brandId: number) {
  const ps = await db.product.findMany({ where: { brandId }, orderBy: { id: "desc" } });
  const runs = await db.agentRun.findMany({
    where: { productId: { in: ps.map((p) => p.id) }, status: { in: ["queued", "running"] } },
    select: { productId: true, progress: true, stage: true, status: true },
  });
  return ps.map((p) => view(p, runs.find((r) => r.productId === p.id)));
}
