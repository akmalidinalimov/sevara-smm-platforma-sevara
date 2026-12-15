// Barcha avtomatik sinovlarni ketma-ket ishga tushiradi va umumiy foizni chiqaradi.
// Ishlatish (app papkasida, server ishlab turganida): TEST_PW=… [CHROME_PATH=…] [TEST_DB=…] node tests/run-all.mjs
import { spawnSync } from "node:child_process";
import fs from "node:fs";
const SUITES = [
  ["D Brend profili", "e2e-brand-profile.mjs"], ["E Reja + kalendar", "e2e-smm-calendar.mjs"], ["F Tasdiq + pipeline", "e2e-approval.mjs"],
  ["H Moliya", "e2e-finance.mjs"], ["G Dashboard + hisobot", "e2e-dashboard-report.mjs"], ["I Sozlamalar + admin", "e2e-settings.mjs"], ["J Mobil + uz/ru", "e2e-mobile-lang.mjs"], ["M10 Video montaj", "e2e-montage.mjs"],
  ["M11 Audit+reklama+maqsad", "e2e-m11.mjs"], ["Kirill interfeys", "e2e-uzcyrl.mjs"], ["M12 Hamkorlar", "e2e-f59.mjs"], ["M13 Loyihalar", "e2e-loyihalar.mjs"], ["M14 Akademiya", "e2e-akademiya.mjs"], ["D71 Dashboard v3", "e2e-dashboard-v3.mjs"], ["v2.5 Studiya rejimi", "e2e-studio.mjs"],
];
if (!process.env.TEST_DB) { console.error("TEST_DB kerak (masalan data/test.db) — haqiqiy bazada sinov o'tkazilmaydi"); process.exit(1); }
if (!process.env.TEST_PW) { console.error("TEST_PW kerak (sinov bazasidagi admin/sevara paroli)"); process.exit(1); }
let pass = 0, total = 0; const rows = []; const fails = [];
const run = (args) => spawnSync(process.execPath, args, { encoding: "utf8", env: process.env, timeout: 15 * 60e3 });
const u = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", ["tsx", "tests/unit-finance.ts"], { encoding: "utf8", shell: process.platform === "win32" });
const um = (u.stdout || "").match(/(\d+)\/(\d+)/g)?.pop()?.split("/").map(Number) ?? [0, 22];
pass += um[0]; total += um[1]; rows.push(["Unit moliya", um[0], um[1]]);
const u11 = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", ["tsx", "tests/unit-m11.ts"], { encoding: "utf8", shell: process.platform === "win32" });
const um11 = (u11.stdout || "").match(/(\d+)\/(\d+)/g)?.pop()?.split("/").map(Number) ?? [0, 20];
pass += um11[0]; total += um11[1]; rows.push(["Unit M11", um11[0], um11[1]]);
const ucy = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", ["tsx", "tests/unit-uzcyrl.ts"], { encoding: "utf8", shell: process.platform === "win32" });
const umc = (ucy.stdout || "").match(/(\d+)\/(\d+)/g)?.pop()?.split("/").map(Number) ?? [0, 20];
pass += umc[0]; total += umc[1]; rows.push(["Unit kirill", umc[0], umc[1]]);
const u22 = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", ["tsx", "tests/unit-v22.ts"], { encoding: "utf8", shell: process.platform === "win32" });
const um22 = (u22.stdout || "").match(/(\d+)\/(\d+)/g)?.pop()?.split("/").map(Number) ?? [0, 23];
pass += um22[0]; total += um22[1]; rows.push(["Unit v2.2", um22[0], um22[1]]);
const uh = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", ["tsx", "tests/unit-health.ts"], { encoding: "utf8", shell: process.platform === "win32" });
const umh = (uh.stdout || "").match(/(\d+)\/(\d+)/g)?.pop()?.split("/").map(Number) ?? [0, 17];
pass += umh[0]; total += umh[1]; rows.push(["Unit dashboard holat", umh[0], umh[1]]);
// Kontent zavodi (v2.4): modul sinovlari avtomatik topiladi — tests/unit-zavod-*.ts va tests/e2e-zavod-*.mjs
for (const f of fs.readdirSync("tests").filter((x) => /^unit-zavod-.*\.ts$/.test(x)).sort()) {
  const r = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", ["tsx", `tests/${f}`], { encoding: "utf8", shell: process.platform === "win32" });
  const m = (r.stdout || "").match(/(\d+)\/(\d+)/g)?.pop()?.split("/").map(Number) ?? [0, 1];
  (r.stdout || "").split("\n").filter((l) => l.startsWith("FAIL")).forEach((l) => fails.push(`${f}: ${l}`));
  pass += m[0]; total += m[1]; rows.push([`Unit ${f.slice(5, -3)}`, m[0], m[1]]);
}
for (const f of fs.readdirSync("tests").filter((x) => /^e2e-zavod-.*\.mjs$/.test(x)).sort()) SUITES.push([`Zavod ${f.slice(10, -4)}`, f]);
// v2.7-port P1: G'oyalar va Reja
{ const r = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", ["tsx", "tests/unit-bq-p1.ts"], { encoding: "utf8", shell: process.platform === "win32" });
  const m = (r.stdout || "").match(/(\d+)\/(\d+)/g)?.pop()?.split("/").map(Number) ?? [0, 1];
  (r.stdout || "").split("\n").filter((l) => l.startsWith("FAIL")).forEach((l) => fails.push(`unit-bq-p1: ${l}`));
  pass += m[0]; total += m[1]; rows.push(["Unit bq-p1", m[0], m[1]]); }
SUITES.push(["manba P1 G'oyalar+Reja", "e2e-bq-p1.mjs"]);
// v2.7-port P2 (Kontent oqimi)
{ const r = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", ["tsx", "tests/unit-bq-p2.ts"], { encoding: "utf8", shell: process.platform === "win32" });
  const m = (r.stdout || "").match(/(\d+)\/(\d+)/g)?.pop()?.split("/").map(Number) ?? [0, 1];
  (r.stdout || "").split("\n").filter((l) => l.startsWith("FAIL")).forEach((l) => fails.push(`unit-bq-p2: ${l}`));
  pass += m[0]; total += m[1]; rows.push(["Unit bq-p2", m[0], m[1]]); }
SUITES.push(["manba P2 Kontent oqimi", "e2e-bq-p2.mjs"]);
SUITES.push(["manba P4 Dizayn", "e2e-bq-p4.mjs"]); // v2.7-port P4: Bosh vidjetlari, hero, Kun/Tun, Profil
// v2.7-port P3 (Videomontaj markazi, Uslub o'rgatish)
{ const r = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", ["tsx", "tests/unit-bq-p3.mts"], { encoding: "utf8", shell: process.platform === "win32" });
  const m = (r.stdout || "").match(/(\d+)\/(\d+)/g)?.pop()?.split("/").map(Number) ?? [0, 1];
  (r.stdout || "").split("\n").filter((l) => l.startsWith("FAIL")).forEach((l) => fails.push(`unit-bq-p3: ${l}`));
  pass += m[0]; total += m[1]; rows.push(["Unit bq-p3", m[0], m[1]]); }
SUITES.push(["manba P3 Videomontaj", "e2e-bq-p3.mjs"]);
// v2.7-port P5: Kuzatuv akkauntlari + Analitika
{ const r = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", ["tsx", "tests/unit-bq-p5.ts"], { encoding: "utf8", shell: process.platform === "win32" });
  const m = (r.stdout || "").match(/(\d+)\/(\d+)/g)?.pop()?.split("/").map(Number) ?? [0, 1];
  (r.stdout || "").split("\n").filter((l) => l.startsWith("FAIL")).forEach((l) => fails.push(`unit-bq-p5: ${l}`));
  pass += m[0]; total += m[1]; rows.push(["Unit bq-p5", m[0], m[1]]); }
SUITES.push(["manba P5 Kuzatuv", "e2e-bq-p5.mjs"]);
// v2.7-port P6 (Jamoa: zanjir, trener, Nazoratchi, yordamchi OCH/SOZ)
{ const r = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", ["tsx", "tests/unit-bq-p6.ts"], { encoding: "utf8", shell: process.platform === "win32" });
  const m = (r.stdout || "").match(/(\d+)\/(\d+)/g)?.pop()?.split("/").map(Number) ?? [0, 1];
  (r.stdout || "").split("\n").filter((l) => l.startsWith("FAIL")).forEach((l) => fails.push(`unit-bq-p6: ${l}`));
  pass += m[0]; total += m[1]; rows.push(["Unit bq-p6", m[0], m[1]]); }
SUITES.push(["manba P6 Jamoa", "e2e-bq-p6.mjs"]);
// v2.7-port P7 (Umumiy studiya: Bosh, Yaratish, Kutubxona, Navbat, Sozlama; PowerPoint, Post matni, Uslub olish, Formatlar)
{ const r = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", ["tsx", "tests/unit-bq-p7.ts"], { encoding: "utf8", shell: process.platform === "win32" });
  const m = (r.stdout || "").match(/(\d+)\/(\d+)/g)?.pop()?.split("/").map(Number) ?? [0, 1];
  (r.stdout || "").split("\n").filter((l) => l.startsWith("FAIL")).forEach((l) => fails.push(`unit-bq-p7: ${l}`));
  pass += m[0]; total += m[1]; rows.push(["Unit bq-p7", m[0], m[1]]); }
SUITES.push(["manba P7 Umumiy studiya", "e2e-bq-p7.mjs"]);
for (const [name, file] of SUITES) {
  run(["tests/reset.mjs"]);
  const r = run([`tests/${file}`]); const out = (r.stdout || "") + (r.stderr || "");
  const lines = out.split("\n").filter((l) => /^(PASS|FAIL) \|/.test(l));
  let p = lines.filter((l) => l.startsWith("PASS")).length, t = lines.length;
  const m = out.match(/(\d+)\/(\d+)( o'tdi)?\s*$/m); if (m) { p = +m[1]; t = +m[2]; }
  if (!t) { t = 1; fails.push(`${name}: ishga tushmadi — ${out.trim().split("\n").slice(-3).join(" ")}`); }
  lines.filter((l) => l.startsWith("FAIL")).forEach((l) => fails.push(`${name}: ${l}`));
  pass += p; total += t; rows.push([name, p, t]);
  console.log(`${name.padEnd(24)} ${p}/${t}`);
}
run(["tests/reset.mjs"]);
const pct = ((pass / total) * 100).toFixed(1);
console.log(`\nJAMI: ${pass}/${total} = ${pct}%`);
if (fails.length) console.log("\nXatolar:\n" + fails.join("\n"));
fs.writeFileSync("tests/last-run.json", JSON.stringify({ at: new Date().toISOString(), pass, total, pct: +pct, rows, fails }, null, 1));
