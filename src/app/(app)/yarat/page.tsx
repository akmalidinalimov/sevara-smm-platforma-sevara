import { studioGo } from "@/lib/ui-flags";
import { db } from "@/lib/db";
import { itemView } from "@/lib/items";
import CreateForm from "./create-form";
import LiveItem from "@/components/live-item";
import LabTabs from "@/components/lab-tabs";

export const dynamic = "force-dynamic";

export default async function YaratPage({ searchParams }: { searchParams: Promise<{ q?: string; brand?: string }> }) {
  await studioGo(searchParams, "/studio/goyalar?add=1");
  const sp = await searchParams;
  const brands = await db.brand.findMany({
    where: { status: "active" },
    include: { products: { select: { id: true, name: true } } },
    orderBy: { id: "asc" },
  });
  const recent = await db.contentItem.findMany({ orderBy: { id: "desc" }, take: 6, select: { id: true } });
  const views = (await Promise.all(recent.map((r) => itemView(r.id)))).filter((v) => v !== null);

  return (
    <>
      <LabTabs on="yarat" />
      <h1>Nima yaratamiz?</h1>
      <p className="sub">Mavzuni yozing — agentlar zanjiri (dizayner → kopirayter → QA) ishga tushadi, natija Kutubxonaga tushadi.</p>
      <div className="two">
        <CreateForm
          initialTopic={(sp.q ?? "").slice(0, 2000)}
          initialBrand={sp.brand}
          brands={brands.map((b) => ({
            id: b.id,
            slug: b.slug,
            name: b.name,
            color: JSON.parse(b.kitJson || "{}").colors?.primary ?? "#1DBD10",
            products: b.products,
          }))}
        />
        <div className="grid" style={{ alignContent: "start" }}>
          <b>So&apos;nggi ishlar</b>
          {views.length === 0 && <div className="card muted">Hali hech narsa yaratilmagan.</div>}
          {views.map((v) => (
            <LiveItem key={v.id} initial={v} />
          ))}
        </div>
      </div>
    </>
  );
}
