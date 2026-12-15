/** D71 (SPEC v2.3): dashboard 3 rangli holat qoidalari (R28) — sof funksiyalar */
export type Level = "green" | "yellow" | "red" | "none";
export const LEVEL_UI: Record<Level, { dot: string; color: string; bg: string; word: string }> = {
  green: { dot: "🟢", color: "#1f9d55", bg: "#e6f6ea", word: "Reja bo'yicha" },
  yellow: { dot: "🟡", color: "#b7791f", bg: "#fff6dc", word: "E'tibor kerak" },
  red: { dot: "🔴", color: "#d6453d", bg: "#fde8e6", word: "Muammo" },
  none: { dot: "⚪", color: "#718096", bg: "#f1f3f5", word: "Ma'lumot yo'q" },
};
const RANK: Record<Level, number> = { red: 3, yellow: 2, green: 1, none: 0 };
export const worst = (ls: Level[]): Level => ls.reduce<Level>((a, l) => (RANK[l] > RANK[a] ? l : a), "none");

/** Oy rejasi: r7 ≥ kutilgan → green; 15 punktgacha orqada → yellow; ko'proq → red; reja yo'q → none */
export function planLevel(r7: number | null, expected: number, pkgTotal: number): Level {
  if (!pkgTotal || r7 == null) return "none";
  if (r7 >= expected) return "green";
  return expected - r7 <= 15 ? "yellow" : "red";
}
/** Foyda: manfiy → red; o'tgan oyga nisbatan >10% tushgan → yellow; aks holda green */
export function profitLevel(profit: number, change: number | null): Level {
  if (profit < 0) return "red";
  if (change != null && change < -10) return "yellow";
  return "green";
}
/** Muddati o'tgan qarz: yo'q → green; hammasi ≤30 kun → yellow; >30 kun bor → red */
export function debtLevel(days: number[]): Level {
  if (!days.length) return "green";
  return days.some((d) => d > 30) ? "red" : "yellow";
}
/** Xarajat: o'tgan oydan >20% oshgan → yellow; aks holda green; ikkalasi 0 → none */
export function expenseLevel(cur: number, prev: number): Level {
  if (!cur && !prev) return "none";
  return prev > 0 && cur > prev * 1.2 ? "yellow" : "green";
}
/** Maqsad holati (R24): ahead → green, behind → yellow, late → red, past/yo'q → none */
export function goalLevel(state: string | null | undefined): Level {
  return state === "ahead" ? "green" : state === "behind" ? "yellow" : state === "late" ? "red" : "none";
}
/** Hamkorlar: muddati o'tgan follow-up 0 → green; 1–2 → yellow; ≥3 → red */
export function partnerLevel(overdue: number): Level {
  return overdue >= 3 ? "red" : overdue > 0 ? "yellow" : "green";
}
/** Bu hafta: post yo'q → yellow; tasdiqlanmagani bor → yellow; hammasi tasdiqlangan → green */
export function weekLevel(planned: number, approved: number): Level {
  if (!planned) return "yellow";
  return approved >= planned ? "green" : "yellow";
}
/** O'tgan oyga nisbatan o'zgarish % (1 kasr); o'tgan oy 0 → null */
export function change(cur: number, prev: number): number | null {
  return prev ? Math.round(((cur - prev) / Math.abs(prev)) * 1000) / 10 : null;
}
