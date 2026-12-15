// npx tsx tests/unit-v22.ts — SPEC v2.2: R25 (hamkorlar KPI), keyingi bosqich, verifyPartnerKit (D68)
import { partnerKpi, nextStage } from "../src/lib/partners.ts";
import { isoWeek, weekMonday, shiftWeek, hoursTotal, parseFocus } from "../src/lib/projects.ts";
import { progressOf, avgProgress, parseDone } from "../src/lib/academy.ts";
let ok = 0, bad = 0;
const eq = (name: string, a: unknown, b: unknown) => { if (JSON.stringify(a) === JSON.stringify(b)) { ok++; console.log("✓", name); } else { bad++; console.log("✗", name, "→", JSON.stringify(a), "≠", JSON.stringify(b)); } };
const T = (d: string) => new Date(d + "T10:00:00+05:00");

// R25 SPEC misoli: dekabrda 3 lid, biri joined → konversiya 33.3%, hamkor bo'ldi 1
const L = [
  { stage: "joined", createdAt: T("2026-12-02"), stageAt: T("2026-12-08"), nextDate: null },
  { stage: "talk", createdAt: T("2026-12-03"), stageAt: T("2026-12-04"), nextDate: "2026-12-09" },
  { stage: "interested", createdAt: T("2026-12-05"), stageAt: T("2026-12-05"), nextDate: "2026-12-20" },
  { stage: "joined", createdAt: T("2026-11-20"), stageAt: T("2026-11-28"), nextDate: null },
  { stage: "rejected", createdAt: T("2026-11-21"), stageAt: T("2026-11-22"), nextDate: "2026-11-25" },
];
const k = partnerKpi(L, "2026-12", "2026-12-10");
eq("R25 yangi lidlar (dekabr)", k.created, 3);
eq("R25 hamkor bo'ldi (stageAt dekabrda)", k.joined, 1);
eq("R25 konversiya 33.3%", k.conv, 33.3);
eq("R25 muddati o'tgan (ochiq + o'tgan sana)", k.overdue, 1);
eq("R25 rad etilgan muddati o'tgan hisoblanmaydi", partnerKpi([L[4]], "2026-11", "2026-12-10").overdue, 0);
eq("R25 noyabr: joined 1, konversiya 50%", [partnerKpi(L, "2026-11", "2026-12-10").joined, partnerKpi(L, "2026-11", "2026-12-10").conv], [1, 50]);
eq("R25 bo'sh oy → '—' (null)", partnerKpi(L, "2027-01", "2026-12-10").conv, null);
eq("R25 Toshkent vaqti: 31-dek 23:30 UTC = yanvar", partnerKpi([{ stage: "talk", createdAt: new Date("2026-12-31T20:30:00Z"), stageAt: new Date(), nextDate: null }], "2027-01", "2027-01-01").created, 1);
eq("keyingi bosqich", ["interested", "talk", "presentation", "joined", "rejected"].map(nextStage), ["talk", "presentation", "joined", null, null]);

// F62: ISO hafta va R26
eq("ISO hafta: 2026-12-10 → 2026-W50", isoWeek("2026-12-10"), "2026-W50");
eq("ISO hafta: 2027-01-01 (juma) → 2026-W53", isoWeek("2027-01-01"), "2026-W53");
eq("ISO hafta: 2024-12-30 → 2025-W01", isoWeek("2024-12-30"), "2025-W01");
eq("hafta dushanbasi 2026-W50 → 2026-12-07", weekMonday("2026-W50"), "2026-12-07");
eq("keyingi hafta 2026-W53 → 2027-W01", shiftWeek("2026-W53", 1), "2027-W01");
eq("R26 misol: 20+15+10 = 45, oshdi", hoursTotal([20, 15, 10]), { total: 45, over: true });
eq("R26: 40 — oshmagan", hoursTotal([20, null, 20]).over, false);
eq("fokus ≤3 va ≤80 belgi", parseFocus(JSON.stringify([{ text: "a".repeat(90), done: 1 }, { text: "b" }, { text: "c" }, { text: "d" }])).map((f) => [f.text.length, f.done]), [[80, true], [1, false], [1, false]]);

// F61: R27 akademiya progressi
eq("R27 spec misol: 1 o'tilgan / 2 tayyor = 50%", progressOf([1], [1, 2]), 50);
eq("R27 tayyor dars 0 → '—' (null)", progressOf([1], []), null);
eq("R27 qoralama dars hisobga kirmaydi", progressOf([1, 5], [1, 2, 3]), 33);
eq("R27 o'rtacha: 100% va 0% → 50%", avgProgress([{ doneJson: "[1,2]" }, { doneJson: "[]" }], [1, 2]), 50);
eq("R27 a'zo yo'q → null", avgProgress([], [1]), null);
eq("parseDone buzilgan JSON → []", parseDone("x"), []);

console.log(`\n${ok}/${ok + bad}`);
process.exit(bad ? 1 : 0);
