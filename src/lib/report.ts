/** F40 / S8: oylik hisobot ma'lumoti + HTML (ekranda ko'rish va PDF uchun bitta manba). Moliya YO'Q. */
import fs from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { goalRows } from "@/lib/goals";
import { STATE_UI } from "@/lib/m11";
import { MEDIA_DIR } from "@/lib/agent/paths";
import { parseKit } from "@/lib/brands";
import { countByPkg } from "@/lib/schedule";
import { FORMAT, monthName, shiftMonth } from "@/lib/labels";
import { er, monthRange } from "@/lib/stats";

export type Totals = { reach: number; views: number; saves: number; shares: number; dms: number; followers: number | null };

export function delta(cur: number | null, prev: number | null) {
  if (cur === null || prev === null || prev === 0) return null;
  return Math.round(((cur - prev) / prev) * 1000) / 10;
}

async function totalsFor(brandId: number, month: string) {
  const { from, to } = monthRange(month);
  const items = await db.contentItem.findMany({
    where: { brandId, status: "published", publishedAt: { gte: from, lt: to } },
    include: { metric: true },
    orderBy: { publishedAt: "asc" },
  });
  const st = await db.brandMonthStat.findUnique({ where: { brandId_month: { brandId, month } } });
  const sum = (k: "reach" | "views" | "saves" | "shares" | "dms") => items.reduce((a, i) => a + (i.metric?.[k] ?? 0), 0);
  const t: Totals = {
    reach: sum("reach"), views: sum("views"), saves: sum("saves"), shares: sum("shares"),
    dms: st?.dmsTotal ?? sum("dms"),
    followers: st?.followersStart != null && st?.followersEnd != null ? st.followersEnd - st.followersStart : null,
  };
  return { items, st, t };
}

export async function reportData(brandId: number, month: string) {
  const b = await db.brand.findUniqueOrThrow({ where: { id: brandId } });
  const { from, to } = monthRange(month);
  const cur = await totalsFor(brandId, month);
  const prev = await totalsFor(brandId, shiftMonth(month, -1));
  const inMonth = await db.contentItem.findMany({ where: { brandId, plannedDate: { startsWith: month } }, select: { format: true, status: true } });
  const appr = countByPkg(inMonth.filter((i) => i.status === "approved" || i.status === "published"));
  const pub = countByPkg(cur.items);
  const plan = { posts: b.pkgPosts, reels: b.pkgReels, stories: b.pkgStories };
  const rows = [
    { label: "Post / karusel", plan: plan.posts, approved: appr.posts, published: pub.posts },
    { label: "Reels", plan: plan.reels, approved: appr.reels, published: pub.reels },
    { label: "Stories", plan: plan.stories, approved: appr.stories, published: pub.stories },
  ];
  const withEr = cur.items.map((i) => ({ id: i.id, title: i.title, format: i.format, url: i.publishedUrl, date: i.publishedAt!, reach: i.metric?.reach ?? 0, er: er(i.metric) }));
  const top = withEr.filter((x) => x.er !== null).sort((a, b) => b.er! - a.er! || b.reach - a.reach).slice(0, 3);
  const runs = await db.agentRun.count({ where: { brandId, status: "succeeded", finishedAt: { gte: from, lt: to } } });
  let recs: string[] = [];
  try { recs = JSON.parse(cur.st?.recsJson || "[]"); } catch { /* */ }
  return {
    brand: { id: b.id, name: b.name, slug: b.slug, kit: parseKit(b.kitJson, b.name), logoPath: b.logoPath },
    month, rows, totals: cur.t, prevTotals: prev.t, hasPrev: prev.items.length > 0 || prev.st !== null,
    published: withEr, top, runs,
    stat: cur.st ? { followersStart: cur.st.followersStart, followersEnd: cur.st.followersEnd, dmsTotal: cur.st.dmsTotal } : null,
    summary: cur.st?.summary ?? "", recs, summaryBy: cur.st?.summaryBy ?? null,
    metricsMissing: withEr.filter((x) => x.reach === 0).length,
    goals: (await goalRows(month, new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10), [brandId])).map((g) => ({ title: g.title, target: g.target, fact: g.fact, pct: g.pct, state: g.state, isMain: g.isMain })),
  };
}
export type ReportData = Awaited<ReturnType<typeof reportData>>;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const n = (x: number) => String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const dTxt = (d: number | null) => (d === null ? "—" : `${d > 0 ? "+" : ""}${d.toFixed(1)}%`);
const ymd = (d: Date) => { const t = new Date(d.getTime() + 5 * 3600e3); return `${String(t.getUTCDate()).padStart(2, "0")}.${String(t.getUTCMonth() + 1).padStart(2, "0")}`; };

function logoData(p: string | null) {
  if (!p) return null;
  try {
    const f = path.join(MEDIA_DIR, p);
    const ext = path.extname(f).toLowerCase();
    const mime = ext === ".svg" ? "image/svg+xml" : ext === ".png" ? "image/png" : "image/jpeg";
    return `data:${mime};base64,${fs.readFileSync(f).toString("base64")}`;
  } catch { return null; }
}

/** A4 hisobot HTML — brend logosi va asosiy rangi bilan (F19/F40) */
export function reportHtml(r: ReportData) {
  const c = r.brand.kit.colors;
  const logo = logoData(r.brand.logoPath);
  const T = r.totals, P = r.prevTotals;
  const metric = (label: string, cur: number | null, prev: number | null) => `
    <div class="m"><small>${label}</small><b>${cur === null ? "—" : n(cur)}</b><i class="${(delta(cur, prev) ?? 0) >= 0 ? "up" : "dn"}">${r.hasPrev ? dTxt(delta(cur, prev)) : "—"}</i></div>`;
  return `<!DOCTYPE html><html lang="uz"><head><meta charset="utf-8"><title>${esc(r.brand.name)} — ${monthName(r.month)} hisobot</title>
<style>
*{box-sizing:border-box}body{font-family:"Work Sans","Inter",Arial,sans-serif;color:#1d241c;margin:0;font-size:13px;line-height:1.45}
.wrap{max-width:780px;margin:0 auto;padding:8px}
header{display:flex;align-items:center;gap:14px;border-bottom:4px solid ${c.primary};padding-bottom:12px;margin-bottom:16px}
.lg{width:56px;height:56px;border-radius:14px;display:grid;place-items:center;font-weight:800;color:#fff;background:${c.primary};overflow:hidden;font-size:20px}
.lg img{width:100%;height:100%;object-fit:contain;background:#fff}
h1{margin:0;font-size:22px}h2{font-size:15px;margin:18px 0 8px;color:${c.primary}}
small{color:#6b7769}
table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #e4e9e2}th{font-size:11px;color:#6b7769;text-transform:uppercase;letter-spacing:.03em}
td.n,th.n{text-align:right}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.m{border:1px solid #e4e9e2;border-radius:12px;padding:8px 10px;display:grid}.m b{font-size:18px}.m i{font-style:normal;font-size:11px;font-weight:700}.up{color:#1f8a17}.dn{color:#c2392f}
.top{display:grid;gap:6px}.top div{border-left:4px solid ${c.accent};padding:4px 10px;background:#f7f9f6;border-radius:6px}
.sum{background:#f7f9f6;border-radius:12px;padding:10px 14px;white-space:pre-wrap}
ol{margin:6px 0 0 18px;padding:0}
footer{margin-top:22px;font-size:11px;color:#8a9688;border-top:1px solid #e4e9e2;padding-top:8px}
</style></head><body><div class="wrap">
<header><div class="lg">${logo ? `<img src="${logo}" alt="">` : esc(r.brand.kit.monogram)}</div>
<div><small>Oylik hisobot</small><h1>${esc(r.brand.name)} — ${monthName(r.month)}</h1></div></header>
<h2>Reja bajarilishi</h2>
<table><thead><tr><th>Format</th><th class="n">Reja</th><th class="n">Tasdiqlangan</th><th class="n">Joylangan</th></tr></thead><tbody>
${r.rows.map((x) => `<tr><td>${x.label}</td><td class="n">${x.plan}</td><td class="n">${x.approved}</td><td class="n">${x.published}</td></tr>`).join("")}
<tr><td><b>Jami</b></td><td class="n"><b>${r.rows.reduce((a, x) => a + x.plan, 0)}</b></td><td class="n"><b>${r.rows.reduce((a, x) => a + x.approved, 0)}</b></td><td class="n"><b>${r.rows.reduce((a, x) => a + x.published, 0)}</b></td></tr>
</tbody></table>
${r.goals.length ? `<h2>Maqsadlar bajarilishi</h2><table><thead><tr><th>Maqsad</th><th class="n">Reja</th><th class="n">Fakt</th><th class="n">Bajarilish</th><th>Holat</th></tr></thead><tbody>${r.goals.map((g) => `<tr><td>${esc(g.title)}${g.isMain ? " <small>(asosiy)</small>" : ""}</td><td class="n">${g.target}</td><td class="n">${g.fact}</td><td class="n"><b>${g.pct.toFixed(1)}%</b></td><td style="color:${STATE_UI[g.state].color}">${STATE_UI[g.state].label}</td></tr>`).join("")}</tbody></table>` : ""}
<h2>Natijalar <small>(o'tgan oyga nisbatan)</small></h2>
<div class="grid">${metric("Qamrov (reach)", T.reach, P.reach)}${metric("Ko'rishlar", T.views, P.views)}${metric("Saqlashlar", T.saves, P.saves)}${metric("Ulashishlar", T.shares, P.shares)}${metric("Direct murojaatlar", T.dms, P.dms)}${metric("Obunachi o'sishi", T.followers, P.followers)}</div>
<h2>Eng yaxshi 3 kontent (ER)</h2>
${r.top.length ? `<div class="top">${r.top.map((t, i) => `<div><b>${i + 1}. ${esc(t.title)}</b> — ER ${t.er!.toFixed(1)}% · qamrov ${n(t.reach)} · ${FORMAT[t.format] ?? t.format}</div>`).join("")}</div>` : `<p><small>Natijalar kiritilmagan.</small></p>`}
<h2>Joylangan kontentlar</h2>
${r.published.length ? `<table><thead><tr><th>Sana</th><th>Format</th><th>Sarlavha</th><th class="n">ER</th></tr></thead><tbody>${r.published.map((p) => `<tr><td>${ymd(p.date)}</td><td>${FORMAT[p.format] ?? p.format}</td><td>${p.url ? `<a href="${esc(p.url)}">${esc(p.title)}</a>` : esc(p.title)}</td><td class="n">${p.er === null ? "—" : p.er.toFixed(1) + "%"}</td></tr>`).join("")}</tbody></table>` : `<p><small>Bu oyda joylangan kontent yo'q.</small></p>`}
${r.summary ? `<h2>Xulosa</h2><div class="sum">${esc(r.summary)}</div>` : ""}
${r.recs.filter(Boolean).length ? `<h2>Keyingi oyga tavsiyalar</h2><ol>${r.recs.filter(Boolean).map((x) => `<li>${esc(x)}</li>`).join("")}</ol>` : ""}
<footer>Tayyorlagan: Sevara Shuhratbekovna SMM agentligi · ${monthName(r.month)}</footer>
</div></body></html>`;
}
