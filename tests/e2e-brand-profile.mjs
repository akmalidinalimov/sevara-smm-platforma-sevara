import path from "node:path"; import os from "node:os"; import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
const B = (process.env.BASE_URL ?? "http://localhost:3100"), FX = process.env.FX_DIR || "tests/fixtures";
const res = []; const ok = (n, c, extra = "") => { res.push([c ? "PASS" : "FAIL", n, extra]); };
const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const page = await br.newPage({ viewport: { width: 1360, height: 900 } });
page.on("pageerror", (e) => res.push(["FAIL", "JS xato", e.message]));
await page.goto(B + "/login");
await page.fill('input[name=login]', "admin"); await page.fill('input[name=password]', process.env.TEST_PW);
await page.click("button[type=submit], button:has-text('Kirish')"); await page.waitForURL((u) => !u.pathname.startsWith("/login"));
await page.goto(B + "/brendlar"); 
ok("brendlar ro'yxati", await page.locator("text=Greenleaf").count() > 0);
await page.click("text=+ Yangi brend");
await page.fill("#bn", "Bahor kafesi"); await page.fill("#bd", "Chilonzordagi oilaviy kafe"); await page.fill("#bc", "3000000");
await page.click(".modal button:has-text('Saqlash')");
await page.waitForURL(/bahor-kafesi\?tab=files&new=1/);
ok("yangi brend slug + T5", (await page.textContent("body")).includes("Brend yaratildi. Endi ma'lumot fayllarini yuklang."));
ok("paket 8/4/12", (await page.textContent(".stats")).includes("8 · 4 · 12"));
await page.screenshot({ path: path.join(os.tmpdir(), "d1.png"), fullPage: true });
// fayllar
await page.setInputFiles(".drop input[type=file]", [`${FX}/bahor-intervyu.srt`, `${FX}/menyu.docx`, `${FX}/haqida.pdf`]);
await page.waitForSelector("text=3 ta fayl yuklandi", { timeout: 20000 }).catch(() => {});
await page.waitForSelector(".tbl >> text=haqida.pdf", { timeout: 10000 }).catch(() => {});
const tbl = await page.textContent(".tbl");
ok("3 fayl jadvalda, matn ajratilgan", ["bahor-intervyu.srt", "menyu.docx", "haqida.pdf"].every((f) => tbl.includes(f)) && !tbl.includes("matn yo'q"), tbl.slice(0, 300));
await page.screenshot({ path: path.join(os.tmpdir(), "d2.png"), fullPage: true });
// noto'g'ri fayl
await page.setInputFiles(".drop input[type=file]", [`${FX}/logo.svg`]);
await page.waitForTimeout(1500);
ok("noto'g'ri tur rad etildi", (await page.textContent("body")).includes("faqat .srt, .txt, .md, .pdf, .docx"));
// instruksiya
await page.click("text=✍ Instruksiya"); await page.waitForSelector("textarea");
await page.fill("textarea", "## Ovoz\n- samimiy\n## Mumkin emas\n- arzon so'zi");
await page.click("button:has-text('Saqlash')"); await page.waitForSelector("text=Saqlandi.");
await page.reload(); ok("instruksiya saqlandi", (await page.inputValue("textarea")).includes("arzon so'zi"));
// brand kit
await page.click("text=🎨 Brand Kit"); await page.waitForSelector(".slide");
const hexIn = page.locator(".g5 .colrow input.input").first();
await hexIn.fill("#E07A5F");
await page.locator("select").first().selectOption("Playfair Display");
await page.click(".seg button:has-text('bold')");
await page.setInputFiles(".kit input[type=file]", `${FX}/logo.svg`); await page.waitForSelector("text=Logo yuklandi.");
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(os.tmpdir(), "d3.png"), fullPage: true });
await hexIn.fill("#zzz"); await page.click(".kit button:has-text('Saqlash')");
ok("noto'g'ri HEX rad etildi", (await page.textContent(".kit")).includes("Rang noto'g'ri"));
await hexIn.fill("#E07A5F"); await page.locator(".g3 input[type=number]").first().fill("10");
await page.click(".kit button:has-text('Saqlash')"); await page.waitForSelector(".kit >> text=Saqlandi.");
await page.reload(); await page.waitForSelector(".slide");
ok("kit saqlandi", (await page.inputValue(".g5 .colrow input.input >> nth=0")) === "#E07A5F" && (await page.textContent(".stats")).includes("10 · 4 · 12"));
const hf = await page.locator(".slide h3").first().evaluate((e) => getComputedStyle(e).fontFamily);
ok("jonli ko'rinish shrifti", hf.includes("Playfair"), hf);
const fontOk = await page.evaluate(() => document.fonts.check('700 30px "Playfair Display"'));
ok("Playfair lokal yuklandi", fontOk);
const svg = await (await page.request.get(page.url().split("/brendlar")[0] + (await page.locator(".bhead .logo img").getAttribute("src")))).text();
ok("SVG tozalandi (script/onload yo'q)", !/script|onload/i.test(svg), svg.slice(0, 120));
// bilim bazasi
await page.click("text=📘 Bilim bazasi"); await page.waitForSelector("textarea");
ok("bo'sh KB xabari T11", (await page.textContent("body")).includes("Bilim bazasi bo'sh."));
await page.fill("textarea", "# Bahor — bilim bazasi\n\n## 1. Qisqacha\nOilaviy kafe [haqida.pdf]\n\n## 2. Mahsulotlar\n- chizkeyk ~45 ming [bahor-intervyu.srt]\n");
await page.click("button:has-text('Saqlash')"); await page.waitForTimeout(1200);
await page.fill("textarea", "# Bahor — bilim bazasi v2\n\n## 1. Qisqacha\nOilaviy kafe\n\n## 2\n-\n");
await page.click("button:has-text('Saqlash')"); await page.waitForTimeout(1200); await page.reload();
ok("KB tarix (1 nusxa)", (await page.textContent("body")).includes("Oldingi nusxalar (1)"));
// sozlamalar
await page.click("text=⚙ Sozlamalar"); await page.selectOption("#bt", "internal"); await page.fill("#bp", "31");
await page.click(".modal button:has-text('Saqlash')"); await page.waitForTimeout(800);
ok("to'lov kuni 1–28 tekshiruvi", (await page.locator(".modal").count()) === 1 && !(await page.locator("#bp").evaluate((e) => e.checkValidity())));
await page.fill("#bp", "10"); await page.fill("#btm", "Malika (menejer), Jasur (dizayner)");
await page.click(".modal button:has-text('Saqlash')"); await page.waitForSelector(".modal >> text=Saqlandi.");
await page.waitForTimeout(900); await page.reload();
ok("sozlamalar saqlandi (Ichki)", (await page.textContent(".stats")).includes("Ichki"));
// analyst: fayl yo'q brend → T40
// arxiv
await page.click(".bhead button[aria-label=Amallar]"); await page.click(".menu >> text=Arxivlash");
await page.click(".modal button:has-text('Arxivlash')"); await page.waitForTimeout(1000);
ok("arxivlandi", (await page.textContent("body")).includes("Brend arxivda"));
await page.goto(B + "/brendlar"); ok("faol filtrda ko'rinmaydi", !(await page.textContent("body")).includes("Bahor kafesi"));
await page.goto(B + "/brendlar?f=archived"); ok("arxiv filtrda bor", (await page.textContent("body")).includes("Bahor kafesi"));
await page.screenshot({ path: path.join(os.tmpdir(), "d4.png"), fullPage: true });
// mobil
const m = await br.newPage({ viewport: { width: 390, height: 844 } });
await m.context().addCookies(await page.context().cookies());
for (const t of ["files", "kit", "kb", "instr"]) {
  await m.goto(B + "/brendlar/bahor-kafesi?tab=" + t);
  const w = await m.evaluate(() => document.documentElement.scrollWidth);
  ok("mobil 390 surishsiz: " + t, w <= 392, String(w));
}
await m.goto(B + "/brendlar/bahor-kafesi?tab=kit"); await m.screenshot({ path: path.join(os.tmpdir(), "d5.png"), fullPage: true });
// o'chirish (admin)
await page.goto(B + "/brendlar?f=archived");
await page.click(".card:has-text('Bahor kafesi') button[aria-label=Amallar]"); await page.click(".menu >> text=O'chirish");
await page.fill(".modal input", "Bahor kafesi"); await page.click(".modal button:has-text(\"O'chirish\")");
await page.waitForURL(/\/brendlar$/); await page.goto(B + "/brendlar?f=all");
ok("admin o'chirdi", !(await page.textContent("body")).includes("Bahor kafesi"));
// rahbar: o'chirish yo'q
const c = await (await br.newContext()).newPage();
await c.goto(B + "/login"); await c.fill('input[name=login]', "sevara"); await c.fill('input[name=password]', process.env.TEST_PW);
await c.click("button[type=submit], button:has-text('Kirish')"); await c.waitForURL((u) => !u.pathname.startsWith("/login"));
await c.goto(B + "/brendlar"); await c.locator("button[aria-label=Amallar]").first().click();
ok("rahbarda O'chirish yo'q", (await c.locator(".menu >> text=O'chirish").count()) === 0);
await br.close();
console.log(res.map((r) => r.join(" | ")).join("\n"));
console.log(`\n${res.filter((r) => r[0] === "PASS").length}/${res.length}`);
