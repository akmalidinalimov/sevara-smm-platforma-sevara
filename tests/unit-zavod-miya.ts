// Kontent zavodi — Modul A (Miya): cf-* agentlar, cf-* skillar, brend DNK, skills.json qatorlari, check.mjs.
// Server shart emas: npx tsx tests/unit-zavod-miya.ts  → oxirgi qator "N/M o'tdi"
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
// @ts-expect-error — .mjs, tiplarsiz
import { checkScript, checkCarousel, fromReelsWriter, parseDnkBans, parseDnkAddress, LENGTHS } from "../agents-pack/.claude/skills/cf-tanqid/scripts/check.mjs";

let p = 0, t = 0;
const ok = (n: string, c: boolean, x = "") => { t++; if (c) p++; console.log(`${c ? "PASS" : "FAIL"} | ${n}${!c && x ? " | " + String(x).slice(0, 200) : ""}`); };
const PACK = path.join(process.cwd(), "agents-pack");
const read = (f: string) => fs.readFileSync(path.join(PACK, f), "utf8").replace(/\r\n/g, "\n"); // Windows CRLF
const front = (s: string) => Object.fromEntries((s.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "").split("\n").map((l) => [l.split(":")[0].trim(), l.slice(l.indexOf(":") + 1).trim()]));

async function main() {
// ---- 1. Agentlar ----
const AGENTS = ["cf-analyst", "cf-ideagen", "cf-critic", "cf-trainer", "cf-assistant"];
for (const a of AGENTS) {
  const f = `.claude/agents/${a}.md`;
  const ex = fs.existsSync(path.join(PACK, f));
  ok(`${a}: fayl bor`, ex);
  if (!ex) continue;
  const s = read(f), fm = front(s);
  ok(`${a}: frontmatter name/description/tools/model`, fm.name === a && (fm.description?.length ?? 0) > 60 && !!fm.tools && ["sonnet", "opus", "haiku"].includes(fm.model));
  ok(`${a}: o'z sxemasiga ishora`, s.includes(`schemas/${a}.json`));
  ok(`${a}: CLAUDE.md, cf-jamoa${a === "cf-trainer" ? "" : ", DNK"}`, s.includes("CLAUDE.md") && s.includes("cf-jamoa") && (a === "cf-trainer" || (s.includes("dnk.md") && s.includes("params.dnk"))));
  ok(`${a}: faqat o'qish (Write/Edit/Bash yo'q)`, !/\b(Write|Edit|Bash)\b/.test(fm.tools ?? ""));
}
ok("WebSearch faqat analyst va trainer'da", AGENTS.every((a) => front(read(`.claude/agents/${a}.md`)).tools.includes("WebSearch") === ["cf-analyst", "cf-trainer"].includes(a)));
ok("trener qoidalari (params.rules) analyst/ideagen/critic'da", ["cf-analyst", "cf-ideagen", "cf-critic"].every((a) => read(`.claude/agents/${a}.md`).includes("params.rules")));
ok("tanqidchi: ≥85 va avto fail qoidasi", /≥85/.test(read(".claude/agents/cf-critic.md")) && read(".claude/agents/cf-critic.md").includes("automatic fail"));
ok("ideagen: 5 hook A–E, ≤14 so'z", /exactly 5/.test(read(".claude/agents/cf-ideagen.md")) && read(".claude/agents/cf-ideagen.md").includes("≤14"));
ok("yordamchi: 'bajardim' demaydi, tasdiq tugmasi", read(".claude/agents/cf-assistant.md").includes("never write \"bajardim\"") && read(".claude/agents/cf-assistant.md").includes("button"));

// ---- 2. Skillar ----
const SKILLS = ["cf-jamoa", "cf-trend-tahlil", "cf-profil", "cf-ssenariy", "cf-karusel", "cf-tanqid", "cf-reel-standart", "cf-trener"];
for (const sk of SKILLS) {
  const f = `.claude/skills/${sk}/SKILL.md`;
  const ex = fs.existsSync(path.join(PACK, f));
  ok(`${sk}: SKILL.md, frontmatter`, ex && front(read(f)).name === sk && (front(read(f)).description?.length ?? 0) > 60);
}
ok("boshlang'ich bilim fayli (manbali)", (read(".claude/skills/cf-jamoa/references/bilim-boshlangich.md").match(/https:\/\//g) ?? []).length >= 5);

// ---- 3. Brend aralashmasligi (boshqa brend izlari yo'q) ----
const aFiles = [
  ...AGENTS.map((a) => `.claude/agents/${a}.md`),
  ...SKILLS.flatMap((sk) => fs.readdirSync(path.join(PACK, ".claude/skills", sk), { recursive: true }).map(String).filter((x) => /\.(md|mjs)$/.test(x)).map((x) => `.claude/skills/${sk}/${x}`)),
];
// taqiqlangan izlar ro'yxati kodlangan holda (nomlarning o'zi repoda ochiq turmasin)
const LEAK = [new RegExp(Buffer.from("YnUgcWFuZGF5IGlzaGxheWRp", "base64").toString(), "i"), new RegExp(Buffer.from("YnVxYW5kYXlpc2hsYXlkaQ==", "base64").toString(), "i"), new RegExp(Buffer.from("RGF2cm9uYmVr", "base64").toString(), "i"), new RegExp(Buffer.from("YWdvQzQ1Vjc4", "base64").toString(), ""), new RegExp(Buffer.from("QmVrem9k", "base64").toString(), "i"), new RegExp(Buffer.from("XGJicWlcYg==", "base64").toString(), "i"), new RegExp(Buffer.from("Um9iZWs=", "base64").toString(), "i"), new RegExp(Buffer.from("QmlyIEZvaXo=", "base64").toString(), "i"), new RegExp(Buffer.from("WmVybmlv", "base64").toString(), "i"), new RegExp(Buffer.from("dGVsZWdyYW0gYm90", "base64").toString(), "i"), new RegExp(Buffer.from("cmVudGdlbg==", "base64").toString(), "i"), new RegExp(Buffer.from("IzAwNHwjMDEx", "base64").toString(), ""), new RegExp(Buffer.from("U2hhaGxvfFppemF8QXppemE=", "base64").toString(), "i")];
const leaks = aFiles.flatMap((f) => LEAK.filter((r) => r.test(read(f))).map((r) => `${f}: ${r}`));
ok("A fayllarida boshqa brend izi yo'q", leaks.length === 0, leaks.join("; "));
const sevDnk = read("brands/sevara-shuhratbekovna/dnk.md"), glDnk = read("brands/greenleaf/dnk.md"), tpl = read("brands/_shablon/dnk.md");
ok("DNK fayllarida boshqa brend izi yo'q", ![sevDnk, glDnk, tpl].some((s) => LEAK.some((r) => r.test(s))));

// ---- 4. DNK ----
const HEADS = ["## 1. Maqsad", "## 2. G'oya manbalari", "## 3. Hissiyot formulasi", "## 4. Til va murojaat", "## 5. Chaqiriq", "## 6. Aralash", "## 7. Uzunlik", "## 8. Seriyalar", "## 9. Qat'iy taqiqlar", "## 10. Did", "## 11. Hali bo'sh"];
for (const [n, s] of [["shablon", tpl], ["Sevara", sevDnk], ["Greenleaf", glDnk]] as const) ok(`DNK ${n}: 11 bo'lim`, HEADS.every((h) => s.includes(h)), HEADS.filter((h) => !s.includes(h)).join(","));
ok("Sevara DNK: daromad va'dasi taqiq", /Daromad bo'yicha va'da/.test(sevDnk));
ok("Sevara DNK: tibbiy da'vo taqiq", /Tibbiy/.test(sevDnk));
ok("Sevara DNK: farzandlar ma'lumoti taqiq", /Farzandlarning ismi, yuzi/.test(sevDnk));
ok("Sevara DNK: ustozlar nomidan gapirmaslik", /Ustozlar nomidan/.test(sevDnk));
ok("Sevara DNK: handle va Direct taxmin qilinmaydi (D78)", /Instagram handle: \[KIRITILMAGAN\]/.test(sevDnk) && /Direct kalit so'zlari.*\[KIRITILMAGAN\]/.test(sevDnk));
ok("Sevara DNK: mashina o'qiydigan taqiqlar", parseDnkBans(sevDnk).length >= 5 && parseDnkAddress(sevDnk) === "siz");
ok("Greenleaf DNK: tibbiy taqiq + taqiqlangan so'zlar", /davolaydi/.test(glDnk) && parseDnkBans(glDnk).includes("eng arzon"));
ok("DNK: brend o'zi yaratadigan seriyalar (D75)", [sevDnk, glDnk, tpl].every((s) => s.includes("Agentlar yangi seriya to'qimaydi")));
const sevInstr = read("brands/sevara-shuhratbekovna/instruction.md");
ok("Sevara instruction rubrikalari DNK'da", ["Mening yo'lim", "Ona + kasb", "Ayollar uchun o'sish", "Liderlik va jamoa", "Green Leaf", "SMM / mobilografiya / AI"].every((r) => sevInstr.includes(r) && sevDnk.includes(r)));

// ---- 5. skills.json — faqat cf-* qo'shilgan, eskisi o'zgarmagan ----
const now = JSON.parse(read("config/skills.json"));
let base: { skills: { name: string }[] } | null = null;
try { base = JSON.parse(execFileSync("git", ["show", "c24b8a7:agents-pack/config/skills.json"], { encoding: "utf8" })); } catch { /* sayoz klon */ }
if (base) {
  const noNote = (a: object[]) => JSON.stringify(a, (k, v) => (k === "_izoh" ? undefined : v)); // izoh matni o'zgarishi mumkin, skill ta'rifi emas
  ok("eski skill qatorlari aynan o'sha", noNote(now.skills.slice(0, base.skills.length)) === noNote(base.skills));
  ok("yangi qatorlar faqat cf-*", now.skills.slice(base.skills.length).every((s: { name: string }) => s.name.startsWith("cf-")));
}
const cfRows = now.skills.filter((s: { name: string }) => s.name.startsWith("cf-"));
ok("8 ta cf-* qator, har biri papkada bor", cfRows.length === SKILLS.length && cfRows.every((s: { name: string }) => SKILLS.includes(s.name)));
ok("cf-* skillar faqat cf-* agentlarga", cfRows.every((s: { agents: string[] }) => s.agents.every((a) => AGENTS.includes(a))));

// ---- 6. skillsFor va ish papkasi (asos funksiyalari) ----
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "zavod-miya-"));
process.env.DATA_DIR = tmp;
const { skillsFor } = await import("../src/lib/agent/paths.ts");
const { prepareChainDir } = await import("../src/lib/agent/workdir.ts");
ok("skillsFor cf-critic", ["cf-jamoa", "cf-tanqid", "cf-ssenariy", "cf-reel-standart", "cf-karusel"].every((s) => skillsFor("cf-critic", "sevara-shuhratbekovna").includes(s)));
ok("skillsFor cf-analyst", ["cf-jamoa", "cf-trend-tahlil", "cf-profil"].every((s) => skillsFor("cf-analyst", "greenleaf").includes(s)));
{ // 12–13 (ega tasdiqlagan, tugma bilan): o'chiq — mavjud agentlarda cf-* yo'q; yoqiq — faqat LAB_SKILLS
  const { setZavodFlags, LAB_SKILLS } = await import("../src/lib/agent/paths.ts");
  const OLD = ["reels-writer", "carousel-designer", "qa-reviewer", "motion-designer", "idea-refiner", "copywriter"];
  setZavodFlags({ labSkills: false });
  ok("mavjud agentlar skillari o'zgarmadi (tugma o'chiq)", OLD.every((a) => !skillsFor(a, "sevara-shuhratbekovna").some((s) => s.startsWith("cf-"))));
  setZavodFlags({ labSkills: true });
  ok("tugma yoqiq: faqat tasdiqlangan 3 skill qo'shiladi", OLD.every((a) => { const cf = skillsFor(a, "sevara-shuhratbekovna").filter((s) => s.startsWith("cf-")); return LAB_SKILLS[a] ? cf.length === 1 && cf[0] === LAB_SKILLS[a] : cf.length === 0; }));
}
const exp = { slug: "sevara-shuhratbekovna", brandMd: "# t", instructionMd: "x", knowledgeMd: "y", kitJson: "{}", audienceJson: "{}", historyMd: "", productSites: "[]", products: [], sourceFiles: [] };
const dir = prepareChainDir("zavod-cf-critic-test", exp, skillsFor("cf-critic", "sevara-shuhratbekovna"));
ok("ish papkasida cf-critic agenti", fs.existsSync(path.join(dir, ".claude/agents/cf-critic.md")));
ok("ish papkasida cf-tanqid skilli + check.mjs", fs.existsSync(path.join(dir, ".claude/skills/cf-tanqid/scripts/check.mjs")));
ok("ish papkasida cf-jamoa bilim fayli", fs.existsSync(path.join(dir, ".claude/skills/cf-jamoa/references/bilim-boshlangich.md")));
fs.rmSync(tmp, { recursive: true, force: true });

// ---- 7. Modul sxemalari bilan moslik (sxema mavjud bo'lsa — integratsiyada) ----
for (const a of AGENTS) {
  const sp = path.join(PACK, "schemas", `${a}.json`);
  if (!fs.existsSync(sp)) continue;
  const req: string[] = JSON.parse(fs.readFileSync(sp, "utf8")).required ?? [];
  const body = read(`.claude/agents/${a}.md`);
  const miss = req.filter((k) => !["notes", "confidence"].includes(k) && !body.includes(k));
  ok(`${a}: sxema maydonlari promptda`, miss.length === 0, "yo'q: " + miss.join(","));
}

// ---- 8. check.mjs (tanqidchi avtomat tekshiruvi) ----
const blk = (...v: string[]) => v.map((voice, i) => ({ t: `${i}`, voice }));
const fill = (n: number) => Array.from({ length: n }, (_, i) => (i % 9 === 0 ? "3" : "so'z")).join(" ");
const good = blk(
  "Vaqt yetmayotgani yo'q. Uni 3 ta odat o'g'irlaydi.",
  "Oxirida aytaman: qaysi biri eng xavflisi. " + fill(12),
  fill(14),
  "Buni ertalab ulgurmaydigan dugonangizga yuboring. Saqlab qo'ying, 2 kunda kerak bo'ladi.",
);
const rGood = checkScript({ blocks: good, length: "short" });
ok("check: yaxshi qisqa ssenariy o'tadi", rGood.verdict === "pass", JSON.stringify(rGood));
ok("check: 'sen' → fix", checkScript({ blocks: blk(good[0].voice, good[1].voice, "Sen buni bilasanmi? " + fill(12), good[3].voice), length: "short" }).fails.some((f: string) => f.includes("'sen'")));
ok("check: uzun hook → fix", checkScript({ blocks: blk("Bir ikki uch to'rt besh olti yetti sakkiz to'qqiz o'n bir ikki uch to'rt besh", fill(30), good[3].voice), length: "short" }).fails.some((f: string) => f.startsWith("Hook")));
ok("check: so'z soni uzunlikka mos emas → fix", checkScript({ blocks: good, length: "long" }).fails.some((f: string) => f.startsWith("Ovoz")));
ok("check: ulashish CTA yo'q → fix", checkScript({ blocks: blk(good[0].voice, good[1].voice, fill(20), "Rahmat, ko'rishguncha."), length: "short" }).fails.some((f: string) => f.includes("ulashish")));
ok("check: sale voronkada Direct CTA o'tadi", checkScript({ blocks: blk(good[0].voice, good[1].voice, fill(20), "Batafsil uchun Direct'ga yozing."), length: "short", funnel: "sale" }).fails.length === 0);
ok("check: daromad va'dasi (summa) → fix", checkScript({ blocks: blk(good[0].voice, "Oyiga 10 mln topasiz. " + fill(12), fill(12), good[3].voice), length: "short" }).fails.some((f: string) => f.includes("daromad")));
ok("check: DNK taqiqlangan ibora → fix", checkScript({ blocks: blk(good[0].voice, "Bu tez boyish yo'li. " + fill(12), fill(12), good[3].voice), length: "short", bans: parseDnkBans(sevDnk) }).fails.some((f: string) => f.includes("tez boyish")));
ok("check: tibbiy da'vo (standart) → fix", checkScript({ blocks: blk(good[0].voice, "Bu krem davolaydi. " + fill(12), fill(12), good[3].voice), length: "short" }).fails.some((f: string) => f.includes("davolaydi")));
ok("check: kirill aralash → fix", checkScript({ blocks: blk(good[0].voice, "Привет " + fill(14), fill(12), good[3].voice), length: "short" }).fails.some((f: string) => f.includes("kirill")));
ok("check: uzunlik jadvali ZAVOD.md bilan bir xil", JSON.stringify(LENGTHS) === JSON.stringify({ short: [40, 55], medium: [70, 95], long: [110, 125] }));
const rw = { hook: { spoken: "Vaqt yetmayotgani yo'q. Uni 3 ta odat o'g'irlaydi.", on_screen: "3 odat", visual: "" }, scenes: [{ start_s: 3, end_s: 10, purpose: "loop", voiceover: good[1].voice, on_screen_text: "" }, { start_s: 10, end_s: 18, purpose: "step", voiceover: good[2].voice, on_screen_text: "" }, { start_s: 18, end_s: 24, purpose: "cta", voiceover: good[3].voice, on_screen_text: "" }] };
const rb = fromReelsWriter(rw);
ok("check: reels-writer JSON → bloklar (hook birinchi)", rb.length === 4 && rb[0].name === "HOOK" && checkScript({ blocks: rb, length: "short" }).verdict === "pass");
const car = { slides: [{ role: "hook", headline: "3 odat vaqtingizni o'g'irlaydi", body: "" }, { role: "value", headline: "1", body: "Telefon: kuniga 2 soat" }, { role: "value", headline: "2", body: "x" }, { role: "value", headline: "3", body: "y" }, { role: "cta", headline: "Saqlang", body: "Dugonangizga yuboring" }] };
ok("check: karusel o'tadi", checkCarousel({ ...car, caption: "Qaysi biri sizda bor? Saqlang." }).verdict === "pass");
ok("check: karusel CTA yo'q → fix", checkCarousel({ slides: [...car.slides.slice(0, 4), { role: "cta", headline: "Rahmat", body: "" }] }).verdict === "fix");
ok("check: karusel 11 slayd → fix", checkCarousel({ slides: Array.from({ length: 11 }, () => car.slides[1]).concat(car.slides[4]) }).verdict === "fix");
let cli = "";
try { cli = execFileSync(process.execPath, [path.join(PACK, ".claude/skills/cf-tanqid/scripts/check.mjs"), "script", (() => { const f = path.join(os.tmpdir(), "rw-miya.json"); fs.writeFileSync(f, JSON.stringify(rw)); return f; })(), "--len", "short", "--dnk", path.join(PACK, "brands/sevara-shuhratbekovna/dnk.md")], { encoding: "utf8" }); } catch (e) { cli = String((e as { stdout?: string }).stdout ?? e); }
ok("check: CLI ishlaydi", cli.includes('"verdict": "pass"'), cli);

console.log(`${p}/${t} o'tdi`);
}
void main();
