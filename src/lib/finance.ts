import { db } from "@/lib/db";
import { computeMonth, rateFor, weightOf, DEFAULT_WEIGHTS, type Cur } from "@/lib/finance-core";
import { shiftMonth } from "@/lib/labels";

/** Sozlama (AppMeta key-value) */
export async function getSetting(key: string, def: string) {
  const r = await db.appMeta.findUnique({ where: { key } });
  return r?.value ?? def;
}
export async function setSetting(key: string, value: string) {
  await db.appMeta.upsert({ where: { key }, create: { key, value }, update: { value } });
}
export async function aiCost() {
  return Number(await getSetting("ai_subscription_monthly_cost", "0")) || 0;
}
export async function modelWeights(): Promise<Record<string, number>> {
  try { return { ...DEFAULT_WEIGHTS, ...JSON.parse(await getSetting("model_weights", "{}")) }; } catch { return DEFAULT_WEIGHTS; }
}
/** R19 — run boshlanganda yoziladi */
export async function weightFor(model: string) {
  return weightOf(model, await modelWeights());
}

export async function rates() {
  return db.exchangeRate.findMany({ orderBy: { month: "asc" } });
}
export async function rateOf(month: string) {
  return rateFor(month, await rates());
}

/** Toshkent oyining UTC chegaralari */
function monthRange(month: string) {
  const [y, m] = month.split("-").map(Number);
  const from = new Date(Date.UTC(y, m - 1, 1) - 5 * 3600e3);
  const to = new Date(Date.UTC(y, m, 1) - 5 * 3600e3);
  return { from, to };
}

/** S9/S10: oy hisobi. Faol brendlar + shu oyda yozuvi bor arxiv brendlar. */
export async function monthFinance(month: string) {
  const { from, to } = monthRange(month);
  const [incomes, expenses, staff, runs, allRates, cost, W] = await Promise.all([
    db.incomeEntry.findMany({ where: { month } }),
    db.expenseEntry.findMany({ where: { month } }),
    db.staffEntry.findMany({ where: { month } }),
    db.agentRun.findMany({ where: { status: "succeeded", finishedAt: { gte: from, lt: to } }, select: { brandId: true, model: true, modelWeight: true } }),
    rates(), aiCost(), modelWeights(),
  ]);
  const used = new Set([...incomes, ...expenses, ...staff, ...runs].map((x) => x.brandId));
  const brands = (await db.brand.findMany({ orderBy: { id: "asc" }, select: { id: true, name: true, type: true, status: true, slug: true } }))
    .filter((b) => b.status === "active" || used.has(b.id));
  const rate = rateFor(month, allRates);
  const res = computeMonth({ month, brands, incomes, expenses, staff, runs, aiCost: cost, rate, weights: W });
  return { ...res, rate, rateExact: allRates.some((r) => r.month === month), brands, aiCostSetting: cost };
}

/** S10 grafik: oxirgi 6 oy */
export async function sixMonths(month: string) {
  const out: { month: string; income: number; expense: number; profit: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const m = shiftMonth(month, -i);
    const f = await monthFinance(m);
    out.push({ month: m, income: f.total.income, expense: f.total.expense, profit: f.total.profit });
  }
  return out;
}

/** R18 / F41: oy boshida har `client` brend (fee > 0) uchun bitta `contract` `unpaid`. Idempotent:
 *  bir marta yaratilgan (yoki o'chirilgan) yozuv qayta yaratilmaydi — AppMeta belgisi. */
export async function ensureContracts(today: string) {
  const month = today.slice(0, 7);
  const brands = await db.brand.findMany({ where: { type: "client", status: "active", contractFee: { gt: 0 } } });
  let made = 0;
  for (const b of brands) {
    const key = `contract_auto:${b.id}:${month}`;
    if (await db.appMeta.findUnique({ where: { key } })) continue;
    const exists = await db.incomeEntry.findFirst({ where: { brandId: b.id, month, type: "contract" } });
    if (!exists) {
      await db.incomeEntry.create({
        data: {
          brandId: b.id, month, type: "contract", amount: b.contractFee, currency: b.contractCurrency, status: "unpaid", auto: true,
          dueDate: `${month}-${String(b.paymentDay || 5).padStart(2, "0")}`, note: "Oylik shartnoma (avto)",
        },
      });
      made++;
    }
    await db.appMeta.create({ data: { key, value: "1" } }).catch(() => {});
  }
  return made;
}

/** Qarzdorlar: unpaid va due_date < bugun (D39) */
export async function debtors(today: string) {
  const list = await db.incomeEntry.findMany({
    where: { status: "unpaid", dueDate: { lt: today } },
    include: { brand: { select: { name: true, slug: true } } },
    orderBy: { dueDate: "asc" },
  });
  const all = await rates();
  return list.map((x) => {
    const rate = rateFor(x.month, all);
    const som = x.currency === "USD" ? (rate ? Math.round(x.amount * rate) : 0) : x.amount;
    const days = Math.floor((Date.parse(today) - Date.parse(x.dueDate!)) / 86400e3);
    return { id: x.id, brand: x.brand.name, slug: x.brand.slug, month: x.month, type: x.type, amount: x.amount, currency: x.currency, som, dueDate: x.dueDate!, days };
  });
}

export function displayCur(v: string | undefined): Cur {
  return v === "USD" ? "USD" : "UZS";
}
