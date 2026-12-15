// brend-eksport.mjs faylini YANGI (toza) bazaga yuklash. Mavjud yozuvlarni o'chirmaydi:
// brend slug bo'yicha yangilanadi yoki yaratiladi; seriya nomi, mahsulot kodi, kuzatuv handle bo'yicha takror qo'shilmaydi.
// Avtopilot va Claude sarflaydigan avto ishlar O'CHIQ holda yoziladi.
// Ishlatish (platforma o'chiq holda, "npx prisma migrate deploy" dan keyin):
//   node scripts/brend-import.mjs brendlar-eksport.json [--db data/app.db]
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const file = process.argv[2];
if (!file || !fs.existsSync(file)) { console.error("Ishlatish: node scripts/brend-import.mjs <brendlar-eksport.json>"); process.exit(1); }
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = process.cwd();
const env = Object.fromEntries((fs.existsSync(".env") ? fs.readFileSync(".env", "utf8") : "").split(/\r?\n/)
  .map((l) => l.match(/^\s*([A-Z_]+)\s*=\s*"?(.*?)"?\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const dbPath = path.resolve(ROOT, arg("--db", (env.DATABASE_URL || "file:./data/app.db").replace(/^file:/, "")));
const MEDIA_DIR = path.join(path.resolve(ROOT, env.DATA_DIR || "../ai-smm-data"), "media");
const PACK = path.join(ROOT, "agents-pack");

const data = JSON.parse(fs.readFileSync(file, "utf8"));
if (data.kind !== "ai-smm-brendlar") { console.error("Bu brend eksport fayli emas."); process.exit(1); }
if (!fs.existsSync(dbPath)) { console.error("Baza topilmadi:", dbPath, "— avval: npx prisma migrate deploy"); process.exit(1); }
const db = new Database(dbPath);
const cols = (t) => db.prepare(`pragma table_info("${t}")`).all().map((c) => c.name);
const has = (t) => cols(t).length > 0;
const pick = (t, o) => { const c = new Set(cols(t)); return Object.fromEntries(Object.entries(o).filter(([k]) => c.has(k))); };
const insert = (t, o) => { const r = pick(t, o); const k = Object.keys(r); return db.prepare(`insert into "${t}" (${k.map((x) => `"${x}"`).join(",")}) values (${k.map(() => "?").join(",")})`).run(...Object.values(r)).lastInsertRowid; };
const update = (t, o, where, ...p) => { const r = pick(t, o); const k = Object.keys(r); if (k.length) db.prepare(`update "${t}" set ${k.map((x) => `"${x}"=?`).join(",")} where ${where}`).run(...Object.values(r), ...p); };
const now = Date.now();

const run = db.transaction(() => {
  for (const b of data.brands) {
    const ex = db.prepare("select id from Brand where slug=?").get(b.slug);
    const brandRow = { ...b.brand, updatedAt: now };
    let id;
    if (ex) { id = ex.id; update("Brand", brandRow, "id=?", id); } else id = Number(insert("Brand", brandRow));
    const one = (t, o) => { if (!o || !has(t)) return; const r = { ...o, brandId: id, updatedAt: now };
      if (db.prepare(`select 1 from "${t}" where brandId=?`).get(id)) update(t, r, "brandId=?", id); else insert(t, r); };
    one("CfBrandProfile", b.profile);
    one("CfSetting", b.setting && { ...b.setting, autopilot: 0 });
    one("KfBrand", b.kf && { ...b.kf, nightOn: 0, bestOn: 0, autoRetry: 0 });
    let s = 0, p = 0, r = 0;
    for (const x of b.series) if (!db.prepare("select 1 from CfSeries where brandId=? and name=?").get(id, x.name)) { insert("CfSeries", { ...x, brandId: id }); s++; }
    for (const x of b.products) {
      const row = { ...x, brandId: id, updatedAt: now };
      if (db.prepare("select 1 from Product where brandId=? and code=?").get(id, x.code)) update("Product", row, "brandId=? and code=?", id, x.code); else insert("Product", row); p++;
    }
    if (has("KzAccount")) for (const x of b.rivals) if (!db.prepare("select 1 from KzAccount where brandId=? and handle=?").get(id, x.handle)) { insert("KzAccount", { ...x, brandId: id, updatedAt: now }); r++; }
    const bd = path.join(PACK, "brands", b.slug);
    for (const [f, txt] of Object.entries(b.files)) { const abs = path.join(bd, f); if (!abs.startsWith(bd + path.sep)) continue; fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, txt); }
    console.log(`${b.slug}: brend ${ex ? "yangilandi" : "yaratildi"}, seriya +${s}, mahsulot ${p}, kuzatuv +${r}, fayllar ${Object.keys(b.files).length}`);
  }
});
run();
db.close();
let m = 0;
for (const [rel, b64] of Object.entries(data.media || {})) {
  const abs = path.join(MEDIA_DIR, rel);
  if (!abs.startsWith(MEDIA_DIR)) continue;
  fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, Buffer.from(b64, "base64")); m++;
}
console.log(`Media fayllar: ${m} -> ${MEDIA_DIR}. Tayyor. Platformani yoqing va Brendlar sahifasini tekshiring.`);
