// Soxta claude javobi (sinov) — Modul C: cf-critic (ssenariy tanqidchisi).
// Qoida: avtomatik tekshiruvda xato bo'lsa yoki ssenariyda "ZAIF" so'zi bo'lsa — fix, aks holda pass 91.
export default function stub(env, ev) {
  ev({ type: "system", session_id: "stub" });
  if (env.agent !== "cf-critic") { ev({ type: "result", subtype: "error", is_error: true, result: `stub yo'q: ${env.agent}` }); return; }
  const p = env.params ?? {};
  const weak = (p.auto?.fails ?? []).length > 0 || /ZAIF/.test(JSON.stringify(p.piece ?? {}));
  const crit = [["hook", 20], ["fact_irony", 20], ["plain_language", 10], ["motion", 20], ["style", 10], ["safe_zone_typography", 10], ["voice_ending", 10]];
  const score = weak ? 62 : 91;
  const out = {
    verdict: weak ? "fix" : "pass", score,
    breakdown: crit.map(([criterion, max]) => ({ criterion, max, points: Math.round((max * score) / 100) })),
    fixes: weak ? [{ where: "0–3 s (hook)", what: "hook zaif, savol aniq emas", how: "raqam bilan zarba: «90% ayollar shu xatoni qiladi»" }, ...(p.auto?.fails ?? []).map((f) => ({ where: "umumiy", what: f, how: "qoida bo'yicha tuzating" }))] : [],
    strong: weak ? [] : ["hook 0,0 s da kadr+matn+ovoz birga"], auto_fails: p.auto?.fails ?? [], notes: `raund ${p.round ?? 0}`, confidence: "medium",
  };
  ev({ type: "assistant", message: { content: [{ type: "text", text: "tekshirdim" }] } });
  setTimeout(() => ev({ type: "result", subtype: "success", session_id: "stub", duration_ms: 300, structured_output: out }), 300);
}
