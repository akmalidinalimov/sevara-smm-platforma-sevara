#!/usr/bin/env node
// Sinov uchun soxta claude: brand-analyst kabi knowledge.md yozadi va stream-json natija beradi
import fs from "node:fs"; import path from "node:path";
// STUB_PING: doctor/Sozlamalar "Tekshirish"
if (process.argv.includes("--version")) { console.log("2.0.0 (stub)"); process.exit(0); }
if (process.argv.some((a) => /Reply with exactly: pong/.test(a))) { console.log(JSON.stringify({ type: "result", is_error: false, result: "pong" })); process.exit(0); }
let inp = ""; process.stdin.on("data", (d) => (inp += d)); process.stdin.on("end", () => {
  const env = JSON.parse(inp);
  // v2.7-port P6: trener darsi zanjir bo'g'iniga yetdimi — sinov uchun ish papkasiga yoziladi
  if (Array.isArray(env.params?.trainer_rules)) { try { fs.writeFileSync("p6-trainer-rules.json", JSON.stringify(env.params.trainer_rules)); } catch {} }
  const ev0 = (o) => process.stdout.write(JSON.stringify(o) + "\n");
  // v2.7-port P2: kf-* agentlar (hook baho, caption, sifat darvozasi, haftaning eng zo'r reeli) — tests/stubs/kontent.mjs
  if (/^kf-/.test(String(env.agent))) {
    import(new URL("./stubs/kontent.mjs", import.meta.url).href).then((m) => m.default(env, ev0)).catch((e) => ev0({ type: "result", subtype: "error", is_error: true, result: "stub: " + e.message }));
    return;
  }
  // v2.7-port P3: montaj-director, uslub-organuvchi — tests/stubs/montaj.mjs
  if (env.agent === "montaj-director" || env.agent === "uslub-organuvchi") {
    import(new URL("./stubs/montaj.mjs", import.meta.url).href).then((m) => m.default(env, ev0)).catch((e) => ev0({ type: "result", subtype: "error", is_error: true, result: "stub: " + e.message }));
    return;
  }
  // v2.7-port P7: us-deck, us-post, us-style (Umumiy studiya) — tests/stubs/umumiy.mjs
  if (/^us-/.test(String(env.agent))) {
    import(new URL("./stubs/umumiy.mjs", import.meta.url).href).then((m) => m.default(env, ev0)).catch((e) => ev0({ type: "result", subtype: "error", is_error: true, result: "stub: " + e.message }));
    return;
  }
  // v2.7-port P5: rival-scan, rival-report (kuzatuv akkauntlari) — tests/stubs/kuzatuv.mjs
  if (/^rival-/.test(String(env.agent))) {
    import(new URL("./stubs/kuzatuv.mjs", import.meta.url).href).then((m) => m.default(env, ev0)).catch((e) => ev0({ type: "result", subtype: "error", is_error: true, result: "stub: " + e.message }));
    return;
  }
  // Kontent zavodi (v2.4): cf-* agentlar — tests/stubs/<modul>.mjs (har modul o'z faylida)
  if (String(env.agent).startsWith("cf-")) {
    // v2.7-port P6: jamoa treneri (cf-trainer mode team) va yordamchi OCH/SOZ sinovi ("p6:" xabarlar) — tests/stubs/jamoa.mjs
    if ((env.agent === "cf-trainer" && env.params?.mode === "team") || (env.agent === "cf-assistant" && /p6:/i.test(String(env.params?.message ?? "")))) {
      import(new URL("./stubs/jamoa.mjs", import.meta.url).href).then((m) => m.default(env, ev0)).catch((e) => ev0({ type: "result", subtype: "error", is_error: true, result: "stub: " + e.message }));
      return;
    }
    // v2.7-port P1: cf-scripter, cf-dnk, cf-ideagen (mode "sources") — tests/stubs/goyalar.mjs
    if (env.agent === "cf-scripter" || env.agent === "cf-dnk" || (env.agent === "cf-ideagen" && env.params?.mode === "sources")) {
      import(new URL("./stubs/goyalar.mjs", import.meta.url).href).then((m) => m.default(env, ev0)).catch((e) => ev0({ type: "result", subtype: "error", is_error: true, result: "stub: " + e.message }));
      return;
    }
    const mod = { "cf-analyst": "bank", "cf-ideagen": "bank", "cf-critic": "ishlab", "cf-trainer": "learn", "cf-assistant": "yordamchi" }[env.agent];
    import(new URL(`./stubs/${mod}.mjs`, import.meta.url).href).then((m) => m.default(env, ev0)).catch((e) => ev0({ type: "result", subtype: "error", is_error: true, result: "stub: " + e.message }));
    return;
  }
  if (env.agent === "results-analyst") {
    const ms = env.params.metrics; const best = ms.slice().sort((a, b) => ((b.likes + b.comments + b.saves + b.shares) / (b.reach || 1)) - ((a.likes + a.comments + a.saves + a.shares) / (a.reach || 1)))[0];
    const out = path.join("output", env.run_id); fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, "report.md"), "# Hisobot\n");
    ev0({ type: "system", session_id: "stub" });
    setTimeout(() => ev0({ type: "result", subtype: "success", session_id: "stub", duration_ms: 400, structured_output: {
      month: env.month, totals: { items: ms.length, reach: ms.reduce((a, m) => a + (m.reach || 0), 0), engagement_rate: null, saves: null, shares: null, leads: null, follower_growth: null },
      by_format: [], by_pillar: [], top_items: best ? [{ item_id: best.item_id, title: best.title, why: "saqlashlar yuqori" }] : [], bottom_items: [], kpi_attainment: [],
      insights: [{ observation: "Karusellar saqlanishi yuqori", evidence: "ER 5.2%", action: "ta'limiy karuselni ko'paytirish" }],
      recommendations: ["Ta'limiy karusellarni haftasiga 2 taga oshirish", "Reels boshida 2 soniyalik kuchli hook", "Har postda Direct'ga aniq chaqiruv", "To'rtinchi tavsiya"],
      report_path: `output/${env.run_id}/report.md`, data_gaps: [], notes: `Dekabrda ${ms.length} ta kontent joylandi. Eng yaxshi natijani "${best?.title}" berdi — auditoriya foydali, saqlab qo'yiladigan kontentni yoqtiradi. Keyingi oy shu yo'nalishni kuchaytiramiz.`, confidence: "medium" } }), 600);
    return;
  }
  if (env.agent === "strategist") {
    const p = env.params.package; const topics = []; let n = 1;
    const rk = (env.params.rubrics ?? []).flatMap((r) => Array(Math.max(1, Math.round(r.share / 5))).fill(r.key));
    const add = (format, k) => { for (let i = 0; i < k; i++) topics.push({ n: n++, week: (i % 4) + 1, format, pillar: ["Ta'lim", "Mahsulot", "Isbot", "Sahna ortida"][i % 4], title: `${format} mavzu ${i + 1} — ${env.month}`, hook_direction: `Hook ${i + 1}`, purpose: ["awareness", "engagement", "conversion"][i % 3], rubric: rk.length ? rk[(n - 2) % rk.length] : null }); };
    add("carousel", Math.ceil(p.posts / 2)); add("post", Math.floor(p.posts / 2)); add("reels", p.reels); add("stories", p.stories);
    ev0({ type: "system", session_id: "stub" });
    ev0({ type: "assistant", message: { content: [{ type: "tool_use", name: "Read", input: { file_path: "brands/x/knowledge.md" } }] } });
    setTimeout(() => ev0({ type: "result", subtype: "success", session_id: "stub", duration_ms: 500, structured_output: { month: env.month, goal: "Direct murojaatlarini 30% oshirish", kpis: [{ name: "Direct murojaatlar", target: "+30%", why: "asosiy sotuv kanali" }], audience_focus: "25–40 yoshli ayollar", pillars: [{ name: "Ta'lim", share_pct: 40, purpose: "ishonch" }, { name: "Mahsulot", share_pct: 30, purpose: "sotuv" }], key_dates: [{ date: env.month + "-08", name: "Konstitutsiya kuni", idea: "tabrik" }], campaigns: [], topics, notes: "", confidence: "medium" } }), 1200);
    return;
  }
  // Video montaj (F53–F55): uslub kartasi, montaj rejasi, matn, QA
  const done = (out, ms = 500) => { ev0({ type: "system", session_id: "stub" }); setTimeout(() => ev0({ type: "result", subtype: "success", session_id: "stub", duration_ms: ms, structured_output: out }), ms); };
  if (env.agent === "style-analyst") {
    for (const f of env.params.frames) if (!fs.existsSync(f)) { ev0({ type: "result", subtype: "error", is_error: true, result: "kadr yo'q: " + f }); return; }
    ev0({ type: "assistant", message: { content: [{ type: "tool_use", name: "Read", input: { file_path: env.params.frames[0] } }] } });
    return done({ name: env.params.name, summary: `Tez, energiyali uslub: ${env.params.stats.cuts_per_10s} kesim / 10 s, katta qalin subtitr, kalit so'z sariq.`, pace: { avg_shot_s: env.params.stats.avg_shot_s, cuts_per_10s: env.params.stats.cuts_per_10s, rhythm: "tez" },
      caption: { font: "Montserrat Black", size: 84, color: "#FFFFFF", highlight: "#FFD400", outline_color: "#000000", outline: 6, box: false, position: "lower_third", uppercase: true, animation: "karaoke", max_words: 3, notes: "har so'z yonadi" },
      zoom: { every_s: 3, scale: 1.15, style: "keskin punch-in" }, grade: { preset: "warm-contrast", brightness: 0.02, contrast: 1.12, saturation: 1.15, warmth: 0.08 },
      overlays: { titles: true, numbers: true, style: "qora fon ustida oq" }, transitions: "to'g'ridan-to'g'ri kesim", hook_pattern: "savol + natija", broll: "kam", music_mood: "energetik", energy: "high",
      do: ["har 3 soniyada zoom", "subtitr 3 so'z, kalit so'z sariq"], dont: ["namunaning matni, odami, logotipi ishlatilmaydi"], confidence: "medium" }, 700);
  }
  if (env.agent === "montage-editor" || env.agent === "expert-editor") {
    const tr = env.params.transcript ?? { segments: [] }; const D = env.params.source.duration_s;
    const segs = tr.segments.length ? tr.segments.map((x) => ({ start: Math.max(0, x.start - 0.1), end: Math.min(D, x.end + 0.15), reason: "asosiy fikr" })) : [{ start: 0, end: D, reason: "to'liq" }];
    const fix = (t) => t.replace(/\beee\s*/g, "").replace(/\bxullas\s*/g, "");
    const caps = tr.segments.map((x) => ({ start: x.start, end: x.end, text: fix(x.text), emphasis: [fix(x.text).split(" ").slice(-1)[0]] }));
    const card = env.params.style_card;
    const rev = env.chat?.message ? ` (tuzatish: ${env.chat.message})` : "";
    return done({ title: env.item.title, summary: `${segs.length} bo'lak saqlandi, pauzalar va "eee", "xullas" kesildi${rev}.`, hook_text: "Sotuvni 2 barobar oshiring", cta_text: "Direct'ga «SIR» deb yozing",
      segments: segs, captions: caps, zooms: segs.slice(0, 2).map((x) => ({ start: x.start + 0.5, end: Math.min(x.end, x.start + 1.8), scale: card?.zoom?.scale ?? 1.12 })),
      overlays: [{ start: segs[segs.length - 1].start + 0.3, end: segs[segs.length - 1].start + 1.8, text: "2x", position: "center", style: "number" }],
      grade: card?.grade ?? { preset: "natural", brightness: 0, contrast: 1.05, saturation: 1.05, warmth: 0.03 },
      caption_style: card ? { font: card.caption.font, size: card.caption.size, color: card.caption.color, highlight: card.caption.highlight, outline_color: card.caption.outline_color, outline: card.caption.outline, box: card.caption.box, position: card.caption.position, uppercase: card.caption.uppercase, animation: card.caption.animation, max_words: card.caption.max_words }
        : { font: "Inter Black", size: 80, color: "#FFFFFF", highlight: "#1DBD10", outline_color: "#000000", outline: 5, box: false, position: "lower_third", uppercase: false, animation: "pop", max_words: 3 },
      music: { mood: card?.music_mood ?? "yengil", volume: 0.15 }, notes: env.agent === "expert-editor" ? "expert-reel skill qoidalari qo'llandi" : "", confidence: "medium",
      ...(env.agent === "expert-editor" ? { placement: /reklama|\bad\b/i.test(env.item.idea ?? "") ? "ad" : "organic", transition: "scale",
        grade: { preset: "natural", brightness: 0, contrast: 1.04, saturation: 1.05, warmth: 0.04, grain: true },
        caption_style: { font: "Montserrat ExtraBold", size: 70, color: "#FFFFFF", highlight: "#1DBD10", outline_color: "#000000", outline: 5, box: false, position: "lower_third", uppercase: true, animation: "pop", max_words: 2, dim_others: true } } : {}) }, 800);
  }
  if (env.agent === "profile-auditor") {
    const full = env.params.mode === "full";
    for (const f of env.params.screenshots ?? []) if (!fs.existsSync(f)) { ev0({ type: "result", subtype: "error", is_error: true, result: "skrinshot yo'q: " + f }); return; }
    const sc = (n, why) => ({ score: n, why });
    return done({ mode: env.params.mode, positioning: "14 yil uyda bo'lgan 4 farzandli ona — 2 yilda ayollarni moliyaviy mustaqillikka yetaklayotgan lider.",
      story: { past: "14 yil faqat oila va farzandlar", turn: "SMM, mobilografiya, Green Leaf", now: "Jamoa lideri, ayollarga yo'l ko'rsatadi" },
      mission: "Ayollarga oila bilan birga o'sish mumkinligini o'z misolida ko'rsatish.",
      scores: full ? { bio: sc(4, "Bio'da kimligi aniq emas"), avatar: sc(6, "Yuz ko'rinadi, fon chalkash"), highlights: sc(3, "Nomlar tartibsiz"), pinned: sc(2, "Pin post yo'q"), grid: sc(5, "Uslub bir xil emas"), funnel: sc(3, "CTA yo'q") } : null,
      bio_variants: [{ text: "4 farzand onasi · Green Leaf lideri 🌿\nAyollarga o'z imkoniyatini kashf etishda yordam beraman 👇", cta: "pin post" }, { text: "Ona. Lider. O'rganuvchi.\nOila + rivojlanish + biznes = mumkin ✨\nDirect'ga \"YO'L\" deb yozing", cta: "Direct" }, { text: "14 yil uyda → 2 yilda yangi hayot\nSMM · AI · Green Leaf jamoasi 🌿", cta: "highlights" }],
      highlights: ["Yo'lim", "Jamoa", "Green Leaf", "AI", "Savollar"].map((n) => ({ name: n, content: n + " haqida", cover: "krem fon, ingichka ikonka" })),
      starter_posts: Array.from({ length: 9 }, (_, i) => ({ rubric: ["story", "results", "learn", "life", "offer", "story", "results", "learn", "life"][i], format: ["carousel", "reels", "post"][i % 3], hook: `Boshlang'ich post ${i + 1}: aniq hook`, why: "ishonch uchun", pin: i < 3 })),
      rubrics: [{ key: "story", name: "Hikoya va motivatsiya", share: 30, offer: false, desc: "yo'l" }, { key: "results", name: "Green Leaf natijalari", share: 25, offer: false, desc: "faktlar" }, { key: "learn", name: "AI va SMM o'rganish", share: 15, offer: false, desc: "o'rganish" }, { key: "life", name: "Ona va lider kundaligi", share: 15, offer: false, desc: "kundalik" }, { key: "offer", name: "Mahsulot va taklif", share: 15, offer: true, desc: "taklif" }],
      risks: [{ problem: "4 loyiha bir vaqtda", why: "Kuch bo'linadi", fix: "Lenta faqat 2 yo'nalishda" }], notes: full ? "" : "Skrinshot kelgach to'liq audit.", confidence: "medium" }, 700);
  }
  if (env.agent === "ad-strategist") {
    const b = env.params.budget; const prod = env.params.products[0]?.name ?? "Mahsulot";
    const copy = (k) => [{ primary: `Tarkibini o'qib tanlaganim — oilam uchun ${k}. Direct'ga yozing.`, headline: "Tarkibi ochiq", cta: "Send message" }, { primary: `Oilangiz uchun yumshoqroq tanlov ${k}. Narxini Direct'da so'rang.`, headline: "Tabiiy tanlov", cta: "Send message" }];
    return done({ goal: env.params.goal, summary: `${env.params.month}: ${prod} uchun Direct'ga yozish strategiyasi.`,
      audiences: [{ key: "a1", name: "Yosh onalar", age: "25–40", gender: "female", geo: "Toshkent sh.", interests: "Onalik, tabiiy kosmetika", why: "asosiy xaridor" }, { key: "a2", name: "Uy bekalari", age: "30–50", gender: "female", geo: "Toshkent, Samarqand", interests: "Uy-ro'zg'or", why: "tejamkor" }],
      creatives: [1, 2, 3].map((n) => ({ n, format: ["reels", "carousel", "stories"][n - 1], hook: `Kreativ ${n}: ${prod} tanlashda 1 narsaga qarayman`, visual: "real mahsulot rasmi, tabiiy yorug'lik", product: prod, audience: n === 2 ? "a2" : "a1", copies: copy(n) })),
      budget_plan: b == null ? null : { monthly: b, currency: env.params.currency, daily: Math.floor(b / 30), week1_test: "auditoriyalarga teng", from_week2: "eng yaxshisiga 70%" },
      kpis: [{ name: "CTR", target: "≥ 1%" }, { name: "Direct xabar narxi", target: "1-hafta o'lchanadi" }, { name: "Sotuv", target: "qo'lda belgilanadi" }],
      stop_rule: "3 kunda CTR < 0,5% → kreativ almashtiriladi",
      policy_check: [{ rule: "Daromad va'dasi yo'q", ok: true, note: "" }, { rule: "Tibbiy da'vo yo'q", ok: true, note: "" }, { rule: "Biznes imkoniyati reklamasi yo'q", ok: true, note: "" }],
      risks: [{ problem: "Budjet noma'lum", why: "Natijani o'lchab bo'lmaydi", fix: "Kamida 1 hafta sinov budjeti" }], notes: "", confidence: "medium" }, 600);
  }
  if (env.agent === "partner-kit") {
    const bad = /DAROMAD_SINOV/.test(env.params.note ?? "") && !env.feedback;
    return done({ first_reply: `Salom! Qiziqqaningiz uchun rahmat 🌿 ${env.params.leader} jamoasida avval o'rganamiz. Hozir nima bilan bandsiz? 15 daqiqalik qo'ng'iroq qilaylikmi?`,
      objections: ["time", "money", "mlm", "family", "confidence"].map((k) => ({ key: k, client_says: { time: "Vaqtim yo'q, bolalar bilan", money: "Pulim yo'q", mlm: "Bu piramida emasmi?", family: "Turmush o'rtog'im qarshi", confidence: "Men uddalay olmayman" }[k], answer: `${k}: tushunaman, men ham shunday o'ylaganman. Kichik qadamdan boshlaymiz — kuniga 30 daqiqa.` })),
      followups: [1, 3, 7].map((d) => ({ day: d, text: `${d}-kun: salom, savollaringiz bormi? Bosim yo'q 🌿` })),
      presentation: { title: "Mening jamoam: o'rganish va o'sish", slides: Array.from({ length: 8 }, (_, i) => ({ title: `Slayd ${i + 1}`, points: ["asosiy fikr", bad ? "oyiga 5 mln so'm topasiz" : "fakt"] })) },
      offer_posts: [1, 2, 3].map((i) => ({ format: ["carousel", "reels", "post"][i - 1], hook: `Jamoamga qo'shilgan ayolning ${i}-haftasi`, angle: "ishonch: real jarayon", rubric: env.params.offer_rubric })),
      risks: [{ problem: "Taklif ko'payib ketishi", why: "Profil sotuv sahifasiga aylanadi", fix: "Haftasiga 1 ta taklif posti" }], notes: "", confidence: "medium" }, 500);
  }
  if (env.agent === "academy-writer") {
    const body = `## ${env.params.title}\n\nNega bu muhim: yangi boshlagan ayol uchun birinchi qadam eng qiyini. Men ham 14 yil uyda bo'lib, keyin o'rganishni boshlaganman.\n\n1. Bugun 20 daqiqa ajrating — telefoningizda eslatma qo'ying.\n2. Mahsulotlardan bittasini o'zingiz ishlatib ko'ring va his-tuyg'ularingizni yozing.\n3. Stories'da kuningizdan bitta real lahzani ulashing.\n4. Jamoa chatida savolingizni yozing — bu yerda hech kim kulmaydi.\n\n**Bugungi vazifa:** ${env.params.day}-kun vazifasini bajarib, chatga skrinshot yuboring.\n\nSiz uddalaysiz — men yoningizdaman. 🌿`;
    return done({ title: env.params.title, body_md: body, task: `${env.params.day}-kun vazifasini bajaring`, check_questions: ["Bugun nimani o'rgandingiz?", "Qaysi qadam qiyin bo'ldi?", "Ertaga nimani sinab ko'rasiz?"], minutes: 15, notes: "", confidence: "medium" }, 400);
  }
  if (env.agent === "carousel-designer" || env.agent === "stories-designer") {
    const st = env.agent === "stories-designer", key = st ? "frames" : "slides", pre = st ? "frame" : "slide";
    const n = st ? 3 : (env.params.slides ?? 5);
    const od = path.join("output", String(env.run_id)); fs.mkdirSync(od, { recursive: true });
    const list = Array.from({ length: n }, (_, i) => {
      const f = path.join(od, `${pre}-${i + 1}.html`);
      fs.writeFileSync(f, `<!doctype html><html><body style="margin:0;width:100vw;height:100vh;background:#1F2A44;color:#fff;font:700 64px sans-serif;display:grid;place-items:center">${i + 1}. ${env.item.hook ?? env.item.title}</body></html>`);
      return { n: i + 1, role: i === 0 ? "hook" : i === n - 1 ? "cta" : "value", headline: `${i + 1}`, body: "matn", image_prompt_en: null, html_path: f };
    });
    return done({ title: env.item.title, ...(st ? { goal: "awareness" } : {}), size: st ? "1080x1920" : "1080x1350", [key]: list, design: { style: "stub", palette_used: ["#1F2A44"], fonts_used: ["Inter"] }, cta: "Direct", notes: "", confidence: "medium" }, 400);
  }
  if (env.agent === "copywriter") {
    return done({ instagram: { caption: `${env.item.script?.hook ?? env.item.title}\n\nQisqa foydali matn.`, hashtags: ["#reels", "#biznes"] }, telegram: { text: "Telegram matni" }, alt_first_lines: ["Muqobil 1"], cta: "Direct", notes: "", confidence: "medium" }, 400);
  }
  if (env.agent === "qa-reviewer") {
    const fr = env.params.target?.video?.frames_to_read ?? [];
    const missing = fr.filter((f) => !fs.existsSync(f));
    for (const f of fr.slice(0, 2)) ev0({ type: "assistant", message: { content: [{ type: "tool_use", name: "Read", input: { file_path: f } }] } });
    return done({ verdict: missing.length ? "fail" : "pass_with_notes", score: missing.length ? 40 : 88, issues: missing.length ? [{ severity: "critical", check: "frames", location: "video", quote: "", problem: "kadrlar yo'q", fix: "qayta render" }] : [{ severity: "minor", check: "caption", location: "0:03", quote: "", problem: "subtitr biroz kichik", fix: "o'lchamni 90 ga" }], strengths: [`${fr.length} kadr ko'rildi`], notes: "", confidence: "medium" }, 500);
  }
  const files = fs.readdirSync(path.join("brands", env.brand, "files"));
  const txt = files.map((f) => fs.readFileSync(path.join("brands", env.brand, "files", f), "utf8")).join("\n");
  const out = path.join("output", env.run_id); fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "knowledge.md"), `# ${env.brand} — bilim bazasi\nYangilangan: ${env.today} · Manbalar: ${files.length} ta fayl\n\n## 1. Qisqacha\n${txt.split("\n")[0]}\n\n## 2. Mahsulotlar\n${txt.includes("chizkeyk") ? "- fistashkali chizkeyk — taxminan 45 ming [bahor-intervyu.srt]" : "-"}\n\n## 3. Auditoriya\n-\n`);
  const ev = (o) => process.stdout.write(JSON.stringify(o) + "\n");
  ev({ type: "system", session_id: "stub" });
  ev({ type: "assistant", message: { content: [{ type: "tool_use", name: "Read", input: { file_path: "brands/x/files/a.txt" } }] } });
  ev({ type: "assistant", message: { content: [{ type: "tool_use", name: "Write", input: { file_path: "knowledge.md" } }] } });
  setTimeout(() => ev({ type: "result", subtype: "success", session_id: "stub", total_cost_usd: 0, duration_ms: 900,
    structured_output: { mode: env.params.mode, files_processed: files, knowledge_path: `output/${env.run_id}/knowledge.md`, facts_per_section: [], conflicts: [], gaps: [{ topic: "Narxlar", question: "Nonushta seti narxi hozir ham 65 000 so'mmi?" }], notes: "", confidence: "medium" } }), 1500);
});
