// v2.7-port P3: montaj-director va uslub-organuvchi uchun soxta Claude javoblari
import fs from "node:fs";
export default function montajStub(env, ev0) {
  const done = (out, ms = 400) => { ev0({ type: "system", session_id: "stub" }); setTimeout(() => ev0({ type: "result", subtype: "success", session_id: "stub", duration_ms: ms, structured_output: out }), ms); };
  const p = env.params ?? {};
  if (env.agent === "montaj-director") {
    const clips = p.clips ?? [];
    if (!clips.length) return ev0({ type: "result", subtype: "error", is_error: true, result: "klip yo'q" });
    for (const c of clips) for (const f of c.frames ?? []) if (!fs.existsSync(f)) return ev0({ type: "result", subtype: "error", is_error: true, result: "kadr yo'q: " + f });
    // eng uzun klip birinchi, har klipdan o'rtadagi bo'lak
    const order = clips.slice().sort((a, b) => b.duration_s - a.duration_s).map((c) => {
      const len = Math.min(c.duration_s, 1.6);
      const st = Math.max(0, (c.duration_s - len) / 2);
      return { clip: c.id, start: +st.toFixed(2), end: +(st + len).toFixed(2), why: "eng dinamik lahza" };
    });
    return done({ title: "Backstage montaj", summary: `${order.length} klipdan bitta video: eng kuchli kadr birinchi.`, order, transition_s: 0.4, grade: p.chips?.grade || "kino", music_mood: "energetic", notes: "matn yo'q (backstage)" });
  }
  if (env.agent === "uslub-organuvchi") {
    for (const f of p.frames ?? []) if (!fs.existsSync(f)) return ev0({ type: "result", subtype: "error", is_error: true, result: "kadr yo'q: " + f });
    const m = p.metrics ?? {};
    const frames = (p.frames ?? []).slice(0, 8).map((_, i) => ({ t: +(((m.duration_s ?? 4) * (i + 0.5)) / Math.min(8, p.frames.length)).toFixed(2), note: `kadr ${i + 1}: matn pastda, condensed shrift` }));
    const draft = {
      caption: { font: "Barlow Condensed", size: 96, upper: true, color: "#FFFFFF", active: "#FFD60A", outline: 6, outline_color: "#000000", box: false, words: 3, pos: "past", anim: "pop", karaoke: true, kw_scale: 1.4 },
      expert: { desc: "Tez ritmli ekspert uslubi", rules: "Har 1,2 s da yangi qatlam; raqam kartasi faktda.", params: { sub_pos: "past", hook_style: "plashka", grade: "kino", pause: 0.4, music: "energetic", music_vol: 0.15, sfx_level: 0.3, progress: false, zoom: 0, zoom_core: false }, cards: { on: true, style: "num3d", color: "#FFFFFF", bg: "#C1121F", font: "Bebas Neue", every_s: 6, dur: 2, sub_color: "#FFFFFF" } },
      montaj: { rules: "Shot 1,2–1,8 s; kesim musiqa zarbasiga; matn yo'q.", params: { grade: "kino", pause: 0.4, music: "energetic", zoom: 0, transition: "crossfade", text: false } },
      karusel: { bg: "#111111", bg2: "#1E1E1E", tx: "#FFFFFF", mut: "#A0A0A0", acc: "#FFD60A", line: "#333333", head: "Bebas Neue", genre: "fakt" },
      uslub: { summary: "Qora fon, sariq urg'u, tez ritm", palette: m.palette ?? ["#111111", "#FFD60A"], caption: { font: "Barlow Condensed", size: 96 }, pace: { avg_shot_s: m.avg_shot_s ?? 1.4, cuts_per_10s: m.cuts_per_10s ?? 6 }, grade: "kino", do: ["kalit so'z sariq"], dont: ["namuna matni ishlatilmaydi"] },
    }[p.kind] ?? {};
    const base = { name: p.mode === "final" ? (p.answers?.name || "Sariq ritm") : "Sariq ritm", alt_names: ["Tez sariq", "Qora poster"], summary: `${m.cuts_per_10s ?? 0} kesim / 10 s, katta condensed subtitr.`, essence: "Har soniyada yangi narsa, kalit so'z sariq.",
      segments: [{ t0: 0, t1: Math.min(2, m.duration_s ?? 2), what: "hook" }], aspects: [{ id: "ritm", name: "Ritm", value: `${m.cuts_per_10s ?? 0}/10 s`, on: true }, { id: "caption", name: "Subtitr", value: "condensed, sariq", on: true }, { id: "rang", name: "Rang", value: "kino", on: true }, { id: "musiqa", name: "Musiqa", value: "energetik", on: true }],
      questions: p.mode === "final" ? [] : [{ id: "qism", q: "Qaysi qismini olamiz?", options: ["Hook (0–3 s)", "O'tishlar", "Butun ritm"] }, { id: "tur", q: "Bu qaysi kontent uchun?", options: ["Expert", "Mahsulot", "Backstage"] }],
      tips: ["0,5 s dan uzun pauza qoldirmang"], frames, draft, confidence: "medium" };
    if (p.mode === "final") base.skill = { when: "Tez ritmli reel kerak bo'lganda", steps: ["Shot 1,2–1,8 s", "Kalit so'z sariq, 1,4×"], checks: ["Yuz yopilmagan", "Pauza 0,5 s dan kam"] };
    return done(base);
  }
  ev0({ type: "result", subtype: "error", is_error: true, result: "stub: noma'lum agent " + env.agent });
}
