// v2.7-port P7: Umumiy studiya agentlari (us-deck, us-post, us-style) uchun soxta Claude javoblari
import fs from "node:fs";
export default function umumiyStub(env, ev0) {
  const done = (out, ms = 300) => { ev0({ type: "system", session_id: "stub" }); setTimeout(() => ev0({ type: "result", subtype: "success", session_id: "stub", duration_ms: ms, structured_output: out }), ms); };
  const fail = (m) => ev0({ type: "result", subtype: "error", is_error: true, result: "stub: " + m });
  const p = env.params ?? {};
  if (env.agent === "us-deck") {
    if (/xato-sinov/i.test(p.topic ?? "")) return fail("sinov xatosi");
    const n = Math.max(4, Number(p.count) || 6);
    const mid = [
      { layout: "section", num: "01", title: "Nega *hozir*", text: "Bozor o'zgarmoqda" },
      { layout: "bullets", kicker: "Reja", title: "Uch *qadam*", items: ["Tahlil: hozirgi holat", "Reja: aniq maqsad", "Natija: o'lchov"] },
      { layout: "two_col", title: "Oldin va *keyin*", left: { title: "Oldin", items: ["Qo'lda", "Sekin"] }, right: { title: "Keyin", items: ["Avto", "Tez"] } },
      { layout: "stats", title: "Raqamlar", stat_items: [{ value: "3x", label: "tezroq" }, { value: "40%", label: "kam vaqt" }] },
      { layout: "timeline", title: "Yo'l xaritasi", steps: [{ label: "1-hafta", text: "Tahlil" }, { label: "2-hafta", text: "Sinov" }, { label: "3-hafta", text: "Ishga tushirish" }] },
      { layout: "quote", title: "Sifat — odat", text: "Aristotel" },
    ];
    const slides = [{ layout: "cover", kicker: "Taqdimot", title: `${p.topic} — *asosiy* g'oya`, subtitle: p.audience ?? "", notes: "Salom" }];
    for (let i = 0; slides.length < n - 1; i++) slides.push(mid[i % mid.length]);
    slides.push({ layout: "closing", title: "Rahmat!", text: "Savollar", contact: "@studiya" });
    return done({ title: `${p.topic}`, slides, notes: "stub" });
  }
  if (env.agent === "us-post") {
    if (p.image && !fs.existsSync(p.image)) return fail("rasm yo'q: " + p.image);
    return done({ title: "Uch *sir* bugun", caption: `Bilasizmi?\n${String(p.text ?? "").slice(0, 60)}\nSiz nima deysiz?\nSaqlab qo'ying.`, hashtags: ["#smm", "biznes", "#ai studio", "#smm"], hooks: ["Hook 1", "Hook 2", "Hook 3", "Hook 4", "Hook 5"], cta: ["Saqlang", "Ulashing", "Izoh yozing"] });
  }
  if (env.agent === "us-style") {
    for (const f of p.frames ?? []) if (!fs.existsSync(f)) return fail("kadr yo'q: " + f);
    const m = p.metrics ?? {};
    const pal = (m.palette ?? []).slice(0, 3).map((x, i) => ({ hex: x.hex, role: ["fon", "matn", "aksent"][i] }));
    return done({ name: p.frames?.length ? "Yashil ritm" : "Havola uslubi", summary: p.frames?.length ? `${m.cuts_per_10s ?? 0} kesim / 10 s, yorqin palitra.` : "Faqat havola matni berildi — kadrlar ko'rilmadi.", palette: pal,
      typography: "Qalin condensed sarlavha", layout: "Matn pastki uchdan birida", motion: "Tez kesimlar", pacing: "1–2 s sahna", subtitles: "Katta harf, sariq urg'u", audio: "Energik musiqa", hook: "0–2 s katta raqam",
      do: ["Kalit so'z rangli", "Tez ritm"], dont: ["Uzun pauza"], params: { copy: { sub_preset: "bold", theme: "dark", music: "energetic", zoom: 0.1, accent: pal[2]?.hex ?? null }, inspired: { sub_preset: "bold", music: "energetic" } } });
  }
  fail("noma'lum agent " + env.agent);
}
