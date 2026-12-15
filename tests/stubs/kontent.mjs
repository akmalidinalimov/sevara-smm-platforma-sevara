// Soxta claude javobi (sinov) — v2.7-port P2 Kontent oqimi: kf-hooks, kf-captions, kf-gate, kf-best.
// Darvoza qoidasi: ssenariyda "ZAIF3S" bo'lsa — 3 s ball 55 + yangi ochilish; "FAKTXATO" bo'lsa — bitta xato fakt tuzatiladi; aks holda 84.
export default function stub(env, ev) {
  ev({ type: "system", session_id: "stub" });
  const p = env.params ?? {};
  const done = (out) => setTimeout(() => ev({ type: "result", subtype: "success", session_id: "stub", duration_ms: 300, structured_output: out }), 300);
  const fail = (m) => ev({ type: "result", subtype: "error", is_error: true, result: m });
  if (env.agent === "kf-hooks") {
    const hooks = p.hooks ?? [];
    const scores = hooks.map((h, i) => ({ key: h.key, score: [62, 88, 71, 55, 67][i % 5], why: i === 1 ? "aniq raqam va qarama-qarshilik" : "oddiy ochilish" }));
    return done({ scores, best: scores[1]?.key ?? scores[0]?.key ?? "A", notes: "" });
  }
  if (env.agent === "kf-captions") {
    const t = p.topic ?? "mavzu";
    return done({ captions: [
      { text: `${t}: bitta xato hammasini buzadi.\n\nSaqlab qo‘ying.`, hashtags: ["#reels", "#maslahat", "#biznes", "#ayollar", "#o‘sish"], first_comment: "Qaysi biri sizga to‘g‘ri keldi?", cta: "SAQLANG" },
      { text: `Kecha bir ayol menga ${t} haqida yozdi…\n\nOxirigacha o‘qing.`, hashtags: ["#hikoya", "#reels", "#tajriba", "#ayollar", "#motivatsiya"], first_comment: "Sizda ham shunday bo‘lganmi?", cta: "YOZING" },
      { text: `Siz ham ${t}da shu xatoni qilasizmi?\n\nDugonangizga yuboring.`, hashtags: ["#savol", "#reels", "#maslahat", "#ayollar", "#biznes"], first_comment: "Javobingizni kutaman", cta: "ULASHING" },
    ], notes: "" });
  }
  if (env.agent === "kf-gate") {
    const all = JSON.stringify([p.first3, p.hook, p.blocks]);
    if (/GATEFAIL/.test(all)) return fail("stub: darvoza xatosi");
    const weak = /ZAIF3S/.test(all);
    const claims = /FAKTXATO/.test(all) ? [{ block: 1, text: "FAKTXATO", verdict: "xato", source: "https://example.org/manba", fix: "to‘g‘ri fakt" }] : [{ block: 1, text: (p.blocks?.[0]?.voice ?? "").split(" ").slice(0, 3).join(" "), verdict: "ok", source: "", fix: "" }];
    return done({ score: weak ? 55 : 84, why: weak ? "salomlashuv bilan boshlanadi, raqam yo‘q" : "aniq va'da, raqam bor", new_first: weak ? "90% ayollar shu xatoni qiladi — siz ham?" : "", new_score: weak ? 82 : 0, claims, notes: "" });
  }
  if (env.agent === "kf-best") {
    const f = p.facts ?? {};
    return done({ why: [`Hook birinchi soniyada savol berdi: «${String(f.hook ?? "").slice(0, 40)}»`, "Ko‘rish o‘rtachadan yuqori", "Saqlashga chaqiriq aniq"], repeat: ["Ochilishda raqam ishlating", "Bitta aniq va'da bering"],
      ideas: [{ topic: `${f.title ?? "Reel"} — 2-qism`, about: "Xuddi shu formulada davomi" }, { topic: "Eng ko‘p beriladigan savol", about: "Izohlardagi savolga javob" }], notes: "" });
  }
  fail(`stub yo'q: ${env.agent}`);
}
