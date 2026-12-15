import Link from "next/link";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { tashkentToday } from "@/lib/agent/chain";
import { displayCur, monthFinance } from "@/lib/finance";
import { show } from "@/lib/finance-core";
import { planStats, pctTxt, waitOf } from "@/lib/stats";
import { FORMAT_IC, STATUS, STATUS_COLOR } from "@/lib/labels";
import { fmtDateTime } from "@/lib/fmt";
import { Ring } from "../dashboard/viz";

export const dynamic = "force-dynamic";
const WD = ["Yak", "Du", "Se", "Chor", "Pay", "Ju", "Sha"];
const RUN: Record<string, string> = { queued: "navbatda", running: "ishlayapti", succeeded: "tayyor", failed: "xato" };

/** F38 Vazifalar — 6 blok (waitOf), KPI qatori, bu hafta lentasi, so'nggi agent ishlari, oy rejasi halqasi */
export default async function Vazifalar({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const today = tashkentToday();
  const month = today.slice(0, 7);
  const cur = displayCur((await cookies()).get("cur")?.value);
  const [w, plan, fin, runs] = await Promise.all([
    waitOf(today), planStats(month), monthFinance(month),
    db.agentRun.findMany({ orderBy: { id: "desc" }, take: 10, select: { id: true, agent: true, status: true, progress: true, itemId: true, purpose: true, createdAt: true, brand: { select: { name: true, slug: true } } } }),
  ]);
  const money = (n: number) => show(n, cur, fin.rate);
  const appr = plan.rows.reduce((a, r) => a + r.approved.posts + r.approved.reels + r.approved.stories, 0);
  const week = [...Array(7)].map((_, i) => new Date(Date.parse(today) + i * 86400e3).toISOString().slice(0, 10));
  const wk = await db.contentItem.findMany({
    where: { plannedDate: { in: week }, brand: { status: "active" } },
    select: { id: true, title: true, format: true, status: true, plannedDate: true, plannedTime: true, brand: { select: { name: true } } },
    orderBy: [{ plannedDate: "asc" }, { plannedTime: "asc" }],
  });

  return (
    <>
      <h1>Vazifalar</h1>
      <p className="sub">{w.total ? `${w.total} ta ish sizni kutyapti.` : "Hammasi joyida ✅"} Har qatorni bosing — kontent kartasi yoki kerakli bo&apos;lim ochiladi.</p>

      <div className="kpis" style={{ marginBottom: 16 }} data-testid="tkpis">
        <div className="row" style={{ gap: 12 }}>
          <Ring pct={plan.r7} size={54} />
          <span><small className="muted">Oy rejasi bajarilishi</small><br /><b data-k="r7">{pctTxt(plan.r7)}</b></span>
        </div>
        <div><small className="muted">Tasdiqlangan / reja</small><br /><b data-k="r8">{appr} / {plan.pkgTotal}</b></div>
        <div><small className="muted">Mijozlardan foyda</small><br /><b data-k="clientProfit">{money(fin.total.clientProfit)}</b></div>
        <div><small className="muted">Qarz (shu oy)</small><br /><b data-k="debt" style={{ color: fin.total.debt ? "var(--bad)" : undefined }}>{money(fin.total.debt)}</b></div>
      </div>

      <div className="blocks" data-testid="blocks">
        {w.blocks.map((b) => {
          const all = sp.all === b.key;
          const rows = all ? b.rows : b.rows.slice(0, 5);
          return (
            <section key={b.key} className={`blk ${b.rows.length ? b.tone : ""}`} data-block={b.key}>
              <h3>{b.icon} {b.title}<span className="n">{b.rows.length}</span></h3>
              {b.rows.length === 0 && <small className="muted">Yo&apos;q ✅</small>}
              {rows.map((r) => (
                <Link key={r.id} href={r.href} className="r">
                  <b>{r.title}</b><br /><small>{r.brand} · {r.sub}</small>
                </Link>
              ))}
              {b.rows.length > 5 && !all && <Link href={`/vazifalar?all=${b.key}`} className="linkish" style={{ padding: "6px 0 0" }}>Hammasi ({b.rows.length}) →</Link>}
            </section>
          );
        })}
      </div>

      <h2 id="week" style={{ margin: "22px 0 10px" }}>Bu hafta</h2>
      <div className="wkstrip" data-testid="week">
        {week.map((d) => {
          const its = wk.filter((i) => i.plannedDate === d);
          const dt = new Date(`${d}T00:00:00Z`);
          return (
            <div key={d} className={d === today ? "today" : ""}>
              <b>{WD[dt.getUTCDay()]} {dt.getUTCDate()}</b>
              {its.length === 0 && <small className="muted">—</small>}
              {its.map((i) => (
                <Link key={i.id} href={`/kontent/${i.id}`} className="ci" style={{ borderLeftColor: STATUS_COLOR[i.status] }} title={`${i.brand.name} · ${STATUS[i.status]}`}>
                  {FORMAT_IC[i.format]} <small>{i.plannedTime}</small> {i.title}
                </Link>
              ))}
            </div>
          );
        })}
      </div>

      <h2 style={{ margin: "22px 0 10px" }}>So&apos;nggi agent ishlari</h2>
      <div className="card" style={{ overflowX: "auto" }}>
        {runs.length === 0 ? <p className="muted" style={{ margin: 0 }}>Hali agent ishi bo&apos;lmagan.</p> : (
          <table className="tbl cards" data-testid="runs">
            <thead><tr><th>Brend</th><th>Agent</th><th>Holat</th><th>Vaqt</th></tr></thead>
            <tbody>
              {runs.map((r) => (
                <tr key={r.id}>
                  <td><b>{r.brand.name}</b></td>
                  <td data-label="Agent">{r.itemId ? <Link href={`/kontent/${r.itemId}`} style={{ textDecoration: "underline" }}>{r.agent}</Link> : r.agent}</td>
                  <td data-label="Holat" style={{ color: r.status === "failed" ? "var(--bad)" : undefined }}>{RUN[r.status] ?? r.status}{r.status === "running" ? ` ${r.progress}%` : ""}</td>
                  <td data-label="Vaqt"><small>{fmtDateTime(r.createdAt)}</small></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
