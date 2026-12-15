import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { tashkentToday } from "@/lib/agent/chain";
import { monthName, shiftMonth } from "@/lib/labels";
import { reportData, reportHtml } from "@/lib/report";
import SummaryEditor from "./summary";
import ReportFrame from "./frame";

export const dynamic = "force-dynamic";

/** S8 Oylik hisobot (F40) — ko'rinish = PDF bilan bir xil HTML */
export default async function Hisobot({ searchParams }: { searchParams: Promise<{ brand?: string; month?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const brands = await db.brand.findMany({ where: { status: "active" }, orderBy: { id: "asc" }, select: { id: true, slug: true, name: true } });
  if (!brands.length) return <div className="card">Faol brend yo&apos;q.</div>;
  const b = brands.find((x) => x.slug === sp.brand) ?? brands[0];
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.month ?? "") ? sp.month! : shiftMonth(tashkentToday().slice(0, 7), 0);
  const r = await reportData(b.id, month);
  const run = await db.agentRun.findFirst({ where: { brandId: b.id, purpose: "report" }, orderBy: { id: "desc" }, select: { id: true, status: true, progress: true, stage: true, errorMessage: true, paramsJson: true } });
  const runForMonth = run && JSON.parse(run.paramsJson || "{}").month === month ? run : null;
  const q = (m: string, s = b.slug) => `/hisobot?brand=${s}&month=${m}`;

  return (
    <>
      <h1>Oylik hisobot</h1>
      <p className="sub">Brendga yuborsa bo&apos;ladigan hisobot: reja bajarilishi, natijalar, eng yaxshi kontentlar, xulosa. Moliya raqamlari kirmaydi.</p>
      <div className="row" style={{ marginBottom: 14, justifyContent: "space-between" }}>
        <div className="chips">
          {brands.map((x) => <Link key={x.id} href={q(month, x.slug)} className={`chip ${x.id === b.id ? "on" : ""}`}>{x.name}</Link>)}
        </div>
        <div className="row">
          <Link className="btn ghost sm" href={q(shiftMonth(month, -1))} aria-label="Oldingi oy">←</Link>
          <b style={{ minWidth: 130, textAlign: "center" }}>{monthName(month)}</b>
          <Link className="btn ghost sm" href={q(shiftMonth(month, 1))} aria-label="Keyingi oy">→</Link>
          <a className="btn sm" href={`/api/brands/${b.id}/report?month=${month}`} data-testid="pdf">⬇ PDF yuklab olish</a>
        </div>
      </div>
      <div className="kpis" style={{ marginBottom: 14 }}>
        <div><small className="muted">Reja / tasdiqlangan / joylangan</small><br /><b data-testid="r8">{r.rows.reduce((a, x) => a + x.plan, 0)} / {r.rows.reduce((a, x) => a + x.approved, 0)} / {r.rows.reduce((a, x) => a + x.published, 0)}</b></div>
        <div><small className="muted">Agent ishlari (oyda)</small><br /><b>{r.runs}</b><br /><small className="muted">faqat sizga ko&apos;rinadi, PDF&apos;da yo&apos;q</small></div>
        <div><small className="muted">Natija kiritilmagan</small><br /><b style={{ color: r.metricsMissing ? "var(--bad)" : undefined }}>{r.metricsMissing}</b> <Link href={`/analitika?tab=natijalar&brand=${b.slug}&month=${month}`} className="small" style={{ textDecoration: "underline" }}>kiritish →</Link></div>
      </div>
      <div className="rgrid" data-testid="report-grid">
        <SummaryEditor
          brandId={b.id}
          month={month}
          summary={r.summary}
          recs={r.recs}
          by={r.summaryBy}
          run={runForMonth ? { status: runForMonth.status, progress: runForMonth.progress, stage: runForMonth.stage, error: runForMonth.errorMessage } : null}
          canRun={r.published.length > 0}
        />
        <ReportFrame html={reportHtml(r)} />
      </div>
    </>
  );
}
