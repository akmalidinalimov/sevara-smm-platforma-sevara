import Link from "next/link";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { tashkentToday } from "@/lib/agent/chain";
import { monthName, shiftMonth } from "@/lib/labels";
import { debtors, displayCur, monthFinance, sixMonths } from "@/lib/finance";
import { pct, show } from "@/lib/finance-core";
import { CurToggle, RateForm, AiCostForm, BrandLedger } from "./finance-view";
import Chart from "./chart";
import Results from "./results";
import Goals from "./goals";
import { goalRows } from "@/lib/goals";
import Kuzatuv from "./kuzatuv/section"; // v2.7-port P5

export const dynamic = "force-dynamic";

const TYPE: Record<string, string> = { contract: "Shartnoma", extra: "Qo'shimcha xizmat", ad_commission: "Reklama komissiyasi" };

export default async function Analitika({ searchParams }: { searchParams: Promise<{ brand?: string; month?: string; tab?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const today = tashkentToday();
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.month ?? "") ? sp.month! : today.slice(0, 7);
  const cur = displayCur((await cookies()).get("cur")?.value);
  const f = await monthFinance(month);
  const sel = f.brands.find((b) => b.slug === sp.brand) ?? null;
  const tab = sp.tab === "natijalar" ? "natijalar" : sp.tab === "maqsadlar" ? "maqsadlar" : sp.tab === "kuzatuv" ? "kuzatuv" : "moliya";
  const q = (m: string, b = sel?.slug, t = tab) => `/analitika?month=${m}${b ? `&brand=${b}` : ""}${t !== "moliya" ? `&tab=${t}` : ""}`;
  const money = (n: number) => show(n, cur, f.rate);
  const row = sel ? f.rows.find((r) => r.brandId === sel.id)! : null;
  const debts = await debtors(today);

  return (
    <>
      <h1>Analitika</h1>
      <div className="tabs" style={{ marginTop: 6 }}>
        <Link href={q(month, sel?.slug, "natijalar")} className={tab === "natijalar" ? "on" : ""}>📈 Kontent natijalari</Link>
        <Link href={q(month, sel?.slug, "moliya")} className={tab === "moliya" ? "on" : ""}>💰 Moliya</Link>
        <Link href={q(month, sel?.slug, "maqsadlar")} className={tab === "maqsadlar" ? "on" : ""} data-testid="tab-goals">🎯 Maqsadlar</Link>
        <Link href={q(month, sel?.slug, "kuzatuv")} className={tab === "kuzatuv" ? "on" : ""} data-testid="tab-kuzatuv">👀 Kuzatuv</Link>
      </div>
      <div className="row" style={{ marginBottom: 14, justifyContent: "space-between", gap: 10 }}>
        <div className="chips">
          <Link href={q(month, "")} className={`chip ${!sel ? "on" : ""}`}>Hammasi</Link>
          {f.brands.map((b) => (
            <Link key={b.id} href={q(month, b.slug)} className={`chip ${sel?.id === b.id ? "on" : ""}`}>
              {b.name}{b.type === "internal" ? " · ichki" : ""}{b.status === "archived" ? " · arxiv" : ""}
            </Link>
          ))}
        </div>
        <div className="row" style={{ gap: 8 }}>
          <Link className="btn ghost sm" href={q(shiftMonth(month, -1))} aria-label="Oldingi oy">←</Link>
          <b style={{ minWidth: 130, textAlign: "center" }}>{monthName(month)}</b>
          <Link className="btn ghost sm" href={q(shiftMonth(month, 1))} aria-label="Keyingi oy">→</Link>
          {tab === "moliya" && <CurToggle cur={cur} />}
        </div>
      </div>
      {tab === "kuzatuv" ? <Kuzatuv month={month} brand={sel ? { id: sel.id, slug: sel.slug, name: sel.name } : null} /> : tab === "maqsadlar" ? (
        <Goals
          month={month}
          sel={sel?.id ?? null}
          brands={f.brands.filter((b) => b.status !== "archived").map((b) => ({ id: b.id, name: b.name }))}
          rows={await goalRows(month, today)}
        />
      ) : tab === "natijalar" ? <Results month={month} brand={sel ? { id: sel.id, slug: sel.slug, name: sel.name } : null} /> : <>
      <div className="row" style={{ gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
        <RateForm month={month} rate={f.rateExact ? f.rate : null} fallback={f.rateExact ? null : f.rate} />
        {user.role === "admin" && <AiCostForm value={f.aiCostSetting} />}
      </div>
      {cur === "USD" && !f.rate && <div className="notice bad" style={{ marginBottom: 12 }}>Kurs kiritilmagan — $ ko&apos;rinish uchun &quot;1 $ = … so&apos;m&quot; ni saqlang. Hozircha so&apos;mda ko&apos;rsatilmoqda.</div>}

      {sel && row ? (
        <>
          <div className="kpis" style={{ marginBottom: 16 }} data-testid="kpis">
            <div><small className="muted">Daromad</small><br /><b data-k="income">{money(row.income)}</b></div>
            <div><small className="muted">Olingan</small><br /><b data-k="paid">{money(row.paid)}</b></div>
            <div><small className="muted">Qarz</small><br /><b data-k="debt" style={{ color: row.debt > 0 ? "var(--bad)" : undefined }}>{money(row.debt)}</b></div>
            <div><small className="muted">Xarajat</small><br /><b data-k="expense">{money(row.expense)}</b></div>
            {sel.type === "internal" ? (
              <div><small className="muted">Agentlik marketingi</small><br /><b data-k="internal">{money(row.expense)}</b><br /><small className="muted">Ichki brend — foyda hisoblanmaydi</small></div>
            ) : (
              <>
                <div><small className="muted">Foyda</small><br /><b data-k="profit" style={{ color: row.profit < 0 ? "var(--bad)" : undefined }}>{money(row.profit)}</b></div>
                <div><small className="muted">Marja</small><br /><b data-k="margin">{pct(row.margin)}</b></div>
              </>
            )}
            {row.transit > 0 && <div><small className="muted">Tranzit (mijoz reklama puli)</small><br /><b data-k="transit">{money(row.transit)}</b><br /><small className="muted">Foyda/xarajatga kirmaydi</small></div>}
          </div>
          <BrandLedger
            brand={{ id: sel.id, name: sel.name, type: sel.type }}
            month={month}
            today={today}
            cur={cur}
            rate={f.rate}
            ai={row.ai}
            weight={row.weight}
            contract={await contractInfo(sel.id)}
            incomes={(await db.incomeEntry.findMany({ where: { brandId: sel.id, month }, orderBy: { id: "asc" } })).map((x) => ({ ...x, createdAt: undefined, typeLabel: TYPE[x.type] }))}
            expenses={(await db.expenseEntry.findMany({ where: { brandId: sel.id, month }, orderBy: { id: "asc" } })).map((x) => ({ ...x, createdAt: undefined }))}
            staff={(await db.staffEntry.findMany({ where: { brandId: sel.id, month }, orderBy: { id: "asc" } })).map((x) => ({ ...x, createdAt: undefined }))}
          />
        </>
      ) : (
        <>
          <div className="kpis" style={{ marginBottom: 16 }} data-testid="kpis">
            <div><small className="muted">Jami daromad</small><br /><b data-k="income">{money(f.total.income)}</b><br /><small className="muted">Olingan {money(f.total.paid)}</small></div>
            <div><small className="muted">Jami xarajat</small><br /><b data-k="expense">{money(f.total.expense)}</b></div>
            <div><small className="muted">Agentlik foydasi</small><br /><b data-k="profit" style={{ color: f.total.profit < 0 ? "var(--bad)" : undefined }}>{money(f.total.profit)}</b><br /><small className="muted">Marja <span data-k="margin">{pct(f.total.margin)}</span></small></div>
            <div><small className="muted">Mijozlardan foyda</small><br /><b data-k="clientProfit">{money(f.total.clientProfit)}</b></div>
            <div><small className="muted">Qarz (shu oy)</small><br /><b data-k="debt" style={{ color: f.total.debt > 0 ? "var(--bad)" : undefined }}>{money(f.total.debt)}</b></div>
            {f.total.transit > 0 && <div><small className="muted">Tranzit (mijoz reklama puli)</small><br /><b data-k="transit">{money(f.total.transit)}</b></div>}
          </div>

          <div className="card" style={{ marginBottom: 16, overflowX: "auto" }}>
            <h2 style={{ marginTop: 0 }}>Brendlar bo&apos;yicha</h2>
            <table className="tbl cards" data-testid="brand-table">
              <thead><tr><th>Brend</th><th className="num">Daromad</th><th className="num">Xarajat</th><th className="num">Foyda</th><th className="num">Marja</th><th className="num">Qarz</th></tr></thead>
              <tbody>
                {f.rows.filter((r) => r.type === "client").sort((a, b) => b.profit - a.profit).map((r) => {
                  const b = f.brands.find((x) => x.id === r.brandId)!;
                  return (
                    <tr key={r.brandId} data-brand={b.slug}>
                      <td><Link href={q(month, b.slug)} style={{ fontWeight: 700 }}>{r.name}</Link></td>
                      <td className="num" data-label="Daromad">{money(r.income)}</td>
                      <td className="num" data-label="Xarajat">{money(r.expense)}</td>
                      <td className="num" data-label="Foyda" style={{ color: r.profit < 0 ? "var(--bad)" : undefined, fontWeight: 700 }}>{money(r.profit)}</td>
                      <td className="num" data-label="Marja">{pct(r.margin)}</td>
                      <td className="num" data-label="Qarz" style={{ color: r.debt > 0 ? "var(--bad)" : undefined }}>{money(r.debt)}</td>
                    </tr>
                  );
                })}
                {f.rows.filter((r) => r.type === "internal").map((r) => {
                  const b = f.brands.find((x) => x.id === r.brandId)!;
                  return (
                    <tr key={r.brandId} data-brand={b.slug}>
                      <td><Link href={q(month, b.slug)} style={{ fontWeight: 700 }}>Agentlik marketingi</Link><br /><small className="muted">{r.name} · ichki brend</small></td>
                      <td className="num" data-label="Daromad">—</td>
                      <td className="num" data-label="Xarajat">{money(r.expense)}</td>
                      <td className="num" data-label="Foyda">—</td>
                      <td className="num" data-label="Marja">—</td>
                      <td className="num" data-label="Qarz">—</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {f.rows.length === 0 && <p className="muted">Brend yo&apos;q.</p>}
          </div>

          <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(320px,1fr))", gap: 16 }}>
            <div className="card">
              <h2 style={{ marginTop: 0 }}>6 oy</h2>
              <Chart data={await sixMonths(month)} cur={cur} rate={f.rate} />
            </div>
            <div className="card" data-testid="debtors">
              <h2 style={{ marginTop: 0 }}>Qarzdorlar {debts.length > 0 && <span className="pill" style={{ background: "#fdecea", color: "var(--bad)" }}>{debts.length}</span>}</h2>
              {debts.length === 0 ? (
                <p className="muted">Muddati o&apos;tgan to&apos;lov yo&apos;q ✅</p>
              ) : (
                <table className="tbl">
                  <tbody>
                    {debts.map((d) => (
                      <tr key={d.id}>
                        <td><Link href={q(d.month, d.slug)} style={{ fontWeight: 700 }}>{d.brand}</Link><br /><small className="muted">{TYPE[d.type]} · {monthName(d.month)}</small></td>
                        <td className="num">{d.currency === "USD" ? `$${d.amount}` : show(d.amount, "UZS", null)}</td>
                        <td className="num" style={{ color: "var(--bad)" }}><small>{d.days} kun kechikdi</small></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </>
      )}
      </>}
    </>
  );
}

async function contractInfo(brandId: number) {
  const b = await db.brand.findUniqueOrThrow({ where: { id: brandId }, select: { contractFee: true, contractCurrency: true, paymentDay: true } });
  return { fee: b.contractFee, currency: b.contractCurrency, day: b.paymentDay };
}
