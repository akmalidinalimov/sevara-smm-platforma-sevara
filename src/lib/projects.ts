// M13 (SPEC v2.2): F62 Loyihalar — ISO hafta, fokus, R26

export const MAX_PROJECTS = 4;
export const MAX_FOCUS = 3;
export const HOURS_LIMIT = 40;
export type Focus = { text: string; done: boolean };

/** ISO hafta "YYYY-Www" (sana YYYY-MM-DD bo'yicha) */
export function isoWeek(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  const wd = (d.getUTCDay() + 6) % 7; // dushanba = 0
  d.setUTCDate(d.getUTCDate() - wd + 3); // shu haftaning payshanbasi
  const y = d.getUTCFullYear();
  const j4 = new Date(Date.UTC(y, 0, 4));
  const w = 1 + Math.round(((+d - +j4) / 86400e3 - 3 + ((j4.getUTCDay() + 6) % 7)) / 7);
  return `${y}-W${String(w).padStart(2, "0")}`;
}
/** Hafta dushanbasi (YYYY-MM-DD) */
export function weekMonday(week: string): string {
  const [y, w] = week.split("-W").map(Number);
  const j4 = new Date(Date.UTC(y, 0, 4));
  const mon = new Date(+j4 - ((j4.getUTCDay() + 6) % 7) * 86400e3 + (w - 1) * 7 * 86400e3);
  return mon.toISOString().slice(0, 10);
}
export function shiftWeek(week: string, n: number) {
  return isoWeek(new Date(Date.parse(weekMonday(week)) + n * 7 * 86400e3).toISOString().slice(0, 10));
}
export function parseFocus(json: string | null | undefined): Focus[] {
  try {
    const a = JSON.parse(json || "[]");
    return Array.isArray(a) ? a.filter((x) => x && typeof x.text === "string").slice(0, MAX_FOCUS).map((x) => ({ text: String(x.text).slice(0, 80), done: !!x.done })) : [];
  } catch {
    return [];
  }
}
/** R26: jami soat rejasi va 40 soatdan oshganmi */
export function hoursTotal(plans: (number | null | undefined)[]) {
  const total = plans.reduce<number>((a, x) => a + (x ?? 0), 0);
  return { total, over: total > HOURS_LIMIT };
}
