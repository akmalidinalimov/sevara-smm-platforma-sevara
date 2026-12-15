// node --experimental-strip-types tests/unit-finance.ts — SPEC 12-bo'lim misollari (R1–R6, R14, R17, R19)
import { computeMonth, toSom, rateFor, show, pct } from "../src/lib/finance-core.ts";
let ok = 0, bad = 0;
const eq = (name: string, a: unknown, b: unknown) => { if (JSON.stringify(a) === JSON.stringify(b)) { ok++; console.log("✓", name); } else { bad++; console.log("✗", name, "→", a, "≠", b); } };
const M = "2026-12";
const brands = [ { id: 1, name: "Greenleaf", type: "client", status: "active" }, { id: 2, name: "Sevara", type: "internal", status: "active" } ];
const runs = [
  ...Array(10).fill({ brandId: 1, model: "opus" }), ...Array(20).fill({ brandId: 1, model: "sonnet" }),
  ...Array(4).fill({ brandId: 2, model: "claude-opus-5-5" }), ...Array(16).fill({ brandId: 2, model: "sonnet" }),
];
const r = computeMonth({
  month: M, brands, runs, aiCost: 1_000_000, rate: 12850,
  incomes: [{ brandId: 1, month: M, type: "contract", amount: 4_000_000, currency: "UZS", status: "paid" }],
  expenses: [{ brandId: 1, month: M, category: "ad_transit", amount: 800_000, currency: "UZS" }],
  staff: [{ brandId: 1, month: M, hours: 20, rate: 50_000, currency: "UZS" }],
});
const g = r.rows[0], s = r.rows[1];
eq("R1 xodim 20×50 000", g.staff, 1_000_000);
eq("R19 og'irlik Greenleaf 70", g.weight, 70);
eq("R19 og'irlik Sevara 36", s.weight, 36);
eq("R2 Greenleaf AI 660 377", g.ai, 660_377);
eq("R2 Sevara AI 339 623", s.ai, 339_623);
eq("R3/R3b/R3c Greenleaf", [g.income, g.paid, g.debt], [4_000_000, 4_000_000, 0]);
eq("R4 Greenleaf 1 660 377", g.expense, 1_660_377);
eq("R17 tranzit R4 ga kirmaydi, alohida 800 000", g.transit, 800_000);
eq("R5 Greenleaf 2 339 623", g.profit, 2_339_623);
eq("R6 Greenleaf 58.5%", pct(g.margin), "58.5%");
eq("R6 Sevara —", pct(s.margin), "—");
eq("Agentlik marketingi 339 623", r.total.internalMarketing, 339_623);
eq("Mijozlardan foyda 2 339 623", r.total.clientProfit, 2_339_623);
eq("Agentlik jami foyda 2 000 000", r.total.profit, 2_000_000);
eq("Agentlik marja 50.0%", pct(r.total.margin), "50.0%");
eq("R14 $150 × 12 850", toSom(150, "USD", 12850), 1_927_500);
eq("R14 kurs yo'q oy → oldingi oy", rateFor("2027-01", [{ month: "2026-11", rate: 12700 }, { month: "2026-12", rate: 12850 }]), 12850);
eq("R14 kurs umuman yo'q → null", rateFor("2026-01", [{ month: "2026-11", rate: 12700 }]), null);
eq("R2 jami og'irlik 0 → 0", computeMonth({ month: M, brands, runs: [], aiCost: 1_000_000, rate: null, incomes: [], expenses: [], staff: [] }).rows[0].ai, 0);
eq("ko'rinish so'm", show(4_000_000, "UZS", 12850), "4 000 000 so'm");
eq("ko'rinish $", show(1_927_500, "USD", 12850), "$150");
eq("ad_commission R3 ga kiradi", computeMonth({ month: M, brands, runs: [], aiCost: 0, rate: 12850, incomes: [{ brandId: 1, month: M, type: "ad_commission", amount: 100, currency: "USD", status: "unpaid" }], expenses: [], staff: [] }).rows[0].debt, 1_285_000);
console.log(`\n${ok}/${ok + bad} o'tdi`);
process.exit(bad ? 1 : 0);
