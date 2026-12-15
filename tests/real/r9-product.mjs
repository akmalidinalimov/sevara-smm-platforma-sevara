// R9: Mahsulot banki — 1 ta rasm (yorliqli) → nom yorliqdan, fon olib tashlangan, 1:1 va 4:5, manba
import fs from "node:fs"; import path from "node:path";
import { chromium } from "playwright";
import { db, B, ok, open, finish, DATA, pngSize, sleep } from "./common.mjs";
// Sinov rasmi: rangli fonda yorliqli shisha (yorliqda nom yozilgan)
const img = path.resolve("tests/real/out/r9-input.png");
{ const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined }); const p = await b.newPage({ viewport: { width: 900, height: 1200 } });
  await p.setContent(`<body style="margin:0;background:linear-gradient(135deg,#f4c27a,#e98a5c);height:1200px;display:flex;align-items:center;justify-content:center;font-family:Arial">
  <div style="width:300px;height:760px;border-radius:70px 70px 40px 40px;background:linear-gradient(90deg,#2f7d4a,#4fae6c,#2f7d4a);position:relative;box-shadow:0 30px 60px rgba(0,0,0,.35)">
  <div style="position:absolute;top:-90px;left:95px;width:110px;height:110px;background:#eee;border-radius:14px"></div>
  <div style="position:absolute;top:260px;left:20px;right:20px;background:#fff;border-radius:16px;padding:26px 10px;text-align:center">
  <div style="font-size:30px;font-weight:800;color:#2f7d4a">GREENLEAF</div><div style="font-size:26px;margin-top:10px;font-weight:700">Aloe Vera</div><div style="font-size:22px">Shampun</div><div style="font-size:16px;margin-top:8px;color:#666">500 ml</div></div></div></body>`);
  await p.screenshot({ path: img }); await b.close(); }
const before = db.prepare("select max(id) m from Product").get().m ?? 0;
const { br, page } = await open();
await page.goto(B + "/brendlar/greenleaf?tab=products");
await page.setInputFiles("#files", img);
const t0 = Date.now();
await page.click("button:has-text('⬆ Yuklash')");
let pr = null;
for (let i = 0; i < 90; i++) { await sleep(10000); pr = db.prepare("select * from Product where id>? order by id desc").get(before); if (pr && pr.status !== "processing") break; if (i % 3 === 0) await page.reload().catch(() => {}); }
ok("mahsulot qayta ishlandi", pr?.status === "ready" || pr?.status === "needs_info", `${pr?.status} ${pr?.error ?? ""} ${pr?.question ?? ""} · ${((Date.now() - t0) / 60e3).toFixed(1)} daq`);
ok("nom yorliqdan", pr?.nameSource === "label" && /aloe/i.test(pr?.name ?? ""), `${pr?.name} (${pr?.nameSource})`);
let cut = null; try { cut = fs.readFileSync(path.join(DATA, "media", pr.imagePath)); } catch { /* yo'q */ }
// fon olib tashlangan: PNG da alfa kanal va burchak shaffof
let transparent = false;
if (cut) { const sharp = (await import("sharp")).default; const { data, info } = await sharp(cut).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const a = (x, y) => data[(y * info.width + x) * 4 + 3]; transparent = [a(2, 2), a(info.width - 3, 2), a(2, info.height - 3), a(info.width - 3, info.height - 3)].every((v) => v < 20); }
ok("fon olib tashlangan (shaffof)", !!cut && transparent, pr?.imagePath);
const s1 = pr?.img1x1 ? pngSize(path.join(DATA, "media", pr.img1x1)) : null, s45 = pr?.img4x5 ? pngSize(path.join(DATA, "media", pr.img4x5)) : null;
ok("1:1 va 4:5", !!s1 && !!s45 && s1.w === s1.h && Math.abs(s45.w / s45.h - 0.8) < 0.01, `${JSON.stringify(s1)} ${JSON.stringify(s45)}`);
const dj = JSON.parse(pr?.dataJson ?? "{}");
ok("manba ko'rsatilgan", /source|manba|label|yorliq/i.test(JSON.stringify(dj)), JSON.stringify(dj).slice(0, 200));
await page.reload(); await page.waitForTimeout(2000); await page.screenshot({ path: "tests/real/out/r9.png", fullPage: true });
await br.close(); finish("R9");
