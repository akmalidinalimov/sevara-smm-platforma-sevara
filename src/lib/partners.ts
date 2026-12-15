// M12 (SPEC v2.2): F59 Hamkorlar voronkasi — bosqichlar, manbalar, e'tirozlar, R25

export const STAGES = ["interested", "talk", "presentation", "joined", "rejected"] as const;
export type Stage = (typeof STAGES)[number];
export const STAGE_LABEL: Record<Stage, string> = {
  interested: "Qiziqdi",
  talk: "Suhbat",
  presentation: "Taqdimot",
  joined: "Hamkor bo'ldi",
  rejected: "Rad etdi",
};
export const SOURCES: [string, string][] = [
  ["direct", "Direct"], ["comment", "Izoh"], ["story", "Stories"], ["referral", "Tavsiya"], ["telegram", "Telegram"], ["other", "Boshqa"],
];
export const OBJECTIONS: [string, string][] = [
  ["time", "Vaqtim yo'q"], ["money", "Pulim yo'q"], ["mlm", "Bu piramida emasmi?"], ["family", "Oilam qarshi"], ["confidence", "Uddalay olmayman"], ["other", "Boshqa"],
];
export const OPEN = new Set<string>(["interested", "talk", "presentation"]);

/** Keyingi bosqich (rad/hamkor — oxirgi) */
export function nextStage(s: string): Stage | null {
  const i = ["interested", "talk", "presentation", "joined"].indexOf(s);
  return i >= 0 && i < 3 ? (["talk", "presentation", "joined"][i] as Stage) : null;
}

type L = { stage: string; createdAt: Date | string; stageAt: Date | string; nextDate: string | null };
const ym = (d: Date | string) => new Date(+new Date(d) + 5 * 3600e3).toISOString().slice(0, 7); // Toshkent

/** R25: tanlangan oy KPI */
export function partnerKpi(leads: L[], month: string, today: string) {
  const created = leads.filter((l) => ym(l.createdAt) === month);
  const joined = leads.filter((l) => l.stage === "joined" && ym(l.stageAt) === month).length;
  const conv = created.length ? Math.round((created.filter((l) => l.stage === "joined").length / created.length) * 1000) / 10 : null;
  const overdue = leads.filter((l) => OPEN.has(l.stage) && l.nextDate && l.nextDate < today).length;
  const open = leads.filter((l) => OPEN.has(l.stage)).length;
  return { created: created.length, joined, conv, overdue, open };
}

export const OBJ_KEYS = ["time", "money", "mlm", "family", "confidence"] as const;
