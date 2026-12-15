import type { FactoryHandler, FactoryJob } from "./core";
import {
  bestParams, captionsParams, dailyBuffer, dailyTimes, gateParams, hooksParams, minuteTick, saveBest, saveCaptions, saveGate, saveHooks, weeklyBestJob, weeklyCard,
} from "@/lib/kontent/flow";

/**
 * v2.7-port P2 — Kontent oqimi: zavod navbati orqali Claude ishlari va ichki jadval.
 * Hamma ish `cf-kf-*` purpose bilan (chain.ts → executeFactory). Agentlar: agents-pack/.claude/agents/kf-*.md.
 */
const link = (b: { slug: string }) => `/studio/kontent?brand=${b.slug}`;
const P = (p: Record<string, unknown>, k: string) => Number(p[k]);

export const handlers: Record<string, FactoryHandler> = {
  "cf-kf-hooks": {
    agent: "kf-hooks", label: "hook baholash", silent: true, link,
    params: async ({ params }) => hooksParams(P(params, "ideaId")),
    save: async ({ params, out }) => saveHooks(P(params, "ideaId"), out),
  },
  "cf-kf-captions": {
    agent: "kf-captions", label: "caption variantlari", silent: true, link,
    params: async ({ params }) => captionsParams(P(params, "itemId")),
    verify: (out) => ((Array.isArray(out.captions) ? out.captions : []).filter((c: { text?: string }) => String(c?.text ?? "").trim()).length >= 2 ? [] : ["need 3 captions with text"]),
    save: async ({ params, out }) => saveCaptions(P(params, "itemId"), out, params.auto === true),
  },
  "cf-kf-gate": {
    // 3 soniya testi + fakt-tekshiruv bitta chaqiriqda (WebSearch bilan)
    agent: "kf-gate", label: "sifat darvozasi", silent: true, webSearch: true, link,
    params: async ({ params }) => gateParams(P(params, "itemId"), P(params, "versionId")),
    verify: (out) => (Number.isFinite(Number(out.score)) && Number(out.score) >= 0 && Number(out.score) <= 100 ? [] : ["score 0–100"]),
    save: async ({ params, out }) => saveGate(P(params, "itemId"), P(params, "versionId"), out),
  },
  "cf-kf-best": {
    agent: "kf-best", label: "haftaning eng zo'r reeli", silent: true, link,
    params: async ({ params }) => bestParams(P(params, "itemId")),
    verify: (out) => ((Array.isArray(out.why) && out.why.length) ? [] : ["why: 3 reasons"]),
    save: async ({ brand, params, out }) => saveBest(brand.id, P(params, "itemId"), String(params.week), out),
  },
};

export const jobs: FactoryJob[] = [
  { name: "kontent-minute", every: "minute", run: async (b) => minuteTick(b) },
  { name: "kontent-times", every: "daily", at: "06:00", run: async (b) => dailyTimes(b) },
  { name: "kontent-buffer", every: "daily", at: "10:00", run: async (b) => dailyBuffer(b) },
  { name: "kontent-weekly", every: "weekly", weekday: 0, at: "20:00", run: async (b) => weeklyCard(b) },
  { name: "kontent-best", every: "weekly", weekday: 0, at: "20:10", run: async (b) => weeklyBestJob(b) },
];
