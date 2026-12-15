/** H. Moliya — sof hisob funksiyalari (R1–R6, R14, R17, R19). DB'siz — unit test qilinadi. */
export type Cur = "UZS" | "USD";
export type Income = { brandId: number; month: string; type: string; amount: number; currency: Cur | string; status: string };
export type Expense = { brandId: number; month: string; category: string; amount: number; currency: Cur | string };
export type Staff = { brandId: number; month: string; hours: number; rate: number; currency: Cur | string };
export type Run = { brandId: number; model: string; modelWeight?: number | null };
export type BrandRef = { id: number; name: string; type: string; status: string };

export const DEFAULT_WEIGHTS: Record<string, number> = { opus: 5, sonnet: 1, haiku: 0.25 };

/** R19: model nomidan oila (opus/sonnet/haiku) → og'irlik */
export function weightOf(model: string, w: Record<string, number> = DEFAULT_WEIGHTS) {
  const m = model.toLowerCase();
  for (const k of Object.keys(w)) if (m.includes(k)) return w[k];
  return w.sonnet ?? 1;
}

/** R14: oy uchun kurs — shu oy, bo'lmasa oxirgi oldingi oy; umuman yo'q → null */
export function rateFor(month: string, rates: { month: string; rate: number }[]) {
  let best: { month: string; rate: number } | null = null;
  for (const r of rates) if (r.month <= month && (!best || r.month > best.month)) best = r;
  return best?.rate ?? null;
}

/** R14: so'mdagi qiymat (USD × kurs, yaxlitlab). Kurs yo'q USD → 0 (saqlashda rad etiladi). */
export function toSom(amount: number, currency: string, rate: number | null) {
  if (currency === "USD") return rate ? Math.round(amount * rate) : 0;
  return Math.round(amount);
}

export type BrandMonth = {
  brandId: number; name: string; type: string;
  income: number; paid: number; debt: number; // R3, R3b, R3c
  manual: number; staff: number; ai: number; transit: number; // R4 qismlari, R17
  expense: number; profit: number; margin: number | null; // R4, R5, R6
  weight: number;
};

export function computeMonth(input: {
  month: string; brands: BrandRef[]; incomes: Income[]; expenses: Expense[]; staff: Staff[]; runs: Run[];
  aiCost: number; rate: number | null; weights?: Record<string, number>;
}) {
  const { month, rate } = input;
  const W = input.weights ?? DEFAULT_WEIGHTS;
  const wByBrand = new Map<number, number>();
  for (const r of input.runs) wByBrand.set(r.brandId, (wByBrand.get(r.brandId) ?? 0) + (r.modelWeight ?? weightOf(r.model, W)));
  const totalW = [...wByBrand.values()].reduce((a, b) => a + b, 0);

  const rows: BrandMonth[] = input.brands.map((b) => {
    const inc = input.incomes.filter((x) => x.brandId === b.id && x.month === month);
    const exp = input.expenses.filter((x) => x.brandId === b.id && x.month === month);
    const st = input.staff.filter((x) => x.brandId === b.id && x.month === month);
    const s = (n: number, c: string) => toSom(n, c, rate);
    const income = inc.reduce((a, x) => a + s(x.amount, x.currency), 0);
    const paid = inc.filter((x) => x.status === "paid").reduce((a, x) => a + s(x.amount, x.currency), 0);
    const manual = exp.filter((x) => x.category !== "ad_transit").reduce((a, x) => a + s(x.amount, x.currency), 0);
    const transit = exp.filter((x) => x.category === "ad_transit").reduce((a, x) => a + s(x.amount, x.currency), 0);
    const staff = st.reduce((a, x) => a + Math.round(x.hours * s(x.rate, x.currency)), 0); // R1
    const weight = wByBrand.get(b.id) ?? 0;
    const ai = totalW > 0 ? Math.round((input.aiCost * weight) / totalW) : 0; // R2
    const expense = manual + staff + ai; // R4
    const profit = income - expense; // R5
    return {
      brandId: b.id, name: b.name, type: b.type, income, paid, debt: income - paid, manual, staff, ai, transit, expense, profit,
      margin: income > 0 ? Math.round((profit / income) * 1000) / 10 : null, // R6
      weight,
    };
  });
  const sum = (f: (r: BrandMonth) => number, pred: (r: BrandMonth) => boolean = () => true) => rows.filter(pred).reduce((a, r) => a + f(r), 0);
  const income = sum((r) => r.income);
  const expense = sum((r) => r.expense);
  const profit = income - expense;
  return {
    rows,
    total: {
      income, paid: sum((r) => r.paid), debt: sum((r) => r.debt), expense, profit,
      margin: income > 0 ? Math.round((profit / income) * 1000) / 10 : null,
      clientProfit: sum((r) => r.profit, (r) => r.type === "client"),
      internalMarketing: sum((r) => r.expense, (r) => r.type === "internal"),
      transit: sum((r) => r.transit),
    },
  };
}

/** Ko'rsatish: so'm yoki $ (R14 — $ = so'm ÷ kurs, butun) */
export function show(som: number, cur: Cur, rate: number | null) {
  const g = (n: number) => String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const sign = som < 0 ? "−" : "";
  if (cur === "USD" && rate) return `${sign}$${g(som / rate)}`;
  return `${sign}${g(som)} so'm`;
}
export function pct(m: number | null) {
  return m === null ? "—" : `${m.toFixed(1)}%`;
}
