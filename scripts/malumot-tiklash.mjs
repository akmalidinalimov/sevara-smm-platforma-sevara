// Sevara ma'lumot paketini (malumot/) yangi o'rnatishga tiklash.
// malumot/app.db  -> .env dagi DATABASE_URL (odatda data/app.db) — faqat u yerda baza HALI YO'Q bo'lsa
// malumot/media/  -> DATA_DIR/media (mavjud fayllar ustidan yozilmaydi)
// Keyin: `npx prisma migrate deploy` (yangi jadvallar qo'shiladi), so'ng `node scripts/malumot-tiklash.mjs --parol`
// admin va sevara parolini .env dagi ADMIN_INITIAL_PASSWORD ga o'rnatadi (paketda parollar yo'q).
// Ishlatish (platforma papkasida):
//   node scripts/malumot-tiklash.mjs           # baza + media nusxasi
//   node scripts/malumot-tiklash.mjs --parol   # parollarni o'rnatish (migratsiyadan keyin)
// Takror yuritish xavfsiz: mavjud bazaga tegmaydi.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const ROOT = process.cwd();
const env = Object.fromEntries((fs.existsSync(".env") ? fs.readFileSync(".env", "utf8") : "").split(/\r?\n/)
  .map((l) => l.match(/^\s*([A-Z_]+)\s*=\s*"?(.*?)"?\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const SRC = path.join(ROOT, "malumot");
const dbPath = path.resolve(ROOT, (env.DATABASE_URL || "file:./data/app.db").replace(/^file:/, ""));
const DATA_DIR = path.resolve(ROOT, env.DATA_DIR || "../ai-smm-data");

if (!fs.existsSync(path.join(SRC, "app.db"))) { console.log("malumot/app.db yo'q — toza baza bilan davom etiladi."); process.exit(0); }

if (process.argv.includes("--parol")) {
  const pw = env.ADMIN_INITIAL_PASSWORD;
  if (!pw) { console.error("XATO: .env da ADMIN_INITIAL_PASSWORD yo'q."); process.exit(1); }
  const Database = (await import("better-sqlite3")).default;
  const db = new Database(dbPath);
  const hash = (p) => { const s = crypto.randomBytes(16).toString("hex"); return `scrypt$${s}$${crypto.scryptSync(p, s, 64).toString("hex")}`; };
  const rows = db.prepare("select id, login from User where passwordHash = 'tiklash$kerak'").all();
  for (const r of rows) db.prepare("update User set passwordHash = ? where id = ?").run(hash(pw), r.id);
  db.close();
  console.log(rows.length ? `Parol o'rnatildi: ${rows.map((r) => r.login).join(", ")}` : "Parollar allaqachon o'rnatilgan.");
  process.exit(0);
}

if (fs.existsSync(dbPath) && fs.statSync(dbPath).size > 0) {
  console.log(`Baza allaqachon bor (${dbPath}) — tegilmadi.`);
} else {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  fs.copyFileSync(path.join(SRC, "app.db"), dbPath);
  fs.chmodSync(dbPath, 0o644);
  console.log(`Baza tiklandi: ${dbPath}`);
}

let n = 0;
const copyDir = (from, to) => {
  if (!fs.existsSync(from)) return;
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) copyDir(a, b);
    else if (!fs.existsSync(b)) { fs.copyFileSync(a, b); n++; }
  }
};
copyDir(path.join(SRC, "media"), path.join(DATA_DIR, "media"));
console.log(`Media: ${n} ta fayl -> ${path.join(DATA_DIR, "media")}`);
