/**
 * v2.7-port P6 — Jamoa (agentlar zanjiri, trener, Nazoratchi, yordamchi): SOF mantiq (DB'siz, unit sinov: tests/unit-bq-p6.ts).
 * Manba (faqat mantiq): manba app/agentlog.py LINKS, main.py chain_links, agents/agents.json, app/models.py, app/trainer.py,
 * app/hr.py, app/assistant.py (_ui_items). Sevara agentlariga moslangan; Telegram, Flow, ElevenLabs, Zernio yo'q.
 */

// ───────────── Jamoa a'zolari (manba agents.json → Sevara agentlari) ─────────────
export type Member = {
  id: string; name: string; icon: string; agents: string[];
  desc: string; more: string; schedule: string;
};
/** Tartib = Zanjir kartasi tartibi (manba chain_links). `agents` — shu bo'g'inda ishlaydigan Sevara agentlari (AgentRun.agent). */
export const TEAM: Member[] = [
  { id: "trener", name: "Trener", icon: "idea", agents: ["cf-trainer"], schedule: "Yakshanba 08:00 (yoqilsa) + «Hozir o'qitish» tugmasi",
    desc: "Har hafta hamma agentni o'qitadi va prompt'larini yangilashni taklif qiladi.",
    more: "Yangi AI vositalar, Instagram algoritmi va ssenariy usullarini kuzatadi; har agentga aniq dars (QACHON + NIMA + QANDAY) yozadi — dars zanjirning hamma bo'g'iniga yetadi. Agent prompt'iga kichik izohli tahrir taklif qiladi: siz tasdiqlasangiz qo'llanadi, oldingi versiya arxivda, «Qaytarish» bilan qaytadi. Natija bo'yicha trener (Zavod → Trener) alohida ishlaydi." },
  { id: "uslubchi", name: "Uslub o'rganuvchi", icon: "image", agents: ["style-analyst"], schedule: "Namuna yuklanganda",
    desc: "Namunalardan uslub o'rganib, shablon qiladi.",
    more: "Video montajga namuna video bersangiz — ritm, o'tish, rang, shrift va subtitr uslubini o'lchab uslub kartasi qiladi. Keyingi montaj shu kartadan foydalanadi." },
  { id: "tahlilchi", name: "Tahlilchi", icon: "chart", agents: ["cf-analyst", "trend-scout", "competitor-analyst"], schedule: "Har kuni 07:00 (avtopilot yoqiq bo'lsa)",
    desc: "Bozorni kuzatadi: nima trendda, raqobatchilar nima qilyapti.",
    more: "Har kuni ertalab trend, issiq mavzular, mavsum va o'z natijalaringizni ko'rib chiqadi. Xulosasini g'oya beruvchi va ssenaristga uzatadi — g'oyalar taxmin emas, dalilga tayanadi." },
  { id: "goya", name: "G'oya beruvchi", icon: "spark", agents: ["cf-ideagen", "idea-refiner"], schedule: "Bank maqsaddan kam bo'lsa avtomatik",
    desc: "Bankni yangi g'oyalar bilan to'ldirib turadi.",
    more: "Tahlilchi xulosasi va didingiz (★ qo'yganlaringiz, o'chirganlaringiz va sababi) asosida bankda doim yetarli g'oya ushlaydi. Har g'oyada tavsif, «nega ishlaydi», 5 hook va tavsiya davomiylik bo'ladi." },
  { id: "ssenarist", name: "Ssenarist", icon: "text", agents: ["cf-scripter", "reels-writer", "copywriter", "kf-captions"], schedule: "Siz g'oya tanlaganda",
    desc: "Siz tugma bosganda hook va ssenariy yozadi.",
    more: "G'oyada «Hook va ssenariy yozish» bosilganda tanlangan davomiylikka mos ssenariy yozadi; «Mukammallashtirish» izohingizga ko'ra yaxshilaydi. Caption'ning 3 variantini ham shu bo'g'in yozadi." },
  { id: "tanqidchi", name: "Tanqidchi", icon: "check", agents: ["cf-critic", "qa-reviewer", "kf-gate", "kf-hooks"], schedule: "Har ssenariyda (avto), renderdan oldin (darvoza), tayyor kontentda",
    desc: "Sizga yetguncha sifatni tekshiradi.",
    more: "Har ssenariy va kontentni tekshiradi: hook kuchi, fakt, sodda til, CTA, brend taqiqlari, xavfsiz zona. O'tmasa ssenaristga 2 martagacha qaytaradi; sifat darvozasi 3 soniya testi va faktni tekshiradi." },
  { id: "sevara", name: "Sizning tasdig'ingiz", icon: "user", agents: [], schedule: "Siz bosganingizda",
    desc: "Hook, ssenariy va tayyor kontentni siz tasdiqlaysiz.",
    more: "Zanjir sizning tasdig'ingizsiz oldinga yurmaydi: hook tanlash, ssenariy tasdig'i va tayyor kontent tasdig'i faqat platformada." },
  { id: "prodyuser", name: "Video prodyuser", icon: "play", agents: ["motion-designer", "montage-editor", "expert-editor"], schedule: "Ssenariy tasdiqlanganda",
    desc: "Tasdiqlangan ssenariydan video yasaydi.",
    more: "Motion video, namuna uslubidagi montaj va ekspert video rejasini tuzadi; har video oldingisidan boshqa uslubda chiqadi. Tayyor video tanqidchidan o'tadi." },
  { id: "karusel", name: "Karusel (prodyuser)", icon: "copy", agents: ["carousel-designer", "stories-designer"], schedule: "Karusel yoki stories tasdiqlanganda",
    desc: "Karusel va stories slaydlarini yasaydi.",
    more: "Brend-kit bo'yicha 4:5 karusel va 9:16 stories slaydlari; har karusel o'z kompozitsiyasida. Tanqidchidan o'tadi." },
  { id: "joylash", name: "Joylash", icon: "upload", agents: [], schedule: "Rejadagi kun va vaqt",
    desc: "Reja bo'yicha joylanadi — «joylandi»ni siz belgilaysiz.",
    more: "Avto joylash hozir ulanmagan: kontent rejadagi vaqtda qo'lda joylanadi va platformada «joylandi» deb belgilanadi." },
  { id: "profil", name: "Profil nazoratchi", icon: "gauge", agents: ["results-analyst", "profile-auditor", "kf-best"], schedule: "Natija kiritilganda + oy oxirida",
    desc: "Profil natijalarini kuzatadi va tahlilchiga qaytaradi.",
    more: "Siz kiritgan ko'rish, saqlash, ulashish natijalaridan qaysi mavzu, hook va uzunlik ishlaganini hisoblaydi. Xulosa tahlilchi va g'oya beruvchiga qaytadi — halqa yopiladi." },
  { id: "nazoratchi", name: "Nazoratchi", icon: "sliders", agents: [], schedule: "Har 10 daqiqada (server yoqiq bo'lsa) + «Tekshirish» tugmasi",
    desc: "Tizim to'xtab qolmasligini nazorat qiladi.",
    more: "Qotib qolgan, kechikkan va ketma-ket xato berayotgan agentlarni topadi, rejadagi vaqti o'tgan kontentni ko'rsatadi. O'zi hech narsani o'zgartirmaydi — tavsiya beradi, qayta ishga tushirish yoki kuchliroq model faqat siz bosganda. Token sarflamaydi." },
  { id: "yordamchi", name: "Yordamchi", icon: "chat", agents: ["cf-assistant"], schedule: "Doim, savol yozganingizda",
    desc: "Savollaringizga javob beradi, kerakli oynani ochadi.",
    more: "Matn yoki ovoz bilan yozsangiz javob beradi, butun platformani biladi: kerakli sahifani ochib beradi, sozlamani o'zgartirishni taklif qiladi. Har amal siz «Bajarish» bosgandan keyin." },
  { id: "strateg", name: "Strateg", icon: "cal", agents: ["strategist", "brand-analyst", "cf-dnk", "product-curator", "smm-manager", "ad-strategist", "partner-kit", "academy-writer"], schedule: "Oy boshida va brend o'zgarganda",
    desc: "Oylik reja, brend bilimi va DNK.",
    more: "Oylik SMM rejani tuzadi, brend fayllaridan bilim bazasini yig'adi va savolnomadan brend DNK qoralamasini yozadi." },
];
export const MEMBER = new Map(TEAM.map((m) => [m.id, m]));
const BY_AGENT = new Map(TEAM.flatMap((m) => m.agents.map((a) => [a, m.id] as const)));
/** AgentRun.agent → jamoa a'zosi (noma'lum yangi agent, masalan P3/P5 — "boshqa") */
export const memberOf = (agent: string): string => BY_AGENT.get(agent) ?? (agent === "nazoratchi" ? "nazoratchi" : "boshqa");
/** Trener o'qitadigan agentlar ro'yxati (dars shu agentlarga CfRule orqali yetadi) */
export const TRAINABLE = TEAM.flatMap((m) => m.agents);

// ───────────── Model darajasi (manba models.py: Opus / Sonnet / Haiku) ─────────────
export type Tier = "opus" | "sonnet" | "haiku";
export function tierOf(model: string | null | undefined): Tier | null {
  const m = String(model ?? "").toLowerCase();
  return m.includes("opus") ? "opus" : m.includes("sonnet") ? "sonnet" : m.includes("haiku") ? "haiku" : null;
}
export const TIER_UZ: Record<Tier, string> = { opus: "Opus — eng kuchli", sonnet: "Sonnet — tez", haiku: "Haiku — eng tejamkor" };

// ───────────── Vaqt matni ─────────────
export function hh(hours: number | null | undefined): string {
  if (hours == null || !Number.isFinite(hours)) return "hali yo'q";
  return hours < 1 ? "hozirgina" : hours < 48 ? `${Math.floor(hours)} soat oldin` : `${Math.floor(hours / 24)} kun oldin`;
}
export const ageH = (t: number | null | undefined, now: number) => (t == null ? null : Math.max(0, (now - t) / 3600e3));

// ───────────── Zanjir kartasi (manba chain_links) ─────────────
export type ChainInput = {
  now: number;
  /** a'zo → oxirgi done/error hodisasi (lentadan) */
  last: Record<string, { t: number; event: string; text?: string } | undefined>;
  rules: number; trainerAt: number | null;
  styles: number;
  insightAt: number | null; hot: number;
  bank: number; bankTarget: number; rubrics: number;
  scripts: number;
  critic: { pass: number; total: number }; quality: number | null;
  waitHook: number; waitContent: number;
  producing: number; ready: number;
  carousels: number;
  published: number;
  results: number; resultsAt: number | null;
  hr: { open: number; at: number | null; down: boolean };
};
export type ChainLink = { id: string; name: string; icon: string; text: string; ok: boolean; to: string; last: string };

export function chainLinks(c: ChainInput): ChainLink[] {
  const L: ChainLink[] = [];
  const recentErr = (id: string) => { const e = c.last[id]; return !!e && e.event === "error" && (ageH(e.t, c.now) ?? 99) < 24; };
  const add = (id: string, text: string, ok: boolean, to: string) => {
    const m = MEMBER.get(id)!;
    L.push({ id, name: m.name, icon: m.icon, text, ok: !!ok && !recentErr(id), to, last: (c.last[id]?.text ?? "").slice(0, 140) });
  };
  const th = ageH(c.trainerAt, c.now);
  add("trener", `${c.rules} amaldagi qoida · oxirgi dars ${hh(th)}`, th != null && th < 8 * 24, "hamma agent");
  add("uslubchi", `${c.styles} ta uslub kartasi`, true, "prodyuser, karusel");
  const ia = ageH(c.insightAt, c.now);
  add("tahlilchi", `${c.hot} issiq mavzu · ${hh(ia)}`, c.hot > 0 && ia != null && ia < 36, "g'oya beruvchi");
  add("goya", `bank ${c.bank}/${c.bankTarget}${c.rubrics ? ` · ${c.rubrics} xil rukn` : ""}`, c.bank >= c.bankTarget * 0.8, "ssenarist");
  add("ssenarist", `${c.scripts} ssenariy yozilgan`, true, "tanqidchi");
  add("tanqidchi", `ssenariy ${c.critic.pass}/${c.critic.total} o'tdi${c.quality != null ? ` · kontent o'rtacha ${c.quality}/100` : ""}`, true, "Sizning tasdig'ingiz");
  add("sevara", `${c.waitHook} hook · ${c.waitContent} tayyor kontent kutyapti`, true, "prodyuser");
  add("prodyuser", `${c.producing} yaratilmoqda · ${c.ready} tayyor`, true, "karusel, tanqidchi");
  add("karusel", `${c.carousels} ta karusel/stories`, true, "joylash");
  add("joylash", `${c.published} ta joylandi · qo'lda belgilanadi`, true, "profil nazoratchi");
  const ra = ageH(c.resultsAt, c.now);
  add("profil", c.results ? `${c.results} ta natija kiritilgan · ${hh(ra)}` : "Natija hali kiritilmagan", c.results > 0, "tahlilchi (halqa yopiladi)");
  add("nazoratchi", `${c.hr.open} ochiq holat · tekshiruv ${hh(ageH(c.hr.at, c.now))}`, !c.hr.down, "hamma agent ustidan");
  return L;
}

/** Zanjir xaritasi (manba agentlog.LINKS) — Sozlamalar → Tizim va Jamoa uchun: kim nimani o'qiydi, yozadi, kimga uzatadi */
export const CHAIN_MAP: { id: string; reads: string; writes: string; to: string; code: string }[] = [
  { id: "trener", reads: "web yangiliklar, amaldagi qoidalar, agent prompt'lari", writes: "CfRule (har agentga dars), JmEdit (prompt tahriri taklifi)", to: "hamma agent", code: "src/lib/factory/jamoa.ts (cf-trainer, mode team)" },
  { id: "uslubchi", reads: "namuna video", writes: "StyleRef (uslub kartasi)", to: "prodyuser", code: "style-analyst" },
  { id: "tahlilchi", reads: "web (trend, mavsum), o'z natijalar, kuzatuv akkauntlari", writes: "CfInsight", to: "g'oya beruvchi, ssenarist", code: "src/lib/factory/bank.ts (cf-analyst)" },
  { id: "goya", reads: "CfInsight, did (★/rad), DNK", writes: "CfIdea (bank)", to: "ssenarist", code: "src/lib/factory/bank.ts (cf-ideagen)" },
  { id: "ssenarist", reads: "CfIdea, CfInsight, natija darslari", writes: "CfIdea.scriptsJson, ContentVersion (script)", to: "tanqidchi", code: "goyalar.ts (cf-scripter), chain.ts (reels-writer)" },
  { id: "tanqidchi", reads: "ssenariy, kontent", writes: "CfIdea.criticJson, KfItem.gateJson, QA", to: "Sevara, prodyuser", code: "ishlab.ts (cf-critic), kontent.ts (kf-gate), qa-reviewer" },
  { id: "sevara", reads: "hook, ssenariy, tayyor kontent", writes: "tasdiq", to: "prodyuser", code: "platforma tugmalari" },
  { id: "prodyuser", reads: "tasdiqlangan ssenariy, uslub", writes: "ContentVersion (video)", to: "karusel, tanqidchi", code: "chain.ts (motion-designer, montage-editor)" },
  { id: "karusel", reads: "mavzu, brend-kit", writes: "ContentVersion (slides)", to: "tanqidchi, joylash", code: "chain.ts (carousel-designer)" },
  { id: "joylash", reads: "reja (sana, vaqt)", writes: "ContentItem.status = published (qo'lda)", to: "profil nazoratchi", code: "platforma (avto joylash yo'q)" },
  { id: "profil", reads: "ContentMetric (qo'lda)", writes: "CfSetting.learnJson (natija statistikasi)", to: "tahlilchi (halqa yopiladi)", code: "src/lib/factory/learn.ts" },
  { id: "nazoratchi", reads: "AgentRun, CfInsight, bank, reja", writes: "JmEvent (hisobot)", to: "Sevara, hamma agent", code: "src/lib/jamoa/service.ts (runHr, tokensiz)" },
  { id: "yordamchi", reads: "holat (faqat o'qish), platforma xaritasi", writes: "CfMessage (taklif), tasdiqdan keyin amal", to: "g'oya beruvchi", code: "src/lib/factory/yordamchi.ts (cf-assistant)" },
];

// ───────────── Yagona lenta ─────────────
export type FeedItem = { key: string; t: number; agent: string; member: string; event: "start" | "done" | "error"; text: string; link?: string | null };
export type RunRow = { id: number; agent: string; purpose: string; status: string; stage: string | null; errorMessage: string | null; createdAt: Date; finishedAt: Date | null; itemTitle?: string | null; label?: string | null };
/** AgentRun → lenta yozuvi (manba activity.jsonl: start/done/error) */
export function runEvent(r: RunRow): FeedItem {
  const what = r.label || r.itemTitle || r.purpose;
  const ev = r.status === "failed" ? "error" : r.status === "succeeded" ? "done" : "start";
  const text = ev === "error" ? `${what} — xato: ${(r.errorMessage ?? "").slice(0, 160)}` : ev === "done" ? `${what} — tayyor` : `${what} — ${r.status === "queued" ? "navbatda" : r.stage || "ishlayapti"}`;
  return { key: `r${r.id}`, t: (r.finishedAt ?? r.createdAt).getTime(), agent: r.agent, member: memberOf(r.agent), event: ev, text };
}
export function mergeFeed(a: FeedItem[], b: FeedItem[], n = 60): FeedItem[] {
  return [...a, ...b].sort((x, y) => y.t - x.t || y.key.localeCompare(x.key)).slice(0, n);
}

// ───────────── Yordamchi: [[OCH:/yo'l]] va [[SOZ:kalit=qiymat]] (manba _ui_items) ─────────────
/** Ochish mumkin bo'lgan ekranlar (platforma xaritasi bilan bir xil). Yo'l shu prefikslardan biri bilan boshlanishi shart. */
export const SCREENS: { path: string; name: string }[] = [
  { path: "/studio/goyalar", name: "G'oyalar" }, { path: "/studio/kontent", name: "Kontent" }, { path: "/studio/reja", name: "Reja" },
  { path: "/studio/jamoa", name: "Jamoa" }, { path: "/studio/profil", name: "Profil" }, { path: "/studio/savolnoma", name: "Brend savolnomasi" },
  { path: "/studio", name: "Bosh" }, { path: "/zavod", name: "Kontent zavodi" }, { path: "/montaj", name: "Video montaj" },
  { path: "/smm", name: "Oylik SMM reja" }, { path: "/loyihalar", name: "Loyihalar" }, { path: "/sozlamalar", name: "Sozlamalar" },
  { path: "/dashboard", name: "Biznes holati" }, { path: "/vazifalar", name: "Vazifalar" }, { path: "/analitika", name: "Analitika" },
  { path: "/hamkorlar", name: "Hamkorlar" }, { path: "/akademiya", name: "Akademiya" }, { path: "/brendlar", name: "Brendlar" },
  { path: "/kutubxona", name: "Kutubxona" }, { path: "/hisobot", name: "Hisobot" }, { path: "/kontent", name: "Kontent" },
];
export function screenOf(href: string): { path: string; name: string } | null {
  if (!/^\/[a-z0-9/_-]*(\?[a-z0-9=&_.%-]*)?$/i.test(href) || href.startsWith("//")) return null;
  const p = href.split("?")[0].replace(/\/+$/, "") || "/";
  return SCREENS.find((s) => p === s.path || p.startsWith(s.path + "/")) ?? null;
}

export type SettingScope = "user" | "brand" | "global";
type SetRule = { name: string; scope: SettingScope; values?: string[]; bool?: boolean; range?: [number, number] };
/** SOZ oq ro'yxati: faqat shu kalitlar va qiymatlar. Qolgani rad etiladi. */
export const SETTINGS: Record<string, SetRule> = {
  mode: { name: "Kun/Tun rejimi", scope: "user", values: ["light", "dark", "auto"] },
  size: { name: "Matn o'lchami", scope: "user", values: ["s", "m", "l", "xl"] },
  motion: { name: "Animatsiya", scope: "user", bool: true },
  autopilot: { name: "Avtopilot", scope: "brand", bool: true },
  zavod: { name: "Kontent zavodi", scope: "brand", bool: true },
  bank: { name: "Bankdagi g'oyalar maqsadi", scope: "brand", range: [10, 200] },
  gate: { name: "Sifat darvozasi", scope: "brand", bool: true },
  night: { name: "Kechki avtopilot", scope: "brand", bool: true },
  best: { name: "Haftaning eng zo'r reeli", scope: "brand", bool: true },
  retry: { name: "Xatoda o'zi qayta urinish", scope: "brand", bool: true },
  trener: { name: "Haftalik trener (yakshanba 08:00)", scope: "global", bool: true },
};
const VAL_UZ: Record<string, string> = { light: "Kun", dark: "Tun", auto: "avto", s: "kichik", m: "o'rta", l: "katta", xl: "juda katta", on: "yoqish", off: "o'chirish" };
const BOOL: Record<string, "on" | "off"> = { on: "on", off: "off", true: "on", false: "off", "1": "on", "0": "off", yoq: "on", yoqish: "on", ochir: "off", "o'chir": "off", "o'chirish": "off" };

/** Bitta sozlamani tekshiradi: to'g'ri bo'lsa normallashtirilgan qiymat, aks holda null */
export function cleanSetting(key: string, value: string): { key: string; value: string; label: string; scope: SettingScope } | null {
  if (!Object.hasOwn(SETTINGS, key)) return null;
  const r = SETTINGS[key];
  let v = String(value ?? "").trim().toLowerCase();
  if (r.bool) { const b = BOOL[v]; if (!b) return null; v = b; }
  else if (r.values) { if (!r.values.includes(v)) return null; }
  else if (r.range) { const n = Number(v); if (!Number.isInteger(n) || n < r.range[0] || n > r.range[1]) return null; v = String(n); }
  const lv = r.range ? v : VAL_UZ[v] ?? v;
  return { key, value: v, scope: r.scope, label: r.bool ? `${r.name}: ${lv}` : `${r.name}: ${lv}` };
}

export type UiMarks = { text: string; open: { href: string; label: string }[]; set: { key: string; value: string; label: string; scope: SettingScope }[] };
/** Javobdan belgilarni ajratadi: matndan olib tashlaydi, faqat oq ro'yxatdagilarni qaytaradi (ko'pi bilan 1 OCH va 4 SOZ) */
export function parseUi(reply: string): UiMarks {
  const open: UiMarks["open"] = [], set: UiMarks["set"] = [];
  for (const m of String(reply ?? "").matchAll(/\[\[\s*(OCH|SOZ)\s*:([^\]]*)\]\]/gi)) {
    const kind = m[1].toUpperCase(), raw = m[2].trim();
    if (kind === "OCH") {
      const [href, lab] = raw.split("|").map((s) => s.trim());
      const sc = screenOf(href ?? "");
      if (sc && open.length < 1 && !open.some((o) => o.href === href)) open.push({ href, label: (lab || sc.name).slice(0, 60) });
    } else {
      const eq = raw.indexOf("=");
      if (eq < 1) continue;
      const s = cleanSetting(raw.slice(0, eq).trim().toLowerCase(), raw.slice(eq + 1).trim());
      if (s && set.length < 4 && !set.some((x) => x.key === s.key)) set.push(s);
    }
  }
  const text = String(reply ?? "").replace(/\s*\[\[\s*(OCH|SOZ)\s*:[^\]]*\]\]/gi, "").replace(/[ \t]+\n/g, "\n").trim();
  return { text, open, set };
}

// ───────────── Trener: dars va prompt tahriri (manba trainer.py) ─────────────
export const MAX_UPDATES = 12;
export const MAX_EDITS = 6;
export const MAX_EDIT_GROW = 1500;
export type Update = { agent: string; title: string; rule: string; source?: string; date?: string };
export type SkillEdit = { agent: string; old: string; new: string; why: string };

/** Trener darslari: faqat ma'lum agentlarga, sarlavha+qoida bor, avval yetkazilmagan sarlavha, ≤12 */
export function cleanUpdates(raw: unknown, agents: string[], seen: string[] = []): Update[] {
  const ok = new Set(agents), old = new Set(seen.map((s) => s.trim().toLowerCase())), out: Update[] = [];
  for (const u of Array.isArray(raw) ? raw : []) {
    const x = u as Partial<Update>;
    const title = String(x?.title ?? "").trim(), rule = String(x?.rule ?? "").replace(/\s+/g, " ").trim();
    if (!ok.has(String(x?.agent)) || !title || !rule || old.has(title.toLowerCase())) continue;
    out.push({ agent: String(x.agent), title: title.slice(0, 120), rule: rule.slice(0, 300), source: /^https?:\/\//.test(String(x.source ?? "")) ? String(x.source).slice(0, 300) : undefined, date: x.date ? String(x.date).slice(0, 10) : undefined });
    if (out.length >= MAX_UPDATES) break;
  }
  return out;
}
/** Dars → agentga boradigan qoida matni (manba add_rule qatori) */
export const lessonText = (u: Update, day: string) => `${day} · ${u.title} — ${u.rule}`.slice(0, 300);

/** Tahrirni tekshiradi (manba apply_skill_edits): null = qo'llasa bo'ladi, aks holda sabab */
export function checkEdit(text: string, oldT: string, newT: string): string | null {
  if (typeof oldT !== "string" || typeof newT !== "string" || !oldT.trim()) return "Eski parcha bo'sh";
  if (oldT === newT) return "O'zgarish yo'q";
  if (oldT.length > 3000) return "Eski parcha juda uzun";
  if (newT.length - oldT.length > MAX_EDIT_GROW) return "Tahrir juda katta";
  const n = text.split(oldT).length - 1;
  if (n !== 1) return n === 0 ? "Parcha faylda topilmadi (fayl o'zgargan)" : "Parcha faylda bir necha marta uchraydi";
  if (text.startsWith("---")) {
    const end = text.indexOf("\n---", 3);
    if (end > 0 && text.indexOf(oldT) < end + 4) return "Frontmatter (nom, tavsif, model) o'zgartirilmaydi";
  }
  return null;
}
export function applyEdit(text: string, oldT: string, newT: string): string {
  const e = checkEdit(text, oldT, newT);
  if (e) throw new Error(e);
  return text.replace(oldT, () => newT);
}
/** Trener taklif qilgan tahrirlar: ma'lum agent, matnlar bor, ≤6 */
export function cleanEdits(raw: unknown, agents: string[]): SkillEdit[] {
  const ok = new Set(agents), out: SkillEdit[] = [];
  for (const e of Array.isArray(raw) ? raw : []) {
    const x = e as Partial<SkillEdit> & { skill?: string };
    const agent = String(x?.agent ?? x?.skill ?? "");
    if (!ok.has(agent) || typeof x.old !== "string" || typeof x.new !== "string" || !x.old.trim() || x.old === x.new) continue;
    out.push({ agent, old: x.old, new: x.new, why: String(x.why ?? "").slice(0, 300) });
    if (out.length >= MAX_EDITS) break;
  }
  return out;
}
/** Qisqa qatorma-qator farq (UI uchun): [-] olib tashlangan, [+] qo'shilgan */
export function lineDiff(oldT: string, newT: string): { k: "-" | "+" | " "; s: string }[] {
  const a = oldT.split("\n"), b = newT.split("\n");
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return [
    ...a.slice(0, i).map((s) => ({ k: " " as const, s })),
    ...a.slice(i, a.length - j).map((s) => ({ k: "-" as const, s })),
    ...b.slice(i, b.length - j).map((s) => ({ k: "+" as const, s })),
    ...a.slice(a.length - j).map((s) => ({ k: " " as const, s })),
  ];
}

// ───────────── Nazoratchi (manba hr.py, tokensiz) ─────────────
export const HR_EVERY_MIN = 10;
export const STUCK_MIN = 30;
export type HrRun = { id: number; agent: string; status: string; createdAt: Date; startedAt: Date | null; finishedAt: Date | null; errorMessage: string | null };
export type HrInput = {
  now: number;
  runs: HrRun[]; // oxirgi 48 soat
  brands: { id: number; name: string; enabled: boolean; insightAt: number | null; bank: number; bankTarget: number }[];
  trainerOn: boolean; trainerAt: number | null;
  overdue: { id: number; title: string; at: string }[]; // tasdiqlangan, vaqti 2 soatdan o'tgan, joylanmagan
  models: Record<string, string>;
};
export type HrFix = "rerun" | "opus" | "reset";
export type HrIssue = { key: string; kind: "ishlamayapti" | "qotdi" | "kechikdi" | "to'xtadi"; agent: string; member: string; text: string; fixes: HrFix[]; brandId?: number; runId?: number };
export const RERUN = new Set(["cf-analyst", "cf-ideagen"]);

export function hrIssues(x: HrInput): HrIssue[] {
  const out: HrIssue[] = [];
  const nm = (a: string) => MEMBER.get(memberOf(a))?.name ?? a;
  const day = x.runs.filter((r) => x.now - r.createdAt.getTime() < 864e5);
  // 1) ketma-ket xato: 24 soatda ≥3 xato va oxirgi tugagan ish ham xato
  for (const a of new Set(day.map((r) => r.agent))) {
    const mine = day.filter((r) => r.agent === a && (r.status === "failed" || r.status === "succeeded")).sort((p, q) => +(p.finishedAt ?? p.createdAt) - +(q.finishedAt ?? q.createdAt));
    const errs = mine.filter((r) => r.status === "failed");
    if (errs.length >= 3 && mine[mine.length - 1].status === "failed") {
      const fixes: HrFix[] = [];
      if (RERUN.has(a)) fixes.push("rerun");
      if (tierOf(x.models[a] ?? "sonnet") !== "opus") fixes.push("opus");
      out.push({ key: `down:${a}`, kind: "ishlamayapti", agent: a, member: memberOf(a), fixes,
        text: `${nm(a)} (${a}) 24 soatda ${errs.length} marta xato berdi. Oxirgisi: ${(errs[errs.length - 1].errorMessage ?? "").slice(0, 140)}` });
    }
  }
  // 2) qotib qolgan ish (running > 30 daqiqa; runner vaqt chegarasi 10 daqiqa)
  for (const r of x.runs) {
    if (r.status === "running" && x.now - (r.startedAt ?? r.createdAt).getTime() > STUCK_MIN * 60e3)
      out.push({ key: `stuck:${r.id}`, kind: "qotdi", agent: r.agent, member: memberOf(r.agent), runId: r.id, fixes: ["reset"],
        text: `${nm(r.agent)} ishi #${r.id} ${Math.round((x.now - (r.startedAt ?? r.createdAt).getTime()) / 60e3)} daqiqadan beri «ishlayapti» holatida qotib qolgan` });
  }
  // 3) kechikkan bo'g'inlar (faqat zavod yoqiq brendlarda)
  const hour = new Date(x.now + 5 * 3600e3).getUTCHours();
  for (const b of x.brands.filter((b) => b.enabled)) {
    const ia = ageH(b.insightAt, x.now);
    if (hour >= 10 && (ia == null || ia > 30))
      out.push({ key: `late:analyst:${b.id}`, kind: "kechikdi", agent: "cf-analyst", member: "tahlilchi", brandId: b.id, fixes: ["rerun"],
        text: `${b.name}: tahlil ${ia == null ? "hali yo'q" : `${Math.floor(ia)} soat eski`} — g'oya beruvchi eski ma'lumot bilan ishlayapti` });
    if (b.bank < b.bankTarget * 0.8)
      out.push({ key: `late:bank:${b.id}`, kind: "kechikdi", agent: "cf-ideagen", member: "goya", brandId: b.id, fixes: ["rerun"],
        text: `${b.name}: g'oyalar banki ${b.bank}/${b.bankTarget} — to'ldirilmayapti` });
  }
  if (x.trainerOn) {
    const ta = ageH(x.trainerAt, x.now);
    if (ta == null || ta > 8 * 24) out.push({ key: "late:trener", kind: "kechikdi", agent: "cf-trainer", member: "trener", fixes: [], text: ta == null ? "Trener hali dars bermagan" : `Trener ${Math.floor(ta / 24)} kundan beri dars bermadi` });
  }
  // 4) joylash: tasdiqlangan kontent vaqti 2 soatdan o'tdi, «joylandi» yo'q
  for (const p of x.overdue) out.push({ key: `post:${p.id}`, kind: "to'xtadi", agent: "joylash", member: "joylash", fixes: [], text: `«${p.title.slice(0, 70)}» ${p.at} da joylanishi kerak edi — «joylandi» belgisi yo'q` });
  return out.slice(0, 30);
}
/** Haftalik salomatlik (manba weekly_report): a'zo bo'yicha 7 kunda ish va xato soni */
export function weeklyHealth(runs: { agent: string; status: string }[]): { member: string; name: string; done: number; err: number; level: "ok" | "warn" | "bad" }[] {
  const m = new Map<string, { done: number; err: number }>();
  for (const r of runs) {
    if (r.status !== "succeeded" && r.status !== "failed") continue;
    const k = memberOf(r.agent), v = m.get(k) ?? { done: 0, err: 0 };
    if (r.status === "succeeded") v.done++; else v.err++;
    m.set(k, v);
  }
  return [...m].map(([member, v]) => ({ member, name: MEMBER.get(member)?.name ?? "Boshqa agentlar", ...v, level: (v.err === 0 ? "ok" : v.done > v.err ? "warn" : "bad") as "ok" | "warn" | "bad" }))
    .sort((a, b) => idx(a.member) - idx(b.member));
}
function idx(member: string) {
  const i = TEAM.findIndex((t) => t.id === member);
  return i < 0 ? 99 : i;
}
