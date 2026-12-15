import { studioGo } from "@/lib/ui-flags";
import Link from "next/link";
import { db } from "@/lib/db";
import { itemView } from "@/lib/items";
import LabTabs from "@/components/lab-tabs";

export const dynamic = "force-dynamic";

export default async function Kutubxona({ searchParams }: { searchParams: Promise<{ brand?: string }> }) {
  await studioGo(searchParams, "/studio/kontent");
  const { brand } = await searchParams;
  const brands = await db.brand.findMany({ orderBy: { id: "asc" } });
  const sel = brands.find((b) => b.slug === brand);
  const items = await db.contentItem.findMany({
    where: { chainState: { in: ["done", "awaiting_script"] }, ...(sel ? { brandId: sel.id } : {}) },
    orderBy: { id: "desc" },
    select: { id: true },
  });
  const views = (await Promise.all(items.map((i) => itemView(i.id)))).filter((v) => v !== null);

  return (
    <>
      <LabTabs on="kutubxona" />
      <h1>Kutubxona</h1>
      <p className="sub">Agentlar tayyorlagan barcha kontent: slaydlar, video, caption, QA xulosasi.</p>
      <div className="chips" style={{ marginBottom: 18 }}>
        <Link className={`chip ${!sel ? "on" : ""}`} href="/kutubxona">Hammasi</Link>
        {brands.map((b) => (
          <Link key={b.id} className={`chip ${sel?.id === b.id ? "on" : ""}`} href={`/kutubxona?brand=${b.slug}`}>
            <span className="dot" style={{ background: JSON.parse(b.kitJson || "{}").colors?.primary }} />
            {b.name}
          </Link>
        ))}
      </div>
      {views.length === 0 && (
        <div className="card">
          Hozircha tayyor kontent yo&apos;q. <Link href="/yarat" style={{ color: "var(--accent2)", fontWeight: 700 }}>✨ Yarat</Link> bo&apos;limidan boshlang.
        </div>
      )}
      <div className="lib">
        {views.map((v) => {
          const cover = v.slides?.slides?.[0]?.png ?? v.video?.poster;
          const verdict = v.qa?.verdict;
          return (
            <Link key={v.id} href={`/kontent/${v.id}`} className="tile">
              <div className="cover">{cover ? <img src={`/media/${cover}`} alt="" /> : <span className="muted">—</span>}</div>
              <div className="meta">
                <span className="muted small">{v.brand.name} · {v.formatLabel}{v.slides?.slides?.length ? ` · ${v.slides.slides.length} ${v.format === "stories" ? "kadr" : "slayd"}` : ""}{v.format === "reels" ? ` · ${v.script?.duration_s ?? v.durationS ?? ""} s` : ""}</span>
                <b>{v.slides?.title ?? v.script?.title ?? v.title}</b>
                <span className="row">
                  <span className={`badge ${v.chainState === "awaiting_script" ? "warn" : ""}`}>{v.chainState === "awaiting_script" ? "Ssenariy tasdig'i" : v.statusLabel}</span>
                  {verdict && (
                    <span className={`badge ${verdict === "pass" ? "ok" : verdict === "fail" ? "bad" : "warn"}`}>QA {v.qa.score}</span>
                  )}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}
