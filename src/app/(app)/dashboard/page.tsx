import { studioGo } from "@/lib/ui-flags";
import Link from "next/link";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { tashkentToday } from "@/lib/agent/chain";
import { debtors, displayCur, monthFinance, sixMonths } from "@/lib/finance";
import { pct, show } from "@/lib/finance-core";
import { expectedByToday, heroMoney, planStats, pctTxt, waitOf } from "@/lib/stats";
import { parseKit } from "@/lib/brands";
import { mainGoals } from "@/lib/goals";
import { STATE_UI } from "@/lib/m11";
import GoalRing from "@/components/goal-ring";
import { MONTHS, shiftMonth } from "@/lib/labels";
import { CurToggle } from "../analitika/finance-view";
import { Spark, Ring, MentorFace } from "./viz";
import { partnerKpi } from "@/lib/partners";
import { avgProgress } from "@/lib/academy";
import { LEVEL_UI, change, debtLevel, expenseLevel, goalLevel, partnerLevel, planLevel, profitLevel, weekLevel, worst, type Level } from "@/lib/health";

export const dynamic = "force-dynamic";

function tashkentHour() {
  return new Date(Date.now() + 5 * 3600e3).getUTCHours();
}
const DAYS = ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"];

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ brand?: string }> }) {
  await studioGo(searchParams, "/studio");
  const user = await requireUser();
  const sp = await searchParams;
  const today = tashkentToday();
  const goalsMain = await mainGoals(today.slice(0, 7), today);
  const adMonth = new Set((await db.adPlan.findMany({ where: { month: today.slice(0, 7) }, select: { brandId: true } })).map((x) => x.brandId));
  const month = today.slice(0, 7);
  const cur = displayCur((await cookies()).get("cur")?.value);
  const brands = await db.brand.findMany({ where: { status: "active" }, orderBy: { id: "asc" } });
  const sel = brands.find((b) => b.slug === sp.brand) ?? null;
  const [hero, w, fin, six, plan, debts, running, unread] = await Promise.all([
    heroMoney(month, today, sel?.id),
    waitOf(today, sel?.id),
    monthFinance(month),
    sixMonths(month),
    planStats(month, sel ? [sel.id] : undefined),
    debtors(today),
    db.agentRun.findMany({ where: { status: "running", ...(sel ? { brandId: sel.id } : {}) }, select: { progress: true, itemId: true, agent: true, brand: { select: { name: true } } }, take: 5 }),
    db.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);
  const money = (n: number) => show(n, cur, fin.rate);
  const d = new Date(`${today}T00:00:00Z`);
  const dateTxt = `${d.getUTCDate()}-${MONTHS[d.getUTCMonth()].toLowerCase()}, ${DAYS[d.getUTCDay()]}`;
  const hour = tashkentHour();
  const hi = hour < 11 ? "Xayrli tong" : hour < 18 ? "Xayrli kun" : "Xayrli kech";

  // KPI 2: qarzdorlik — oylar bo'yicha
  const myDebts = sel ? debts.filter((x) => x.slug === sel.slug) : debts;
  const debtMonths = [5, 4, 3, 2, 1, 0].map((i) => shiftMonth(month, -i));
  const debtTotal = myDebts.reduce((a, x) => a + x.som, 0);
  // KPI 3: reja
  const expected = expectedByToday(month, today);
  // KPI 4: bu hafta
  const week = [...Array(7)].map((_, i) => new Date(Date.parse(today) + i * 86400e3).toISOString().slice(0, 10));
  const wk = await db.contentItem.findMany({
    where: { plannedDate: { in: week }, brand: { status: "active" }, ...(sel ? { brandId: sel.id } : {}) },
    select: { plannedDate: true, status: true },
  });
  const wkAppr = wk.filter((i) => i.status === "approved" || i.status === "published").length;
  // KPI 1: foyda 6 oy (brend tanlansa — brend)
  const profitSeries = sel
    ? await Promise.all(debtMonths.map(async (m) => {
        const f = await monthFinance(m);
        const r = f.rows.find((x) => x.brandId === sel.id);
        return sel.type === "internal" ? -(r?.expense ?? 0) : r?.profit ?? 0;
      }))
    : six.map((x) => x.profit);

  const mentor = running.length
    ? { text: `${running[0].brand.name}: ${running[0].agent} ishlayapti — ${running[0].progress}%`, href: running[0].itemId ? `/kontent/${running[0].itemId}` : "/yarat" }
    : unread
      ? { text: `${unread} ta yangi xabar bor — qo'ng'iroqchaga qarang`, href: "/vazifalar" }
      : null;


  // ---- D71: moliya (tanlangan brend yoki agentlik jami), o'tgan oy bilan
  const prevFin = await monthFinance(shiftMonth(month, -1));
  const pickF = (f: typeof fin) => {
    if (!sel) return { income: f.total.income, paid: f.total.paid, debt: f.total.debt, expense: f.total.expense, profit: f.total.profit };
    const r = f.rows.find((x) => x.brandId === sel.id);
    return { income: r?.income ?? 0, paid: r?.paid ?? 0, debt: r?.debt ?? 0, expense: r?.expense ?? 0, profit: r?.profit ?? 0 };
  };
  const F = pickF(fin), P = pickF(prevFin);
  const finHref = `/analitika?tab=moliya${sel ? `&brand=${sel.slug}` : ""}`;
  const arrow = (c: number | null) => (c == null ? "o'tgan oyda ma'lumot yo'q" : `${c >= 0 ? "↑" : "↓"} ${Math.abs(c).toFixed(1)}% o'tgan oyga nisbatan`);
  const collected = F.income ? Math.round((F.paid / F.income) * 100) : null;
  const lvProfit = hero.internal ? "none" : profitLevel(hero.profit, hero.change);
  const lvDebt = debtLevel(myDebts.map((x) => x.days));
  const lvExp = expenseLevel(F.expense, P.expense);
  const lvPlan = planLevel(plan.r7, expected, plan.pkgTotal);
  const lvWeek = weekLevel(wk.length, wkAppr);
  // maqsad: tanlangan brend yoki eng yomoni
  const goalList = [...goalsMain.values()].filter((g) => !sel || g.brandId === sel.id);
  const g0 = goalList.sort((a, b) => ({ late: 3, behind: 2, ahead: 1, past: 0 }[b.state] ?? 0) - ({ late: 3, behind: 2, ahead: 1, past: 0 }[a.state] ?? 0))[0] ?? null;
  const g0brand = g0 ? brands.find((b) => b.id === g0.brandId) : null;
  const lvGoal = goalLevel(g0?.state);
  // hamkorlar
  const pBrands = brands.filter((b) => b.partnersEnabled && (!sel || b.id === sel.id)).map((b) => b.id);
  const leads = pBrands.length ? await db.partnerLead.findMany({ where: { brandId: { in: pBrands } }, select: { stage: true, createdAt: true, stageAt: true, nextDate: true } }) : [];
  const pk = partnerKpi(leads, month, today);
  const lvPart = pBrands.length ? partnerLevel(pk.overdue) : "none";
  // akademiya
  const [members, readyL] = await Promise.all([db.teamMember.findMany({ select: { doneJson: true } }), db.lesson.findMany({ where: { status: "ready" }, select: { id: true } })]);
  const akAvg = avgProgress(members, readyL.map((l) => l.id));

  // ---- "Bugun nima qilish kerak" va holat satri
  type Issue = { level: Level; text: string; href: string };
  const issues: Issue[] = [];
  if (lvPlan === "red" || lvPlan === "yellow") issues.push({ level: lvPlan, text: `Oy rejasi ${pctTxt(plan.r7)} — bugungacha ${expected}% bo'lishi kerak edi`, href: `/smm${sel ? `?brand=${sel.slug}` : ""}` });
  if (lvDebt !== "green") issues.push({ level: lvDebt, text: `${myDebts.length} ta to'lov muddati o'tgan — ${money(debtTotal)}`, href: "/analitika?tab=moliya" });
  if (lvProfit === "red") issues.push({ level: "red", text: `Bu oy zarar: ${money(hero.profit)}`, href: finHref });
  else if (lvProfit === "yellow") issues.push({ level: "yellow", text: `Foyda o'tgan oydan ${Math.abs(hero.change ?? 0).toFixed(1)}% kam`, href: finHref });
  if (lvGoal === "red" || lvGoal === "yellow") issues.push({ level: lvGoal, text: `${g0brand?.name ?? ""}: maqsad "${g0!.title}" ${g0!.fact}/${g0!.target} — ${STATE_UI[g0!.state].label.toLowerCase()}`, href: "/analitika?tab=maqsadlar" });
  if (lvPart === "red" || lvPart === "yellow") issues.push({ level: lvPart, text: `${pk.overdue} ta hamkor lidiga follow-up muddati o'tgan`, href: "/hamkorlar" });
  const late = w.blocks.find((b) => b.key === "late")?.rows.length ?? 0;
  if (late) issues.push({ level: "red", text: `${late} ta kontent kechikmoqda`, href: "/vazifalar" });
  const cl = w.blocks.find((b) => b.key === "client")?.rows.length ?? 0;
  if (cl) issues.push({ level: "yellow", text: `${cl} ta kontent mijoz javobini 48 soatdan ko'p kutyapti`, href: "/vazifalar" });
  const rv = w.blocks.find((b) => b.key === "review")?.rows.length ?? 0;
  if (rv) issues.push({ level: "yellow", text: `${rv} ta kontent ichki tasdiqingizni kutyapti`, href: "/vazifalar" });
  if (lvWeek === "yellow") issues.push({ level: "yellow", text: wk.length ? `Bu hafta ${wk.length - wkAppr} ta post hali tasdiqlanmagan` : "Bu haftaga post rejalashtirilmagan", href: "/kalendar" });
  if (lvExp === "yellow") issues.push({ level: "yellow", text: `Xarajat o'tgan oydan ${change(F.expense, P.expense)}% ko'p`, href: finHref });
  const RK: Record<Level, number> = { red: 3, yellow: 2, green: 1, none: 0 };
  issues.sort((a, b) => RK[b.level] - RK[a.level]);
  const overall: Level = issues.length ? worst(issues.map((i) => i.level)) : "green";
  const L = (l: Level) => ({ "--lv": LEVEL_UI[l].color } as React.CSSProperties);
  const brandLevel = (bId: number, p: { r7: number | null; pkgTotal: number } | null): { level: Level; why: string } => {
    const c: { level: Level; why: string }[] = [];
    if (p) { const l = planLevel(p.r7, expected, p.pkgTotal); c.push({ level: l, why: l === "none" ? "" : `reja ${pctTxt(p.r7)} (bugungacha ${expected}% kerak)` }); }
    const g = goalsMain.get(bId); if (g) c.push({ level: goalLevel(g.state), why: `maqsad: ${STATE_UI[g.state].label.toLowerCase()}` });
    const slug = brands.find((b) => b.id === bId)?.slug;
    const bd = debts.filter((x) => x.slug === slug); if (bd.length) c.push({ level: debtLevel(bd.map((x) => x.days)), why: `${bd.length} ta to'lov kechikkan` });
    const ws = w.byBrand.get(bId); if (ws) c.push({ level: "yellow", why: `kutyapti: ${ws.n} · ${ws.reason}` });
    c.sort((a, b) => RK[b.level] - RK[a.level]);
    const top = c[0];
    return !top || top.level === "none" || top.level === "green" ? { level: "green", why: "Reja bo'yicha" } : top;
  };
  return (
    <>
      <section className="hero" data-testid="hero">
        {mentor && (
          <Link href={mentor.href} className="mentor" data-testid="mentor">
            <span className="say">{mentor.text}</span>
            <MentorFace busy={running.length > 0} />
          </Link>
        )}
        <div>
          <div className="muted small">{dateTxt}</div>
          <h1 style={{ margin: "2px 0 0", color: "#fff", fontSize: 24 }}>{hi}, {user.name.split(" ")[0]}!</h1>
        </div>
        <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
          <Link href="/dashboard" className="chip2" style={{ background: !sel ? "#fff" : undefined, color: !sel ? "#0f1d0c" : undefined }}>Agentlik</Link>
          {brands.map((b) => (
            <Link key={b.id} href={`/dashboard?brand=${b.slug}`} className="chip2" style={{ background: sel?.id === b.id ? "#fff" : undefined, color: sel?.id === b.id ? "#0f1d0c" : undefined }}>{b.name}</Link>
          ))}
          <span style={{ marginLeft: "auto" }}><CurToggle cur={cur} /></span>
        </div>
        <Link href={issues[0]?.href ?? "#asosiy"} className="status" data-level={overall} data-testid="status-bar">
          <span>{LEVEL_UI[overall].dot}</span>
          <span data-testid="status-text">{issues.length ? `${LEVEL_UI[overall].word}: ${issues[0].text}` : "Hammasi reja bo'yicha"}</span>
          {issues.length > 1 && <small>{`yana ${issues.length - 1} ta →`}</small>}
        </Link>
        <Link href="/vazifalar" className={`wait ${w.total ? "" : "ok"}`} data-testid="wait">
          <span>{w.total ? `${w.total} ta ish sizni kutyapti` : "Kutayotgan ish yo'q ✅"}</span>
          <span className="small" style={{ fontWeight: 600, opacity: 0.9 }}>
            {w.blocks.filter((b) => b.rows.length).map((b) => `${b.title.split(" ")[0].toLowerCase()} ${b.rows.length}`).join(" · ")} →
          </span>
        </Link>
        <form action="/yarat" className="ask">
          {sel && <input type="hidden" name="brand" value={sel.slug} />}
          <input name="q" placeholder="✨ Nima yaratamiz? Masalan: Greenleaf uchun qishki soch parvarishi karuseli" aria-label="Nima yaratamiz?" required minLength={3} />
          <button className="btn sm">Yarat</button>
        </form>
      </section>

      <div className="hsec">
        <h2>✅ Bugun nima qilish kerak</h2>
      </div>
      <div className="todo" data-testid="todo">
        {issues.length ? issues.slice(0, 3).map((i, k) => (
          <Link key={k} href={i.href} style={L(i.level)} data-level={i.level} data-testid="todo-item">
            <span>{LEVEL_UI[i.level].dot}</span><span>{i.text}</span><span>→</span>
          </Link>
        )) : <Link href="/kalendar" style={L("green")} data-testid="todo-item" data-level="green"><span>🟢</span><span>Shoshilinch ish yo&apos;q — keyingi haftani rejalashtiring</span><span>→</span></Link>}
      </div>

      <div className="hsec">
        <h2>💰 Moliya</h2>
        <b className="muted">{MONTHS[Number(month.slice(5)) - 1]}</b>
        <span className="small muted" data-testid="completeness" title={hero.completeness.missing.length ? `Yetishmaydi: ${hero.completeness.missing.join(", ")}` : "Hammasi kiritilgan"}>Ma&apos;lumot kiritilgan: {hero.completeness.pct}%</span>
        {hero.completeness.missing.length > 0 && <Link href={finHref} className="small" style={{ textDecoration: "underline" }}>kiritish →</Link>}
      </div>
      <div className="hgrid" data-testid="fin">
        {!hero.internal && (
          <Link href={finHref} className="hcard" style={L(lvProfit)} data-level={lvProfit} data-k="profit">
            <small>{sel ? `${sel.name} — foyda` : "Agentlik foydasi"}</small>
            <span className="v" data-testid="hero-profit">{money(hero.profit)}</span>
            <small data-testid="hero-change">{arrow(hero.change)} · marja {pct(hero.margin)}</small>
            {!sel && fin.total.clientProfit !== hero.profit && <small data-testid="profit-explain">{`mijozlardan ${money(fin.total.clientProfit)} − ichki brend xarajati ${money(fin.total.clientProfit - hero.profit)}`}</small>}
            <span className="why">{LEVEL_UI[lvProfit].dot} {lvProfit === "red" ? "zarar" : lvProfit === "yellow" ? "o'tgan oydan kam" : "foyda bor"}</span>
            <Spark data={profitSeries} />
          </Link>
        )}
        {!hero.internal && (
          <Link href={finHref} className="hcard" style={L("none")} data-k="income">
            <small>Tushum (hisoblangan)</small>
            <span className="v" data-testid="fin-income">{money(F.income)}</span>
            <small>{arrow(change(F.income, P.income))}</small>
            <span className="go">Batafsil →</span>
          </Link>
        )}
        {!hero.internal && (
          <Link href={finHref} className="hcard" style={L(collected == null ? "none" : collected >= 100 ? "green" : "yellow")} data-k="paid">
            <small>Qo&apos;lga tushdi</small>
            <span className="v" data-testid="fin-paid">{money(F.paid)}</span>
            <small>{collected == null ? "tushum yo'q" : `tushumning ${collected}%`}</small>
            <span className="why">{F.debt > 0 ? `${money(F.debt)} hali kutilmoqda` : "hammasi olingan"}</span>
          </Link>
        )}
        <Link href="/analitika?tab=moliya" className="hcard" style={L(lvDebt)} data-level={lvDebt} data-k="debt">
          <small>Muddati o&apos;tgan to&apos;lovlar</small>
          <span className="v" style={{ color: debtTotal ? "var(--bad)" : undefined }} data-testid="debt-total">{money(debtTotal)}</span>
          <small>{myDebts.length ? `${myDebts.length} ta to'lov · eng uzog'i ${Math.max(...myDebts.map((x) => x.days))} kun` : "qarz yo'q"}</small>
          <span className="why">{LEVEL_UI[lvDebt].dot} {lvDebt === "green" ? "hammasi o'z vaqtida" : lvDebt === "red" ? "30 kundan ko'p kechikkan" : "undiring"}</span>
        </Link>
        <Link href={finHref} className="hcard" style={L(lvExp)} data-level={lvExp} data-k="expense">
          <small>{hero.internal ? "Marketing xarajati" : "Xarajat"}</small>
          <span className="v" data-testid="fin-expense">{money(F.expense)}</span>
          <small>{arrow(change(F.expense, P.expense))}</small>
          <span className="why">{LEVEL_UI[lvExp].dot} {lvExp === "yellow" ? "20% dan ko'p oshdi" : "me'yorda"}</span>
        </Link>
      </div>

      <div className="hsec" id="asosiy"><h2>📊 Asosiy ko&apos;rsatkichlar</h2></div>
      <div className="hgrid" data-testid="k4">
        <Link href={`/smm${sel ? `?brand=${sel.slug}` : ""}`} className="hcard" style={L(lvPlan)} data-level={lvPlan} data-k="plan">
          <small>Oy rejasi bajarilishi</small>
          <span className="v" data-testid="r7">{pctTxt(plan.r7)}</span>
          <small>{plan.done} / {plan.pkgTotal} tasdiqlangan · bugungacha {expected}% kerak</small>
          <div style={{ position: "relative", height: 8, background: "var(--surface2)", borderRadius: 99, margin: "4px 0" }}>
            <div style={{ width: `${Math.min(100, plan.r7 ?? 0)}%`, height: "100%", background: LEVEL_UI[lvPlan].color, borderRadius: 99 }} />
            <i title={`Bugungacha kutilgan: ${expected}%`} style={{ position: "absolute", left: `${Math.min(100, expected)}%`, top: -4, width: 2, height: 16, background: "var(--text)" }} />
          </div>
          <span className="why">{LEVEL_UI[lvPlan].dot} {lvPlan === "green" ? "jadvaldan oldinda" : lvPlan === "none" ? "reja yo'q" : "jadvaldan orqada"}</span>
        </Link>
        <Link href="/analitika?tab=maqsadlar" className="hcard" style={L(lvGoal)} data-level={lvGoal} data-k="goal">
          <small>Asosiy maqsad{g0brand && !sel ? ` · ${g0brand.name}` : ""}</small>
          {g0 ? (<>
            <span className="v">{g0.fact} / {g0.target}</span>
            <small>{g0.title} · {g0.pct}%</small>
            <span className="why">{LEVEL_UI[lvGoal].dot} {STATE_UI[g0.state].label}</span>
          </>) : (<>
            <span className="v">—</span><small>maqsad qo&apos;yilmagan</small><span className="go">Maqsad qo&apos;yish →</span>
          </>)}
        </Link>
        {pBrands.length > 0 && (
          <Link href="/hamkorlar" className="hcard" style={L(lvPart)} data-level={lvPart} data-k="partners">
            <small>Hamkorlar (shu oy)</small>
            <span className="v" data-testid="k-joined">{pk.joined} hamkor</span>
            <small>{pk.created} yangi lid · {pk.open} jarayonda</small>
            <span className="why">{LEVEL_UI[lvPart].dot} {pk.overdue ? `${pk.overdue} ta follow-up kechikkan` : "follow-up o'z vaqtida"}</span>
          </Link>
        )}
        <Link href="/vazifalar#week" className="hcard" style={L(lvWeek)} data-level={lvWeek} data-k="week">
          <small>Bu hafta joylanadi</small>
          <span className="v" data-testid="week-n">{wk.length}</span>
          <small>{wkAppr} tasi tasdiqlangan</small>
          <span className="why">{LEVEL_UI[lvWeek].dot} {!wk.length ? "post rejalashtirilmagan" : wkAppr >= wk.length ? "hammasi tayyor" : `${wk.length - wkAppr} tasi tasdiq kutmoqda`}</span>
        </Link>
        <Link href="/akademiya?tab=jamoa" className="hcard" style={L("none")} data-k="academy">
          <small>Jamoa akademiyasi</small>
          <span className="v">{akAvg == null ? "—" : `${akAvg}%`}</span>
          <small>{members.length} a&apos;zo · o&apos;rtacha progress</small>
          <span className="go">Batafsil →</span>
        </Link>
      </div>

      <h2 style={{ margin: "18px 0 10px" }}>Brendlar</h2>
      <div className="bcards" data-testid="bcards">
        {brands.map((b) => {
          const r = fin.rows.find((x) => x.brandId === b.id);
          const p = plan.rows.find((x) => x.brandId === b.id) ?? null;
          const kit = parseKit(b.kitJson, b.name);
          const ps = sel && sel.id !== b.id ? null : p;
          const bh = brandLevel(b.id, p), bl = bh.level;
          return (
            <Link key={b.id} href={`/brendlar/${b.slug}`} className="bcard" data-brand={b.slug} data-level={bl} style={L(bl)}>
              <div className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
                <span className="lg" style={{ background: b.logoPath ? "#fff" : kit.colors.primary }}>
                  {b.logoPath ? <img src={`/media/${b.logoPath}`} alt="" /> : kit.monogram}
                </span>
                <div style={{ minWidth: 0 }}>
                  <b>{b.name}</b><br /><small className="muted">{b.type === "internal" ? "Ichki brend" : "Mijoz"}</small>
                </div>
                {ps && <span style={{ marginLeft: "auto" }}><Ring pct={ps.r7} /></span>}
              </div>
              <div className="row" style={{ justifyContent: "space-between" }}>
                {b.type === "internal" ? (
                  <span><small className="muted">Marketing xarajati</small><br /><b>{money(r?.expense ?? 0)}</b></span>
                ) : (
                  <span><small className="muted">Foyda · marja</small><br /><b style={{ color: (r?.profit ?? 0) < 0 ? "var(--bad)" : undefined }}>{money(r?.profit ?? 0)}</b> <small className="muted">{pct(r?.margin ?? null)}</small></span>
                )}
                {p && <span style={{ textAlign: "right" }}><small className="muted">Reja</small><br /><b>{p.done}/{p.pkgTotal}</b></span>}
              </div>
              {(() => {
                const g = goalsMain.get(b.id);
                if (!g && b.kitStatus !== "temporary" && !adMonth.has(b.id)) return null;
                const ui = g ? STATE_UI[g.state] : null;
                return (
                  <div className="row small" style={{ gap: 8, flexWrap: "nowrap" }} data-testid="bcard-goal">
                    {g && ui && <span style={{ color: ui.color, flex: "none" }}><GoalRing pct={g.pct} color={ui.color} size={40} /></span>}
                    <span style={{ minWidth: 0 }}>
                      {g && ui && <>Asosiy maqsad: {g.title} {g.target} · <b style={{ color: ui.color }}>{ui.label}</b><br /></>}
                      {b.kitStatus === "temporary" && <span className="badge" style={{ background: "#e2e8f0", color: "#4a5568" }}>Vizual kutilmoqda</span>}
                      {adMonth.has(b.id) && <span className="badge" style={{ marginLeft: 4 }}>Reklama rejasi bor</span>}
                    </span>
                  </div>
                );
              })()}
              <span className="small" style={{ color: LEVEL_UI[bl].color, fontWeight: 700 }} data-testid="bcard-why">{LEVEL_UI[bl].dot} {bh.why}</span>
            </Link>
          );
        })}
        <Link href="/brendlar" className="bcard add">+ Yangi brend</Link>
      </div>
    </>
  );
}
