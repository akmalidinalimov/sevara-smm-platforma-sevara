// Soxta claude (sinov) — v2.7-port P5: rival-scan (skrinshot o'qish), rival-report (akkaunt tahlili / umumiy hisobot).
import fs from "node:fs";
export default function stub(env, ev) {
  const P = env.params ?? {};
  const done = (out, ms = 400) => { ev({ type: "system", session_id: "stub" }); setTimeout(() => ev({ type: "result", subtype: "success", session_id: "stub", duration_ms: ms, structured_output: out }), ms); };
  if (env.agent === "rival-scan") {
    const shots = P.screenshots ?? [];
    for (const f of shots) if (!fs.existsSync(f)) return ev({ type: "result", subtype: "error", is_error: true, result: "skrinshot yo'q: " + f });
    for (const f of shots) ev({ type: "assistant", message: { content: [{ type: "tool_use", name: "Read", input: { file_path: f } }] } });
    const n = shots.length;
    return done({ name: `${P.handle} rasmiy`, followers: 48200, posts_total: 312, avg_views: null, lang: "UZ",
      videos: [
        { url: `https://www.instagram.com/reel/skan${n}a/`, title: "Skrinshotdan: 3 ta xato", views: 125000, likes: 4100, comments: 210, date: "", format: "reels", why: "" },
        { url: `https://www.instagram.com/reel/skan${n}b/`, title: "Skrinshotdan: ertalabki odat", views: 64000, likes: 2300, comments: 90, date: "", format: "reels", why: "" },
        { url: "", title: "Skrinshotdan: savol-javob", views: 21000, likes: null, comments: null, date: "", format: "", why: "" },
      ], notes: `${n} ta skrinshot o'qildi` }, 500);
  }
  if (env.agent === "rival-report" && P.mode === "account") {
    if (!String(P.brief ?? "").includes("@" + P.handle)) return ev({ type: "result", subtype: "error", is_error: true, result: "brief yo'q" });
    return done({ summary: `@${P.handle} qisqa, savol bilan boshlanadigan reellar bilan yutyapti.`, formats: ["Qisqa reel (15–25 s)", "Ro'yxat karusel"], topics: ["Kundalik xatolar", "Oilaviy tartib"],
      structure: "Hook savol, 3 ta misol, oxirida chaqiriq.", take: ["Bizning auditoriya uchun 3 xato formati", "Ertalabki tartib seriyasi", "Savol-javob reeli"], working: [], recs: [], notes: "" }, 400);
  }
  if (env.agent === "rival-report") {
    const h = (P.handles ?? [])[0] ?? "";
    return done({ summary: `Kuzatuv akkauntlarida eng ko'p ko'rilgan videolar — qisqa, savol bilan boshlanadigan reellar.${P.own_results ? " Bizning natijalar bilan solishtirildi." : ""}`,
      working: [
        { title: "Savol bilan boshlash", text: "Eng kuchli videolar birinchi soniyada savol beradi.", accounts: [h] },
        { title: "Ro'yxat formati", text: "«3 ta xato» kabi sanab berish ko'p saqlanadi.", accounts: [h, "begona_akkaunt"] },
        { title: "Kundalik hayot", text: "Oddiy uy sahnalari ishonch beradi.", accounts: [] },
        { title: "Qisqa davomiylik", text: "15–25 soniyali reellar oldinda.", accounts: [] },
      ],
      topics: ["Kundalik xatolar", "Oilaviy tartib", "Tejamkorlik", "Bolalar bilan vaqt"], formats: ["Qisqa reel", "Ro'yxat karusel", "Savol-javob", "Oldin/keyin"],
      structure: "", take: [],
      recs: [{ title: "Haftada 2 ta «3 xato» reeli", text: "Ro'yxat formati saqlashni oshiradi." }, { title: "Hookni savol bilan boshlang", text: "Birinchi soniyada savol bering." },
        { title: "Uy sahnalarini ko'paytiring", text: "Oddiy hayot ishonch beradi." }, { title: "25 soniyadan oshirmang", text: "Qisqa reellar ko'proq ko'riladi." }], notes: "" }, 500);
  }
  return ev({ type: "result", subtype: "error", is_error: true, result: "stub: noma'lum rival agent" });
}
