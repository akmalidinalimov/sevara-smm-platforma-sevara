import { studioGo } from "@/lib/ui-flags";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { tashkentToday } from "@/lib/agent/chain";
import { parseKit } from "@/lib/brands";
import Kanban from "./kanban";

export const dynamic = "force-dynamic";

type SP = { brand?: string; f?: string; a?: string; late?: string; q?: string };

export default async function Pipeline({ searchParams }: { searchParams: Promise<SP> }) {
  await studioGo(searchParams, "/studio/kontent?f=wait");
  await requireUser();
  const sp = await searchParams;
  const today = tashkentToday();
  const brands = await db.brand.findMany({ where: { status: "active" }, orderBy: { id: "asc" } });
  const brand = brands.find((b) => b.slug === sp.brand) ?? null;
  const items = await db.contentItem.findMany({
    where: {
      brand: { status: "active" },
      ...(brand ? { brandId: brand.id } : {}),
      ...(sp.f ? (sp.f === "post" ? { format: { in: ["post", "carousel"] } } : { format: sp.f }) : {}),
      ...(sp.a ? { assignee: sp.a } : {}),
      ...(sp.late ? { dueDate: { lt: today }, status: { notIn: ["approved", "published"] } } : {}),
      ...(sp.q ? { title: { contains: sp.q } } : {}),
    },
    orderBy: [{ plannedDate: "asc" }, { id: "asc" }],
    include: { brand: { select: { name: true, kitJson: true, clientApproval: true } }, versions: { where: { isCurrent: true, kind: "slides" }, select: { payloadJson: true } } },
    take: 400,
  });
  const assignees = [...new Set((await db.contentItem.findMany({ where: { assignee: { not: null } }, select: { assignee: true }, distinct: ["assignee"] })).map((x) => x.assignee!))];
  const base: SP = { ...sp };
  const href = (o: Partial<SP>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...base, ...o })) if (v) p.set(k, v);
    return `/pipeline?${p}`;
  };
  return (
    <>
      <h1>Pipeline</h1>
      <p className="sub">Kartani sudrab holatni o&apos;zgartiring. Bir nechtasini belgilab bitta havola bilan mijozga yuborish mumkin.</p>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
        <div className="chips">
          <Link href={href({ brand: undefined })} className={`chip ${!brand ? "on" : ""}`}>Barcha brendlar</Link>
          {brands.map((b) => <Link key={b.id} href={href({ brand: b.slug })} className={`chip ${brand?.id === b.id ? "on" : ""}`}>{b.name}</Link>)}
        </div>
        <form className="row" action="/pipeline">
          {brand && <input type="hidden" name="brand" value={brand.slug} />}
          <input name="q" className="input" defaultValue={sp.q} placeholder="Qidiruv…" style={{ width: 160, padding: "8px 10px" }} />
          <select name="f" className="input" defaultValue={sp.f ?? ""} style={{ width: "auto", padding: "8px 10px" }}>
            <option value="">Barcha formatlar</option><option value="post">Post / karusel</option><option value="reels">Reels</option><option value="stories">Stories</option>
          </select>
          <select name="a" className="input" defaultValue={sp.a ?? ""} style={{ width: "auto", padding: "8px 10px" }}>
            <option value="">Mas&apos;ul: hammasi</option>
            {assignees.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <label className="check small"><input type="checkbox" name="late" value="1" defaultChecked={!!sp.late} /> Kechikmoqda</label>
          <button className="btn ghost sm">Filtr</button>
        </form>
      </div>
      <Kanban
        today={today}
        items={items.map((i) => {
          const sl = i.versions[0] ? JSON.parse(i.versions[0].payloadJson) : null;
          return {
            id: i.id, title: i.title, format: i.format, status: i.status, running: i.chainState === "running", failed: i.chainState === "failed",
            date: i.plannedDate, assignee: i.assignee, due: i.dueDate, brandId: i.brandId, brand: i.brand.name, clientApproval: i.brand.clientApproval,
            color: parseKit(i.brand.kitJson, i.brand.name).colors.primary, cover: sl?.slides?.[0]?.png ?? null,
          };
        })}
      />
    </>
  );
}
