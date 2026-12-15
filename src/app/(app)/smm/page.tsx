import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { tashkentToday } from "@/lib/agent/chain";
import { monthName, shiftMonth } from "@/lib/labels";
import { countByPkg } from "@/lib/schedule";
import PlanView from "./plan-view";
import Activity from "./activity";
import AdsTab, { type AdResult } from "./ads";
import { parseRubrics, offerShare, OFFER_LIMIT } from "@/lib/m11";

export const dynamic = "force-dynamic";

export default async function Smm({ searchParams }: { searchParams: Promise<{ brand?: string; month?: string; tab?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const brands = await db.brand.findMany({ where: { status: "active" }, orderBy: { id: "asc" }, select: { id: true, slug: true, name: true } });
  if (brands.length === 0) return <div className="card">Faol brend yo&apos;q. <Link href="/brendlar">Brend qo&apos;shing →</Link></div>;
  const brand = await db.brand.findUniqueOrThrow({ where: { slug: brands.find((b) => b.slug === sp.brand)?.slug ?? brands[0].slug } });
  const month = /^\d{4}-\d{2}$/.test(sp.month ?? "") ? sp.month! : tashkentToday().slice(0, 7);
  const items = await db.contentItem.findMany({
    where: { brandId: brand.id, planItem: true, planMonth: month },
    orderBy: [{ plannedDate: "asc" }, { plannedTime: "asc" }, { id: "asc" }],
  });
  const plan = await db.monthPlan.findUnique({ where: { brandId_month: { brandId: brand.id, month } } });
  const have = countByPkg(items);
  const q = (m: string) => `/smm?brand=${brand.slug}&month=${m}`;
  const kbEmpty = brand.knowledgeMd.trim().split("\n").length < 5;
  const tab = sp.tab === "ads" && brand.adsEnabled ? "ads" : "plan";
  const rubrics = parseRubrics(brand.rubricsJson);
  const offerPct = rubrics.length ? offerShare(items, rubrics) : 0;

  return (
    <>
      <h1>SMM — Oylik reja</h1>
      <p className="sub">Strateg brend maqsadidan oylik reja tuzadi; sana va joylash vaqtini platforma auditoriya faolligi bo&apos;yicha qo&apos;yadi.</p>
      <div className="row" style={{ marginBottom: 14, justifyContent: "space-between" }}>
        <div className="chips">
          {brands.map((b) => (
            <Link key={b.id} href={`/smm?brand=${b.slug}&month=${month}`} className={`chip ${b.id === brand.id ? "on" : ""}`}>{b.name}</Link>
          ))}
        </div>
        <div className="row">
          <Link className="btn ghost sm" href={q(shiftMonth(month, -1))} aria-label="Oldingi oy">←</Link>
          <b style={{ minWidth: 130, textAlign: "center" }}>{monthName(month)}</b>
          <Link className="btn ghost sm" href={q(shiftMonth(month, 1))} aria-label="Keyingi oy">→</Link>
          <Link className="btn ghost sm" href={`/kalendar?brand=${brand.slug}&month=${month}`}>🗓 Kalendar</Link>
          <Link className="btn ghost sm" href={`/hisobot?brand=${brand.slug}&month=${month}`}>📄 Hisobot</Link>
        </div>
      </div>
      <nav className="tabs">
        <Link href={q(month)} className={tab === "plan" ? "on" : ""}>📅 Oylik reja</Link>
        {brand.adsEnabled && <Link href={`${q(month)}&tab=ads`} className={tab === "ads" ? "on" : ""} data-testid="tab-ads">📣 Reklama</Link>}
      </nav>
      {tab === "ads" ? await (async () => {
        const plan = await db.adPlan.findFirst({ where: { brandId: brand.id, month }, orderBy: { id: "desc" } });
        const run = await db.agentRun.findFirst({ where: { brandId: brand.id, purpose: "ads" }, orderBy: { id: "desc" } });
        const products = await db.product.findMany({ where: { brandId: brand.id, status: { in: ["ready", "needs_info"] } }, orderBy: { id: "asc" }, select: { id: true, name: true } });
        const ids = plan ? (JSON.parse(plan.productIds) as number[]) : [];
        return (
          <AdsTab
            brandId={brand.id}
            month={month}
            products={products}
            plan={plan ? { id: plan.id, goal: plan.goal, budget: plan.budget, currency: plan.currency, productNames: products.filter((p) => ids.includes(p.id)).map((p) => p.name), result: JSON.parse(plan.resultJson || "{}") as AdResult, at: new Date(+plan.createdAt + 5 * 3600e3).toISOString().slice(0, 16).replace("T", " ") } : null}
            run={run && run.id >= (plan?.runId ?? 0) && run.status !== "succeeded" ? { status: run.status, progress: run.progress, stage: run.stage, error: run.errorMessage } : null}
          />
        );
      })() : <>
      {rubrics.length > 0 && items.length > 0 && offerPct > OFFER_LIMIT && <div className="notice" data-testid="t61" style={{ marginBottom: 12 }}>Taklif postlari 30% dan oshdi — profil &quot;sotuv sahifasi&quot;ga aylanmasin ({offerPct}%)</div>}
      {kbEmpty && <div className="notice" style={{ marginBottom: 12 }}>Avval brend bilim bazasini to&apos;ldiring — agentlar brendni shundan biladi. <Link href={`/brendlar/${brand.slug}?tab=files`} style={{ textDecoration: "underline" }}>Brend profili →</Link></div>}
      <PlanView
        brandId={brand.id}
        month={month}
        pkg={{ posts: brand.pkgPosts, reels: brand.pkgReels, stories: brand.pkgStories }}
        have={have}
        strategy={plan ? JSON.parse(plan.dataJson) : null}
        items={items.map((i) => ({
          id: i.id, date: i.plannedDate, time: i.plannedTime, timeReason: i.plannedTimeReason, format: i.format, pillar: i.pillar,
          title: i.title, hook: i.hook, status: i.status, chain: i.chainState, purpose: i.purpose,
        }))}
      />
      <Activity brandId={brand.id} json={brand.audienceJson} />
      </>}
    </>
  );
}
