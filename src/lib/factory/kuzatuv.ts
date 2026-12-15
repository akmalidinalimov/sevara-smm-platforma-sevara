import fs from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { MEDIA_DIR, RUNS_DIR, ensureDir } from "@/lib/agent/paths";
import type { FactoryHandler, FactoryJob, Json } from "./core";
import { fromObject, mergePosts, normHandle, rivalBrief } from "@/lib/kuzatuv";
import { kzAccounts, postsOf, reportBriefs, writeData } from "@/lib/kuzatuv-data";

/**
 * v2.7-port P5 — Kuzatuv akkauntlari: Claude ishlari (zavod navbati, purpose "cf-kz-*").
 *  cf-kz-scan    — rival-scan: skrinshotlarni o'qib profil raqamlari va videolarni chiqaradi (rasm ish papkasiga screens/ ga ko'chiriladi)
 *  cf-kz-analyze — rival-report (mode "account"): bitta akkaunt tahlili (manba analyze)
 *  cf-kz-report  — rival-report (mode "report"): umumiy hisobot (manba make_report)
 */
const link = (b: { slug: string }) => `/analitika?tab=kuzatuv&brand=${b.slug}`;
const s = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
const arr = (v: unknown, n: number, len: number) => (Array.isArray(v) ? v : []).map((x) => s(x, len)).filter(Boolean).slice(0, n);

export const handlers: Record<string, FactoryHandler> = {
  "cf-kz-scan": {
    agent: "rival-scan", label: "skrinshotlarni o'qish", link,
    params: async ({ brand, run, params }) => {
      // ish papkasi executeFactory'da params'dan oldin tayyorlanadi: zavod-<purpose>-<brandId>-<runId>
      const dir = ensureDir(path.join(RUNS_DIR, `zavod-${run.purpose}-${brand.id}-${run.id}`, "screens"));
      const files = ((params.files as string[]) ?? []).filter((f) => !f.includes("..") && fs.existsSync(path.join(MEDIA_DIR, f)));
      const screens = files.map((f, k) => {
        const name = `${k + 1}${path.extname(f).toLowerCase()}`;
        fs.copyFileSync(path.join(MEDIA_DIR, f), path.join(dir, name));
        return `screens/${name}`;
      });
      if (!screens.length) throw new Error("Skrinshot topilmadi — qayta yuklang");
      return { handle: params.handle, screenshots: screens };
    },
    verify: (out) => {
      const p = fromObject(out);
      return p.posts.length || p.profile.followers !== undefined || p.profile.avgViews !== undefined ? [] : ["read followers and the videos (views, likes, title) from the screenshots; if unreadable leave numbers null but describe what you see in notes"];
    },
    save: async ({ brand, params, out }) => {
      const h = normHandle(String(params.handle));
      const p = fromObject(out);
      const posts = mergePosts(await postsOf(brand.id, h), p.posts);
      await writeData(brand.id, h, {
        ...(p.profile.name ? { name: p.profile.name } : {}), ...(p.profile.followers !== undefined ? { followers: p.profile.followers } : {}),
        ...(p.profile.postsTotal !== undefined ? { postsTotal: p.profile.postsTotal } : {}), ...(p.profile.avgViews !== undefined ? { avgViews: p.profile.avgViews } : {}),
        ...(p.profile.lang ? { lang: p.profile.lang } : {}), posts, source: "skrinshot",
      });
      // vaqtinchalik yuklangan skrinshotlar o'chiriladi (ma'lumot bazada)
      for (const f of (params.files as string[]) ?? []) if (!f.includes("..")) fs.rmSync(path.join(MEDIA_DIR, f), { force: true });
      return `@${h}: skrinshotlardan ${p.posts.length} ta video o'qildi`;
    },
  },
  "cf-kz-analyze": {
    agent: "rival-report", label: "akkaunt tahlili", link,
    params: async ({ brand, params }) => {
      const h = normHandle(String(params.handle));
      const a = (await kzAccounts(brand.id)).find((x) => x.handle === h);
      if (!a || !a.posts.length) throw new Error("Bu akkauntda hali video ma'lumoti yo'q");
      return { mode: "account", handle: h, brief: rivalBrief([a], null, 3500) };
    },
    verify: (out) => (s(out.summary, 10) ? [] : ["summary is required"]),
    save: async ({ brand, params, out }) => {
      const h = normHandle(String(params.handle));
      const an = { summary: s(out.summary, 600), formats: arr(out.formats, 6, 120), topics: arr(out.topics, 6, 120), structure: s(out.structure, 400), take: arr(out.take, 4, 240), at: new Date().toISOString() };
      await db.kzAccount.updateMany({ where: { brandId: brand.id, handle: h }, data: { analysisJson: JSON.stringify(an) } });
      return `@${h}: tahlil tayyor`;
    },
  },
  "cf-kz-report": {
    agent: "rival-report", label: "raqobatchi hisoboti", link,
    params: async ({ brand }) => {
      const b = await reportBriefs(brand.id);
      if (!b.rivals) throw new Error("Hisobot uchun kamida bitta akkauntda ma'lumot bo'lishi kerak");
      return { mode: "report", brief: b.rivals, own_results: b.own || null, handles: b.handles };
    },
    verify: (out) => (s(out.summary, 10) && Array.isArray(out.working) && out.working.length ? [] : ["summary and 4–6 working items are required"]),
    save: async ({ brand, envParams, out }) => {
      const hs = new Set((envParams.handles as string[]) ?? []);
      const J = (v: unknown) => (Array.isArray(v) ? (v as Json[]) : []).filter((x) => x && typeof x === "object");
      const rep = {
        at: new Date().toISOString().slice(0, 10), summary: s(out.summary, 900),
        working: J(out.working).slice(0, 6).map((w) => ({ title: s(w.title, 80), text: s(w.text, 400), accounts: arr(w.accounts, 5, 40).map(normHandle).filter((h) => hs.has(h)) })),
        topics: arr(out.topics, 8, 80), formats: arr(out.formats, 8, 80),
        recs: J(out.recs).slice(0, 6).map((r) => ({ title: s(r.title, 100), text: s(r.text, 400) })),
      };
      if (!rep.summary || !rep.working.length) throw new Error("hisobot formati buzildi");
      await db.kzReport.upsert({ where: { brandId: brand.id }, create: { brandId: brand.id, json: JSON.stringify(rep) }, update: { json: JSON.stringify(rep) } });
      return `${brand.name}: raqobatchi hisoboti yangilandi — ${rep.working.length} xulosa, ${rep.recs.length} tavsiya`;
    },
  },
};

export const jobs: FactoryJob[] = [];
