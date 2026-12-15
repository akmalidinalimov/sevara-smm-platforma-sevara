// Soxta claude (sinov) — v2.7-port P1: cf-scripter (hook + ssenariy), cf-dnk (DNK qoralamasi), cf-ideagen mode "sources".
const W = ["bugun", "oddiy", "misol", "bilan", "ko'rsataman", "nima", "uchun", "bu", "ishlaydi", "va", "siz", "ham", "ertadan", "boshlashingiz", "mumkin"];
const words = (n, seed) => Array.from({ length: n }, (_, k) => W[(k + seed) % W.length]).join(" ");
const HOOKS = (t) => [
  { key: "A", type: "provokatsiya", text: `${t}: hamma noto'g'ri o'ylaydi` },
  { key: "B", type: "shok raqam", text: `${t} — 3 daqiqada 70% farq` },
  { key: "C", type: "siz muammosi", text: `Siz ham ${t.toLowerCase()} bilan qiynalasizmi?` },
  { key: "D", type: "savol", text: `${t} nega ishlamaydi?` },
  { key: "E", type: "kinoya", text: `${t}? Albatta, ertadan boshlaymiz` },
];
const A = ["Manba", "Yangi", "Haftalik", "Qishki", "Oilaviy", "Kechki", "Ertalabki", "Bayramona", "Sodda", "Aqlli", "Tezkor", "Halol"];
const B = ["odat", "reja", "sir", "xato", "savol", "qoida", "dars", "tajriba", "hikoya", "natija", "vaqt", "chegara"];
const SEAS = ["qish", "yangi_yil", "", "", "qish", ""];
const LEN = ["short", "medium", "short", "medium", "long", "short", "medium"];
const FMT = ["reels", "reels", "carousel", "reels", "reels", "post", "reels"];

export default function stub(env, ev) {
  const P = env.params ?? {};
  const done = (out, ms = 400) => { ev({ type: "system", session_id: "stub" }); setTimeout(() => ev({ type: "result", subtype: "success", session_id: "stub", duration_ms: ms, structured_output: out }), ms); };
  if (env.agent === "cf-scripter") {
    const t = P.idea?.topic ?? "Mavzu";
    const [lo, hi] = P.length?.words ?? [60, 80];
    const total = Math.round((lo + hi) / 2);
    const v = (P.previous_angles?.length ?? 0) + 1;
    const note = P.note ? ` (${P.note})` : "";
    const parts = [Math.round(total * 0.2), Math.round(total * 0.5), total - Math.round(total * 0.2) - Math.round(total * 0.5)];
    const blocks = [
      { t: "0–3 s", name: "Hook", voice: `${P.hook || t}. ${words(parts[0] - 3, v)}`, screen: "yaqin kadr, katta matn" },
      { t: "3–30 s", name: "Asosiy qism", voice: words(parts[1], v + 3) + note, screen: "misol ko'rsatiladi" },
      { t: "30–40 s", name: "Chaqiriq", voice: words(parts[2], v + 7), screen: "CTA yozuvi" },
    ];
    return done({ hooks: P.want_hooks ? HOOKS(t) : [], hook_recommended: P.want_hooks ? "C — eng yaqin" : "", script: { approach: P.mode === "improve" ? "Mukammallashtirilgan" : `Variant ${v}`, angle: `${t}: ${v}-burchak${note}`, blocks, facts: ["Fakt: sinov ma'lumoti"] }, notes: "", confidence: "medium" }, 500);
  }
  if (env.agent === "cf-dnk") {
    const pass = P.passport || "(savolnoma bo'sh)";
    const dnk = `# ${P.brand_name} — brend DNK\n\n## Kim\n${pass}\n\n## Ovoz\nSodda, samimiy, o'zbek lotin. Har video bitta aniq fikr bilan tugaydi.\n\n## Taqiqlar\n- Daromad va'dasi berilmaydi\n- Tekshirilmagan faktlar ishlatilmaydi\n\n## Chaqiriq\nDirect'ga yozishga chaqirish (taklif).\n\n## Vizual\nYorug' fon, yashil urg'u, katta subtitr (taklif).\n\n## Qoidalar\n- Hook 3 soniyada\n- Har 7 videodan 3 qisqa, 3 o'rta, 1 uzun\n- Hikoya oddiy hayotdan misol bilan\n`;
    return done({ dnk, notes: "sinov qoralamasi", confidence: "medium" }, 500);
  }
  if (env.agent === "cf-ideagen" && P.mode === "sources") {
    const base = (P.existing?.length ?? 0) + (env.feedback ? 13 : 0);
    const rub = (P.rubrics ?? []).map((r) => r.key);
    const tag = { mine: "meniki", rival: "raqobatchi", mix: "aralash" }[P.source?.mode] ?? "aralash";
    const ideas = Array.from({ length: P.n ?? 10 }, (_, k) => {
      const i = base + k;
      const t = `${A[i % A.length]} ${B[Math.floor(i / A.length + k) % B.length]} ${tag} ${i + 1}`;
      const fmt = FMT[k % FMT.length];
      return { topic: t, series: null, rubric: rub.length ? rub[k % rub.length] : "", format: fmt, length: fmt === "reels" ? LEN[k % LEN.length] : null, funnel: ["attention", "trust"][k % 2], cta_type: ["save", "share", "follow"][k % 3], audience: "onalar", about: `${t}: oddiy hayotdan misol va bitta aniq fakt.`, why: "auditoriyaga yaqin", signal: P.source?.mode === "rival" ? "raqobatchi: 80K ko'rish" : "", plan: [{ t: "0–3 s", text: "hook" }, { t: "3–30 s", text: "asosiy" }], hooks: HOOKS(t), hook_recommended: "B — raqam", season: SEAS[k % SEAS.length] };
    });
    return done({ ideas, notes: P.source?.note ? `izoh hisobga olindi: ${P.source.note}` : "", confidence: "medium" }, 500);
  }
  ev({ type: "result", subtype: "error", is_error: true, result: `stub yo'q: ${env.agent}` });
}
