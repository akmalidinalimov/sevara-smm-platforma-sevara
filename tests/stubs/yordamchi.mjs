// Soxta claude javobi — cf-assistant (modul E). env — agent envelope, ev — stream-json hodisa yozuvchi.
// Xabar matniga qarab schemas/cf-assistant.json ga mos javob qaytaradi.
export default function stub(env, ev) {
  ev({ type: "system", session_id: "stub" });
  const p = env.params ?? {}; const m = String(p.message ?? "").toLowerCase(); const s = p.state ?? {};
  if (m.includes("stub_xato")) return ev({ type: "result", subtype: "error", is_error: true, result: "soxta xato" });
  const A = (o) => ({ idea_id: null, week_id: null, hook_key: null, topic: null, about: null, series: null, format: null, n: null, name: null, rubric: null, desc: null, href: null, label: "", ...o });
  const bank = p.bank ?? []; const week = p.week; const first = bank[0]; const withHooks = bank.find((i) => (i.hooks ?? []).length);
  let reply = `Bankda ${p.counts?.bank ?? 0} ta g'oya, tasdiq kutayotgan ssenariy ${p.counts?.scripts_waiting ?? 0} ta.`; let actions = [];
  if (/g'oya|goya/.test(m) && /qo'sh|qosh|yarat|yoz/.test(m)) {
    const topic = m.replace(/.*(haqida|mavzu)\s*/, "").trim() || "Ayollar uchun vaqtni boshqarish";
    reply = `"${topic}" g'oyasini bankka qo'shishni taklif qilaman — tasdiqlasangiz qo'shiladi.`;
    actions = [A({ type: "idea_add", topic: "Stub g'oya: " + topic.slice(0, 60), about: "yordamchi taklifi", format: "reels", label: "G'oyani qo'shish" })];
  } else if (/yulduz|★|navbat/.test(m) && first) {
    reply = `#${first.id} g'oyani ★ navbatga qo'yaman — tasdiqlang.`;
    actions = [A({ type: "idea_star", idea_id: first.id, label: `★ #${first.id}` }), A({ type: "publish_now", label: "xavfli" }), A({ type: "idea_star", idea_id: 999999, label: "yo'q g'oya" })];
  } else if (/\brad\b/.test(m) && first) {
    reply = `#${first.id} ni rad etaman.`; actions = [A({ type: "idea_reject", idea_id: first.id, label: `Rad #${first.id}` })];
  } else if (/hook/.test(m) && withHooks) {
    reply = `#${withHooks.id} uchun B hookni tanlashni tavsiya qilaman.`; actions = [A({ type: "idea_pick", idea_id: withHooks.id, hook_key: "B", label: "B hook" })];
  } else if (/to'ldir|toldir/.test(m)) {
    reply = "Bankni to'ldirishni boshlaymanmi?"; actions = [A({ type: "bank_refill", n: 12, label: "Bankni to'ldirish" }), A({ type: "open", href: "https://evil.example", label: "tashqi" }), A({ type: "open", href: `/zavod?brand=${env.brand}&tab=bank`, label: "Bank" })];
  }
  else if (/seriya/.test(m)) {
    reply = "\"Ona va biznes\" seriyasini qo'shaman — tasdiqlang."; actions = [A({ type: "series_add", name: "Ona va biznes", rubric: "story", format: "reels", desc: "yo'l hikoyasi" })];
  } else if (/haftani tasdiqla/.test(m) && week) {
    reply = "Haftani Hafta tabida tasdiqlaysiz."; actions = [A({ type: "week_approve", week_id: week.id }), A({ type: "week_approve", week_id: 99999 })];
  }
  if (typeof p.dnk !== "string" || !("insight" in p) || !Array.isArray(p.series)) reply = "PARAMS_XATO " + reply;
  if (p.voice) reply = "Ovozli savolingizga javob: " + reply;
  setTimeout(() => ev({ type: "result", subtype: "success", session_id: "stub", duration_ms: 300, structured_output: { reply, actions, notes: "", confidence: "medium" } }), 300);
}
