// RU qamrovi: har sahifada tarjima qilinmay qolgan ko'rinadigan matnlar
import { chromium } from "playwright";
const B = (process.env.BASE_URL ?? "http://localhost:3100"); const PW = process.env.TEST_PW;
const D = (await import("better-sqlite3")).default;
const db = new D((process.env.TEST_DB ?? "data/app.db"));
const item = db.prepare("select id from ContentItem where status in ('review','draft','client_review','approved') order by id desc limit 1").get();
const link = db.prepare("select token from ClientLink order by id desc limit 1").get();
const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const c = await br.newContext({ viewport: { width: 1360, height: 900 } });
await c.addCookies([{ name: "lang", value: "ru", url: B }]);
const p = await c.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.goto(B + "/login"); await p.fill("input[name=login]", process.argv[2] ?? "admin"); await p.fill("input[name=password]", PW); await p.click("form button:not([aria-pressed])"); await p.waitForURL((x) => !x.pathname.startsWith("/login"));
await p.goto(B + "/dashboard"); await p.click("[data-testid=langsw] button:has-text('RU')"); await p.waitForTimeout(2500);
const PAGES = ["/dashboard", "/vazifalar", "/yarat", "/smm?brand=greenleaf", "/kalendar", "/kalendar?view=week", "/pipeline", "/kutubxona", "/brendlar", "/brendlar/greenleaf?tab=files", "/brendlar/greenleaf?tab=instr", "/brendlar/greenleaf?tab=kit", "/brendlar/greenleaf?tab=kb", "/brendlar/greenleaf?tab=products", "/analitika", "/analitika?brand=greenleaf", "/analitika?tab=natijalar", "/hisobot?brand=greenleaf", "/sozlamalar?tab=korinish", "/sozlamalar?tab=valyuta", "/sozlamalar?tab=profil", "/sozlamalar?tab=ish", "/sozlamalar?tab=tizim", ...(item ? [`/kontent/${item.id}`] : [])];
const all = new Map();
for (const u of PAGES) {
  await p.goto(B + u); await p.waitForLoadState("networkidle"); await p.waitForTimeout(300);
  const left = await p.evaluate(() => {
    const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) {
      const t = n.nodeValue.trim(); const e = n.parentElement;
      if (!t || !/[a-z]{3,}/.test(t) || !e || e.closest("script,style,textarea,[data-notr],.caption,.md,iframe")) continue;
      if (/[а-яё]/i.test(t) && !/\b(ta|va|uchun|bilan|yo'q|kerak)\b/.test(t)) continue;
      const r = e.getBoundingClientRect(); if (!r.width) continue;
      out.push(t.slice(0, 90));
    }
    for (const e of document.querySelectorAll("[placeholder],[title],[aria-label]")) for (const a of ["placeholder", "title", "aria-label"]) { const v = e.getAttribute(a); if (v && /[a-z]{3,}/.test(v) && !/[а-яё]/i.test(v)) out.push("@" + a + ": " + v.slice(0, 80)); }
    return out;
  });
  for (const t of left) { if (!all.has(t)) all.set(t, u); }
}
if (link) { await p.goto(`${B}/p/${link.token}`); }
await br.close();
console.log("JS xato:", errs.length, errs.slice(0, 3));
for (const [t, u] of all) console.log(u.padEnd(34), "|", t);
console.log("JAMI:", all.size);
