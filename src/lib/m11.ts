// M11 (SPEC v2.1): rubrikalar (D61), 70/30 (R22), maqsadlar (D66/R24), reklama siyosati (D64)

export type Rubric = { key: string; name: string; share: number; offer: boolean; desc: string };

/** D61: Sevara standarti */
export const SEVARA_RUBRICS: Rubric[] = [
  { key: "story", name: "Hikoya va motivatsiya", share: 30, offer: false, desc: "Mening yo'lim: 14 yil uyda → 2 yilda yangi kasb va liderlik" },
  { key: "results", name: "Green Leaf natijalari", share: 25, offer: false, desc: "Jamoa va mahsulot bo'yicha real faktlar, va'dasiz" },
  { key: "learn", name: "AI va SMM o'rganish", share: 15, offer: false, desc: "O'rganayotganlarim: SMM, mobilografiya, AI vositalari" },
  { key: "life", name: "Ona va lider kundaligi", share: 15, offer: false, desc: "Kun tartibi, vaqt taqsimoti, oila + ish" },
  { key: "offer", name: "Mahsulot va taklif", share: 15, offer: true, desc: "Green Leaf mahsuloti va hamkorlik taklifi" },
];

export function parseRubrics(json: string | null | undefined): Rubric[] {
  try {
    const a = JSON.parse(json || "[]");
    if (!Array.isArray(a)) return [];
    return a
      .filter((r) => r && typeof r.key === "string" && typeof r.name === "string")
      .map((r) => ({ key: String(r.key).slice(0, 30), name: String(r.name).slice(0, 60), share: Math.round(Number(r.share) || 0), offer: !!r.offer, desc: String(r.desc ?? "").slice(0, 200) }));
  } catch {
    return [];
  }
}

/** V20: ulushlar yig'indisi 100 */
export function rubricsError(r: Rubric[]): string | null {
  if (r.length === 0) return null;
  const keys = new Set(r.map((x) => x.key));
  if (keys.size !== r.length) return "Rubrika kalitlari takrorlanmasin";
  if (r.some((x) => x.share < 0 || x.share > 100)) return "Ulush 0–100 oralig'ida bo'lsin";
  return r.reduce((a, x) => a + x.share, 0) === 100 ? null : "Rubrikalar ulushi yig'indisi 100 bo'lishi kerak";
}

/** R22: taklif rubrikali bandlar ulushi (0–100, 1 kasr) */
export function offerShare(items: { rubric?: string | null }[], rubrics: Rubric[]): number {
  if (items.length === 0) return 0;
  const offer = new Set(rubrics.filter((r) => r.offer).map((r) => r.key));
  const n = items.filter((i) => i.rubric && offer.has(i.rubric)).length;
  return Math.round((n / items.length) * 1000) / 10;
}
export const OFFER_LIMIT = 30;

// ---------------- F60 maqsadlar ----------------
export const GOAL_METRICS = ["followers", "leads", "partners", "sales", "custom"] as const;
export type GoalMetric = (typeof GOAL_METRICS)[number];
export const GOAL_LABEL: Record<GoalMetric, string> = {
  followers: "Obunachi o'sishi",
  leads: "Lid (Direct)",
  partners: "Yangi hamkor",
  sales: "Sotuv",
  custom: "Boshqa",
};
export const AUTO_METRICS = new Set<GoalMetric>(["followers", "leads", "partners"]) // partners — F59 (v2.2);

export type GoalState = "ahead" | "behind" | "late" | "past";
/**
 * R24: bajarilish = fakt ÷ reja × 100 (1 kasr). Joriy oyda sur'at = reja × kun ÷ oy kunlari;
 * fakt ≥ sur'at → yashil, ≥ 80% sur'at → sariq, aks holda qizil. O'tgan oy: faqat %.
 */
export function goalProgress(target: number, fact: number, month: string, today: string) {
  const pct = target > 0 ? Math.round((fact / target) * 1000) / 10 : 0;
  const tm = today.slice(0, 7);
  if (month < tm) return { pct, pace: null as number | null, state: "past" as GoalState };
  const [y, m] = month.split("-").map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const day = month > tm ? 0 : Number(today.slice(8, 10));
  const pace = Math.round(((target * day) / days) * 10) / 10;
  const state: GoalState = fact >= pace ? "ahead" : fact >= pace * 0.8 ? "behind" : "late";
  return { pct, pace, state };
}
export const STATE_UI: Record<GoalState, { label: string; color: string }> = {
  ahead: { label: "Yo'lda", color: "#1f9d55" },
  behind: { label: "Biroz orqada", color: "#d69e2e" },
  late: { label: "Orqada", color: "#e53e3e" },
  past: { label: "Yakunlangan oy", color: "#718096" },
};

// ---------------- D64 reklama siyosati ----------------
/** Taqiqlangan iboralar (uz/ru). QA: placement=ad → major (bloklaydi); organikda daromad va'dasi ham major. */
export const AD_POLICY: { id: string; re: RegExp; why: string; income?: boolean }[] = [
  { id: "income_amount", income: true, why: "Aniq daromad summasi yoki va'dasi", re: /(oyiga|kuniga|haftasiga|oyda|в месяц|в день)[^.!?\n]{0,30}(\d[\d\s.,]*\s*(mln|million|ming|so'm|sum|\$|долл|тыс|млн)|million|mln)|(\d[\d\s.,]*\s*(mln|million|ming so'm)[^.!?\n]{0,25}(topasiz|daromad|ishlaysiz|zarabot|заработ))|(1|bir)\s*oyda\s*daromad|daromad\s*kafolat/i },
  { id: "easy_money", income: true, why: "\"Oson pul\" va'dasi", re: /oson\s*pul|tez\s*boyi|ishlamasdan\s*pul|лёгкие\s*деньги|легкие\s*деньги|быстрый\s*заработок/i },
  { id: "quit_job", income: true, why: "\"Ishni tashlang\" chaqirig'i", re: /ishin(gizni|ni)\s*tashla|ishdan\s*ket(ing)?|бросай(те)?\s*работу|увольняйся/i },
  { id: "guarantee", why: "Kafolat va'dasi", re: /kafolat(lanadi|li|)\b|100\s*%\s*natija|гарантир/i },
  { id: "medical", why: "Kasallikni davolash/oldini olish da'vosi", re: /davolaydi|shifo\s*beradi|kasallik(ni|dan)\s*(oldini|davola|himoya)|allergiya\s*bermaydi|лечит|излечива|вылечи/i },
  { id: "before_after", why: "Oldin/keyin tana suratlari", re: /oldin\s*[/va-]*\s*keyin|до\s*и\s*после/i },
  { id: "biz_opportunity", income: true, why: "\"Biznes imkoniyati\" reklamasi", re: /biznes\s*imkoniyat|бизнес[-\s]*возможност/i },
];

export function policyHits(text: string, placement: "ad" | "organic") {
  const out: { id: string; why: string; quote: string; severity: "major" }[] = [];
  for (const p of AD_POLICY) {
    if (placement !== "ad" && !p.income) continue;
    const m = text.match(p.re);
    if (m) out.push({ id: p.id, why: p.why, quote: m[0].slice(0, 80), severity: "major" });
  }
  return out;
}
