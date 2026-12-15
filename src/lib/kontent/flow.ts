import fs from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { MEDIA_DIR, ensureDir } from "@/lib/agent/paths";
import { approveScript, isMontage, startChain, startChatEdit } from "@/lib/agent/chain";
import { ff, probe } from "@/lib/media/ffmpeg";
import { pushNotification } from "@/lib/notify";
import { pickTime, parseActivity } from "@/lib/schedule";
import { coverOf } from "@/lib/studio";
import { parseJson, startFactoryRun, tashkentNow } from "@/lib/factory/core";
import { LENGTHS, produceIdea, scriptChecks } from "@/lib/factory/ishlab";
import {
  BUFFER_DAYS, applyGate, autotime, bufferDays, cardDue, diagnose, draftStep, gateDone, mergeHookScores, median, mmss, normCaptions, normGate,
  postScore, qualityScore, resultCard, retention, retentionBrief, scriptHash, seriesBrief, shouldAutoRetry, timeline, videoProblems, voiceText, weeklySummary, wordsOf,
  CAPTION_LABELS, nightDay, nightShouldRun, type BestTimes, type Caption, type Gate, type HookScores, type NightState, type Quality, type Script,
} from "./rules";

/**
 * v2.7-port P2 — Kontent oqimi (DB qatlami). Holat yangi jadvallarda: KfItem, KfNote, KfIdea, KfTrack, KfBrand.
 * Claude faqat mavjud zavod navbati orqali (startFactoryRun → executeFactory → runClaude), agentlar agents-pack/.claude/agents/kf-*.md.
 */

type Item = Awaited<ReturnType<typeof db.contentItem.findUniqueOrThrow>>;
const J = JSON.stringify;
const stampNow = () => new Date().toISOString();

export async function kf(itemId: number) {
  return db.kfItem.upsert({ where: { itemId }, create: { itemId }, update: {} });
}
export async function kb(brandId: number) {
  return db.kfBrand.upsert({ where: { brandId }, create: { brandId }, update: {} });
}
async function curVersion(itemId: number, kind: string) {
  return db.contentVersion.findFirst({ where: { itemId, kind, isCurrent: true }, orderBy: { id: "desc" } });
}
async function curPayload<T>(itemId: number, kind: string): Promise<T | null> {
  const v = await curVersion(itemId, kind);
  return v ? parseJson<T | null>(v.payloadJson, null) : null;
}
const ideaIdOf = (ideaText: string) => Number(ideaText.match(/^\[zavod:g(\d+)\]/)?.[1] ?? 0) || null;
const runOf = (purpose: string, key: string, id: number) =>
  db.agentRun.findFirst({ where: { purpose, paramsJson: { contains: `"${key}":${id}` } }, orderBy: { id: "desc" } });
const runView = (r: Awaited<ReturnType<typeof runOf>>) => (r ? { status: r.status, stage: r.stage, error: r.errorMessage, at: r.createdAt.toISOString() } : null);

// ───────────── Seriya davomi (#12) ─────────────
export async function seriesOf(item: Pick<Item, "ideaText">) {
  const ideaId = ideaIdOf(item.ideaText);
  if (!ideaId) return null;
  const idea = await db.cfIdea.findUnique({ where: { id: ideaId } });
  if (!idea?.seriesId) return null;
  const series = await db.cfSeries.findUnique({ where: { id: idea.seriesId } });
  const all = await db.cfIdea.findMany({ where: { seriesId: idea.seriesId, status: { not: "rejected" } }, orderBy: { id: "asc" }, select: { id: true, topic: true, status: true } });
  const done = all.filter((x) => x.status !== "bank");
  const idx = done.findIndex((x) => x.id === idea.id);
  const part = idx >= 0 ? idx + 1 : done.length + 1;
  return { name: series?.name ?? "Seriya", part, total: Math.max(all.length, part), prev: idx > 0 ? done[idx - 1].topic : null };
}

// ───────────── Natija darslari (#3 retention, natija kartasi, #14) ─────────────
async function publishedReels(brandId: number, take = 30) {
  return db.contentItem.findMany({ where: { brandId, format: "reels", status: "published" }, orderBy: { updatedAt: "desc" }, take, include: { metric: true } });
}
export async function lessonsFor(brandId: number) {
  const rows = await publishedReels(brandId, 12);
  const meds = rows.map((r) => r.metric?.views || r.metric?.reach || 0).filter(Boolean);
  const med = median(meds);
  const flows = await db.kfItem.findMany({ where: { itemId: { in: rows.map((r) => r.id) } } });
  const ret: { title: string; r: NonNullable<ReturnType<typeof retention>> }[] = [];
  const cards: string[] = [];
  for (const it of rows) {
    const f = flows.find((x) => x.itemId === it.id);
    const sc = await curPayload<Script>(it.id, "script");
    const dur = sc?.duration_s ?? it.durationS ?? 0;
    if (f?.avgWatch && dur) {
      const r = retention(timeline(sc, dur), { avgWatch: f.avgWatch, duration: dur, dropS: f.dropS });
      if (r) ret.push({ title: it.title, r });
    }
    if (it.metric && cardDue(it.publishedAt ?? it.updatedAt, new Date())) {
      const c = resultCard(it.metric, { medianViews: med, durationS: dur, avgWatch: f?.avgWatch });
      cards.push(`- «${it.title.slice(0, 60)}» (${c.verdict}): ${c.next}`);
    }
  }
  const b = await kb(brandId);
  const best = parseJson<BestRow[]>(b.bestJson, []).slice(-1)[0];
  return [
    retentionBrief(ret),
    cards.length ? `RESULT LESSONS (48h cards, newest first):\n${cards.slice(0, 5).join("\n")}` : "",
    best ? `BEST REEL OF THE WEEK «${best.title}»: why — ${best.why.join("; ")}. Repeat: ${best.repeat.join("; ")}` : "",
  ].filter(Boolean).join("\n\n");
}

// ───────────── Shablonlar va sevimli uslublar ─────────────
type Tpl = { style?: number | null; caption?: string | null };
export async function templates(brandId: number) {
  const b = await kb(brandId);
  const fav = parseJson<number[]>(b.favStyles, []);
  const tpl = parseJson<Tpl>(b.tplJson, {});
  const refs = await db.styleRef.findMany({ where: { brandId, status: "ready" }, orderBy: { id: "desc" }, include: { _count: { select: { items: true } } } });
  const styles = refs.map((r) => ({ id: r.id, name: r.name, section: r.section, desc: String(parseJson<{ summary?: string }>(r.cardJson, {}).summary ?? "").slice(0, 140), used: r._count.items, fav: fav.includes(r.id), next: tpl.style === r.id }))
    .sort((a, b) => Number(b.fav) - Number(a.fav) || b.used - a.used);
  return { styles, captions: CAPTION_LABELS.map((l) => ({ id: l, name: l, on: (tpl.caption ?? null) === l })), tpl };
}
export async function templateAct(brandId: number, act: "fav" | "next" | "caption", id: string | number | null) {
  const b = await kb(brandId);
  const tpl = parseJson<Tpl>(b.tplJson, {});
  if (act === "fav") {
    const n = Number(id);
    const ref = await db.styleRef.findFirst({ where: { id: n, brandId } });
    if (!ref) throw new Error("Uslub topilmadi");
    const fav = parseJson<number[]>(b.favStyles, []);
    await db.kfBrand.update({ where: { brandId }, data: { favStyles: J(fav.includes(n) ? fav.filter((x) => x !== n) : [...fav, n]) } });
  } else if (act === "next") {
    const n = id == null ? null : Number(id);
    if (n && !(await db.styleRef.findFirst({ where: { id: n, brandId } }))) throw new Error("Uslub topilmadi");
    await db.kfBrand.update({ where: { brandId }, data: { tplJson: J({ ...tpl, style: tpl.style === n ? null : n }) } });
  } else {
    const l = id == null ? null : String(id);
    if (l && !CAPTION_LABELS.includes(l as (typeof CAPTION_LABELS)[number])) throw new Error("Variant topilmadi");
    await db.kfBrand.update({ where: { brandId }, data: { tplJson: J({ ...tpl, caption: tpl.caption === l ? null : l }) } });
  }
  return templates(brandId);
}
/** motion-designer/reels-writer uchun uslub istagi; keyingi reel uchun tanlangan uslub bir marta ishlatiladi */
async function stylePreference(brandId: number, consume: boolean) {
  const b = await kb(brandId);
  const tpl = parseJson<Tpl>(b.tplJson, {});
  const fav = parseJson<number[]>(b.favStyles, []);
  const ids = [...new Set([...(tpl.style ? [tpl.style] : []), ...fav])];
  if (!ids.length) return null;
  const refs = await db.styleRef.findMany({ where: { id: { in: ids }, status: "ready" } });
  const card = (r: (typeof refs)[number]) => ({ name: r.name, summary: String(parseJson<{ summary?: string }>(r.cardJson, {}).summary ?? "").slice(0, 300) });
  const next = refs.find((r) => r.id === tpl.style);
  if (consume && next) await db.kfBrand.update({ where: { brandId }, data: { tplJson: J({ ...tpl, style: null }) } });
  return { next: next ? card(next) : null, favourites: refs.filter((r) => fav.includes(r.id)).map(card), rule: "Take pacing/caption look inspiration from these owner-picked styles; never copy their text, people or logos." };
}

// ───────────── Zanjirga ulanish (chain.ts) ─────────────
/** buildEnvelope oxirida: seriya, natija darslari, uslub istagi, tanlangan caption, kadr izohlari */
export async function flowEnvelope(it: Item, agent: string, purpose: string): Promise<Record<string, unknown>> {
  try {
    const out: Record<string, unknown> = {};
    if (agent === "reels-writer" || agent === "copywriter") {
      const s = await seriesOf(it);
      if (s) out.series = { ...s, brief: seriesBrief(s) };
    }
    if (agent === "reels-writer") {
      const l = await lessonsFor(it.brandId);
      if (l) out.lessons = l;
    }
    if (agent === "reels-writer" || agent === "motion-designer") {
      const sp = await stylePreference(it.brandId, agent === "motion-designer" && purpose === "chain");
      if (sp) out.style_preference = sp;
    }
    if (agent === "copywriter") {
      const pick = parseJson<Caption | null>((await kf(it.id)).captionPickJson, null);
      if (pick) out.chosen_caption = { text: pick.text, hashtags: pick.hashtags, first_comment: pick.first_comment, cta: pick.cta, rule: "The owner already chose this caption before the video. Keep it as instagram.caption (fix only rule violations)." };
    }
    if ((agent === "motion-designer" || agent === "montage-editor" || agent === "expert-editor") && purpose === "chat") {
      const notes = await db.kfNote.findMany({ where: { itemId: it.id, status: "open" }, orderBy: { t: "asc" } });
      if (notes.length) out.frame_notes = notes.map((n) => ({ at: mmss(n.t), t_s: n.t, note: n.text }));
    }
    return out;
  } catch (e) {
    console.error("[kontent] envelope", e);
    return {};
  }
}

/** Agent natijasi saqlanishidan oldin: copywriter — Sevara tanlagan caption joyida qoladi */
export async function flowAfterOutput(agent: string, itemId: number, output: Record<string, unknown>) {
  if (agent !== "copywriter") return output;
  const pick = parseJson<Caption | null>((await kf(itemId)).captionPickJson, null);
  const ig = output.instagram as Record<string, unknown> | undefined;
  if (!pick || !ig) return output;
  const caption = pick.text.trim();
  return { ...output, instagram: { ...ig, caption, first_line: caption.split("\n")[0], hashtags: pick.hashtags, char_count: caption.length }, first_comment: pick.first_comment, chosen_caption: pick.label };
}

/** Yangi versiya saqlangandan keyin (xato bo'lsa ham zanjir to'xtamaydi) */
export async function flowOnVersion(itemId: number, kind: string) {
  try {
    await db.kfItem.updateMany({ where: { itemId }, data: { retryCount: 0 } });
    if (kind === "video") {
      await resolveNotes(itemId);
      await db.kfItem.updateMany({ where: { itemId }, data: { coverJson: "" } });
      void checkVideo(itemId).catch((e) => console.error("[kontent] video tekshiruv", e));
    }
  } catch (e) { console.error("[kontent] onVersion", e); }
}

// ───────────── Sifat darvozasi (#2+5) ─────────────
const parseGate = (s: string) => parseJson<Gate | null>(s, null);
/** approveScript boshida: darvoza kerak bo'lsa ishga tushiradi va true qaytaradi (render keyin) */
export async function gateBeforeRender(itemId: number): Promise<boolean> {
  const started = await gateStart(itemId);
  if (!started) await autoCaptions(itemId).catch((e) => console.error("[kontent] auto caption", e));
  return started;
}
/** Caption tanlanmagan bo'lsa — video bilan parallel 3 variant yoziladi va standart variant avto tanlanadi (manba on_produce) */
async function autoCaptions(itemId: number) {
  const it = await db.contentItem.findUniqueOrThrow({ where: { id: itemId } });
  if (it.format !== "reels" || isMontage(it.production)) return;
  const k = await kf(itemId);
  if (k.captionPickJson) return;
  const cs = parseJson<Caption[]>(k.captionsJson, []);
  const def = parseJson<Tpl>((await kb(it.brandId)).tplJson, {}).caption;
  if (cs.length) { await pickCaption(itemId, (cs.find((c) => c.label === def) ?? cs[0]).id, true); return; }
  await startFactoryRun(it.brandId, "cf-kf-captions", { itemId, auto: true });
}
async function gateStart(itemId: number): Promise<boolean> {
  const it = await db.contentItem.findUniqueOrThrow({ where: { id: itemId } });
  if (it.format !== "reels" || isMontage(it.production)) return false;
  if (!(await kb(it.brandId)).gateOn) return false;
  const sv = await curVersion(itemId, "script");
  if (!sv) return false;
  const sc = parseJson<Script>(sv.payloadJson, {});
  const k = await kf(itemId);
  const g = parseGate(k.gateJson);
  if (g?.running) return true;
  if (gateDone(g, sc)) return false;
  const runId = await startFactoryRun(it.brandId, "cf-kf-gate", { itemId, versionId: sv.id }, { dedupe: false });
  await db.kfItem.update({ where: { itemId }, data: { gateJson: J({ ...(g ?? {}), running: true, runId, versionId: sv.id }) } });
  return true;
}
/** Darvoza ishi xato bilan tugasa — ishlab chiqarish to'xtamaydi (manba: xato bo'lsa ham davom) */
export async function settleGate(itemId: number) {
  const k = await db.kfItem.findUnique({ where: { itemId } });
  const g = k ? parseGate(k.gateJson) : null;
  if (!g?.running || !g.runId) return;
  const r = await db.agentRun.findUnique({ where: { id: g.runId } });
  if (!r || r.status !== "failed") return;
  const sc = await curPayload<Script>(itemId, "script");
  await db.kfItem.update({ where: { itemId }, data: { gateJson: J({ ...g, running: false, hash: scriptHash(sc), err: diagnose(r.errorMessage).cause, at: stampNow() }) } });
  const it = await db.contentItem.findUnique({ where: { id: itemId } });
  if (it?.chainState === "awaiting_script") await approveScript(itemId);
}
async function saveGate(itemId: number, versionId: number, out: Record<string, unknown>) {
  const it = await db.contentItem.findUnique({ where: { id: itemId } });
  const sv = await curVersion(itemId, "script");
  if (!it || !sv) return "eskirgan";
  const sc = parseJson<Script>(sv.payloadJson, {});
  const g = normGate(sc, out);
  g.versionId = versionId;
  if (it.chainState !== "awaiting_script" || sv.id !== versionId) {
    await db.kfItem.update({ where: { itemId }, data: { gateJson: J({ ...g, hash: "", running: false }) } });
    return "eskirgan";
  }
  const a = applyGate(sc, g);
  g.claims = a.claims;
  g.applied = a.applied;
  if (a.applied.length) {
    a.script.gate = a.applied;
    await db.contentVersion.updateMany({ where: { itemId, kind: "script" }, data: { isCurrent: false } });
    await db.contentVersion.create({ data: { itemId, kind: "script", payloadJson: J(a.script), createdBy: "kf-gate" } });
    g.hash = scriptHash(a.script);
    await db.kfItem.update({ where: { itemId }, data: { gateJson: J(g) } });
    await pushNotification({ brandId: it.brandId, itemId, kind: "review", text: `«${it.title}»: sifat darvozasi ssenariyni yaxshiladi (${a.applied.join(", ")}) — tekshirib, qayta tasdiqlang`, link: `/kontent/${itemId}` });
    return `qo'llandi: ${a.applied.join(", ")}`;
  }
  g.hash = scriptHash(sc);
  await db.kfItem.update({ where: { itemId }, data: { gateJson: J(g) } });
  await approveScript(itemId); // darvozadan o'tdi — render boshlanadi
  return `o'tdi ${g.score}`;
}

// ───────────── Caption variantlari (video OLDIN) ─────────────
export async function startCaptions(itemId: number, auto = false) {
  const it = await db.contentItem.findUniqueOrThrow({ where: { id: itemId } });
  if (it.format !== "reels") throw new Error("Caption variantlari faqat reels uchun");
  if (!(await curVersion(itemId, "script"))) throw new Error("Avval ssenariy yozilsin");
  return startFactoryRun(it.brandId, "cf-kf-captions", { itemId, auto });
}
export async function pickCaption(itemId: number, id: string, auto = false) {
  const k = await kf(itemId);
  const c = parseJson<Caption[]>(k.captionsJson, []).find((x) => x.id === id);
  if (!c) throw new Error("Variant topilmadi");
  await db.kfItem.update({ where: { itemId }, data: { captionPickJson: J({ ...c, auto, at: stampNow() }) } });
  return c;
}

// ───────────── Hook baho ─────────────
export async function startHookScore(ideaId: number) {
  const idea = await db.cfIdea.findUniqueOrThrow({ where: { id: ideaId } });
  if (parseJson<unknown[]>(idea.hooksJson, []).length < 2) throw new Error("Bu g'oyada hook yo'q — avval hook yozdiring");
  return startFactoryRun(idea.brandId, "cf-kf-hooks", { ideaId });
}
export async function hookScores(ideaIds: number[]) {
  const rows = await db.kfIdea.findMany({ where: { ideaId: { in: ideaIds } } });
  const runs = await db.agentRun.findMany({ where: { purpose: "cf-kf-hooks", status: { in: ["queued", "running"] } }, select: { paramsJson: true } });
  const busy = new Set(runs.map((r) => Number(parseJson<{ ideaId?: number }>(r.paramsJson, {}).ideaId)));
  return Object.fromEntries(ideaIds.map((id) => [id, { s: parseJson<HookScores | null>(rows.find((r) => r.ideaId === id)?.hookScoresJson, null), busy: busy.has(id) }]));
}

// ───────────── Kadr izohlari ─────────────
export async function addNote(itemId: number, t: number, text: string, by: string) {
  const s = text.trim().slice(0, 400);
  if (!s) throw new Error("Izoh yozing");
  const v = await curVersion(itemId, "video");
  if (!v) throw new Error("Video hali tayyor emas");
  return db.kfNote.create({ data: { itemId, t: Math.round(Math.max(0, Math.min(600, t)) * 10) / 10, text: s, by, videoVersionId: v.id } });
}
export async function noteAct(noteId: number, act: "done" | "reopen" | "del") {
  if (act === "del") return db.kfNote.delete({ where: { id: noteId } });
  return db.kfNote.update({ where: { id: noteId }, data: { status: act === "done" ? "done" : "open", auto: false } });
}
/** Yangi video versiyasi paydo bo'lsa — eski versiyaga yozilgan ochiq izohlar "tuzatildi" */
export async function resolveNotes(itemId: number) {
  const v = await curVersion(itemId, "video");
  if (!v) return 0;
  const r = await db.kfNote.updateMany({ where: { itemId, status: "open", videoVersionId: { lt: v.id } }, data: { status: "done", auto: true } });
  return r.count;
}
/** Ochiq izohlarni keyingi tahrir so'roviga yuborish (mavjud tahrirlash chati) */
export async function sendNotes(itemId: number) {
  const it = await db.contentItem.findUniqueOrThrow({ where: { id: itemId } });
  if (it.chainState === "running") throw new Error("Agent hozir ishlayapti — tugashini kuting");
  const notes = await db.kfNote.findMany({ where: { itemId, status: "open" }, orderBy: { t: "asc" } });
  if (!notes.length) throw new Error("Ochiq izoh yo'q");
  const msg = `Kadr izohlari bo'yicha tuzating, qolganini o'zgartirmang:\n${notes.map((n) => `• ${mmss(n.t)} — ${n.text}`).join("\n")}`;
  await startChatEdit(itemId, "video", msg);
}

// ───────────── Muqova: 3 variant ─────────────
type Cover = { versionId: number; frames: string[]; pick: number | null; orig: string | null };
export async function coverVariants(itemId: number): Promise<Cover | null> {
  const v = await curVersion(itemId, "video");
  const p = v ? parseJson<{ mp4?: string; poster?: string; duration_s?: number }>(v.payloadJson, {}) : null;
  if (!v || !p?.mp4) return null;
  const k = await kf(itemId);
  const c = parseJson<Cover | null>(k.coverJson, null);
  if (c && c.versionId === v.id && c.frames.every((f) => fs.existsSync(path.join(MEDIA_DIR, f)))) return c;
  const file = path.join(MEDIA_DIR, p.mp4);
  if (!fs.existsSync(file)) return null;
  const pr = await probe(file).catch(() => null);
  const dur = pr?.duration || p.duration_s || 10;
  const dir = path.posix.dirname(p.mp4);
  ensureDir(path.join(MEDIA_DIR, dir));
  const frames: string[] = [];
  for (const [i, f] of [0.12, 0.45, 0.78].entries()) {
    const rel = `${dir}/cover-${v.id}-${i + 1}.jpg`;
    await ff(["-y", "-loglevel", "error", "-ss", (dur * f).toFixed(2), "-i", file, "-frames:v", "1", "-q:v", "3", path.join(MEDIA_DIR, rel)], { timeoutMs: 30000 }).catch(() => "");
    if (fs.existsSync(path.join(MEDIA_DIR, rel))) frames.push(rel);
  }
  if (!frames.length) return null;
  const nc: Cover = { versionId: v.id, frames, pick: null, orig: p.poster ?? null };
  await db.kfItem.update({ where: { itemId }, data: { coverJson: J(nc) } });
  return nc;
}
/** Tanlangan kadr video versiyasining posteri bo'ladi (kalendar, to'r, Bosh — hammasi shu muqovani ko'radi) */
export async function pickCover(itemId: number, i: number) {
  const c = await coverVariants(itemId);
  if (!c || !c.frames[i]) throw new Error("Muqova variantlari tayyor emas");
  const v = await db.contentVersion.findUniqueOrThrow({ where: { id: c.versionId } });
  const p = parseJson<Record<string, unknown>>(v.payloadJson, {});
  await db.contentVersion.update({ where: { id: v.id }, data: { payloadJson: J({ ...p, poster: c.frames[i] }) } });
  await db.kfItem.update({ where: { itemId }, data: { coverJson: J({ ...c, pick: i }) } });
}

// ───────────── Sifat balli /100 + ffprobe (xato-qo'riqchi) ─────────────
const busyQ = new Set<number>();
export async function checkVideo(itemId: number): Promise<Quality | null> {
  if (busyQ.has(itemId)) return null;
  busyQ.add(itemId);
  try {
    const it = await db.contentItem.findUniqueOrThrow({ where: { id: itemId } });
    const v = await curPayload<{ mp4?: string; duration_s?: number }>(itemId, "video");
    if (!v?.mp4) throw new Error("Video hali tayyor emas");
    const file = path.join(MEDIA_DIR, v.mp4);
    const pr = await probe(file).catch(() => null);
    const sc = await curPayload<Script>(itemId, "script");
    const expectAudio = isMontage(it.production);
    const probs = videoProblems(pr, { expectAudio, scriptDur: isMontage(it.production) ? null : sc?.duration_s ?? null });
    await db.kfItem.update({ where: { itemId }, data: { vqaJson: J({ ok: !probs.length, probs, at: stampNow() }) } });
    if (probs.length) await pushNotification({ brandId: it.brandId, itemId, kind: "bad", text: `«${it.title}» video tekshiruvdan o'tmadi: ${probs.join("; ")}`, link: `/kontent/${itemId}` });
    const fails: string[] = [], warns: string[] = [];
    if (!pr) fails.push("Texnik: video o'qilmadi");
    for (const p of probs) (p.startsWith("video oqimi") || p.startsWith("format") ? fails : warns).push(`Texnik: ${p}`);
    // ritm: harakatsiz (statik) joylar
    if (pr) {
      const out = await ff(["-i", file, "-an", "-vf", "scale=270:-2,freezedetect=n=0.003:d=1.5", "-f", "null", "-"], { timeoutMs: 120000 }).catch(() => "");
      for (const m of out.matchAll(/freeze_duration:\s*([\d.]+)/g)) {
        const d = Number(m[1]);
        (d > 3 ? fails : warns).push(`Statik joy ${d.toFixed(1)} s (harakat yo'q)`);
      }
      if (pr.hasAudio) {
        const lo = await ff(["-i", file, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-"], { timeoutMs: 120000 }).catch(() => "");
        const I = Number(lo.match(/I:\s*(-?[\d.]+)\s*LUFS/)?.[1]);
        const tp = Number(lo.match(/Peak:\s*(-?[\d.]+)\s*dBFS/)?.[1]);
        if (Number.isFinite(I) && (I < -16 || I > -12)) warns.push(`Ovoz balandligi ${I} LUFS (−14 tavsiya)`);
        if (Number.isFinite(tp) && tp > -1) warns.push(`True peak ${tp} dBTP (≤ −1 tavsiya)`);
      }
    }
    // matn va hook: ssenariy qoidalari (zavod tanqidchisining o'lchanadigan tekshiruvlari)
    if (sc && !isMontage(it.production)) {
      const ideaId = ideaIdOf(it.ideaText);
      const idea = ideaId ? await db.cfIdea.findUnique({ where: { id: ideaId } }) : null;
      const brand = await db.brand.findUniqueOrThrow({ where: { id: it.brandId } });
      const r = scriptChecks(sc, { length: idea?.length ?? null, ctaType: idea?.ctaType ?? null, lang: brand.contentLang });
      const keep = (x: string) => idea || !/chaqiruv/i.test(x);
      for (const f of r.fails.filter(keep)) fails.push(/^Hook/.test(f) ? f : `Matn: ${f}`);
      for (const w of r.warns.filter(keep)) warns.push(`Matn: ${w}`);
      const L = idea?.length && idea.length in LENGTHS ? LENGTHS[idea.length as keyof typeof LENGTHS] : null;
      if (L && pr && (pr.duration < L.s[0] - 2 || pr.duration > L.s[1] + 3)) warns.push(`Texnik: davomiylik ${pr.duration.toFixed(1)} s (maqsad ${L.s[0]}–${L.s[1]} s)`);
    }
    const q = qualityScore(fails, warns, { audio: !!pr?.hasAudio || expectAudio });
    await db.kfItem.update({ where: { itemId }, data: { qualityJson: J(q) } });
    return q;
  } finally {
    busyQ.delete(itemId);
  }
}

// ───────────── Savat (surib o'chirish) ─────────────
export async function trashItem(itemId: number) {
  const it = await db.contentItem.findUniqueOrThrow({ where: { id: itemId } });
  if (it.chainState === "running") throw new Error("Agent hozir ishlayapti — tugashini kuting");
  await kf(itemId);
  await db.$transaction([
    db.kfItem.update({ where: { itemId }, data: { trashedAt: new Date(), trashJson: J({ plannedDate: it.plannedDate, plannedTime: it.plannedTime }) } }),
    db.contentItem.update({ where: { id: itemId }, data: { plannedDate: null } }), // kalendardan chiqadi
  ]);
}
export async function restoreItem(itemId: number) {
  const k = await kf(itemId);
  const s = parseJson<{ plannedDate?: string | null; plannedTime?: string | null }>(k.trashJson, {});
  await db.$transaction([
    db.kfItem.update({ where: { itemId }, data: { trashedAt: null, trashJson: "" } }),
    db.contentItem.update({ where: { id: itemId }, data: { plannedDate: s.plannedDate ?? null, plannedTime: s.plannedTime ?? null } }),
  ]);
}
export async function trashedIds() {
  return new Set((await db.kfItem.findMany({ where: { trashedAt: { not: null } }, select: { itemId: true } })).map((x) => x.itemId));
}

// ───────────── Retention (qo'lda) ─────────────
export async function setRetention(itemId: number, avgWatch: number | null, dropS: number | null) {
  const ok = (x: number | null) => x == null || (Number.isFinite(x) && x >= 0 && x <= 600);
  if (!ok(avgWatch) || !ok(dropS)) throw new Error("Soniya 0–600 oralig'ida bo'lsin");
  await kf(itemId);
  await db.kfItem.update({ where: { itemId }, data: { avgWatch, dropS } });
}

// ───────────── Bir kontent oqimi (UI) ─────────────
export async function getFlow(itemId: number) {
  const it = await db.contentItem.findUnique({ where: { id: itemId }, include: { metric: true } });
  if (!it) return null;
  await settleGate(itemId).catch((e) => console.error("[kontent] settleGate", e));
  await resolveNotes(itemId);
  const k = await kf(itemId);
  const sc = await curPayload<Script>(itemId, "script");
  const scripts = await db.contentVersion.findMany({ where: { itemId, kind: "script" }, orderBy: { id: "asc" } });
  const video = await curPayload<{ mp4?: string; poster?: string; duration_s?: number }>(itemId, "video");
  const notes = await db.kfNote.findMany({ where: { itemId }, orderBy: { t: "asc" } });
  const [capRun, gateRun] = await Promise.all([runOf("cf-kf-captions", "itemId", itemId), runOf("cf-kf-gate", "itemId", itemId)]);
  const lastFail = it.chainState === "failed" ? await db.agentRun.findFirst({ where: { itemId, status: "failed" }, orderBy: { id: "desc" } }) : null;
  const dur = sc?.duration_s ?? video?.duration_s ?? it.durationS ?? null;
  let card = null;
  const pubAt = it.publishedAt ?? (it.status === "published" ? it.updatedAt : null);
  if (it.status === "published" && it.metric && cardDue(pubAt, new Date())) {
    const med = median((await publishedReels(it.brandId)).map((r) => r.metric?.views || r.metric?.reach || 0).filter(Boolean));
    card = resultCard(it.metric, { medianViews: med, durationS: dur, avgWatch: k.avgWatch });
  }
  const ret = k.avgWatch && dur ? retention(timeline(sc, dur), { avgWatch: k.avgWatch, duration: dur, dropS: k.dropS }) : null;
  const b = await kb(it.brandId);
  const tracks = it.format === "reels" ? await db.kfTrack.findMany({ where: { brandId: it.brandId }, orderBy: [{ fav: "desc" }, { id: "desc" }] }) : [];
  return {
    id: it.id, brandId: it.brandId, format: it.format, status: it.status, chainState: it.chainState, production: it.production, montage: isMontage(it.production), title: it.title,
    hasScript: !!sc, hasVideo: !!video?.mp4, duration: dur, gateOn: b.gateOn,
    captions: parseJson<Caption[]>(k.captionsJson, []), pick: parseJson<(Caption & { auto?: boolean }) | null>(k.captionPickJson, null), capRun: runView(capRun),
    gate: parseGate(k.gateJson), gateRun: runView(gateRun), gateOk: gateDone(parseGate(k.gateJson), sc),
    quality: parseJson<Quality | null>(k.qualityJson, null), vqa: parseJson<{ ok: boolean; probs: string[] } | null>(k.vqaJson, null),
    cover: parseJson<Cover | null>(k.coverJson, null),
    notes: notes.map((n) => ({ id: n.id, t: n.t, at: mmss(n.t), text: n.text, status: n.status, auto: n.auto })),
    scripts: scripts.map((v, i) => { const p = parseJson<Script>(v.payloadJson, {}); return { id: v.id, n: i + 1, by: v.createdBy, at: v.createdAt.toISOString(), current: v.isCurrent, words: wordsOf(voiceText(p)).length, hook: p.hook?.spoken ?? "", lines: [p.hook?.spoken ?? "", ...(p.scenes ?? []).map((s) => s.voiceover ?? "")] }; }),
    card, retention: ret, avgWatch: k.avgWatch, dropS: k.dropS,
    guard: lastFail ? { ...diagnose(lastFail.errorMessage), error: (lastFail.errorMessage ?? "").slice(0, 300), agent: lastFail.agent, retried: k.retryCount > 0, autoRetry: b.autoRetry } : null,
    music: it.musicPath ?? null, tracks: tracks.map((t) => ({ id: t.id, name: t.name, path: t.path, mood: t.mood, fav: t.fav })),
    trashed: !!k.trashedAt, series: await seriesOf(it),
  };
}
export type FlowView = NonNullable<Awaited<ReturnType<typeof getFlow>>>;

// ───────────── Musiqa kutubxonasi ─────────────
export const MOODS: [string, string][] = [["calm", "Sokin"], ["corporate", "Korporativ"], ["energetic", "Energik"], ["dramatic", "Drama"], ["lofi", "Lo-fi"], ["luxury", "Lyuks"]];
const AUDIO_EXT = /\.(mp3|wav|m4a|aac|ogg)$/i;
export async function addTrack(brandId: number, name: string, buf: Buffer) {
  if (!AUDIO_EXT.test(name)) throw new Error("Faqat audio fayl (mp3, wav, m4a, aac, ogg)");
  if (buf.length > 30 * 1024 * 1024) throw new Error("Fayl 30 MB dan katta");
  const b = await db.brand.findUniqueOrThrow({ where: { id: brandId } });
  const safe = name.replace(/[^\p{L}\p{N}._-]+/gu, "-").slice(-80);
  const rel = `music/${b.slug}/${Date.now().toString(36)}-${safe}`;
  ensureDir(path.join(MEDIA_DIR, "music", b.slug));
  fs.writeFileSync(path.join(MEDIA_DIR, rel), buf);
  const out = await ff(["-i", path.join(MEDIA_DIR, rel)]).catch((e: Error) => e.message);
  const m = String(out).match(/Duration:\s*(\d+):(\d+):([\d.]+)/);
  if (!m || !/Audio:/.test(String(out))) { fs.rmSync(path.join(MEDIA_DIR, rel), { force: true }); throw new Error("Audio o'qilmadi (fayl buzilgan)"); }
  return db.kfTrack.create({ data: { brandId, name: name.replace(AUDIO_EXT, "").slice(0, 80), path: rel, durS: Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) } });
}
export async function listTracks(brandId: number) {
  return db.kfTrack.findMany({ where: { brandId }, orderBy: [{ fav: "desc" }, { id: "desc" }] });
}
export async function trackAct(trackId: number, o: { fav?: boolean; mood?: string; del?: boolean }) {
  const t = await db.kfTrack.findUniqueOrThrow({ where: { id: trackId } });
  if (o.del) {
    fs.rmSync(path.join(MEDIA_DIR, t.path), { force: true });
    await db.contentItem.updateMany({ where: { musicPath: t.path }, data: { musicPath: null } });
    return db.kfTrack.delete({ where: { id: trackId } });
  }
  if (o.mood !== undefined && o.mood && !MOODS.some(([k]) => k === o.mood)) throw new Error("Noma'lum kayfiyat");
  return db.kfTrack.update({ where: { id: trackId }, data: { ...(o.fav !== undefined ? { fav: o.fav } : {}), ...(o.mood !== undefined ? { mood: o.mood } : {}) } });
}
export async function setItemMusic(itemId: number, trackId: number | null) {
  const it = await db.contentItem.findUniqueOrThrow({ where: { id: itemId } });
  const t = trackId ? await db.kfTrack.findFirst({ where: { id: trackId, brandId: it.brandId } }) : null;
  if (trackId && !t) throw new Error("Trek topilmadi");
  await db.contentItem.update({ where: { id: itemId }, data: { musicPath: t?.path ?? null } });
}

// ───────────── Avto joylash vaqti ─────────────
export async function computeBestTimes(brandId: number) {
  const b = await db.brand.findUniqueOrThrow({ where: { id: brandId } });
  const rows = await db.contentItem.findMany({ where: { brandId, status: "published" }, include: { metric: true } });
  const posted = rows.filter((r) => r.metric).map((r) => ({ at: r.publishedAt ?? r.updatedAt, views: r.metric!.views, reach: r.metric!.reach, saves: r.metric!.saves, shares: r.metric!.shares, format: r.format }));
  const today = tashkentNow().date;
  const act = parseActivity(b.audienceJson);
  const fb = { reel: pickTime(act, today, "reels").time, carousel: pickTime(act, today, "carousel").time };
  return autotime(posted, fb, today);
}
/** Qayta hisoblash: vaqt o'zgarsa, kelajakdagi (qo'lda o'zgartirilmagan) reellar yangi vaqtga ko'chadi */
export async function retime(brandId: number) {
  const k = await kb(brandId);
  const old = parseJson<BestTimes | null>(k.bestTimesJson, null);
  const nw = await computeBestTimes(brandId);
  await db.kfBrand.update({ where: { brandId }, data: { bestTimesJson: J(nw) } });
  let moved = 0;
  if (old && old.reel !== nw.reel) {
    const today = tashkentNow().date;
    const r = await db.contentItem.updateMany({ where: { brandId, format: "reels", status: { not: "published" }, plannedDate: { gt: today }, plannedTime: old.reel }, data: { plannedTime: nw.reel, plannedTimeReason: reasonOf(nw) } });
    moved = r.count;
  }
  return { times: nw, moved, changed: !old || old.reel !== nw.reel };
}
export const reasonOf = (t: BestTimes) => t.source === "natija" ? `Avto: ${t.n} ta joylangan reel natijasi — eng yaxshi soat ${t.reel}` : "Avto: natija hali yetarli emas (≥6 reel kerak) — auditoriya odati bo'yicha";

// ───────────── Zaxira navbat (#8) ─────────────
async function readyReels(brandId: number) {
  const trash = await trashedIds();
  const rows = await db.contentItem.findMany({ where: { brandId, format: "reels", status: { in: ["in_review", "client_review", "approved"] }, chainState: "done" }, include: { versions: { where: { kind: "video", isCurrent: true }, select: { id: true } } } });
  return rows.filter((r) => r.versions.length && !trash.has(r.id));
}
async function queueCandidates(brandId: number, strict: boolean) {
  const rows = await db.cfIdea.findMany({ where: { brandId, status: "bank", format: "reels", weekId: null, AND: [{ OR: [{ taste: null }, { taste: { not: "disliked" } }] }], ...(strict ? { star: true, hookKey: { not: null } } : { OR: [{ star: true }, { hookKey: { not: null } }] }) }, orderBy: [{ star: "desc" }, { id: "asc" }], take: 20 });
  return rows;
}
export async function buffer(brandId: number) {
  const today = tashkentNow().date;
  const ready = await readyReels(brandId);
  const days = bufferDays(ready, today);
  const inProgress = await db.contentItem.count({ where: { brandId, format: "reels", chainState: { in: ["running", "awaiting_script"] } } });
  const approved = (await queueCandidates(brandId, false)).length;
  return { days, target: BUFFER_DAYS, ok: days >= BUFFER_DAYS, ready: ready.length, inProgress, approved };
}
/** "Navbatni to'ldirish": ★/hook tanlangan g'oyalar → ishlab chiqarish (ssenariy baribir Sevara tasdig'ini kutadi) */
export async function fillQueue(brandId: number, need?: number) {
  const b = await buffer(brandId);
  const n = need ?? Math.max(1, Math.min(3, b.target - b.days));
  const cand = (await queueCandidates(brandId, false)).slice(0, n);
  const ids: number[] = [];
  for (const i of cand) ids.push(await produceIdea(i.id, { hookKey: i.hookKey }));
  return ids;
}

// ───────────── IG to'r va qoralamalar ─────────────
export async function igGrid(brandId: number | null) {
  const trash = await trashedIds();
  const rows = await db.contentItem.findMany({
    where: { ...(brandId ? { brandId } : {}), brand: { status: "active" }, format: { in: ["reels", "carousel", "post"] }, OR: [{ plannedDate: { not: null } }, { status: "published" }] },
    include: { versions: { where: { isCurrent: true, kind: { in: ["slides", "video"] } }, select: { kind: true, payloadJson: true } } }, take: 200,
  });
  const at = (r: (typeof rows)[number]) => `${r.plannedDate ?? (r.publishedAt ?? r.updatedAt).toISOString().slice(0, 10)} ${r.plannedTime ?? ""}`;
  return rows.filter((r) => !trash.has(r.id)).map((r) => ({ id: r.id, title: r.title, format: r.format, cover: coverOf(r.versions), at: at(r).trim(), date: r.plannedDate, posted: r.status === "published", status: r.status }))
    .sort((a, b) => b.at.localeCompare(a.at)).slice(0, 30);
}
/** Ikki rejadagi postning sanasi/vaqti almashadi (joylanganlar ko'chmaydi) */
export async function swapDates(a: number, b: number) {
  const [x, y] = await Promise.all([db.contentItem.findUniqueOrThrow({ where: { id: a } }), db.contentItem.findUniqueOrThrow({ where: { id: b } })]);
  if (x.status === "published" || y.status === "published") throw new Error("Joylangan postni ko'chirib bo'lmaydi");
  await db.$transaction([
    db.contentItem.update({ where: { id: a }, data: { plannedDate: y.plannedDate, plannedTime: y.plannedTime } }),
    db.contentItem.update({ where: { id: b }, data: { plannedDate: x.plannedDate, plannedTime: x.plannedTime } }),
  ]);
}
export async function drafts(brandId: number | null) {
  const trash = await trashedIds();
  const rows = await db.contentItem.findMany({
    where: { ...(brandId ? { brandId } : {}), brand: { status: "active" }, OR: [{ chainState: { in: ["running", "awaiting_script", "failed"] } }, { status: { in: ["changes_requested", "draft"] } }] },
    orderBy: { updatedAt: "desc" }, take: 60, select: { id: true, title: true, status: true, chainState: true, updatedAt: true },
  });
  const open = await db.kfNote.groupBy({ by: ["itemId"], where: { status: "open" }, _count: true });
  const withNotes = await db.contentItem.findMany({ where: { id: { in: open.map((o) => o.itemId) }, ...(brandId ? { brandId } : {}) }, select: { id: true, title: true, status: true, chainState: true, updatedAt: true } });
  const all = [...rows, ...withNotes.filter((w) => !rows.some((r) => r.id === w.id))];
  return all.filter((r) => !trash.has(r.id)).map((r) => ({ id: r.id, title: r.title, step: draftStep({ ...r, openNotes: open.find((o) => o.itemId === r.id)?._count ?? 0 }), t: r.updatedAt.getTime() }))
    .filter((d): d is { id: number; title: string; step: string; t: number } => !!d.step).sort((a, b) => b.t - a.t).slice(0, 12);
}

// ───────────── Haftalik xulosa + eng zo'r reel (#14) ─────────────
export type BestRow = { week: string; itemId: number; title: string; views: number; why: string[]; repeat: string[]; ideas: { topic: string; about: string }[]; added?: boolean; at: string };
const weekKey = (date: string) => { const d = new Date(date + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
export async function weekly(brandId: number) {
  const today = tashkentNow().date;
  const rows = await db.contentItem.findMany({ where: { brandId, OR: [{ status: "published" }, { plannedDate: { not: null } }] }, include: { metric: true } });
  const trash = await trashedIds();
  const tz = (d: Date) => new Date(d.getTime() + 5 * 3600e3).toISOString().slice(0, 10);
  const w = weeklySummary(rows.filter((r) => !trash.has(r.id)).map((r) => ({ id: r.id, title: r.title, views: r.metric?.views || r.metric?.reach || 0, posted: r.status === "published", date: r.status === "published" ? tz(r.publishedAt ?? r.updatedAt) : r.plannedDate! })).filter((r) => r.date), today);
  const k = await kb(brandId);
  const best = parseJson<BestRow[]>(k.bestJson, []);
  const bt = parseJson<BestTimes | null>(k.bestTimesJson, null) ?? await computeBestTimes(brandId);
  return { ...w, week: weekKey(today), bestRow: best.slice(-1)[0] ?? null, bestOn: k.bestOn, times: bt };
}
async function bestOfWeek(brandId: number) {
  const now = Date.now();
  const rows = (await db.contentItem.findMany({ where: { brandId, format: "reels", status: "published" }, include: { metric: true } }))
    .filter((r) => r.metric && (r.metric.views || r.metric.reach) && now - (r.publishedAt ?? r.updatedAt).getTime() <= 7 * 864e5);
  return rows.map((r) => ({ r, s: postScore(r.metric!) ?? 0 })).sort((a, b) => b.s - a.s)[0]?.r ?? null;
}
export async function startWeeklyBest(brandId: number) {
  const best = await bestOfWeek(brandId);
  if (!best) throw new Error("Bu hafta natijasi kiritilgan reel yo'q — avval natijalarni kiriting");
  return startFactoryRun(brandId, "cf-kf-best", { itemId: best.id, week: weekKey(tashkentNow().date) });
}
export async function bestIdeasToBank(brandId: number, week: string) {
  const k = await kb(brandId);
  const list = parseJson<BestRow[]>(k.bestJson, []);
  const row = list.find((x) => x.week === week);
  if (!row || !row.ideas.length) throw new Error("Tahlilda g'oya yo'q");
  if (row.added) throw new Error("Bu g'oyalar allaqachon bankda");
  for (const i of row.ideas) await db.cfIdea.create({ data: { brandId, topic: i.topic.slice(0, 200), about: i.about.slice(0, 1000), why: `Haftaning eng zo'r reeli formulasi: «${row.title}»`, format: "reels", funnel: "attention", ctaType: "share", source: "agent", status: "bank" } });
  row.added = true;
  await db.kfBrand.update({ where: { brandId }, data: { bestJson: J(list) } });
  return row.ideas.length;
}

// ───────────── Avtomatika sozlamalari ─────────────
export async function setAuto(brandId: number, key: "gateOn" | "nightOn" | "bestOn" | "autoRetry", on: boolean) {
  await kb(brandId);
  await db.kfBrand.update({ where: { brandId }, data: { [key]: on } });
}

// ───────────── Ichki jadval ishlari (scheduler.ts; FACTORY_SCHEDULER=0 bo'lsa hech biri ishlamaydi) ─────────────
type BrandRow = { id: number; name: string; slug: string };
/** har daqiqa: darvoza holati, 48 soatlik karta xabari, xato-qo'riqchi (yoqilgan bo'lsa), kechki avtopilot (yoqilgan bo'lsa) */
export async function minuteTick(b: BrandRow, now = new Date()) {
  const pend = await db.kfItem.findMany({ where: { gateJson: { contains: '"running":true' } }, select: { itemId: true } });
  for (const p of pend) await settleGate(p.itemId).catch(() => {});
  const k = await kb(b.id);
  // 48 soatlik natija kartasi — bir marta xabar
  const pubs = await db.contentItem.findMany({ where: { brandId: b.id, status: "published", metric: { isNot: null } }, include: { metric: true } });
  for (const it of pubs) {
    if (!cardDue(it.publishedAt ?? it.updatedAt, now)) continue;
    const f = await kf(it.id);
    if (f.cardAt) continue;
    const med = median((await publishedReels(b.id)).map((r) => r.metric?.views || r.metric?.reach || 0).filter(Boolean));
    const c = resultCard(it.metric!, { medianViews: med, durationS: it.durationS, avgWatch: f.avgWatch });
    await db.kfItem.update({ where: { itemId: it.id }, data: { cardAt: now } });
    await pushNotification({ brandId: b.id, itemId: it.id, kind: c.verdict === "sust" ? "bad" : "ok", text: `«${it.title}» — 48 soatlik natija: ${c.verdict}. ${c.next}`, link: `/kontent/${it.id}` });
  }
  // xato-qo'riqchi: vaqtinchalik xatoda 1 marta o'zi qayta uradi (Claude sarflaydi — sozlamada yoqiladi)
  if (k.autoRetry) {
    const failed = await db.contentItem.findMany({ where: { brandId: b.id, chainState: "failed", updatedAt: { gt: new Date(now.getTime() - 6 * 3600e3) } } });
    for (const it of failed) {
      const f = await kf(it.id);
      const run = await db.agentRun.findFirst({ where: { itemId: it.id, status: "failed" }, orderBy: { id: "desc" } });
      if (!run || !shouldAutoRetry({ on: true, retried: f.retryCount, err: run.errorMessage, failedAt: run.finishedAt ?? it.updatedAt, now })) continue;
      await db.kfItem.update({ where: { itemId: it.id }, data: { retryCount: f.retryCount + 1 } });
      await startChain(it.id);
    }
  }
  await nightTick(b, k, now);
}
async function nightTick(b: BrandRow, k: Awaited<ReturnType<typeof kb>>, now: Date) {
  if (!k.nightOn) return;
  const st = parseJson<{ night?: NightState }>(k.stateJson, {});
  const day = nightDay(now);
  const nt: NightState = st.night?.day === day ? st.night : { day, done: [], errors: [], reported: false };
  const t = tashkentNow(now);
  const hour = Number(t.hm.slice(0, 2));
  const save = () => db.kfBrand.update({ where: { brandId: b.id }, data: { stateJson: J({ ...st, night: nt }) } });
  if (hour < 6) {
    const buf = await buffer(b.id);
    const running = nt.done.length ? (await db.contentItem.count({ where: { id: { in: nt.done }, chainState: "running" } })) > 0 : false;
    if (!nightShouldRun({ on: k.nightOn, scheduler: process.env.FACTORY_SCHEDULER !== "0", hour, done: nt.done.length, bufferDays: buf.days, inProgress: buf.inProgress, running })) return void (await save());
    const cand = (await queueCandidates(b.id, true))[0];
    if (!cand) return void (await save());
    try { nt.done.push(await produceIdea(cand.id, { hookKey: cand.hookKey })); } catch (e) { nt.errors.push({ id: cand.id, err: String(e instanceof Error ? e.message : e).slice(0, 200) }); }
    await save();
  } else if (t.hm >= "07:30" && !nt.reported && (nt.done.length || nt.errors.length)) {
    nt.reported = true;
    await save();
    await pushNotification({ brandId: b.id, kind: "review", text: `${b.name}: kechki avtopilot ${nt.done.length} ta ssenariy tayyorladi${nt.errors.length ? `, ${nt.errors.length} ta bo'lmadi` : ""} — tasdig'ingizni kutmoqda`, link: `/studio/kontent?brand=${b.slug}` });
  }
}
/** har kuni 06:00 — joylash vaqti qayta hisoblanadi (Claude yo'q) */
export async function dailyTimes(b: BrandRow) {
  const r = await retime(b.id);
  if (r.changed && r.moved) await pushNotification({ brandId: b.id, kind: "ok", text: `${b.name}: joylash vaqti yangilandi — reel ${r.times.reel} (${r.moved} ta reja ko'chdi)`, link: `/studio/kontent?brand=${b.slug}` });
}
/** har kuni 10:00 — zaxira 3 kundan kam bo'lsa eslatma */
export async function dailyBuffer(b: BrandRow) {
  const x = await buffer(b.id);
  if (!x.ok) await pushNotification({ brandId: b.id, kind: "review", text: `${b.name}: zaxira kam — ${x.days} kun (maqsad ${x.target} kun). Kontent sahifasida «Navbatni to'ldirish»`, link: `/studio/kontent?brand=${b.slug}` });
}
/** yakshanba 20:00 — haftalik xulosa; 20:10 dan keyin — eng zo'r reel tahlili (yoqilgan bo'lsa, 1 qisqa Claude chaqirig'i) */
export async function weeklyCard(b: BrandRow) {
  const w = await weekly(b.id);
  const txt = w.posted ? `bu hafta ${w.posted} ta post chiqdi${w.total ? `, jami ${w.total} ko'rish` : ""}${w.best ? `; eng yaxshisi «${w.best.title}»` : ""}` : "bu hafta post joylanmadi";
  await pushNotification({ brandId: b.id, kind: "ok", text: `${b.name}: haftalik xulosa — ${txt}. Keyingi haftada ${w.planned.length} ta reja.`, link: `/studio/kontent?brand=${b.slug}` });
}
export async function weeklyBestJob(b: BrandRow) {
  const k = await kb(b.id);
  if (!k.bestOn) return;
  if (parseJson<BestRow[]>(k.bestJson, []).some((x) => x.week === weekKey(tashkentNow().date))) return;
  if (await bestOfWeek(b.id)) await startWeeklyBest(b.id);
}

// ───────────── Claude ishlari uchun ma'lumot (handlers) ─────────────
export async function captionsParams(itemId: number) {
  const it = await db.contentItem.findUniqueOrThrow({ where: { id: itemId } });
  const sc = await curPayload<Script>(itemId, "script");
  const ideaId = ideaIdOf(it.ideaText);
  const idea = ideaId ? await db.cfIdea.findUnique({ where: { id: ideaId } }) : null;
  const s = await seriesOf(it);
  return { topic: it.title, hook: sc?.hook?.spoken ?? it.hook, voiceover: voiceText(sc).slice(0, 1500), cta_type: idea?.ctaType ?? null, labels: CAPTION_LABELS, series: s ? seriesBrief(s) : null,
    rules: ["Uzbek Latin, o‘ and g‘ with U+2018, always polite «siz».", "Each: share/save call, 5–8 specific hashtags, first_comment, one-word CTA keyword.", "No hype, no flattery; light irony is welcome."] };
}
export async function saveCaptions(itemId: number, out: Record<string, unknown>, auto: boolean) {
  const cs = normCaptions(out.captions);
  if (cs.length < 2) throw new Error("Caption variantlari yetarli emas");
  const k = await kf(itemId);
  await db.kfItem.update({ where: { itemId }, data: { captionsJson: J(cs), ...(auto ? {} : { captionPickJson: "" }) } });
  if (auto && !k.captionPickJson) {
    const it = await db.contentItem.findUniqueOrThrow({ where: { id: itemId } });
    const tpl = parseJson<Tpl>((await kb(it.brandId)).tplJson, {});
    const c = cs.find((x) => x.label === tpl.caption) ?? cs[0];
    await pickCaption(itemId, c.id, true);
  }
  return `${cs.length} ta caption`;
}
export async function hooksParams(ideaId: number) {
  const idea = await db.cfIdea.findUniqueOrThrow({ where: { id: ideaId } });
  return { topic: idea.topic, about: idea.about, hooks: parseJson<{ key: string; text: string; type?: string }[]>(idea.hooksJson, []).map((h) => ({ key: h.key, text: h.text, type: h.type ?? "" })) };
}
export async function saveHooks(ideaId: number, out: Record<string, unknown>) {
  const idea = await db.cfIdea.findUniqueOrThrow({ where: { id: ideaId } });
  const hooks = parseJson<{ key: string; text: string }[]>(idea.hooksJson, []);
  const s = mergeHookScores(hooks, out as { scores?: { key?: unknown; score?: unknown; why?: unknown }[] });
  await db.kfIdea.upsert({ where: { ideaId }, create: { ideaId, hookScoresJson: J(s) }, update: { hookScoresJson: J(s) } });
  return `tavsiya ${s.best}`;
}
export async function gateParams(itemId: number, versionId: number) {
  const it = await db.contentItem.findUniqueOrThrow({ where: { id: itemId } });
  const v = await db.contentVersion.findUniqueOrThrow({ where: { id: versionId } });
  const sc = parseJson<Script>(v.payloadJson, {});
  return { topic: it.title, first3: normGate(sc, null).first3, hook: sc.hook ?? null, blocks: (sc.scenes ?? []).map((s, i) => ({ block: i + 1, t: `${s.start_s ?? ""}–${s.end_s ?? ""} s`, voice: s.voiceover ?? "" })), pass: 70, max_claims: 8 };
}
export { saveGate };
export async function bestParams(itemId: number) {
  const it = await db.contentItem.findUniqueOrThrow({ where: { id: itemId }, include: { metric: true } });
  const sc = await curPayload<Script>(itemId, "script");
  const k = await kf(itemId);
  const med = median((await publishedReels(it.brandId)).map((r) => r.metric?.views || r.metric?.reach || 0).filter(Boolean));
  const dur = sc?.duration_s ?? it.durationS ?? null;
  const card = it.metric ? resultCard(it.metric, { medianViews: med, durationS: dur, avgWatch: k.avgWatch }) : null;
  return { facts: { title: it.title, hook: sc?.hook?.spoken ?? it.hook, duration: dur, views: it.metric?.views ?? 0, median_views: med, saves: it.metric?.saves ?? 0, shares: it.metric?.shares ?? 0, retention: card?.retention ?? null, good: card?.good ?? [], bad: card?.bad ?? [] }, script: voiceText(sc).slice(0, 1200) };
}
export async function saveBest(brandId: number, itemId: number, week: string, out: Record<string, unknown>) {
  const it = await db.contentItem.findUniqueOrThrow({ where: { id: itemId }, include: { metric: true } });
  const arr = (x: unknown, n: number, m: number) => (Array.isArray(x) ? x : []).map((s) => String(s).slice(0, m)).filter(Boolean).slice(0, n);
  const row: BestRow = {
    week, itemId, title: it.title, views: it.metric?.views ?? 0, why: arr(out.why, 3, 160), repeat: arr(out.repeat, 3, 180),
    ideas: (Array.isArray(out.ideas) ? out.ideas : []).slice(0, 2).map((i: Record<string, unknown>) => ({ topic: String(i?.topic ?? "").slice(0, 200), about: String(i?.about ?? "").slice(0, 600) })).filter((i) => i.topic), at: stampNow(),
  };
  if (!row.why.length) throw new Error("Tahlil bo'sh");
  const k = await kb(brandId);
  const list = parseJson<BestRow[]>(k.bestJson, []).filter((x) => x.week !== week).slice(-11);
  await db.kfBrand.update({ where: { brandId }, data: { bestJson: J([...list, row]) } });
  await pushNotification({ brandId, itemId, kind: "ok", text: `Haftaning eng zo'r reeli «${it.title}»: ${row.why[0] ?? ""}`, link: `/studio/kontent` });
  return "tahlil";
}

/** Xato-qo'riqchi "Qayta urinish": mavjud zanjir to'xtagan joyidan davom etadi */
export async function retryItem(itemId: number) {
  await db.kfItem.updateMany({ where: { itemId }, data: { retryCount: 0 } });
  await startChain(itemId);
}
