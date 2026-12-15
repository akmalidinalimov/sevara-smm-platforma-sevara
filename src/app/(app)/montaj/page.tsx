import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { itemView } from "@/lib/items";
import LiveItem from "@/components/live-item";
import LabTabs from "@/components/lab-tabs";
import { NewMontage, StyleLibrary } from "./montage-client";

export const dynamic = "force-dynamic";

export default async function MontajPage({ searchParams }: { searchParams: Promise<{ tab?: string; brand?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const tab = sp.tab === "expert" ? "expert" : "style";
  const brands = await db.brand.findMany({ where: { status: "active" }, orderBy: { id: "asc" }, select: { id: true, name: true, slug: true } });
  const refs = await db.styleRef.findMany({ orderBy: { id: "desc" }, include: { brand: { select: { name: true } } } });
  const items = await db.contentItem.findMany({
    where: { production: tab === "expert" ? "expert" : "montage" },
    orderBy: { id: "desc" },
    take: 8,
    select: { id: true },
  });
  const views = (await Promise.all(items.map((r) => itemView(r.id)))).filter((v) => v !== null);
  const refRows = refs.map((r) => ({
    id: r.id,
    brandId: r.brandId,
    brandName: r.brand.name,
    name: r.name,
    section: r.section,
    status: r.status,
    error: r.error,
    sourceUrl: r.sourceUrl,
    frames: JSON.parse(r.framesJson || "[]") as string[],
    stats: JSON.parse(r.statsJson || "{}") as Record<string, number | boolean | null>,
    card: JSON.parse(r.cardJson || "{}") as Record<string, unknown>,
  }));

  return (
    <>
      <LabTabs on="montaj" />
      <h1>🎬 Video montaj</h1>
      <p className="sub">
        {tab === "expert"
          ? "Ekspert gapirgan xom videoni yuklang — keraksiz pauza va so'zlar kesiladi, hook, subtitr, zoom va CTA qo'shiladi. Avval reja chiqadi, tasdiqlaganingizdan keyin video tayyorlanadi."
          : "Mijozga yoqqan video uslubini oling va o'z videongizni shu uslubda montaj qiling. Namuna nusxalanmaydi — faqat uslubi (tezlik, subtitr, rang, zoom) olinadi."}
      </p>
      <nav className="tabs" data-testid="montaj-tabs">
        <Link href="/montaj" className={tab === "style" ? "on" : ""}>🎞 Uslubli montaj</Link>
        <Link href="/montaj?tab=expert" className={tab === "expert" ? "on" : ""}>🎤 Ekspert video</Link>
      </nav>
      <div className="two">
        <div className="grid" style={{ alignContent: "start" }}>
          {tab === "style" && <StyleLibrary section={tab} brands={brands} refs={refRows} />}
          <NewMontage section={tab} brands={brands} refs={refRows} initialBrand={sp.brand} />
          {tab === "expert" && <StyleLibrary section={tab} brands={brands} refs={refRows} />}
        </div>
        <div className="grid" style={{ alignContent: "start" }}>
          <b>So&apos;nggi montajlar</b>
          {views.length === 0 && <div className="card muted">Hali montaj yo&apos;q. Chapdan video yuklang.</div>}
          {views.map((v) => (
            <LiveItem key={v.id} initial={v} />
          ))}
        </div>
      </div>
    </>
  );
}
