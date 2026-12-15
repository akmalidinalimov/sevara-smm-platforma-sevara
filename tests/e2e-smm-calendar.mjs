import path from "node:path"; import os from "node:os"; import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
const B = (process.env.BASE_URL ?? "http://localhost:3100"); const res = []; const ok = (n, c, x = "") => res.push([c ? "PASS" : "FAIL", n, x]);
const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const page = await br.newPage({ viewport: { width: 1360, height: 900 } });
page.on("pageerror", (e) => res.push(["FAIL", "JS xato", e.message.slice(0, 200)]));
await page.goto(B + "/login"); await page.fill('input[name=login]', "admin"); await page.fill('input[name=password]', process.env.TEST_PW);
await page.click("button[type=submit], button:has-text('Kirish')"); await page.waitForURL((u) => !u.pathname.startsWith("/login"));
await page.goto(B + "/smm?brand=greenleaf&month=2027-01");
ok("T17 bo'sh reja", (await page.textContent("body")).includes("Bu oy uchun reja yo'q."));
await page.click("text=Oylik reja yaratish");
await page.waitForSelector("table.tbl tbody tr", { timeout: 30000 });
await page.waitForTimeout(500);
const rows = await page.locator("table.tbl tbody tr").count();
ok("F8: 24 band", rows === 24, String(rows));
ok("paket 8/8 4/4 12/12", (await page.textContent(".card.row")).replace(/\s+/g, " ").includes("Post/karusel 8/8 · Reels 4/4 · Stories 12/12"), await page.textContent(".card.row"));
const dates = await page.locator("table.tbl tbody tr td:nth-child(2)").allTextContents();
ok("hammasi yanvar sanalarida", dates.every((d) => /\.01 /.test(d)), dates.slice(0, 4).join(","));
const times = await page.locator("table.tbl tbody tr td:nth-child(3)").allTextContents();
ok("vaqt qo'yilgan (R15)", times.every((t) => /^\d\d:\d\d$/.test(t.trim())));
ok("strategiya ko'rinadi", (await page.textContent("body")).includes("Direct murojaatlarini 30% oshirish"));
await page.screenshot({ path: path.join(os.tmpdir(), "e1.png"), fullPage: true });
// 3 tasini ishlab chiqarishga — zanjir startChain (stub: carousel-designer qo'llab-quvvatlamaydi → xato bo'ladi, faqat holat tekshiriladi)
// Qayta yaratish: 2 tasini qo'lda draft qilamiz (DB orqali) — keyin jami 24 qolishi kerak
const D = (await import("better-sqlite3")).default;
const db = new D(process.env.TEST_DB ?? "data/app.db");
const ids = db.prepare("select id from ContentItem where planMonth='2027-01' and brandId=2 order by id limit 3").all().map((r) => r.id);
db.prepare(`update ContentItem set status='draft' where id in (${ids.join(",")})`).run();
await page.reload(); await page.click("text=Rejani qayta yaratish");
ok("T16 tasdiq", (await page.textContent(".modal")).includes("Faqat \"G'oya\" holatidagi bandlar almashtiriladi"));
await page.click(".modal button:has-text('Qayta yaratish')");
await page.waitForTimeout(6000); await page.reload(); await page.waitForSelector("table.tbl tbody tr");
const rows2 = await page.locator("table.tbl tbody tr").count();
const kept = db.prepare(`select count(*) c from ContentItem where id in (${ids.join(",")})`).get().c;
ok("F8 qayta: draftlar saqlandi, jami 24", rows2 === 24 && kept === 3, `${rows2} / kept ${kept}`);
// auditoriya faolligi
const cell = page.locator(".act button").first(); const v0 = await cell.textContent();
await cell.click(); await page.click(".card:has-text('Auditoriya faolligi') button:has-text('Saqlash')");
await page.waitForSelector(".card:has-text('Auditoriya faolligi') >> text=Saqlandi.");
await page.reload(); ok("faollik saqlandi", (await page.locator(".act button").first().textContent()) === String((Number(v0) + 1) % 4));
// kalendar
await page.goto(B + "/kalendar?brand=greenleaf&month=2027-01");
const n = await page.locator(".ci:not(:has-text(\"F-sinov\"))").count(); ok("kalendarda 24 kartochka", n === 24, String(n));
await page.screenshot({ path: path.join(os.tmpdir(), "e2.png"), fullPage: true });
const first = page.locator(".ci:not(:has-text(\"F-sinov\"))").first(); const id = (await first.getAttribute("href")).split("/").pop();
const target = page.locator('.day[data-date="2027-01-20"]');
await first.dragTo(target); await page.waitForTimeout(1500);
const nd = db.prepare("select plannedDate d, plannedTime t from ContentItem where id=?").get(Number(id));
ok("F15 drag-drop sana", nd.d === "2027-01-20", JSON.stringify(nd));
await page.goto(B + "/smm?brand=greenleaf&month=2027-01");
ok("S5 jadvalida yangi sana", (await page.textContent("table")).includes("20.01"));
// filtr
await page.goto(B + "/kalendar?brand=greenleaf&month=2027-01&f=reels");
ok("format filtri", (await page.locator(".ci").count()) === 4);
// hafta
await page.goto(B + "/kalendar?brand=greenleaf&month=2027-01&view=week&start=2027-01-04");
ok("hafta ko'rinishi 7 kun", (await page.locator(".wk .day").count()) === 7);
// mobil
const m = await br.newPage({ viewport: { width: 390, height: 844 } }); await m.context().addCookies(await page.context().cookies());
for (const u of ["/smm?brand=greenleaf&month=2027-01", "/kalendar?brand=greenleaf&month=2027-01", "/kalendar?view=week&start=2027-01-04"]) {
  await m.goto(B + u); const w = await m.evaluate(() => document.documentElement.scrollWidth); ok("mobil surishsiz " + u, w <= 392, String(w));
}
await m.goto(B + "/smm?brand=greenleaf&month=2027-01"); await m.screenshot({ path: path.join(os.tmpdir(), "e3.png"), fullPage: false });
await br.close();
console.log(res.map((r) => r.join(" | ")).join("\n")); console.log(`${res.filter((r) => r[0] === "PASS").length}/${res.length}`);
