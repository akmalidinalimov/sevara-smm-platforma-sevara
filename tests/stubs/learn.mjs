// Soxta cf-trainer (sinov): params.items bo'yicha eng yaxshi/sust kontentni oddiy o'zbekchada tushuntiradi.
// env.params.items[0].title "XATO" bo'lsa — birinchi urinishda noma'lum item_id qaytaradi (verify + qayta urinish sinovi).
export default function stub(env, ev) {
  ev({ type: "system", session_id: "stub" });
  if (env.agent !== "cf-trainer") { ev({ type: "result", subtype: "error", is_error: true, result: `stub yo'q: ${env.agent}` }); return; }
  const its = env.params.items ?? [];
  const sorted = its.slice().sort((a, b) => b.score - a.score);
  const best = sorted[0], worst = sorted[sorted.length - 1];
  const bad = its.some((i) => /XATO/.test(i.title)) && !env.feedback;
  const out = {
    summary: best ? `${env.params.profile.name}: eng yaxshi natijani "${best.title}" berdi — ko'p saqlangan va ulashilgan. Sust natija "${worst.title}" da. Foydali, saqlab qo'yiladigan kontentni davom ettiring.` : "Hali natija kam — avval 3 ta kontent natijasini kiriting.",
    repeat: best ? [`"${best.title}" kabi ${best.format} — saqlashlar yuqori`] : [],
    avoid: worst && worst !== best ? [`"${worst.title}" kabi uzun kirish — tomoshabin chiqib ketgan`] : [],
    items: [...(best ? [{ item_id: bad ? 999999 : best.item_id, verdict: "repeat", why: "saqlash va ulashish yuqori" }] : []), ...(worst && worst !== best ? [{ item_id: worst.item_id, verdict: "avoid", why: "ko'rish medianadan past" }] : [])],
    rules: best ? [
      { agent: "cf-ideagen", text: `Har haftada kamida 2 ta "${best.format}" foydali-ro'yxat g'oyasi bering (trener)`, why: "eng yaxshi natija" },
      { agent: "cf-critic", text: "Birinchi 2 soniyada aniq va'da bo'lmasa — hookni qayta yozdiring (trener)", why: "sust kontentda kirish uzun" },
    ] : [],
    next_step: "Shu hafta joylangan 3 ta kontent natijasini kiriting.",
    confidence: its.length >= 3 ? "medium" : "low",
  };
  setTimeout(() => ev({ type: "result", subtype: "success", session_id: "stub", duration_ms: 400, structured_output: out }), 400);
}
