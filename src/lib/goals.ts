import { db } from "@/lib/db";
import { monthRange } from "@/lib/stats";
import { AUTO_METRICS, GOAL_LABEL, goalProgress, type GoalMetric } from "@/lib/m11";

export type GoalRow = {
  id: number; brandId: number; month: string; metric: GoalMetric; label: string; title: string; target: number; isMain: boolean; note: string;
  auto: number | null; manual: number; fact: number; pct: number; pace: number | null; state: ReturnType<typeof goalProgress>["state"]; autoNote: string | null;
};

/** D66: avto faktlar — followers = end − start; leads = oy joylangan kontentlari dms yig'indisi */
async function autoFacts(brandId: number, month: string) {
  const { from, to } = monthRange(month);
  const st = await db.brandMonthStat.findUnique({ where: { brandId_month: { brandId, month } } });
  const items = await db.contentItem.findMany({ where: { brandId, status: "published", publishedAt: { gte: from, lt: to } }, select: { metric: { select: { dms: true } } } });
  const dms = items.reduce((a, i) => a + (i.metric?.dms ?? 0), 0);
  const joined = await db.partnerLead.count({ where: { brandId, stage: "joined", stageAt: { gte: from, lt: to } } });
  const followers = st?.followersStart != null && st?.followersEnd != null ? st.followersEnd - st.followersStart : null;
  return {
    followers, dms, joined,
    followersNote: followers != null ? `${st!.followersStart} → ${st!.followersEnd} (oylik natijadan)` : "Oy boshi/oxiri obunachi soni kiritilmagan",
  };
}

export async function goalRows(month: string, today: string, brandIds?: number[]): Promise<GoalRow[]> {
  const goals = await db.brandGoal.findMany({ where: { month, ...(brandIds ? { brandId: { in: brandIds } } : {}) }, orderBy: [{ isMain: "desc" }, { id: "asc" }] });
  const cache = new Map<number, Awaited<ReturnType<typeof autoFacts>>>();
  const out: GoalRow[] = [];
  for (const g of goals) {
    const m = g.metric as GoalMetric;
    let auto: number | null = null, autoNote: string | null = null;
    if (AUTO_METRICS.has(m)) {
      if (!cache.has(g.brandId)) cache.set(g.brandId, await autoFacts(g.brandId, month));
      const f = cache.get(g.brandId)!;
      if (m === "followers") { auto = f.followers; autoNote = f.followersNote; }
      else if (m === "partners") { auto = f.joined; autoNote = `Hamkorlar voronkasi: ${f.joined} ta hamkor bo'ldi${g.manual ? ` + ${g.manual} qo'lda` : ""}`; }
      else { auto = f.dms; autoNote = `Direct ${f.dms} (kontent natijalari)${g.manual ? ` + ${g.manual} qo'lda` : ""}`; }
    }
    const fact = (auto ?? 0) + g.manual;
    const p = goalProgress(g.target, fact, month, today);
    out.push({
      id: g.id, brandId: g.brandId, month, metric: m, label: g.label, title: m === "custom" ? g.label : g.label || GOAL_LABEL[m],
      target: g.target, isMain: g.isMain, note: g.note, auto, manual: g.manual, fact, pct: p.pct, pace: p.pace, state: p.state, autoNote,
    });
  }
  return out;
}

export async function mainGoals(month: string, today: string) {
  const rows = await goalRows(month, today);
  const m = new Map<number, GoalRow>();
  for (const r of rows) if (r.isMain && !m.has(r.brandId)) m.set(r.brandId, r);
  return m;
}
