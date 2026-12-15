// Jonli platformadan ustoz/yangi o'rnatish uchun ma'lumot paketini (malumot/) tayyorlash. Jonli bazaga YOZMAYDI.
// Natija: <out>/app.db (nusxa, parollar va sessiyalar olib tashlangan) va <out>/media (DATA_DIR/media nusxasi).
// Ishlatish (jonli platforma papkasida yoki --db/--media bilan):
//   node scripts/malumot-tayyorlash.mjs --out D:\paket\malumot [--db data/app.db] [--media ../ai-smm-data/media]
// Keyin <out> papkasini zipdagi platforma ildiziga "malumot" nomi bilan qo'ying; ornatish.ps1 o'zi tiklaydi.
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const env = Object.fromEntries((fs.existsSync(".env") ? fs.readFileSync(".env", "utf8") : "").split(/\r?\n/)
  .map((l) => l.match(/^\s*([A-Z_]+)\s*=\s*"?(.*?)"?\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const dbPath = path.resolve(arg("--db", (env.DATABASE_URL || "file:./data/app.db").replace(/^file:/, "")));
const media = path.resolve(arg("--media", path.join(env.DATA_DIR || "../ai-smm-data", "media")));
const out = arg("--out");
if (!out) { console.error("--out <papka> kerak"); process.exit(1); }
if (fs.existsSync(path.join(out, "app.db"))) { console.error(`${out}\\app.db allaqachon bor — boshqa papka tanlang`); process.exit(1); }
fs.mkdirSync(out, { recursive: true });

// 1) izchil nusxa (platforma ishlab tursa ham) — SQLite backup API, manba faqat o'qiladi
const src = new Database(dbPath, { readonly: true, fileMustExist: true });
await src.backup(path.join(out, "app.db"));
src.close();

// 2) nusxani tozalash: parollar, sessiyalar, shaxsiy UI sozlamalari
const db = new Database(path.join(out, "app.db"));
const has = (t) => !!db.prepare("select 1 from sqlite_master where type='table' and name=?").get(t);
db.prepare("update User set passwordHash = 'tiklash$kerak'").run();
db.prepare("update User set name = 'Admin' where login = 'admin'").run();
if (has("Session")) db.prepare("delete from Session").run();
if (has("UserPrefs")) db.prepare("delete from UserPrefs").run();
if (has("AuditLog")) db.prepare("update AuditLog set actor = 'Admin' where actor not in (select name from User where login <> 'admin')").run();
db.pragma("journal_mode = DELETE");
db.exec("VACUUM");
const cnt = (t) => (has(t) ? db.prepare(`select count(*) n from "${t}"`).get().n : 0);
console.log(`Baza: brend ${cnt("Brand")}, g'oya ${cnt("CfIdea")}, kontent ${cnt("ContentItem")}, mahsulot ${cnt("Product")}, media yozuv ${cnt("MediaAsset")}`);
db.close();

// 3) media nusxasi
let n = 0;
const copy = (a, b) => {
  if (!fs.existsSync(a)) return;
  fs.mkdirSync(b, { recursive: true });
  for (const e of fs.readdirSync(a, { withFileTypes: true })) {
    if (e.isDirectory()) copy(path.join(a, e.name), path.join(b, e.name));
    else { fs.copyFileSync(path.join(a, e.name), path.join(b, e.name)); n++; }
  }
};
copy(media, path.join(out, "media"));
console.log(`Media: ${n} ta fayl. Paket: ${path.resolve(out)}`);
