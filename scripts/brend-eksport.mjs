// Brend profillarini bitta faylga eksport qilish (toza bazaga ko'chirish uchun).
// Faqat profil sozlamalari: Brand, savolnoma+DNK, seriyalar, zavod/oqim sozlamalari, mahsulot banki, kuzatuv akkauntlari,
// logo va mahsulot rasmlari, agents-pack/brands/<slug>/*.md|json. G'oyalar, kontent, moliya, agent ishlari, kutubxona O'TMAYDI.
// Ishlatish (platforma papkasida, platforma o'chiq bo'lishi shart emas — faqat o'qiydi):
//   node scripts/brend-eksport.mjs [--db data/app.db] [--out brendlar-eksport.json] [--slugs sevara-shuhratbekovna,greenleaf]
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = process.cwd();
const env = Object.fromEntries((fs.existsSync(".env") ? fs.readFileSync(".env", "utf8") : "").split(/\r?\n/)
  .map((l) => l.match(/^\s*([A-Z_]+)\s*=\s*"?(.*?)"?\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const dbUrl = arg("--db", (env.DATABASE_URL || "file:./data/app.db").replace(/^file:/, ""));
const out = arg("--out", "brendlar-eksport.json");
const slugs = (arg("--slugs", "sevara-shuhratbekovna,greenleaf")).split(",").map((s) => s.trim()).filter(Boolean);
const DATA_DIR = path.resolve(ROOT, env.DATA_DIR || "../ai-smm-data");
const MEDIA_DIR = path.join(DATA_DIR, "media");
const PACK = path.join(ROOT, "agents-pack");

const dbPath = path.resolve(ROOT, dbUrl);
if (!fs.existsSync(dbPath)) { console.error("Baza topilmadi:", dbPath); process.exit(1); }
const db = new Database(dbPath, { readonly: true });
const has = (t) => !!db.prepare("select 1 from sqlite_master where type='table' and name=?").get(t);
const rows = (t, where, ...p) => (has(t) ? db.prepare(`select * from "${t}" where ${where}`).all(...p) : []);
const strip = (r, ...k) => { const o = { ...r }; for (const x of ["id", ...k]) delete o[x]; return o; };
const media = {};
const addMedia = (rel) => {
  if (!rel || media[rel]) return;
  const abs = path.join(MEDIA_DIR, rel);
  if (fs.existsSync(abs) && fs.statSync(abs).isFile()) media[rel] = fs.readFileSync(abs).toString("base64");
};

const brands = [];
for (const slug of slugs) {
  const b = db.prepare("select * from Brand where slug=?").get(slug);
  if (!b) { console.error(`Brend yo'q: ${slug} — o'tkazib yuborildi`); continue; }
  addMedia(b.logoPath);
  const products = rows("Product", "brandId=?", b.id).map((r) => strip(r, "brandId"));
  for (const p of products) for (const k of ["imagePath", "origPath", "img1x1", "img4x5"]) addMedia(p[k]);
  const files = {};
  const bd = path.join(PACK, "brands", slug);
  if (fs.existsSync(bd)) for (const f of fs.readdirSync(bd)) {
    if (/\.(md|json)$/.test(f) && fs.statSync(path.join(bd, f)).isFile()) files[f] = fs.readFileSync(path.join(bd, f), "utf8");
  }
  const pj = path.join(bd, "products", "products.json");
  if (fs.existsSync(pj)) files["products/products.json"] = fs.readFileSync(pj, "utf8");
  brands.push({
    slug,
    brand: strip(b),
    profile: rows("CfBrandProfile", "brandId=?", b.id).map((r) => strip(r, "brandId"))[0] ?? null,
    setting: rows("CfSetting", "brandId=?", b.id).map((r) => ({ ...strip(r, "brandId"), lastJson: "{}" }))[0] ?? null,
    kf: rows("KfBrand", "brandId=?", b.id).map((r) => ({ ...strip(r, "brandId"), stateJson: "{}", bestJson: "[]", favStyles: "[]" }))[0] ?? null,
    series: rows("CfSeries", "brandId=?", b.id).map((r) => strip(r, "brandId")),
    products,
    rivals: rows("KzAccount", "brandId=?", b.id).map((r) => strip(r, "brandId")),
    files,
  });
}
db.close();
const payload = { kind: "ai-smm-brendlar", version: 1, at: new Date().toISOString(), brands, media };
fs.writeFileSync(out, JSON.stringify(payload));
for (const b of brands) console.log(`${b.slug}: seriya ${b.series.length}, mahsulot ${b.products.length}, kuzatuv ${b.rivals.length}, DNK ${b.files["dnk.md"] ? "bor" : "yo'q"}, savolnoma ${b.profile ? "bor" : "yo'q"}`);
console.log(`Media fayllar: ${Object.keys(media).length}. Fayl: ${path.resolve(out)}`);
