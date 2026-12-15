// npx tsx tests/unit-m11.ts — SPEC v2.1: R24 (maqsad), R22 (70/30), V20 (rubrikalar), D64 (reklama siyosati)
import { goalProgress, offerShare, rubricsError, policyHits, SEVARA_RUBRICS, parseRubrics } from "../src/lib/m11.ts";
let ok = 0, bad = 0;
const eq = (name: string, a: unknown, b: unknown) => { if (JSON.stringify(a) === JSON.stringify(b)) { ok++; console.log("✓", name); } else { bad++; console.log("✗", name, "→", JSON.stringify(a), "≠", JSON.stringify(b)); } };

// R24 SPEC misoli: reja 300, 15-dekabr (31 kun), fakt 120 → 40.0%, sur'at 145.2, sariq
const g = goalProgress(300, 120, "2026-12", "2026-12-15");
eq("R24 bajarilish 40.0%", g.pct, 40);
eq("R24 sur'at 145.2", g.pace, 145.2);
eq("R24 holat sariq (behind)", g.state, "behind");
eq("R24 yashil: fakt ≥ sur'at", goalProgress(300, 150, "2026-12", "2026-12-15").state, "ahead");
eq("R24 qizil: < 80% sur'at", goalProgress(300, 100, "2026-12", "2026-12-15").state, "late");
eq("R24 o'tgan oy: faqat %", goalProgress(20, 5, "2026-11", "2026-12-15"), { pct: 25, pace: null, state: "past" });
eq("R24 1 kasr", goalProgress(60, 40, "2026-12", "2026-12-15").pct, 66.7);

// V20 / D61
eq("V20 Sevara standarti 100", rubricsError(SEVARA_RUBRICS), null);
eq("V20 yig'indi 95 → xato", rubricsError(parseRubrics(JSON.stringify(SEVARA_RUBRICS.map((r, i) => (i === 0 ? { ...r, share: 25 } : r))))), "Rubrikalar ulushi yig'indisi 100 bo'lishi kerak");

// R22
const items = [...Array(7).fill({ rubric: "story" }), ...Array(3).fill({ rubric: "offer" })];
eq("R22 30% chegarada", offerShare(items, SEVARA_RUBRICS), 30);
eq("R22 4/10 = 40%", offerShare([...items.slice(0, 6), ...Array(4).fill({ rubric: "offer" })], SEVARA_RUBRICS), 40);

// D64: 5 taqiqlangan ibora reklamada major
const bad5 = ["Oyiga 5 mln topasiz!", "Oson pul ishlash yo'li", "Ishingizni tashlang va biz bilan", "Bu krem ekzemani davolaydi", "Biznes imkoniyati — hamkor bo'ling"];
for (const t of bad5) eq(`D64 reklama: "${t}" → major`, policyHits(t, "ad").length > 0 && policyHits(t, "ad").every((h) => h.severity === "major"), true);
eq("D64 organik: daromad va'dasi ham major", policyHits("Oyiga 5 mln topasiz!", "organic").length, 1);
eq("D64 organik: tibbiy da'vo organikda bu qoida emas (QA o'zi ko'radi)", policyHits("Bu krem davolaydi", "organic").length, 0);
eq("D64 toza matn", policyHits("Tarkibini o'qib tanlaganim — oilam uchun. Direct'ga yozing.", "ad").length, 0);
eq("D64 kafolat", policyHits("Natija kafolatlanadi", "ad").length, 1);

console.log(`${ok}/${ok + bad}`);
if (bad) process.exit(1);
