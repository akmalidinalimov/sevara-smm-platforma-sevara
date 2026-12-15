// Soxta claude (sinov) — Modul B: cf-analyst va cf-ideagen (bank, seriya, egasi g'oyasiga hook).
// Ataylab: birinchi javobda 1 ta takror mavzu va 1 ta 16 so'zli hook — kod tekshiruvi ularni rad etishi sinaladi.
const A = ["Ertalabki", "Kechki", "Oilaviy", "Bolalar", "Ona", "Uy", "Bozor", "Maktab", "Bayram", "Sayohat", "Ish", "Mehmon", "Dam olish", "Sport", "Kitob", "Telefon", "Pul", "Sog'liq", "Ovqat", "Bahor", "Qish", "Yoz", "Kuz", "Jamoa", "Lider"];
const B = ["rejasi", "sirlari", "xatolari", "odatlari", "qoidalari", "tuzog'i", "hikoyasi", "savoli", "darsi", "tajribasi", "natijasi", "vaqti", "mo'jizasi", "chegarasi", "boshlanishi"];
const HOOKS = (t, bad) => [
  { key: "A", type: "provokatsiya", text: bad ? "Bu hook ataylab juda uzun yozilgan chunki tekshiruv uni o'n to'rt so'zdan oshgani uchun rad etishi kerak" : `${t}: hamma noto'g'ri o'ylaydi` },
  { key: "B", type: "shok raqam", text: `${t} — 3 daqiqada 70% farq` },
  { key: "C", type: "siz muammosi", text: `Siz ham ${t.toLowerCase()} bilan qiynalasizmi?` },
  { key: "D", type: "savol", text: `${t} nega ishlamaydi?` },
  { key: "E", type: "kinoya", text: `${t}? Albatta, ertadan boshlaymiz` },
];
const PLAN = (t) => [{ t: "0–3 s", text: `${t} hook` }, { t: "3–15 s", text: "muammo" }, { t: "15–30 s", text: "fakt" }, { t: "30–45 s", text: "ichi ochiladi" }, { t: "45–60 s", text: "maslahat + loop" }];
const FMT = ["reels", "carousel", "reels", "post", "reels", "stories"];
const LEN = ["short", "medium", "long", "short", "medium", "short", "long"];

export default function stub(env, ev) {
  const P = env.params ?? {};
  const done = (out, ms = 400) => { ev({ type: "system", session_id: "stub" }); setTimeout(() => ev({ type: "result", subtype: "success", session_id: "stub", duration_ms: ms, structured_output: out }), ms); };
  if (env.agent === "cf-analyst") {
    const rub = (P.rubrics ?? []).map((r) => r.key);
    const hot = Array.from({ length: 10 }, (_, k) => ({ topic: `Trend ${k + 1}: ${A[k]} ${B[k]}`, series: k === 0 && P.series?.length ? P.series[0].name : null, rubric: rub.length ? rub[k % rub.length] : "", audience: "25–40 yoshli onalar", funnel: ["attention", "trust"][k % 2], signal: k % 2 ? "taxmin" : "raqobatchi 120K ko'rish, 2026-12-09", source_url: k % 2 ? "" : "https://example.com/trend" }));
    ev({ type: "assistant", message: { content: [{ type: "tool_use", name: "WebSearch", input: { query: "trend" } }] } });
    return done({
      notes: `Bu hafta ${P.watchlist?.length ?? 0} ta raqobatchi tekshirildi: qisqa hayotiy sahnalar va savol-hooklar yaxshi ishlayapti.`,
      mix_rule: "har 7 tadan 3 qisqa", own_results: "Instagram raqamlari hali ulanmagan",
      works: [{ pattern: "Savol bilan boshlanadigan reels", evidence: "raqobatchi 3 ta videosida 2x ko'rish" }],
      hot_topics: hot,
      competitor_recent: (P.watchlist ?? []).slice(0, 3).map((c) => ({ profile: c, topic: "Ona va biznes", note: "2 kun oldin" })),
      seasonal: [{ date: "2026-12-31", name: "Yangi yil", idea: "yil yakuni hikoyasi" }],
      avoid: ["daromad va'dasi"], audience_notes: "Kechqurun 21:00 dan keyin faol",
      data_gaps: [...(P.ig_handle ? [] : ["Instagram handle kiritilmagan"]), ...(P.direct_questions?.length ? [] : ["Direct savollari yo'q"])],
      confidence: "medium",
    }, 500);
  }
  if (env.agent !== "cf-ideagen") { ev({ type: "result", subtype: "error", is_error: true, result: `stub yo'q: ${env.agent}` }); return; }
  if (/^The owner wrote/.test(P.owner_hint ?? "")) {
    const t = P.owner_hint.match(/«(.+?)»/)[1];
    const fmt = P.formats[0];
    return done({ ideas: [{ topic: t, series: P.series?.[0]?.name ?? null, rubric: P.series?.[0]?.rubric ?? "", format: fmt, length: fmt === "reels" ? "medium" : null, funnel: "trust", cta_type: "save", audience: "onalar", about: `${t} haqida sodda va foydali video: asosiy fikr va 1 ta aniq misol.`, why: "o'xshash hayot", signal: "egasi g'oyasi", plan: PLAN(t), hooks: HOOKS(t, false), hook_recommended: "C — eng yaqin" }], notes: "", confidence: "medium" }, 300);
  }
  const n = P.n ?? 5;
  const base = (P.existing?.length ?? 0) + (env.feedback ? 7 : 0);
  const rubs = (P.rubrics ?? []).filter((r) => !r.full);
  const have = Object.fromEntries((P.rubrics ?? []).map((r) => [r.key, r.in_bank]));
  const pickRubric = () => {
    if (!rubs.length) return "";
    const r = rubs.slice().sort((a, b) => (have[a.key] / Math.max(1, a.share)) - (have[b.key] / Math.max(1, b.share)))[0];
    have[r.key]++; return r.key;
  };
  const ideas = [];
  for (let k = 0; k < n + 1; k++) {
    const i = base + k;
    const t = `${A[i % A.length]} ${B[Math.floor(i / A.length) % B.length]}`;
    const focus = P.owner_hint && P.series?.length === 1 ? P.series[0] : null;
    const ser = focus ?? (P.series?.length && k % 3 === 0 ? P.series[k % P.series.length] : null);
    const fmt = ser && ser.format !== "any" ? ser.format : FMT[k % FMT.length];
    ideas.push({ topic: t, series: ser?.name ?? null, hook_recommended: "B — raqam", rubric: pickRubric(), format: fmt, length: fmt === "reels" ? LEN[k % LEN.length] : null, funnel: ["attention", "trust"][k % 2], cta_type: ["save", "share", "follow"][k % 3], audience: "onalar", about: `${t}: oddiy hayotdan misol, asosiy fikr va bitta aniq fakt.`, why: "har bir ona o'zini ko'radi", signal: "tahlil: hot 1", plan: PLAN(t), hooks: HOOKS(t, !env.feedback && k === 1) });
  }
  if (!env.feedback && P.existing?.length) ideas.unshift({ ...ideas[0], topic: P.existing[0] });
  return done({ ideas, notes: "", confidence: "medium" }, 400);
}
