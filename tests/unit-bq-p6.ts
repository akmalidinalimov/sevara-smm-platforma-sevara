// v2.7-port P6 (Jamoa) — sof mantiq: [[OCH]]/[[SOZ]] + oq ro'yxat, zanjir xaritasi va kartasi, lenta, trener diff/qo'llash/qaytarish, Nazoratchi
import {
  TEAM, MEMBER, TRAINABLE, memberOf, tierOf, hh, chainLinks, CHAIN_MAP, runEvent, mergeFeed, parseUi, cleanSetting, screenOf, SETTINGS,
  cleanUpdates, lessonText, checkEdit, applyEdit, cleanEdits, lineDiff, hrIssues, weeklyHealth, type ChainInput,
} from "../src/lib/jamoa/rules.ts";
let p = 0, t = 0; const ok = (n: string, c: boolean, x = "") => { t++; if (c) p++; console.log(`${c ? "PASS" : "FAIL"} | ${n}${c ? "" : " | " + x}`); };

// ---------- Jamoa va zanjir xaritasi ----------
ok("jamoa: manba tartibi (trener → … → nazoratchi, yordamchi)", TEAM.map((m) => m.id).slice(0, 12).join(",") === "trener,uslubchi,tahlilchi,goya,ssenarist,tanqidchi,sevara,prodyuser,karusel,joylash,profil,nazoratchi");
ok("har a'zoda tavsif, batafsil, jadval", TEAM.every((m) => m.desc && m.more.length > 40 && m.schedule));
ok("agent → a'zo: P1/P2 agentlari ham", memberOf("cf-scripter") === "ssenarist" && memberOf("cf-dnk") === "strateg" && memberOf("kf-gate") === "tanqidchi" && memberOf("kf-best") === "profil" && memberOf("cf-trainer") === "trener");
ok("noma'lum (P3/P5) agent → boshqa", memberOf("rival-scout") === "boshqa");
ok("trener o'qitadigan agentlar: zanjirning hamma bo'g'ini", ["cf-analyst", "cf-ideagen", "reels-writer", "cf-critic", "motion-designer", "carousel-designer", "cf-assistant", "style-analyst", "results-analyst"].every((a) => TRAINABLE.includes(a)));
ok("bitta agent bitta a'zoda", new Set(TRAINABLE).size === TRAINABLE.length);
ok("zanjir xaritasi: har bo'g'in a'zo, o'qiydi/yozadi/uzatadi", CHAIN_MAP.every((l) => MEMBER.has(l.id) && l.reads && l.writes && l.to && l.code) && CHAIN_MAP.length === 13);
ok("model darajasi", tierOf("opus") === "opus" && tierOf("claude-sonnet-5-5") === "sonnet" && tierOf("haiku") === "haiku" && tierOf("") === null);
ok("vaqt matni", hh(null) === "hali yo'q" && hh(0.3) === "hozirgina" && hh(5) === "5 soat oldin" && hh(72) === "3 kun oldin");

const now = Date.parse("2026-12-14T10:00:00Z");
const base: ChainInput = { now, last: {}, rules: 4, trainerAt: now - 2 * 864e5, styles: 2, insightAt: now - 5 * 3600e3, hot: 6, bank: 45, bankTarget: 50, rubrics: 3,
  scripts: 7, critic: { pass: 5, total: 6 }, quality: 88, waitHook: 2, waitContent: 1, producing: 1, ready: 2, carousels: 3, published: 9, results: 4, resultsAt: now - 864e5, hr: { open: 0, at: now - 600e3, down: false } };
const L = chainLinks(base);
ok("zanjir kartasi: 12 bo'g'in (11 agent + Sevara tasdig'i)", L.length === 12 && L.filter((l) => l.id !== "sevara").length === 11);
ok("halol sonlar matnda", L.find((l) => l.id === "goya")!.text === "bank 45/50 · 3 xil rukn" && L.find((l) => l.id === "tanqidchi")!.text.includes("5/6") && L.find((l) => l.id === "joylash")!.text.startsWith("9 ta joylandi"));
ok("hammasi ulangan", L.every((l) => l.ok), L.filter((l) => !l.ok).map((l) => l.id).join(","));
ok("profil halqasi → tahlilchi", L.find((l) => l.id === "profil")!.to.includes("halqa"));
const L2 = chainLinks({ ...base, trainerAt: null, insightAt: now - 40 * 3600e3, bank: 10, results: 0, hr: { open: 2, at: now, down: true }, last: { ssenarist: { t: now - 3600e3, event: "error", text: "xato" } } });
ok("eskirgan/uzilgan bo'g'inlar sariq", ["trener", "tahlilchi", "goya", "profil", "nazoratchi", "ssenarist"].every((id) => !L2.find((l) => l.id === id)!.ok));
ok("natija yo'q — halol matn", L2.find((l) => l.id === "profil")!.text === "Natija hali kiritilmagan");

// ---------- Lenta ----------
const d = (h: number) => new Date(now - h * 3600e3);
const e1 = runEvent({ id: 1, agent: "cf-analyst", purpose: "cf-analyst", status: "succeeded", stage: "tayyor", errorMessage: null, createdAt: d(3), finishedAt: d(2), label: "tahlil" });
const e2 = runEvent({ id: 2, agent: "reels-writer", purpose: "chain", status: "failed", stage: "xato", errorMessage: "limit", createdAt: d(1), finishedAt: d(1), itemTitle: "Reel A" });
const e3 = runEvent({ id: 3, agent: "kf-gate", purpose: "cf-kf-gate", status: "running", stage: "tekshirilmoqda", errorMessage: null, createdAt: d(0.1), finishedAt: null, label: "sifat darvozasi" });
ok("AgentRun → done/error/start", e1.event === "done" && e1.text === "tahlil — tayyor" && e2.event === "error" && e2.text.includes("Reel A — xato: limit") && e3.event === "start" && e3.member === "tanqidchi");
const fd = mergeFeed([e1, e2], [{ key: "e1", t: +d(0.5), agent: "nazoratchi", member: "nazoratchi", event: "done", text: "hisobot" }, e3], 3);
ok("lenta: yangisi tepada, chegara", fd.length === 3 && fd[0].key === "r3" && fd[1].key === "e1" && fd[2].key === "r2");

// ---------- [[OCH]] / [[SOZ]] ----------
const u = parseUi("Reja oynasini ochaman. [[OCH:/studio/reja]] Tun rejimi: [[SOZ:mode=dark]] [[SOZ:hack=1]] [[OCH:https://evil.example]]");
ok("OCH → ochish tugmasi (nom xaritadan)", u.open.length === 1 && u.open[0].href === "/studio/reja" && u.open[0].label === "Reja");
ok("SOZ → tasdiqli sozlama (oq ro'yxat)", u.set.length === 1 && u.set[0].key === "mode" && u.set[0].value === "dark" && u.set[0].scope === "user");
ok("belgilar matndan olib tashlanadi", u.text === "Reja oynasini ochaman. Tun rejimi:" && !/\[\[/.test(u.text), u.text);
ok("OCH: tashqi, // va noma'lum yo'l rad", !screenOf("https://evil.example") && !screenOf("//evil.example/x") && !screenOf("/admin/secret") && !screenOf("/studio/reja<script>"));
ok("OCH: ?brand= va ?tab= ruxsat", screenOf("/zavod?tab=trener&brand=greenleaf")?.name === "Kontent zavodi" && screenOf("/kontent/12")?.name === "Kontent");
ok("OCH: o'z yorlig'i bilan, bittadan ko'p emas", (() => { const x = parseUi("[[OCH:/studio/jamoa | Jamoa oynasi]] [[OCH:/studio]]"); return x.open.length === 1 && x.open[0].label === "Jamoa oynasi"; })());
ok("SOZ: qiymat tekshiruvi", !cleanSetting("mode", "rainbow") && !cleanSetting("size", "giant") && cleanSetting("size", "XL")?.value === "xl" && !cleanSetting("bank", "500") && cleanSetting("bank", "80")?.value === "80");
ok("SOZ: ha/yo'q normallashadi", cleanSetting("autopilot", "false")?.value === "off" && cleanSetting("gate", "yoq")?.value === "on" && cleanSetting("trener", "1")?.scope === "global" && !cleanSetting("night", "balki"));
ok("SOZ: ko'pi bilan 4, takrorsiz", parseUi("[[SOZ:mode=dark]][[SOZ:mode=light]][[SOZ:size=l]][[SOZ:motion=off]][[SOZ:gate=on]][[SOZ:night=on]]").set.map((s) => s.key).join(",") === "mode,size,motion,gate");
ok("SOZ oq ro'yxat: studiya rejimi, avtopilot, darvoza, trener", ["mode", "size", "motion", "autopilot", "zavod", "bank", "gate", "night", "best", "retry", "trener"].every((k) => SETTINGS[k]) && Object.keys(SETTINGS).length === 11);
ok("SOZ: parol/model kabi kalitlar yo'q", !cleanSetting("password", "x") && !cleanSetting("agent_models", "opus") && !cleanSetting("__proto__", "x"));

// ---------- Trener: darslar, tahrir, qaytarish ----------
const ups = cleanUpdates([{ agent: "cf-ideagen", title: "A", rule: " qoida  1 " }, { agent: "yo'q", title: "B", rule: "x" }, { agent: "reels-writer", title: "Eski", rule: "x" }, { agent: "cf-critic", title: "", rule: "x" }, { agent: "cf-critic", title: "C", rule: "r", source: "javascript:x" }], TRAINABLE, ["eski"]);
ok("darslar: ma'lum agent, takror sarlavhasiz", ups.length === 2 && ups[0].rule === "qoida 1" && ups[1].source === undefined);
ok("darslar ≤12", cleanUpdates(Array.from({ length: 20 }, (_, i) => ({ agent: "cf-ideagen", title: `t${i}`, rule: "r" })), TRAINABLE).length === 12);
ok("dars matni sana bilan", lessonText(ups[0], "2026-12-14") === "2026-12-14 · A — qoida 1");
const file = "---\nname: x\nmodel: sonnet\n---\n\n## Rules\n- Hook 14 so'z.\n- CTA bitta.\n";
ok("tahrir: aniq bitta parcha", checkEdit(file, "- Hook 14 so'z.", "- Hook 10 so'z.") === null);
ok("tahrir: topilmasa / ko'p bo'lsa / bo'sh rad", !!checkEdit(file, "yo'q parcha", "x") && !!checkEdit(file + "- CTA bitta.\n", "- CTA bitta.", "y") && !!checkEdit(file, "", "x") && !!checkEdit(file, "a", "a"));
ok("tahrir: frontmatter o'zgarmaydi", !!checkEdit(file, "model: sonnet", "model: opus"));
ok("tahrir: juda katta o'sish rad", !!checkEdit(file, "- CTA bitta.", "x".repeat(1600)));
const after = applyEdit(file, "- Hook 14 so'z.", "- Hook 10 so'z.");
ok("qo'llash: faqat shu parcha", after === file.replace("14", "10"));
ok("qaytarish: oldingi to'liq matn tiklanadi", applyEdit(after, "- Hook 10 so'z.", "- Hook 14 so'z.") === file);
let threw = false; try { applyEdit(after, "- Hook 14 so'z.", "z"); } catch { threw = true; }
ok("eskirgan tahrir qo'llanmaydi (fayl o'zgargan)", threw);
ok("diff: -/+ qatorlar", JSON.stringify(lineDiff("a\nb\nc", "a\nB\nc").filter((x) => x.k !== " ")) === JSON.stringify([{ k: "-", s: "b" }, { k: "+", s: "B" }]));
ok("tahrirlar: faqat promptli agent, ≤6", cleanEdits([{ agent: "cf-critic", old: "a", new: "b", why: "w" }, { agent: "x", old: "a", new: "b" }, { skill: "reels-writer", old: "a", new: "a" }], ["cf-critic", "reels-writer"]).length === 1);

// ---------- Nazoratchi ----------
const R = (id: number, agent: string, status: string, h: number, err: string | null = null) => ({ id, agent, status, createdAt: d(h), startedAt: d(h), finishedAt: status === "running" ? null : d(h - 0.05), errorMessage: err });
const iss = hrIssues({
  now, models: { "cf-analyst": "sonnet", "reels-writer": "opus" },
  runs: [R(1, "cf-analyst", "failed", 5, "limit"), R(2, "cf-analyst", "failed", 4, "limit"), R(3, "cf-analyst", "failed", 3, "timeout"),
    R(4, "reels-writer", "failed", 5), R(5, "reels-writer", "failed", 4), R(6, "reels-writer", "succeeded", 3), R(7, "motion-designer", "running", 2)],
  brands: [{ id: 1, name: "Sevara", enabled: true, insightAt: now - 40 * 3600e3, bank: 20, bankTarget: 50 }, { id: 2, name: "Greenleaf", enabled: false, insightAt: null, bank: 0, bankTarget: 50 }],
  trainerOn: true, trainerAt: null, overdue: [{ id: 9, title: "Reel B", at: "2026-12-14 09:00" }],
});
const k = (key: string) => iss.find((i) => i.key === key);
ok("ketma-ket 3 xato → ishlamayapti + qayta ishga tushirish + Opus", k("down:cf-analyst")?.kind === "ishlamayapti" && k("down:cf-analyst")!.fixes.join() === "rerun,opus");
ok("oxirgisi muvaffaqiyat → holat yo'q", !k("down:reels-writer"));
ok("qotib qolgan ish → to'xtatish tavsiyasi", k("stuck:7")?.fixes.join() === "reset");
ok("kechikkan tahlil va bank (faqat yoqiq brend)", !!k("late:analyst:1") && !!k("late:bank:1") && !k("late:analyst:2") && !k("late:bank:2"));
ok("trener yoqiq, dars yo'q → kechikdi", !!k("late:trener"));
ok("joylash vaqti o'tdi", k("post:9")?.kind === "to'xtadi");
ok("Nazoratchi o'zi o'zgartirmaydi — faqat tavsiya (fixes)", iss.every((i) => Array.isArray(i.fixes)));
const wh = weeklyHealth([{ agent: "cf-analyst", status: "succeeded" }, { agent: "cf-analyst", status: "failed" }, { agent: "cf-analyst", status: "succeeded" }, { agent: "reels-writer", status: "failed" }, { agent: "kf-gate", status: "succeeded" }, { agent: "x-new", status: "succeeded" }]);
ok("haftalik salomatlik: a'zo bo'yicha, boshqasi oxirida", wh.map((w) => `${w.member}:${w.done}/${w.err}:${w.level}`).join(" ") === "tahlilchi:2/1:warn ssenarist:0/1:bad tanqidchi:1/0:ok boshqa:1/0:ok", wh.map((w) => `${w.member}:${w.done}/${w.err}:${w.level}`).join(" "));

console.log(`\n${p}/${t} o'tdi`);
