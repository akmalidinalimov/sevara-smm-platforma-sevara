/**
 * R15 joylash vaqti va oylik reja sanalari — platforma kodi (calendar-planner o'chiq, D40).
 * Faollik jadvali: audience-activity.json {slots: ["08:00",…6], days: {Du:[0..3]×6, …}}.
 */
export const DAY_KEYS = ["Yak", "Du", "Se", "Chor", "Pay", "Ju", "Sha"]; // getUTCDay() tartibida
export const DAY_ORDER = ["Du", "Se", "Chor", "Pay", "Ju", "Sha", "Yak"];
export const DEFAULT_SLOTS = ["08:00", "10:00", "12:30", "15:00", "19:30", "21:30"];

export type Activity = { slots: string[]; days: Record<string, number[]>; updated?: string };

export function parseActivity(json: string): Activity | null {
  try {
    const a = JSON.parse(json || "{}");
    if (!a?.days || !Array.isArray(a.slots)) return null;
    const any = Object.values(a.days as Record<string, number[]>).some((r) => Array.isArray(r) && r.some((v) => v > 0));
    return any ? { slots: a.slots, days: a.days, updated: a.updated } : null;
  } catch {
    return null;
  }
}

const dow = (date: string) => new Date(date + "T00:00:00Z").getUTCDay();
const isWeekend = (date: string) => [0, 6].includes(dow(date));

export function dayScore(act: Activity | null, date: string) {
  if (!act) return isWeekend(date) ? 0 : 1;
  return (act.days[DAY_KEYS[dow(date)]] ?? []).reduce((s, v) => s + v, 0);
}

/** R15: feed — kunning eng faol sloti (reels — kechki eng faol), stories — 2–3 faol slot */
export function pickTime(act: Activity | null, date: string, format: string): { time: string; reason: string } {
  const day = DAY_KEYS[dow(date)];
  if (!act) {
    const we = isWeekend(date);
    const t = format === "reels" ? (we ? "20:00" : "19:30") : format === "stories" ? (we ? "12:00" : "08:00") : we ? "11:00" : "12:30";
    return { time: t, reason: `Faollik jadvali kiritilmagan — standart Toshkent vaqti (${we ? "dam olish: 11:00–13:00, 20:00–22:00" : "hafta ichi: 08:00, 12:30, 19:30–21:30"})` };
  }
  const row = act.days[day] ?? [];
  const slots = act.slots.length === row.length ? act.slots : DEFAULT_SLOTS;
  const idx = row.map((v, i) => ({ v, i }));
  const max = Math.max(...row);
  if (format === "reels") {
    const evening = idx.filter((x) => slots[x.i] >= "15:00");
    const best = evening.sort((a, b) => b.v - a.v || b.i - a.i)[0] ?? idx.sort((a, b) => b.v - a.v)[0];
    return { time: slots[best.i], reason: `${day}: kechki eng faol slot ${slots[best.i]} (faollik ${best.v}/3) — reels uchun` };
  }
  if (format === "stories") {
    const top = [...idx].sort((a, b) => b.v - a.v || a.i - b.i).slice(0, 3).filter((x) => x.v > 0).sort((a, b) => a.i - b.i);
    const list = top.map((x) => slots[x.i]);
    return { time: list[0] ?? slots[0], reason: `${day}: stories ${list.length} ta faol slotga bo'linadi — ${list.join(", ")}` };
  }
  const best = idx.find((x) => x.v === max)!;
  return { time: slots[best.i], reason: `${day}: kunning eng faol sloti ${slots[best.i]} (faollik ${best.v}/3)` };
}

export function daysInMonth(month: string) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}
export const ymd = (month: string, d: number) => `${month}-${String(d).padStart(2, "0")}`;

export type Topic = { week: number; format: string };

/**
 * Strateg mavzularini oy kunlariga joylash: mavzu o'z haftasida, bir kunda bir xil turdagi kontent
 * imkon qadar bitta, faolroq kunlar avval; o'tgan kunlar ishlatilmaydi (bugun → ertadan).
 */
export function assignDates<T extends Topic>(month: string, topics: T[], act: Activity | null, today: string, taken: { date: string | null; format: string }[] = []): (T & { date: string })[] {
  const n = daysInMonth(month);
  const first = today.slice(0, 7) === month ? Number(today.slice(8, 10)) + 1 : today.slice(0, 7) > month ? n + 1 : 1;
  const all = Array.from({ length: n }, (_, i) => i + 1).filter((d) => d >= first);
  if (all.length === 0) throw new Error("Bu oyning kunlari o'tib bo'lgan — keyingi oyni tanlang");
  const load: Record<number, { feed: number; stories: number }> = {};
  for (const d of all) load[d] = { feed: 0, stories: 0 };
  // saqlanib qolgan (ishlangan) bandlar ham kun yuklamasiga kiradi
  for (const t of taken) {
    const d = t.date?.slice(0, 7) === month ? Number(t.date.slice(8, 10)) : 0;
    if (load[d]) load[d][t.format === "stories" ? "stories" : "feed"]++;
  }
  return topics.map((t) => {
    const w = Math.min(Math.max(1, Math.round(t.week || 1)), 5);
    let cand = all.filter((d) => d > (w - 1) * 7 && d <= w * 7);
    if (cand.length === 0) cand = all.filter((d) => d > (w - 1) * 7); // hafta o'tib ketgan → keyingi kunlar
    if (cand.length === 0) cand = all.slice(-7);
    const kind = t.format === "stories" ? "stories" : "feed";
    const best = [...cand].sort(
      (a, b) =>
        load[a][kind] - load[b][kind] ||
        load[a].feed + load[a].stories - (load[b].feed + load[b].stories) ||
        dayScore(act, ymd(month, b)) - dayScore(act, ymd(month, a)) ||
        a - b,
    )[0];
    load[best][kind]++;
    return { ...t, date: ymd(month, best) };
  });
}

/** Paket: "Post/karusel" soni post va carousel ni birga qamraydi (R10) */
export function countByPkg(items: { format: string }[]) {
  return {
    posts: items.filter((i) => i.format === "post" || i.format === "carousel").length,
    reels: items.filter((i) => i.format === "reels").length,
    stories: items.filter((i) => i.format === "stories").length,
  };
}
