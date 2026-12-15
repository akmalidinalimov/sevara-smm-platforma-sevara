/** I. Sozlamalar: foydalanuvchi prefs (F49) va tizim sozlamalari (system_settings → AppMeta) */
import { db } from "@/lib/db";
import { readAgentsConfig } from "@/lib/agent/paths";
import { getSetting, setSetting } from "@/lib/finance";
import { DEFAULT_WEIGHTS } from "@/lib/finance-core";

export { THEMES, FONTS_UI, ALLOWED_MODELS } from "@/lib/settings-ui";

export async function getPrefs(userId: number) {
  return db.userPrefs.upsert({ where: { userId }, create: { userId }, update: {} }); // birinchi kirishda ikki parallel so'rov to'qnashmasin
}
export type Prefs = Awaited<ReturnType<typeof getPrefs>>;

/** <html> ga qo'yiladigan data-atributlar */
export function prefAttrs(p: Prefs | null): Record<string, string> {
  if (!p) return {};
  return {
    "data-theme": p.theme, "data-mode": p.mode, "data-font": p.font, "data-size": p.size, "data-density": p.density,
    "data-contrast": p.contrast ? "on" : "off", "data-motion": p.motion ? "on" : "off", "data-mentor": p.mentor ? "on" : "off",
  };
}

export type Sys = {
  runLimit: number; aiCost: number; pkg: { posts: number; reels: number; stories: number };
  nightFrom: string; nightTo: string; weights: Record<string, number>;
};
export async function getSys(): Promise<Sys> {
  const j = <T,>(s: string, d: T): T => { try { return { ...d, ...JSON.parse(s) }; } catch { return d; } };
  return {
    runLimit: Number(await getSetting("run_limit", "0")) || 0,
    aiCost: Number(await getSetting("ai_subscription_monthly_cost", "0")) || 0,
    pkg: j(await getSetting("pkg_default", "{}"), { posts: 8, reels: 4, stories: 12 }),
    nightFrom: await getSetting("night_from", "22:00"),
    nightTo: await getSetting("night_to", "07:00"),
    weights: j(await getSetting("model_weights", "{}"), DEFAULT_WEIGHTS),
  };
}
export { setSetting };

/** D51: agent modeli — Admin o'zgartirgan qiymat (AppMeta agent_models) yoki agents.json standarti */
export async function agentModels(): Promise<{ agent: string; model: string; def: string; area: string }[]> {
  const cfg = readAgentsConfig();
  let over: Record<string, string> = {};
  try { over = JSON.parse(await getSetting("agent_models", "{}")); } catch { /* */ }
  return Object.entries(cfg.agents).map(([agent, a]) => ({ agent, def: a.model, model: over[agent] ?? a.model, area: (a as { area?: string }).area ?? "" }));
}
export async function modelFor(agent: string, fallback = "sonnet") {
  let over: Record<string, string> = {};
  try { over = JSON.parse(await getSetting("agent_models", "{}")); } catch { /* */ }
  return over[agent] ?? readAgentsConfig().agents[agent]?.model ?? fallback;
}

export async function audit(actor: string, action: string, target: string | null, detail = "") {
  await db.auditLog.create({ data: { actor, action, target, detail: detail.slice(0, 500) } });
}
