// Haqiqiy Claude ssenariylari (R1–R15) uchun umumiy yordamchilar. Faqat TEST_DB bilan ishlaydi.
import fs from "node:fs"; import path from "node:path";
import { chromium } from "playwright";
if (!process.env.TEST_DB || !process.env.TEST_PW) { console.error("TEST_DB va TEST_PW kerak"); process.exit(1); }
export const B = process.env.BASE_URL ?? "http://localhost:3200";
export const DATA = process.env.DATA_DIR;
const D = (await import("better-sqlite3")).default;
export const db = new D(process.env.TEST_DB);
export const OUT = path.resolve("tests/real/out"); fs.mkdirSync(OUT, { recursive: true });
export const res = [];
export const ok = (n, c, x = "") => { res.push([c ? "PASS" : "FAIL", n, String(x).slice(0, 300)]); console.log(`${c ? "PASS" : "FAIL"} | ${n} | ${String(x).slice(0, 300)}`); };
export async function open(user = "admin", vp = { width: 1360, height: 900 }) {
  const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const page = await br.newPage({ viewport: vp });
  page.on("pageerror", (e) => console.log("JS xato:", e.message.slice(0, 200)));
  await page.goto(B + "/login"); await page.fill("input[name=login]", user); await page.fill("input[name=password]", process.env.TEST_PW);
  await page.click("button[type=submit], button:has-text('Kirish')"); await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  return { br, page };
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Navbatni turtish (sahifa ochiq bo'lmasa ham) va kutish */
export async function waitFor(fn, { timeoutMs = 15 * 60e3, every = 5000, page } = {}) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const v = fn(); if (v) return v;
    if (page) await page.request.get(B + "/api/brands/2/analyst").catch(() => {});
    await sleep(every);
  }
  return null;
}
export function pngSize(file) { const b = fs.readFileSync(file); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; }
export function finish(name) {
  const p = res.filter((r) => r[0] === "PASS").length;
  fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify({ at: new Date().toISOString(), pass: p, total: res.length, res }, null, 1));
  console.log(`\n${name}: ${p}/${res.length}`);
}
