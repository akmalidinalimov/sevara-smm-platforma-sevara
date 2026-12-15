import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { tashkentToday } from "@/lib/agent/chain";
import { monthName, shiftMonth } from "@/lib/labels";
import { partnerKpi } from "@/lib/partners";
import Board from "./board";
import KitView, { type KitResult } from "./kit";

export const dynamic = "force-dynamic";

export default async function Hamkorlar({ searchParams }: { searchParams: Promise<{ brand?: string; month?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const brands = await db.brand.findMany({ where: { status: "active", partnersEnabled: true }, orderBy: { id: "asc" }, select: { id: true, slug: true, name: true } });
  if (!brands.length) return <><h1>🤝 Hamkorlar</h1><div className="card">Hamkorlar voronkasi yoqilgan brend yo&apos;q. Brend sozlamalarida yoqing.</div></>;
  const brand = brands.find((b) => b.slug === sp.brand) ?? brands[0];
  const today = tashkentToday();
  const month = /^\d{4}-\d{2}$/.test(sp.month ?? "") ? sp.month! : today.slice(0, 7);
  const leads = await db.partnerLead.findMany({ where: { brandId: brand.id }, orderBy: [{ nextDate: "asc" }, { id: "desc" }] });
  const k = partnerKpi(leads, month, today);
  const kit = await db.partnerKit.findFirst({ where: { brandId: brand.id }, orderBy: { id: "desc" } });
  const run = await db.agentRun.findFirst({ where: { brandId: brand.id, purpose: "partner" }, orderBy: { id: "desc" } });
  const items = await db.contentItem.findMany({ where: { brandId: brand.id, status: { in: ["approved", "published"] } }, orderBy: { id: "desc" }, take: 40, select: { id: true, title: true } });
  const q = (m: string) => `/hamkorlar?brand=${brand.slug}&month=${m}`;
  return (
    <>
      <h1>🤝 Hamkorlar voronkasi</h1>
      <p className="sub">Jamoaga qiziqqan ayollar: Direct&apos;dan kelgan lid → suhbat → taqdimot → hamkor. Faqat organik va Direct — reklama orqali emas.</p>
      <div className="row" style={{ marginBottom: 14, justifyContent: "space-between" }}>
        <div className="chips">
          {brands.map((b) => <Link key={b.id} href={`/hamkorlar?brand=${b.slug}&month=${month}`} className={`chip ${b.id === brand.id ? "on" : ""}`}>{b.name}</Link>)}
        </div>
        <div className="row">
          <Link className="btn ghost sm" href={q(shiftMonth(month, -1))} aria-label="Oldingi oy">←</Link>
          <b style={{ minWidth: 130, textAlign: "center" }}>{monthName(month)}</b>
          <Link className="btn ghost sm" href={q(shiftMonth(month, 1))} aria-label="Keyingi oy">→</Link>
        </div>
      </div>
      <div className="kpis" data-testid="partner-kpi" style={{ marginBottom: 14 }}>
        <div><span className="muted small">Yangi lidlar</span><br /><b data-testid="kpi-created">{k.created}</b></div>
        <div><span className="muted small">Hamkor bo&apos;ldi</span><br /><b data-testid="kpi-joined">{k.joined}</b></div>
        <div><span className="muted small">Konversiya</span><br /><b data-testid="kpi-conv">{k.conv == null ? "—" : `${k.conv}%`}</b></div>
        <div><span className="muted small">Jarayonda</span><br /><b>{k.open}</b></div>
        <div style={k.overdue ? { background: "#fde1de" } : undefined}><span className="muted small">Muddati o&apos;tgan</span><br /><b data-testid="kpi-overdue">{k.overdue}</b></div>
      </div>
      <Board
        brandId={brand.id}
        today={today}
        items={items}
        kitObjections={kit ? ((JSON.parse(kit.resultJson) as KitResult).objections ?? []) : []}
        leads={leads.map((l) => ({ id: l.id, name: l.name, contact: l.contact, source: l.source, itemId: l.itemId, stage: l.stage, objection: l.objection, nextStep: l.nextStep, nextDate: l.nextDate, note: l.note }))}
      />
      <KitView
        brandId={brand.id}
        kit={kit ? { id: kit.id, result: JSON.parse(kit.resultJson) as KitResult, at: new Date(+kit.createdAt + 5 * 3600e3).toISOString().slice(0, 16).replace("T", " ") } : null}
        run={run && run.id >= (kit?.runId ?? 0) && run.status !== "succeeded" ? { status: run.status, progress: run.progress, stage: run.stage, error: run.errorMessage } : null}
      />
    </>
  );
}
