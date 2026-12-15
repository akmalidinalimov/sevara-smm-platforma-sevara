"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { audit } from "@/lib/settings";
import { getSetting, startFactoryRun, tashkentNow } from "@/lib/factory/core";
import { MIN_ROWS, RULE_AGENTS, parseSource, readState, recompute, ruleSource, type LearnState } from "@/lib/factory/learn";

type Res = { ok?: boolean; error?: string; msg?: string };
const done = () => revalidatePath("/zavod");

async function save(brandId: number, patch: Partial<LearnState>) {
  const cur = await readState(brandId);
  await db.cfSetting.update({ where: { brandId }, data: { learnJson: JSON.stringify({ ...cur, ...patch }) } });
}
async function ownRule(brandId: number, ruleId: number) {
  const r = await db.cfRule.findUnique({ where: { id: ruleId } });
  return r && parseSource(r.source).brandId === brandId ? r : null;
}
const cleanText = (t: string) => t.replace(/\s+/g, " ").trim();
const badText = (t: string) => (t.length < 8 || t.length > 300 ? "Qoida matni 8–300 belgi bo'lsin" : null);

/** Natijalarni qayta hisoblash (Sevara kiritgan metrikalar asosida) */
export async function recomputeLearn(brandId: number): Promise<Res> {
  const u = await requireUser();
  await getSetting(brandId);
  const st = await recompute(brandId);
  await audit(u.name, "zavod_learn", String(brandId), `n=${st.stats?.n ?? 0}`);
  done();
  if (!st.stats || st.stats.n < MIN_ROWS) return { ok: true, msg: `Hisoblandi. O'rganish uchun kamida ${MIN_ROWS} ta natija kerak (hozir ${st.stats?.n ?? 0}).` };
  return { ok: true, msg: `Hisoblandi: ${st.stats.n} ta natija, ${(st.proposals ?? []).length} ta qoida taklifi.` };
}

/** Taklifni tasdiqlash (matnni tahrirlab ham) → faol qoida */
export async function approveProposal(brandId: number, id: string, text?: string): Promise<Res> {
  const u = await requireUser();
  const st = await readState(brandId);
  const p = (st.proposals ?? []).find((x) => x.id === id);
  if (!p) return { error: "Taklif topilmadi (yangilangan bo'lishi mumkin)" };
  const t = cleanText(text ?? p.text);
  const e = badText(t); if (e) return { error: e };
  const r = await db.cfRule.create({ data: { agent: p.agent, text: t, source: ruleSource(brandId, p.from === "trener" ? "trener" : "natija", p.key, tashkentNow().date) } });
  await save(brandId, { proposals: (st.proposals ?? []).filter((x) => x.id !== id) });
  await audit(u.name, "zavod_rule_add", String(r.id), `${p.agent}: ${t}`);
  done();
  return { ok: true, msg: "Qoida qo'shildi — keyingi g'oyalar va tanqidda hisobga olinadi." };
}

/** Taklifni rad etish — natija takliflari qayta chiqmaydi */
export async function dismissProposal(brandId: number, id: string): Promise<Res> {
  const u = await requireUser();
  const st = await readState(brandId);
  const p = (st.proposals ?? []).find((x) => x.id === id);
  if (!p) return { error: "Taklif topilmadi" };
  await save(brandId, { proposals: (st.proposals ?? []).filter((x) => x.id !== id), dismissed: [...new Set([...(st.dismissed ?? []), p.key])].slice(-200) });
  await audit(u.name, "zavod_rule_dismiss", String(brandId), p.key);
  done();
  return { ok: true, msg: "Rad etildi." };
}

/** Sevara o'zi qoida yozadi */
export async function addRule(brandId: number, agent: string, text: string): Promise<Res> {
  const u = await requireUser();
  if (!(RULE_AGENTS as readonly string[]).includes(agent)) return { error: "Agentni tanlang" };
  const t = cleanText(text);
  const e = badText(t); if (e) return { error: e };
  const r = await db.cfRule.create({ data: { agent, text: t, source: ruleSource(brandId, "ega", `ega:${Date.now().toString(36)}`, tashkentNow().date) } });
  await audit(u.name, "zavod_rule_add", String(r.id), `${agent}: ${t}`);
  done();
  return { ok: true, msg: "Qoida qo'shildi." };
}

export async function editRule(brandId: number, ruleId: number, text: string): Promise<Res> {
  const u = await requireUser();
  const r = await ownRule(brandId, ruleId);
  if (!r) return { error: "Qoida topilmadi" };
  const t = cleanText(text);
  const e = badText(t); if (e) return { error: e };
  await db.cfRule.update({ where: { id: ruleId }, data: { text: t } });
  await audit(u.name, "zavod_rule_edit", String(ruleId), `oldin: ${r.text}`);
  done();
  return { ok: true, msg: "Saqlandi." };
}

/** O'chirish = arxiv (qaytariladi) */
export async function setRuleArchived(brandId: number, ruleId: number, archived: boolean): Promise<Res> {
  const u = await requireUser();
  const r = await ownRule(brandId, ruleId);
  if (!r) return { error: "Qoida topilmadi" };
  await db.cfRule.update({ where: { id: ruleId }, data: { archived } });
  await audit(u.name, archived ? "zavod_rule_archive" : "zavod_rule_restore", String(ruleId), r.text);
  done();
  return { ok: true, msg: archived ? "Qoida o'chirildi (arxivda, qaytarish mumkin)." : "Qoida qaytarildi." };
}

/** Trenerni qo'lda ishga tushirish */
export async function startTrainer(brandId: number): Promise<Res> {
  const u = await requireUser();
  const s = await getSetting(brandId);
  if (!s.enabled) return { error: "Bu brendda Kontent zavodi o'chirilgan" };
  const st = await recompute(brandId);
  if (!st.stats || st.stats.n < MIN_ROWS) return { error: `Trener uchun kamida ${MIN_ROWS} ta joylangan kontent natijasi kerak (hozir ${st.stats?.n ?? 0}). Natijalarni kontent sahifasida kiriting.` };
  const id = await startFactoryRun(brandId, "cf-trainer", { by: u.name });
  await audit(u.name, "zavod_trainer", String(brandId), `run ${id}`);
  done();
  return { ok: true, msg: "Trener ishga tushdi — xulosa tayyor bo'lganda shu yerda chiqadi." };
}
