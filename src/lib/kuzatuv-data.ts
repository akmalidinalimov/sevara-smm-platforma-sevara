import { db } from "@/lib/db";
import { tashkentToday } from "@/lib/agent/chain";
import { analystConfig, saveAnalystConfig } from "@/lib/factory/bank";
import { FORMAT } from "@/lib/labels";
import { MAX_ACCOUNTS, derive, normHandle, ownBrief, ownKpis, reportStats, rivalBrief, type KzAnalysis, type KzDerived, type KzPost, type KzRaw } from "@/lib/kuzatuv";

/**
 * v2.7-port P5 — Kuzatuv akkauntlari (baza qatlami).
 * BITTA MANBA: kuzatiladigan akkauntlar ro'yxati = Tahlilchi sozlamasidagi raqobatchilar (analystConfig.competitors).
 * KzAccount — faqat ma'lumot. Ro'yxatdan chiqarilgan akkaunt ma'lumoti ko'rinmaydi (qayta qo'shilsa — qaytadi).
 */
export type KzReportData = {
  at: string; summary: string;
  working: { title: string; text: string; accounts: string[] }[];
  topics: string[]; formats: string[];
  recs: { title: string; text: string }[];
};

const pj = <T,>(s: string | null | undefined, d: T): T => { try { return s ? (JSON.parse(s) as T) : d; } catch { return d; } };

/** ro'yxatdagi to'g'ri Instagram nomlari (tartib saqlanadi, takror yo'q) */
export async function trackedHandles(brandId: number) {
  const cfg = await analystConfig(brandId);
  return [...new Set(cfg.competitors.map(normHandle).filter(Boolean))];
}

export async function kzAccounts(brandId: number): Promise<KzDerived[]> {
  const hs = await trackedHandles(brandId);
  if (!hs.length) return [];
  const rows = await db.kzAccount.findMany({ where: { brandId, handle: { in: hs } } });
  const today = tashkentToday();
  return hs.map((h) => {
    const r = rows.find((x) => x.handle === h);
    const raw: KzRaw = r
      ? { handle: h, name: r.name, followers: r.followers, postsTotal: r.postsTotal, avgViews: r.avgViews, lang: r.lang, note: r.note, source: r.source,
          posts: pj<KzPost[]>(r.postsJson, []), analysis: pj<KzAnalysis | null>(r.analysisJson, null), scannedAt: r.scannedAt }
      : { handle: h, name: "", followers: null, postsTotal: null, avgViews: null, lang: "", note: "", source: "", posts: [], analysis: null, scannedAt: null };
    return derive(raw, today);
  });
}

export async function kzReport(brandId: number): Promise<KzReportData | null> {
  const r = await db.kzReport.findUnique({ where: { brandId } });
  const j = pj<KzReportData | null>(r?.json, null);
  return j && j.summary ? j : null;
}

/** P1 «G'oya manbasi» tanlangan raqobatchilar ro'yxati (manba: add/remove sel["rivals"]) */
async function syncSourceSel(brandId: number, h: string, add: boolean) {
  const p = await db.cfBrandProfile.findUnique({ where: { brandId } });
  if (!p) return;
  const s = pj<{ rivals?: unknown }>(p.sourcesJson, {});
  if (!Array.isArray(s.rivals)) return;
  const list = (s.rivals as string[]).filter((x) => x !== h);
  if (add) list.push(h);
  await db.cfBrandProfile.update({ where: { brandId }, data: { sourcesJson: JSON.stringify({ ...s, rivals: list }) } });
}

export async function addAccount(brandId: number, input: string, note: string) {
  const h = normHandle(input);
  if (!h) throw new Error("Instagram akkaunt nomini yozing (masalan: raqib.uz yoki havola)");
  const cfg = await analystConfig(brandId);
  if (cfg.competitors.some((c) => normHandle(c) === h)) throw new Error(`@${h} allaqachon ro'yxatda`);
  if (cfg.competitors.length >= MAX_ACCOUNTS) throw new Error(`Eng ko'pi ${MAX_ACCOUNTS} ta akkaunt`);
  await saveAnalystConfig(brandId, { competitors: [...cfg.competitors, h], directQuestions: cfg.directQuestions });
  const n = note.trim().slice(0, 300);
  await db.kzAccount.upsert({ where: { brandId_handle: { brandId, handle: h } }, create: { brandId, handle: h, note: n }, update: n ? { note: n } : {} });
  await syncSourceSel(brandId, h, true);
  return h;
}

export async function removeAccount(brandId: number, handle: string) {
  const h = normHandle(handle);
  const cfg = await analystConfig(brandId);
  await saveAnalystConfig(brandId, { competitors: cfg.competitors.filter((c) => normHandle(c) !== h && c !== handle), directQuestions: cfg.directQuestions });
  await db.kzAccount.deleteMany({ where: { brandId, handle: h } });
  await syncSourceSel(brandId, h, false);
}

/** ro'yxatda bo'lishi shart (bitta manba) */
export async function mustTrack(brandId: number, handle: string) {
  const h = normHandle(handle);
  if (!h || !(await trackedHandles(brandId)).includes(h)) throw new Error("Akkaunt kuzatuv ro'yxatida yo'q");
  return h;
}

/** profil + videolarni yozish (qo'lda, matn yoki skrinshot). posts=null — videolar o'zgarmaydi */
export async function writeData(brandId: number, h: string, v: { name?: string; followers?: number | null; postsTotal?: number | null; avgViews?: number | null; lang?: string; posts?: KzPost[] | null; source: string }) {
  const data = {
    ...(v.name !== undefined ? { name: v.name.slice(0, 60) } : {}),
    ...(v.followers !== undefined ? { followers: v.followers } : {}),
    ...(v.postsTotal !== undefined ? { postsTotal: v.postsTotal } : {}),
    ...(v.avgViews !== undefined ? { avgViews: v.avgViews } : {}),
    ...(v.lang !== undefined ? { lang: v.lang } : {}),
    ...(v.posts ? { postsJson: JSON.stringify(v.posts) } : {}),
    source: v.source, scannedAt: tashkentToday(),
  };
  await db.kzAccount.upsert({ where: { brandId_handle: { brandId, handle: h } }, create: { brandId, handle: h, ...data }, update: data });
}

export async function postsOf(brandId: number, h: string): Promise<KzPost[]> {
  const r = await db.kzAccount.findUnique({ where: { brandId_handle: { brandId, handle: h } } });
  return pj<KzPost[]>(r?.postsJson, []);
}

/** joylangan kontent natijalari (o'z brendimiz) — oxirgi 30 kun yoki tanlangan oy */
export async function ownResults(brandId: number, range?: { from: Date; to: Date }) {
  const to = range?.to ?? new Date();
  const from = range?.from ?? new Date(to.getTime() - 30 * 864e5);
  const rows = await db.contentItem.findMany({
    where: { brandId, status: "published", publishedAt: { gte: from, lt: to } },
    select: { format: true, plannedTime: true, publishedAt: true, metric: true },
  });
  return ownKpis(rows);
}

/** cf-analyst / cf-ideagen uchun: kuzatuv akkauntlari qisqa matni (bo'sh bo'lsa null) */
export async function trackedBrief(brandId: number, handles?: string[] | null, limit = 2500) {
  const t = rivalBrief(await kzAccounts(brandId), handles ?? null, limit);
  return t || null;
}

/** hisobot oynasi va Bosh vidjeti uchun */
export async function kzView(brandId: number) {
  const accs = await kzAccounts(brandId);
  return { accs, report: await kzReport(brandId), stats: reportStats(accs) };
}

export async function reportBriefs(brandId: number) {
  const accs = await kzAccounts(brandId);
  return { rivals: rivalBrief(accs, null, 6000), own: ownBrief(await ownResults(brandId), (f) => FORMAT[f] ?? f), handles: accs.map((a) => a.handle) };
}

/** ketayotgan va oxirgi 30 daqiqadagi xato bergan Claude ishlari (Kuzatuv sahifasi uchun) */
export async function kzRunState(brandId: number) {
  const hOf = (p: string) => { try { return String(JSON.parse(p).handle ?? ""); } catch { return ""; } };
  const runs = await db.agentRun.findMany({ where: { brandId, purpose: { startsWith: "cf-kz-" }, status: { in: ["queued", "running"] } }, select: { purpose: true, paramsJson: true, stage: true } });
  const recent = await db.agentRun.findMany({ where: { brandId, purpose: { startsWith: "cf-kz-" }, status: { in: ["failed", "succeeded"] }, finishedAt: { gte: new Date(Date.now() - 30 * 60e3) } }, orderBy: { id: "desc" }, select: { id: true, status: true, purpose: true, paramsJson: true, errorMessage: true } });
  // keyin muvaffaqiyatli o'tgan ish xatosi ko'rsatilmaydi
  const fails = recent.filter((r) => r.status === "failed" && !recent.some((x) => x.status === "succeeded" && x.id > r.id && x.purpose === r.purpose && hOf(x.paramsJson) === hOf(r.paramsJson))).slice(0, 3);
  return {
    runs: runs.map((r) => ({ purpose: r.purpose, handle: hOf(r.paramsJson), stage: r.stage })),
    fails: fails.map((r) => ({ purpose: r.purpose, handle: hOf(r.paramsJson), error: (r.errorMessage ?? "").slice(0, 200) })),
  };
}
