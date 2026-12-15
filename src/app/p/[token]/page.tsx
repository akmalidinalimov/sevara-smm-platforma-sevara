import type { Metadata } from "next";
import { db } from "@/lib/db";
import { linkByToken } from "@/lib/workflow";
import { parseKit } from "@/lib/brands";
import { FORMAT } from "@/lib/labels";
import ClientItems from "./client-items";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Kontent tasdig'i", robots: { index: false, follow: false } };

const AGENCY = "Sevara Shuhratbekovna SMM agentligi";

export default async function ClientPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const link = await linkByToken(token);
  if (!link) {
    return (
      <div className="login">
        <div className="card" style={{ maxWidth: 440, textAlign: "center" }}>
          <h1 style={{ fontSize: 22 }}>Havola faol emas</h1>
          <p className="muted">Havola muddati tugagan yoki bekor qilingan. Agentlikdan yangi havola so&apos;rang.</p>
        </div>
      </div>
    );
  }
  const kit = parseKit(link.brand.kitJson, link.brand.name);
  const ids = JSON.parse(link.itemIds) as number[];
  const items = await db.contentItem.findMany({
    where: { id: { in: ids } },
    include: { versions: { where: { isCurrent: true, kind: { in: ["slides", "video", "caption", "script"] } } } },
    orderBy: [{ plannedDate: "asc" }, { id: "asc" }],
  });
  const m = (rel?: string) => (rel ? `/p/${token}/m/${rel}` : null);
  const view = items.map((it) => {
    const get = (k: string) => { const v = it.versions.find((x) => x.kind === k); return v ? JSON.parse(v.payloadJson) : null; };
    const slides = get("slides"), video = get("video"), cap = get("caption");
    return {
      id: it.id, title: it.title, format: FORMAT[it.format] ?? it.format, status: it.status,
      date: it.plannedDate, time: it.plannedTime,
      images: ((slides?.slides ?? []) as { png?: string }[]).map((s) => m(s.png)).filter(Boolean) as string[],
      video: m(video?.mp4), poster: m(video?.poster),
      caption: cap?.instagram?.caption ?? "", hashtags: ((cap?.instagram?.hashtags ?? []) as string[]).join(" "),
    };
  });
  const exp = new Date(link.expiresAt.getTime() + 5 * 3600e3).toISOString();
  return (
    <div style={{ minHeight: "100vh", background: kit.colors.bg, color: kit.colors.text }}>
      <header style={{ background: kit.colors.primary, color: "#fff", padding: "22px 18px" }}>
        <div style={{ maxWidth: 760, margin: "0 auto" }}>
          <div style={{ fontSize: 12, opacity: 0.85, letterSpacing: ".06em", textTransform: "uppercase", fontWeight: 700 }}>{AGENCY}</div>
          <h1 style={{ color: "#fff", margin: "4px 0 2px" }}>{link.brand.name} — kontent tasdig&apos;i</h1>
          <div style={{ fontSize: 14, opacity: 0.9 }}>{view.length} ta kontent · havola {exp.slice(8, 10)}.{exp.slice(5, 7)}.{exp.slice(0, 4)} gacha amal qiladi</div>
        </div>
      </header>
      <main style={{ maxWidth: 760, margin: "0 auto", padding: "18px 14px 60px" }}>
        <ClientItems token={token} items={view} accent={kit.colors.primary} />
      </main>
    </div>
  );
}
