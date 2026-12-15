import { notFound } from "next/navigation";
import { itemView } from "@/lib/items";
import Detail from "./detail";
import { db } from "@/lib/db";
import { itemPolicyHits } from "@/lib/workflow";

export const dynamic = "force-dynamic";

export default async function KontentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = await itemView(Number(id));
  if (!v) notFound();
  const it = await db.contentItem.findUnique({ where: { id: Number(id) }, select: { placement: true, rubric: true } });
  const hits = await itemPolicyHits(Number(id));
  return (
    <>
      {(it?.placement === "ad" || hits.length > 0) && (
        <div className={`notice ${hits.length ? "bad" : ""}`} style={{ marginBottom: 12 }} data-testid="ad-notice">
          {it?.placement === "ad" && <b>📣 Reklama kreativi (Meta). </b>}
          {hits.length ? <>Reklama siyosati buzilgan — tasdiqqa o&apos;tmaydi: {hits.map((h) => `"${h.quote}" (${h.why})`).join("; ")}</> : "Reklama siyosati tekshiruvi: taqiqlangan ibora topilmadi."}
        </div>
      )}
      <Detail initial={v} />
    </>
  );
}
