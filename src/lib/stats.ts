/** G. Dashboard / Vazifalar / Hisobot hisoblari — R7, R8, R16, R21, waitOf (F48: bitta funksiya) */
import { db } from "@/lib/db";
import { countByPkg, daysInMonth } from "@/lib/schedule";
import { debtors, monthFinance } from "@/lib/finance";
import { shiftMonth } from "@/lib/labels";

const pctOf = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);
export const pctTxt = (p: number | null) => (p === null ? "—" : `${p.toFixed(1)}%`);

/** Toshkent oyining UTC chegaralari */
export function monthRange(month: string) {
  const [y, m] = month.split("-").map(Number);
  return { from: new Date(Date.UTC(y, m - 1, 1) - 5 * 3600e3), to: new Date(Date.UTC(y, m, 1) - 5 * 3600e3) };
}

/** R16 ER */
export function er(m: { likes: number; comments: number; saves: number; shares: number; reach: number } | null | undefined) {
  if (!m || !m.reach) return null;
  return Math.round(((m.likes + m.comments + m.saves + m.shares) / m.reach) * 1000) / 10;
}

/** R7 + R8: brendlar bo'yicha reja sanoqlari */
export async function planStats(month: string, brandIds?: number[]) {
  const brands = await db.brand.findMany({
    where: { status: "active", ...(brandIds ? { id: { in: brandIds } } : {}) },
    select: { id: true, name: true, slug: true, pkgPosts: true, pkgReels: true, pkgStories: true },
    orderBy: { id: "asc" },
  });
  const { from, to } = monthRange(month);
  const items = await db.contentItem.findMany({
    where: { brandId: { in: brands.map((b) => b.id) }, OR: [{ plannedDate: { startsWith: month } }, { publishedAt: { gte: from, lt: to } }] },
    select: { brandId: true, format: true, status: true, plannedDate: true, publishedAt: true },
  });
  const rows = brands.map((b) => {
    const mine = items.filter((i) => i.brandId === b.id);
    const inMonth = mine.filter((i) => i.plannedDate?.startsWith(month));
    const appr = inMonth.filter((i) => i.status === "approved" || i.status === "published");
    const pub = mine.filter((i) => i.status === "published" && i.publishedAt && i.publishedAt >= from && i.publishedAt < to);
    const pkg = { posts: b.pkgPosts, reels: b.pkgReels, stories: b.pkgStories };
    const pkgTotal = pkg.posts + pkg.reels + pkg.stories;
    return {
      brandId: b.id, name: b.name, slug: b.slug, pkg, pkgTotal,
      approved: countByPkg(appr), published: countByPkg(pub), plannedCount: inMonth.length,
      done: appr.length, r7: pctOf(appr.length, pkgTotal),
    };
  });
  const done = rows.reduce((a, r) => a + r.done, 0);
  const pkgTotal = rows.reduce((a, r) => a + r.pkgTotal, 0);
  return { rows, done, pkgTotal, r7: pctOf(done, pkgTotal) };
}

/** R21: ma'lumot kiritilganligi (joriy oy) */
export async function dataCompleteness(month: string, brandIds?: number[]) {
  const brands = await db.brand.findMany({ where: { status: "active", ...(brandIds ? { id: { in: brandIds } } : {}) }, select: { id: true, type: true } });
  let total = 0, ok = 0;
  const missing: string[] = [];
  for (const b of brands) {
    const [inc, staff, exp] = await Promise.all([
      db.incomeEntry.count({ where: { brandId: b.id, month } }),
      db.staffEntry.count({ where: { brandId: b.id, month } }),
      db.expenseEntry.count({ where: { brandId: b.id, month } }),
    ]);
    if (b.type === "client") {
      total += 3; ok += (inc ? 1 : 0) + (staff ? 1 : 0) + (exp ? 1 : 0);
      if (!inc) missing.push("daromad"); if (!staff) missing.push("xodim soatlari"); if (!exp) missing.push("xarajat");
    } else {
      total += 1; ok += staff || exp ? 1 : 0;
      if (!(staff || exp)) missing.push("ichki brend xarajati");
    }
  }
  return { pct: total ? Math.round((ok / total) * 100) : 100, missing: [...new Set(missing)] };
}

export type WaitRow = { id: string; title: string; sub: string; href: string; brand: string };
export type WaitBlock = { key: string; title: string; icon: string; tone: "bad" | "warn" | "ok"; rows: WaitRow[] };

/** F48/F38: "sizni kutyapti" — Dashboard soni, Vazifalar tugmasi soni va 6 blok shu BITTA funksiyadan */
export async function waitOf(today: string, brandId?: number): Promise<{ blocks: WaitBlock[]; total: number; byBrand: Map<number, { n: number; reason: string }> }> {
  const bw = brandId ? { brandId } : {};
  const active = { brand: { status: "active" } };
  const sel = { id: true, title: true, format: true, status: true, plannedDate: true, plannedTime: true, dueDate: true, brandId: true, brand: { select: { name: true } } } as const;
  const [todayItems, late, client, review, filmed, products, debts] = await Promise.all([
    db.contentItem.findMany({ where: { ...bw, ...active, status: "approved", plannedDate: today }, select: sel, orderBy: { plannedTime: "asc" } }),
    db.contentItem.findMany({
      where: {
        ...bw, ...active,
        OR: [
          { plannedDate: { lt: today }, status: { notIn: ["published", "idea"] } },
          { dueDate: { lt: today }, status: { notIn: ["approved", "published"] } },
        ],
      },
      select: sel, orderBy: { plannedDate: "asc" },
    }),
    db.contentItem.findMany({ where: { ...bw, ...active, status: "client_review" }, select: { ...sel, statusLog: { where: { to: "client_review" }, orderBy: { id: "desc" }, take: 1, select: { createdAt: true } } } }),
    db.contentItem.findMany({ where: { ...bw, ...active, status: "in_review" }, select: sel, orderBy: { updatedAt: "asc" } }),
    db.contentItem.findMany({
      where: { ...bw, ...active, chainState: "failed", status: { not: "published" } },
      select: sel,
    }),
    db.product.findMany({ where: { ...(brandId ? { brandId } : {}), status: "needs_info", brand: { status: "active" } }, select: { id: true, name: true, brandId: true, brand: { select: { name: true, slug: true } } } }),
    debtors(today),
  ]);
  const ago48 = Date.now() - 48 * 3600e3;
  const it = (i: { id: number; title: string; brandId: number; brand: { name: string } }, sub: string): WaitRow => ({ id: `i${i.id}`, title: i.title, sub, href: `/kontent/${i.id}`, brand: i.brand.name });
  const blocks: WaitBlock[] = [
    { key: "today", title: "Bugun joylanadi", icon: "📤", tone: "warn", rows: todayItems.map((i) => ({ ...it(i, `${i.plannedTime ?? ""} · joylash paketi`), href: `/kontent/${i.id}?pack=1` })) },
    { key: "late", title: "Kechikayotganlar", icon: "⏰", tone: "bad", rows: late.map((i) => it(i, i.plannedDate && i.plannedDate < today ? `reja ${i.plannedDate}` : `muddat ${i.dueDate}`)) },
    {
      key: "client", title: "Mijozda 48 soatdan ko'p", icon: "⌛", tone: "warn",
      rows: client.filter((i) => (i.statusLog[0]?.createdAt.getTime() ?? Date.now()) < ago48).map((i) => it(i, `${Math.floor((Date.now() - i.statusLog[0].createdAt.getTime()) / 3600e3)} soat javob yo'q`)),
    },
    { key: "review", title: "Ichki tasdiq kutmoqda", icon: "✅", tone: "warn", rows: review.map((i) => it(i, "ko'rib chiqing")) },
    {
      key: "materials", title: "Kerakli materiallar va xatolar", icon: "📎", tone: "warn",
      rows: [
        ...filmed.map((i) => it(i, "agent ishi xato bilan tugadi — qayta ishga tushiring")),
        ...products.map((p) => ({ id: `p${p.id}`, title: p.name || "Nomsiz mahsulot", sub: "mahsulot haqida ma'lumot kerak", href: `/brendlar/${p.brand.slug}?tab=products`, brand: p.brand.name })),
      ],
    },
    {
      key: "debts", title: "Qarzdorlar", icon: "💸", tone: "bad",
      rows: debts.map((d) => ({ id: `d${d.id}`, title: `${d.brand} — ${d.currency === "USD" ? "$" + d.amount : String(d.amount).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " so'm"}`, sub: `${d.days} kun kechikdi`, href: `/analitika?brand=${d.slug}&month=${d.month}`, brand: d.brand })),
    },
  ];
  if (brandId) {
    const b = await db.brand.findUnique({ where: { id: brandId }, select: { name: true } });
    blocks[5].rows = blocks[5].rows.filter((r) => r.brand === b?.name);
  }
  // takrorlarni olib tashlash: kechikayotgan element boshqa blokda ham bo'lsa — kechikayotganda qoladi
  const lateIds = new Set(blocks[1].rows.map((r) => r.id));
  for (const k of [0, 2, 3, 4]) blocks[k].rows = blocks[k].rows.filter((r) => !lateIds.has(r.id));
  const total = blocks.reduce((a, b) => a + b.rows.length, 0);
  // brend kartalari uchun: brend bo'yicha son + asosiy sabab
  const byBrand = new Map<number, { n: number; reason: string }>();
  const brandIdOf = new Map<string, number>();
  for (const i of [...todayItems, ...late, ...client, ...review, ...filmed]) brandIdOf.set(`i${i.id}`, i.brandId);
  for (const p of products) brandIdOf.set(`p${p.id}`, p.brandId);
  const names = await db.brand.findMany({ select: { id: true, name: true } });
  for (const b of blocks) for (const r of b.rows) {
    const id = brandIdOf.get(r.id) ?? names.find((n) => n.name === r.brand)?.id;
    if (!id) continue;
    const cur = byBrand.get(id) ?? { n: 0, reason: "" };
    cur.n++;
    if (!cur.reason) cur.reason = b.title.toLowerCase();
    byBrand.set(id, cur);
  }
  return { blocks, total, byBrand };
}

/** Dashboard hero: foyda + o'tgan oyga nisbatan, prognoz (R21) */
export async function heroMoney(month: string, today: string, brandId?: number) {
  const pick = async (m: string) => {
    const f = await monthFinance(m);
    if (!brandId) return { profit: f.total.profit, income: f.total.income, margin: f.total.margin, rate: f.rate, internal: false };
    const r = f.rows.find((x) => x.brandId === brandId);
    const internal = r?.type === "internal";
    return { profit: internal ? -(r?.expense ?? 0) : r?.profit ?? 0, income: r?.income ?? 0, margin: r?.margin ?? null, rate: f.rate, internal };
  };
  const cur = await pick(month);
  const prev = await pick(shiftMonth(month, -1));
  const change = prev.profit !== 0 ? Math.round(((cur.profit - prev.profit) / Math.abs(prev.profit)) * 1000) / 10 : null;
  const comp = await dataCompleteness(month, brandId ? [brandId] : undefined);
  const day = Number(today.slice(8, 10));
  let forecast: number | null = null;
  if (day < 15 && comp.pct < 100) {
    const p3 = await Promise.all([1, 2, 3].map((i) => pick(shiftMonth(month, -i))));
    forecast = Math.round(p3.reduce((a, x) => a + x.profit, 0) / 3);
  }
  return { ...cur, prevProfit: prev.profit, change, completeness: comp, forecast };
}

/** "Bugungi kun" belgisi: oy boshidan bugungacha kutilgan bajarilish % */
export function expectedByToday(month: string, today: string) {
  if (!today.startsWith(month)) return today > month ? 100 : 0;
  return Math.round((Number(today.slice(8, 10)) / daysInMonth(month)) * 1000) / 10;
}
