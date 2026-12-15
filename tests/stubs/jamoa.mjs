// v2.7-port P6: soxta cf-trainer (mode team) va cf-assistant (OCH/SOZ belgilari). env — agent envelope, ev — stream-json yozuvchi.
import fs from "node:fs";
export default function stub(env, ev) {
  ev({ type: "system", session_id: "stub" });
  const p = env.params ?? {};
  const done = (o) => setTimeout(() => ev({ type: "result", subtype: "success", session_id: "stub", duration_ms: 300, structured_output: o }), 300);
  if (env.agent === "cf-assistant") {
    const m = String(p.message ?? "").toLowerCase();
    const okMap = typeof p.platform === "string" && p.platform.includes("/studio/reja") && /SOZ/.test(p.ui_marks ?? "");
    let reply = okMap ? "Xarita bor." : "XARITA_YOQ";
    if (/reja/.test(m)) reply += " Reja oynasini ochaman. [[OCH:/studio/reja]] [[OCH:https://evil.example]]";
    if (/tun/.test(m)) reply += " Tun rejimini taklif qilaman — Bajarish'ni bosing. [[SOZ:mode=dark]] [[SOZ:hack=1]] [[SOZ:size=giant]]";
    if (/avtopilot/.test(m)) reply += " Avtopilotni o'chirishni taklif qilaman. [[SOZ:autopilot=off]]";
    if (/yomon/.test(m)) reply += " [[OCH://evil.example/x]] [[OCH:/admin/secret]]";
    return done({ reply, actions: [], notes: "", confidence: "medium" });
  }
  // cf-trainer mode team: har bo'g'inga dars + bitta prompt tahriri (fayldan aynan parcha)
  const agents = p.agents ?? [];
  const pick = ["cf-ideagen", "reels-writer", "cf-critic"].filter((a) => agents.includes(a));
  const note = String(p.note ?? "");
  const updates = pick.map((a, i) => ({ agent: a, title: `P6 sinov darsi ${i + 1}${note ? " (yangilik)" : ""} ${env.run_id}`, rule: `Qachon: ssenariy boshlanganda. Nima: birinchi 2 soniyada aniq va'da. Qanday: hookni 8 so'zdan oshirmang (${a}).`, source: "https://www.anthropic.com/news", date: env.today }));
  updates.push({ agent: "noma'lum-agent", title: "tashlanadi", rule: "x" });
  const edits = [];
  const target = (p.prompts ?? []).find((x) => x.agent === "cf-assistant");
  if (target && fs.existsSync(target.path)) {
    const text = fs.readFileSync(target.path, "utf8");
    const line = text.split("\n").find((l) => l.includes("You cannot generate videos"));
    if (line && !env.feedback) edits.push({ agent: "cf-assistant", old: line, new: line + " (P6 trener: tugma nomini aniq ayting.)", why: "Sinov: yordamchi tugma nomini aytsin" });
  }
  const bad = /XATO_EDIT/.test(note) && !env.feedback;
  if (bad) edits.push({ agent: "cf-critic", old: "bu matn faylda yo'q", new: "x", why: "noto'g'ri" });
  done({ summary: `Jamoa o'qitildi: ${pick.length} ta agentga dars${note ? `, yangilik: ${note.slice(0, 40)}` : ""}.`, repeat: [], avoid: [], items: [], rules: [], updates, skill_edits: edits, next_step: "Darslarni ko'rib chiqing.", confidence: "medium" });
}
