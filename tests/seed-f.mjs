// F sinovi uchun tayyor natijali kontentlar (slaydlar + caption)
import fs from "node:fs"; import path from "node:path";
const D = (await import("better-sqlite3")).default;
const db = new D(process.env.TEST_DB ?? "data/app.db"); db.pragma("foreign_keys = ON");
const MEDIA = process.env.MEDIA_DIR || path.join(process.env.DATA_DIR || "../ai-smm-data", "media");
const SRC = "tests/fixtures/slides";
db.prepare("delete from ContentItem where title like 'F-sinov%'").run();
db.prepare("delete from ClientLink").run();
const mk = (brandId, slug, title, status, due) => {
  const now = new Date().toISOString();
  const id = db.prepare("insert into ContentItem (brandId, format, title, status, chainState, plannedDate, plannedTime, dueDate, createdAt, updatedAt, source, planItem, pillar) values (?, 'carousel', ?, ?, 'done', '2027-01-12', '12:30', ?, ?, ?, 'agency', 0, '')").run(brandId, title, status, due, now, now).lastInsertRowid;
  const rel = `${slug}/${id}/r0`; fs.mkdirSync(path.join(MEDIA, rel), { recursive: true });
  const slides = [1, 2, 3].map((n) => { const f = `slide-0${n}.png`; fs.copyFileSync(path.join(SRC, `slide-0${n}.png`), path.join(MEDIA, rel, f)); return { n, png: `${rel}/${f}`, headline: `Slayd ${n}`, body: "", html_path: "x" }; });
  db.prepare("insert into ContentVersion (itemId, kind, payloadJson, isCurrent, createdBy, createdAt) values (?, 'slides', ?, 1, 'carousel-designer', ?)").run(id, JSON.stringify({ title, slides }), now);
  db.prepare("insert into ContentVersion (itemId, kind, payloadJson, isCurrent, createdBy, createdAt) values (?, 'caption', ?, 1, 'copywriter', ?)").run(id, JSON.stringify({ instagram: { first_line: "Birinchi qator", caption: "Birinchi qator\n\nShampunni to'g'ri tanlang.", hashtags: ["#greenleaf", "#soch"], char_count: 40 }, telegram: { text: "TG matni", char_count: 8 } }), now);
  return Number(id);
};
const ids = { A: mk(2, "greenleaf", "F-sinov A", "draft", "2026-12-01"), B: mk(2, "greenleaf", "F-sinov B", "in_review", null), C: mk(1, "sevara-shuhratbekovna", "F-sinov C", "in_review", null) };
db.prepare("update Brand set clientApproval=1 where id=2").run();
db.prepare("update Brand set clientApproval=0 where id=1").run();
console.log(JSON.stringify(ids));
