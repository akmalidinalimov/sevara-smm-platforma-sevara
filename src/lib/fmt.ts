/** Asia/Tashkent (UTC+5, yozgi vaqt yo'q) — server va brauzerda bir xil natija (hydration) */
export function fmtDateTime(s: string | Date) {
  const d = new Date(new Date(s).getTime() + 5 * 3600e3);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getUTCDate())}.${p(d.getUTCMonth() + 1)}.${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}
export function fmtInt(n: number) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}
