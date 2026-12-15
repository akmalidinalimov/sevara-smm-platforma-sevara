import path from "node:path"; import os from "node:os"; import { fileURLToPath } from "node:url";
// G sinovi: SPEC misollari — Greenleaf R7 (4+2)/24 = 25.0%, R8 jami 24/6/2, ER 5.2% va 3.1%; vazifalar bloklari
import { execSync } from "node:child_process";
execSync(`node "${fileURLToPath(new URL("./seed-h.mjs", import.meta.url))}"`);
const D = (await import("better-sqlite3")).default;
const db = new D((process.env.TEST_DB ?? "data/app.db")); db.pragma("foreign_keys = ON");
db.prepare("delete from ContentItem where title like 'G-sinov%' or title like 'F-sinov%'").run();
db.prepare("delete from BrandMonthStat").run();
db.prepare("delete from AgentRun where purpose='report'").run();
db.prepare("update Brand set pkgPosts=8, pkgReels=4, pkgStories=12").run();
const G = db.prepare("select id from Brand where slug='greenleaf'").get().id;
const S = db.prepare("select id from Brand where slug='sevara-shuhratbekovna'").get().id;
const today = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
const now = new Date().toISOString();
const mk = (brandId, title, format, status, plannedDate, extra = {}) => {
  const id = db.prepare("insert into ContentItem (brandId, format, title, status, chainState, plannedDate, plannedTime, dueDate, publishedAt, publishedUrl, createdAt, updatedAt, source, planItem, pillar) values (?, ?, ?, ?, 'done', ?, '12:30', ?, ?, ?, ?, ?, 'agency', 0, 'Ta''lim')")
    .run(brandId, format, title, status, plannedDate, extra.due ?? null, extra.pub ?? null, extra.pub ? "https://instagram.com/p/x" : null, now, now).lastInsertRowid;
  return Number(id);
};
const ids = {};
// 4 approved + 2 published (dekabr) → R7 25.0%
ids.a1 = mk(G, "G-sinov tasdiqlangan 1", "carousel", "approved", "2026-12-20");
ids.a2 = mk(G, "G-sinov tasdiqlangan 2", "post", "approved", "2026-12-22");
ids.a3 = mk(G, "G-sinov tasdiqlangan 3", "stories", "approved", "2026-12-24");
ids.today = mk(G, "G-sinov bugun joylanadi", "reels", "approved", today);
ids.p1 = mk(G, "G-sinov joylangan ER 5.2", "carousel", "published", "2026-12-03", { pub: "2026-12-03T08:00:00.000+00:00" });
ids.p2 = mk(G, "G-sinov joylangan ER 3.1", "reels", "published", "2026-12-05", { pub: "2026-12-05T08:00:00.000+00:00" });
// o'tgan oy (solishtirish uchun)
ids.nov = mk(G, "G-sinov noyabr", "carousel", "published", "2026-11-20", { pub: "2026-11-20T08:00:00.000+00:00" });
// vazifalar
ids.review = mk(G, "G-sinov ichki tasdiqda", "post", "in_review", "2026-12-28");
ids.client = mk(G, "G-sinov mijozda 3 kun", "carousel", "client_review", "2026-12-29");
ids.late = mk(S, "G-sinov kechikkan", "post", "draft", "2026-12-02");
db.prepare("insert into StatusChange (itemId, `from`, `to`, actorName, source, createdAt) values (?, 'in_review', 'client_review', 'Sevara', 'user', ?)").run(ids.client, new Date(Date.now() - 72 * 3600e3).toISOString());
const met = db.prepare("insert into ContentMetric (itemId, reach, likes, comments, saves, shares, views, profileVisits, follows, dms, updatedAt) values (?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)");
met.run(ids.p2, 10000, 200, 20, 80, 10, 15000, 4, now);
met.run(ids.nov, 10000, 100, 10, 100, 10, 12000, 2, now);
db.prepare("insert into BrandMonthStat (brandId, month, followersStart, followersEnd, dmsTotal, summary, recsJson, updatedAt) values (?, '2026-11', 5000, 5200, NULL, '', '[]', ?)").run(G, now);
console.log(JSON.stringify({ G, S, ...ids }));
