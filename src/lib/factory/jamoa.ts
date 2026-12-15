import { db } from "@/lib/db";
import type { FactoryHandler, FactoryJob, Json } from "./core";
import { parseJson, startFactoryRun, tashkentNow } from "./core";
import { TEAM, TRAINABLE, checkEdit, cleanEdits, cleanUpdates, lessonText } from "@/lib/jamoa/rules";
import { TRAINER_PURPOSE, addSeen, currentPrompt, hasPrompt, hrTick, note, seenTitles, trainerWeekly } from "@/lib/jamoa/service";

/**
 * v2.7-port P6 — Jamoa treneri (manba app/trainer.py): haftada 1 marta (yakshanba 08:00, sozlamada yoqilsa) yoki «Hozir o'qitish».
 * Mavjud cf-trainer agenti `params.mode = "team"` bilan: HAMMA agentni ko'rib chiqadi →
 *  1) darslar (CfRule, umumiy — hamma brendga; zanjirning har bo'g'iniga rulesFor orqali yetadi),
 *  2) agent prompt'iga kichik izohli tahrir TAKLIFI (JmEdit) — Sevara tasdiqlamaguncha qo'llanmaydi; arxiv + «Qaytarish».
 * Nazoratchi (tokensiz) ham shu modulning ichki jadvalida: har 10 daqiqada tekshiruv (FACTORY_SCHEDULER=0 bo'lsa ishlamaydi).
 */

const prompts = () => TRAINABLE.filter(hasPrompt);

async function params(p: Json): Promise<Json> {
  const rules = await db.cfRule.findMany({ where: { archived: false, NOT: { source: { startsWith: "@" } } }, orderBy: { id: "desc" }, take: 200 });
  const current: Record<string, string[]> = {};
  for (const r of rules) { const l = (current[r.agent] ??= []); if (l.length < 12) l.push(r.text); }
  const note = String(p.note ?? "").trim().slice(0, 1500);
  return {
    mode: "team",
    reason: note ? "owner_button" : p.auto ? "weekly" : "button",
    note: note || null,
    team: TEAM.filter((m) => m.agents.length).map((m) => ({ id: m.id, name: m.name, role: m.more, agents: m.agents })),
    agents: TRAINABLE,
    prompts: prompts().map((a) => ({ agent: a, path: `.claude/agents/${a}.md` })),
    current,
    seen: (await seenTitles()).slice(-80),
    limits: { updates: 12, edits: 6, edit_grow_chars: 1500 },
    rules_ui: "Team mode: return updates[] (one lesson per agent: WHEN + WHAT + HOW, dated, with source) and skill_edits[] (agent, old = exact unique excerpt of that agent's prompt file, not frontmatter; new; why). Leave repeat/avoid/items/rules empty. The owner approves every prompt edit.",
  };
}

const team: FactoryHandler = {
  agent: "cf-trainer",
  label: "jamoa treneri",
  webSearch: true,
  link: () => "/studio/jamoa#trener",
  params: async ({ params: p }) => params(p),
  verify: (out) => {
    const iss: string[] = [];
    const o = out as { summary?: string; updates?: { agent?: string }[]; skill_edits?: { agent?: string; old?: string; new?: string }[] };
    if (!o.summary || String(o.summary).trim().length < 5) iss.push("summary is empty");
    // noma'lum agentli darslar cleanUpdates da tashlanadi — qayta urinish (token) shart emas
    for (const e of o.skill_edits ?? []) {
      if (!hasPrompt(String(e.agent))) { iss.push(`no prompt file for agent ${e.agent}`); continue; }
      const err = checkEdit(currentPrompt(String(e.agent)), String(e.old ?? ""), String(e.new ?? ""));
      if (err) iss.push(`skill_edit for ${e.agent}: old must be an exact unique excerpt outside frontmatter (${err})`);
    }
    return [...new Set(iss)].slice(0, 8);
  },
  save: async ({ run, out }) => {
    const o = out as { summary?: string; updates?: unknown[]; skill_edits?: unknown[] };
    const day = tashkentNow().date;
    const ups = cleanUpdates(o.updates, TRAINABLE, await seenTitles());
    for (const [i, u] of ups.entries())
      await db.cfRule.create({ data: { agent: u.agent, text: lessonText(u, day), source: `jamoa|trener|${run.id}:${i}|${day}` } });
    await addSeen(ups.map((u) => u.title));
    const edits = cleanEdits(o.skill_edits, prompts()).filter((e) => !checkEdit(currentPrompt(e.agent), e.old, e.new));
    for (const e of edits) await db.jmEdit.create({ data: { runId: run.id, agent: e.agent, oldText: e.old, newText: e.new, why: e.why } });
    const who = [...new Set(ups.map((u) => TEAM.find((m) => m.agents.includes(u.agent))?.name ?? u.agent))];
    const text = `${ups.length} ta dars → ${who.join(", ") || "hech kim"}${edits.length ? ` · ${edits.length} ta prompt tahriri tasdiq kutyapti` : ""}${o.summary ? `. ${String(o.summary).slice(0, 200)}` : ""}`;
    await note("cf-trainer", "done", text, { link: "/studio/jamoa#trener" });
    return `Trener: ${text}`.slice(0, 300);
  },
};

export const handlers: Record<string, FactoryHandler> = { [TRAINER_PURPOSE]: team };

/** «Hozir o'qitish» (tugma) yoki haftalik sikl. Brend — ish papkasi uchun (darslar umumiy, hamma brendga). */
export async function startTeamTrainer(brandId: number, note = "", auto = false) {
  return startFactoryRun(brandId, TRAINER_PURPOSE, { note: note.slice(0, 2000), auto });
}

export const jobs: FactoryJob[] = [
  {
    // Yakshanba 08:00 — haftalik trener. Claude obunasini sarflaydi: standart O'CHIQ (Jamoa → Trener → «Har hafta»)
    name: "jamoa-trener", every: "weekly", weekday: 0, at: "08:00", global: true,
    run: async (b) => { if (await trainerWeekly()) await startTeamTrainer(b.id, "", true); },
  },
  {
    // Nazoratchi: tokensiz, 10 daqiqada bir (hrTick o'zi cheklaydi)
    name: "jamoa-nazoratchi", every: "minute", global: true,
    run: async () => { await hrTick(); },
  },
];

/** UI: oxirgi trener ishi holati */
export async function teamTrainerRun() {
  const r = await db.agentRun.findFirst({ where: { purpose: TRAINER_PURPOSE }, orderBy: { id: "desc" } });
  return r ? { id: r.id, status: r.status, error: r.errorMessage, note: parseJson<{ note?: string }>(r.paramsJson, {}).note ?? "" } : null;
}
