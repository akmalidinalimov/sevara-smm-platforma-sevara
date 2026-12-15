import Link from "next/link";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { tashkentToday } from "@/lib/agent/chain";
import { debtors, displayCur, monthFinance } from "@/lib/finance";
import { pct, show } from "@/lib/finance-core";
import { planStats, pctTxt, waitOf } from "@/lib/stats";
import { mainGoals } from "@/lib/goals";
import { STATE_UI } from "@/lib/m11";
import { partnerKpi } from "@/lib/partners";
import { avgProgress } from "@/lib/academy";
import { hoursTotal, isoWeek, parseFocus, shiftWeek, weekMonday, HOURS_LIMIT } from "@/lib/projects";
import GoalRing from "@/components/goal-ring";
import ProjectCard, { AddProject } from "./card";

export const dynamic = "force-dynamic";

export default async function Loyihalar({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const today = tashkentToday();
  const month = today.slice(0, 7);
  const week = /^\d{4}-W\d{2}$/.test(sp.week ?? "") ? sp.week! : isoWeek(today);
  const mon = weekMonday(week);
  const sun = new Date(Date.parse(mon) + 6 * 86400e3).toISOString().slice(0, 10);
  const cur = displayCur((await cookies()).get("cur")?.value);
  const projects = await db.project.findMany({ where: { archived: false }, orderBy: [{ sort: "asc" }, { id: "asc" }], include: { weeks: { where: { week } } } });
  const brands = await db.brand.findMany({ where: { status: "active" }, orderBy: { id: "asc" }, select: { id: true, name: true, slug: true, type: true } });
  const goals = await mainGoals(month, today);
  const leads = await db.partnerLead.findMany({ select: { stage: true, createdAt: true, stageAt: true, nextDate: true } });
  const pk = partnerKpi(leads, month, today);
  const [members, readyLessons] = await Promise.all([db.teamMember.findMany({ select: { doneJson: true } }), db.lesson.findMany({ where: { status: "ready" }, select: { id: true } })]);
  const akAvg = avgProgress(members, readyLessons.map((l) => l.id));
  const weekNew = leads.filter((l) => { const d = new Date(+l.createdAt + 5 * 3600e3).toISOString().slice(0, 10); return d >= mon && d <= sun; }).length;
  const fin = await monthFinance(month);
  const debts = await debtors(today);
  const money = (n: number) => show(n, cur, fin.rate);
  const hrs = hoursTotal(projects.map((p) => p.weeks[0]?.hoursPlan));

  const cards = await Promise.all(projects.map(async (p) => {
    const ids = JSON.parse(p.brandIds || "[]") as number[];
    const linked = brands.filter((b) => ids.includes(b.id));
    const w = p.weeks[0];
    let body: React.ReactNode = null;
    if (p.kind === "personal") {
      const g = ids.map((id) => goals.get(id)).find(Boolean);
      const ps = await planStats(month, ids.length ? ids : [-1]);
      const wt = ids.length ? await waitOf(today, ids[0]) : { total: 0 };
      body = (
        <div className="row" style={{ alignItems: "center" }}>
          {g ? <div data-testid="pc-goal"><GoalRing pct={g.pct} color={STATE_UI[g.state].color} size={60} /></div> : <Link className="small" href="/analitika?tab=maqsadlar">+ Maqsad</Link>}
          <div className="small" style={{ display: "grid", gap: 2 }}>
            {g && <span><b>{g.title}</b>: {g.fact}/{g.target} · {STATE_UI[g.state].label}</span>}
            <span>Oy rejasi: <b data-testid="pc-plan">{pctTxt(ps.r7)}</b></span>
            <span>Sizni kutyapti: <b>{wt.total}</b></span>
          </div>
        </div>
      );
    } else if (p.kind === "team") {
      body = (
        <div className="small" style={{ display: "grid", gap: 2 }} data-testid="pc-team">
          <span>Bu hafta yangi lid: <b data-testid="pc-week-leads">{weekNew}</b></span>
          <span style={pk.overdue ? { color: "#c53030" } : undefined}>Muddati o&apos;tgan follow-up: <b>{pk.overdue}</b></span>
          <span>Shu oy hamkor bo&apos;ldi: <b data-testid="pc-joined">{pk.joined}</b></span>
          <span data-testid="pc-academy">Akademiya: <b>{members.length}</b> a&apos;zo, o&apos;rtacha progress <b>{akAvg == null ? "—" : `${akAvg}%`}</b></span>
          <span className="row" style={{ gap: 12 }}><Link href="/hamkorlar" className="small">Hamkorlar voronkasi →</Link><Link href="/akademiya?tab=jamoa" className="small">Akademiya →</Link></span>
        </div>
      );
    } else if (p.kind === "agency") {
      const clients = brands.filter((b) => b.type === "client");
      const debt = debts.filter((d) => clients.some((c) => c.slug === d.slug)).reduce((a, d) => a + d.som, 0);
      body = (
        <div className="small" style={{ display: "grid", gap: 2 }} data-testid="pc-agency">
          <span>Shu oy foyda: <b data-testid="pc-profit">{money(fin.total.clientProfit)}</b></span>
          <span>Marja: <b>{pct(fin.total.margin)}</b></span>
          <span>Mijoz brendlar: <b data-testid="pc-clients">{clients.length}</b></span>
          <span style={debt ? { color: "#c53030" } : undefined}>Muddati o&apos;tgan qarz: <b>{money(debt)}</b></span>
          <Link href="/analitika?tab=moliya" className="small">Moliya →</Link>
        </div>
      );
    }
    return (
      <ProjectCard
        key={p.id}
        p={{ id: p.id, name: p.name, icon: p.icon, kind: p.kind, brands: linked.map((b) => b.name) }}
        week={week}
        focus={parseFocus(w?.focusJson)}
        hoursPlan={w?.hoursPlan ?? null}
        hoursFact={w?.hoursFact ?? null}
      >{body}</ProjectCard>
    );
  }));

  const q = (wk: string) => `/loyihalar?week=${wk}`;
  return (
    <>
      <h1>🎯 Loyihalar</h1>
      <p className="sub">Barcha loyihalaringiz bitta ekranda: haftalik fokus, vaqt va asosiy raqamlar.</p>
      <div className="row" style={{ marginBottom: 14, justifyContent: "space-between" }}>
        <div className="row">
          <Link className="btn ghost sm" href={q(shiftWeek(week, -1))} aria-label="Oldingi hafta">←</Link>
          <b style={{ minWidth: 170, textAlign: "center" }} data-testid="week">{mon.slice(8)}.{mon.slice(5, 7)} – {sun.slice(8)}.{sun.slice(5, 7)} ({week.slice(5)})</b>
          <Link className="btn ghost sm" href={q(shiftWeek(week, 1))} aria-label="Keyingi hafta">→</Link>
          {week !== isoWeek(today) && <Link className="btn ghost sm" href="/loyihalar">Bu hafta</Link>}
        </div>
      </div>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,300px),1fr))", alignItems: "start" }}>
        {cards}
        {projects.length < 4 && <AddProject brands={brands.map((b) => ({ id: b.id, name: b.name }))} />}
      </div>
      <div className="card" style={{ marginTop: 16 }} data-testid="hours">
        <h3 style={{ marginTop: 0 }}>Vaqt taqsimoti</h3>
        {hrs.over && <div className="notice" data-testid="t66" style={{ marginBottom: 10 }}>{`Haftalik reja ${hrs.total} soat — 40 soatdan oshdi, fokusni qisqartiring`}</div>}
        {hrs.total === 0 ? <div className="muted small">Har loyiha kartasida haftalik soat rejasini kiriting.</div> : (
          <>
            <div style={{ display: "flex", height: 22, borderRadius: 11, overflow: "hidden", background: "var(--surface2)" }}>
              {projects.map((p, i) => { const h = p.weeks[0]?.hoursPlan ?? 0; return h ? <div key={p.id} title={`${p.name}: ${h}`} style={{ width: `${(h / Math.max(hrs.total, HOURS_LIMIT)) * 100}%`, background: ["#1DBD10", "#2b6cb0", "#d69e2e", "#805ad5"][i % 4] }} /> : null; })}
            </div>
            <div className="row small" style={{ marginTop: 8 }}>
              {projects.map((p, i) => <span key={p.id}><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, background: ["#1DBD10", "#2b6cb0", "#d69e2e", "#805ad5"][i % 4], marginRight: 4 }} />{p.name}: <b>{p.weeks[0]?.hoursPlan ?? 0}</b> soat</span>)}
              <span className="muted">Jami: <b data-testid="hours-total">{hrs.total}</b> / {HOURS_LIMIT} soat</span>
            </div>
          </>
        )}
      </div>
    </>
  );
}
