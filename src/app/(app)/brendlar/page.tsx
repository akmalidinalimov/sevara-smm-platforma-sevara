import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { parseKit } from "@/lib/brands";
import { NewBrandButton } from "./brand-form";
import BrandMenu from "./brand-menu";

export const dynamic = "force-dynamic";

const FILTERS = [["active", "Faol"], ["archived", "Arxiv"], ["all", "Hammasi"]] as const;

export default async function Brendlar({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const user = await requireUser();
  const f = (await searchParams).f ?? "active";
  const brands = await db.brand.findMany({
    where: f === "all" ? {} : { status: f === "archived" ? "archived" : "active" },
    orderBy: { id: "asc" },
    include: { _count: { select: { products: true, items: true, files: true } } },
  });
  return (
    <>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 6 }}>
        <h1>Brendlar</h1>
        <NewBrandButton />
      </div>
      <p className="sub">Har brendning o&apos;z profili: ma&apos;lumot fayllari, instruksiya, Brand Kit, bilim bazasi va mahsulotlar. Agentlar shularni o&apos;qib ishlaydi.</p>
      <div className="chips" style={{ marginBottom: 16 }}>
        {FILTERS.map(([k, l]) => (
          <Link key={k} href={`/brendlar?f=${k}`} className={`chip ${f === k ? "on" : ""}`}>{l}</Link>
        ))}
      </div>
      {brands.length === 0 && <div className="card muted">Bu ro&apos;yxatda brend yo&apos;q.</div>}
      <div className="lib">
        {brands.map((b) => {
          const kit = parseKit(b.kitJson, b.name);
          const kbReady = b.knowledgeMd.trim().split("\n").length >= 5;
          return (
            <Link key={b.id} href={`/brendlar/${b.slug}`} className="card grid" style={{ gap: 12, opacity: b.status === "archived" ? 0.7 : 1 }}>
              <div className="row" style={{ flexWrap: "nowrap" }}>
                <span className="mono" style={{ background: kit.colors.primary, overflow: "hidden" }}>
                  {b.logoPath ? <img src={`/media/${b.logoPath}`} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", background: "#fff" }} /> : kit.monogram}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b>{b.name}</b>
                  <div className="muted small">{b.type === "internal" ? "Ichki brend" : "Mijoz"} · til: {b.contentLang}</div>
                </div>
                <BrandMenu id={b.id} name={b.name} status={b.status} isAdmin={user.role === "admin"} />
              </div>
              <div className="row" style={{ gap: 6 }}>
                {Object.values(kit.colors).map((c, i) => (
                  <span key={i} title={c} style={{ width: 24, height: 24, borderRadius: 7, background: c, border: "1px solid var(--line)" }} />
                ))}
              </div>
              <div className="row small" style={{ gap: 6 }}>
                <span className={`badge ${b.status === "archived" ? "" : "ok"}`}>{b.status === "archived" ? "Arxiv" : "Faol"}</span>
                <span className={`badge ${kbReady ? "ok" : "warn"}`}>{kbReady ? "Bilim bazasi tayyor" : "Bilim bazasi bo'sh"}</span>
              </div>
              <div className="small muted">
                Fayllar: <b>{b._count.files}</b> · Kontent: <b>{b._count.items}</b> · Mahsulotlar: <b>{b._count.products}</b> · {b.createdAt.toISOString().slice(0, 10)}
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}
