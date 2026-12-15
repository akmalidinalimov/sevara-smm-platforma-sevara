/** v2.7-port P7: Umumiy studiya ishlari — mavjud navbat (AgentRun purpose "us-*", chain.execute dan), natija MjJob da.
 *  Claude (mavjud runner): us-deck (taqdimot), us-post (post matni), us-style (uslub kartasi). Lokal: us-export (formatlar). */
import fs from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { runClaude } from "@/lib/agent/claude-runner";
import { prepareChainDir } from "@/lib/agent/workdir";
import { MEDIA_DIR, ensureDir, readAgentsConfig } from "@/lib/agent/paths";
import { brandExport, kick } from "@/lib/agent/chain";
import { weightFor } from "@/lib/finance";
import { modelFor } from "@/lib/settings";
import { ff, probe, sceneCuts, extractFrames } from "@/lib/media/ffmpeg";
import { contactSheet, frameRgb, thumb } from "@/lib/montaj/media";
import { mjTranscribe } from "@/lib/montaj/hooks";
import { CAPTION_PRESETS } from "@/lib/montaj/captions";
import { GRADES, MUSIC_MOODS } from "@/lib/montaj/library";
import { BANK_NAMES } from "@/lib/montaj/fonts";
import {
  CANCEL_MSG, FORMATS, cleanHashtags, cleanParams, cleanSlides, deckTheme, exportFilter, heuristicStyle, kitFrom, normalizeCard, paletteOf, plain, postText,
  type Kit, type Params, type StyleMetrics, type UsTool,
} from "./core";
import { buildDeckPdf, buildPptx, deckPreviews, renderCovers } from "./render";

type Json = Record<string, unknown>;
type OutFile = { path: string; label: string; kind: "file" | "image" | "video" | "text"; size: number };
const AGENT: Record<UsTool, string | null> = { deck: "us-deck", post: "us-post", style: "us-style", export: null };
const rel = (abs: string) => path.relative(MEDIA_DIR, abs).replaceAll("\\", "/");
const parse = <T,>(s: string | null | undefined, d: T): T => { try { return s ? (JSON.parse(s) as T) : d; } catch { return d; } };

export async function startUsRun(brandId: number, tool: UsTool, jobId: number) {
  const agent = AGENT[tool] ?? "us-local";
  const r = await db.agentRun.create({
    data: {
      brandId, purpose: `us-${tool}`, agent, chainId: `us-${tool}-${brandId}-${Date.now().toString(36)}`, chainStep: 1,
      model: AGENT[tool] ? await modelFor(agent, "sonnet") : "local", paramsJson: JSON.stringify({ jobId }), stage: "navbatda",
    },
  });
  kick();
  return r.id;
}

export async function brandKit(brand: { id: number; kitJson: string }): Promise<Kit> {
  const row = await db.usKit.findUnique({ where: { brandId: brand.id } });
  return kitFrom(brand.kitJson, row, BANK_NAMES);
}

type Brand = { id: number; slug: string; name: string; contentLang: string; kitJson: string };
type Ctx = { runId: number; model: string; brand: Brand; jobId: number; dir: string; p: Params; title: string; onP: (p: number, s: string) => void; files: OutFile[]; log: string[] };

export async function executeUs(runId: number) {
  const run = await db.agentRun.findUniqueOrThrow({ where: { id: runId }, include: { brand: true } });
  const tool = run.purpose.slice(3) as UsTool;
  const jobId = Number(parse<Json>(run.paramsJson, {}).jobId);
  const job = await db.mjJob.findUnique({ where: { id: jobId } });
  const cancelled = async () => (await db.mjJob.findUnique({ where: { id: jobId }, select: { error: true } }))?.error === CANCEL_MSG;
  if (!job || job.error === CANCEL_MSG) {
    await db.agentRun.update({ where: { id: runId }, data: { status: "failed", finishedAt: new Date(), stage: "to'xtatildi", errorMessage: CANCEL_MSG } });
    return;
  }
  const log: string[] = [];
  const onP = (p: number, s: string) => {
    if (log[log.length - 1] !== s) log.push(s);
    void db.agentRun.update({ where: { id: runId }, data: { progress: p, stage: s } }).catch(() => {});
    void db.mjJob.updateMany({ where: { id: jobId, status: "running" }, data: { progress: p, stage: s } }).catch(() => {});
  };
  await db.agentRun.update({ where: { id: runId }, data: { status: "running", startedAt: new Date(), modelWeight: AGENT[tool] ? await weightFor(run.model) : 0, progress: 3, stage: "boshlandi" } });
  await db.mjJob.update({ where: { id: jobId }, data: { status: "running", progress: 3, stage: "boshlandi", error: null } });
  const dir = ensureDir(path.join(MEDIA_DIR, run.brand.slug, "mj", "jobs", String(jobId)));
  const c: Ctx = { runId, model: run.model, brand: run.brand, jobId, dir, p: cleanParams(tool, parse<Params>(job.paramsJson, {})), title: job.title, onP, files: [], log };
  try {
    let out: Json;
    if (tool === "deck") out = await doDeck(c);
    else if (tool === "post") out = await doPost(c);
    else if (tool === "style") out = await doStyle(c);
    else if (tool === "export") out = await doExport(c);
    else throw new Error(`Noma'lum ish: ${run.purpose}`);
    if (await cancelled()) { await db.agentRun.update({ where: { id: runId }, data: { status: "failed", finishedAt: new Date(), stage: "to'xtatildi", errorMessage: CANCEL_MSG } }); return; }
    log.push("tayyor");
    const result = { ...out, files: c.files, log };
    await db.agentRun.update({ where: { id: runId }, data: { status: "succeeded", progress: 100, stage: "tayyor", finishedAt: new Date(), outputJson: JSON.stringify(result) } });
    await db.mjJob.update({ where: { id: jobId }, data: { status: "done", progress: 100, stage: "tayyor", resultJson: JSON.stringify(result) } });
  } catch (e) {
    const msg = (e instanceof Error ? e.message : String(e)).slice(0, 500);
    await db.agentRun.update({ where: { id: runId }, data: { status: "failed", finishedAt: new Date(), errorMessage: msg, stage: "xato" } });
    if (!(await cancelled())) await db.mjJob.update({ where: { id: jobId }, data: { status: "failed", stage: "xato", error: msg, resultJson: JSON.stringify({ files: c.files, log: [...log, "xato"] }) } });
  }
}

function addFile(c: Ctx, abs: string, label: string, kind: OutFile["kind"]) {
  if (fs.existsSync(abs)) c.files.push({ path: rel(abs), label, kind, size: fs.statSync(abs).size });
}
const safeName = (s: string) => s.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, "_").replace(/^[_.]+|[_.]+$/g, "").slice(0, 50) || "fayl";

/** Claude (mavjud runner) — sxema bilan, 1 qayta urinish */
async function claude(c: Ctx, agent: string, params: Json) {
  const cfg = readAgentsConfig();
  const dir = prepareChainDir(`us-${c.jobId}-${c.runId}`, await brandExport(c.brand.id), []);
  const outDir = ensureDir(path.join(dir, "output", String(c.runId)));
  const envelope = { run_id: String(c.runId), agent, brand: c.brand.slug, content_lang: c.brand.contentLang, item: null, previous_version: null, feedback: null as string | null, params, skills: [] };
  let last = 0;
  const attempt = () => runClaude({
    cwd: dir, agent, model: c.model, schemaPath: path.join(dir, "schemas", `${agent}.json`), envelope, canWrite: false,
    timeoutSec: cfg.timeout_sec || 600, logFile: path.join(outDir, `${agent}.log.jsonl`),
    onProgress: ({ progress, stage }) => { const n = Date.now(); if (n - last < 700) return; last = n; c.onP(Math.min(60, 15 + Math.round(progress * 0.45)), stage); },
  });
  let r = await attempt();
  if (!r.ok && !r.limit) { envelope.feedback = "Return only valid JSON per schema."; r = await attempt(); }
  if (!r.ok) throw new Error(r.limit ? "Claude limiti tugadi — keyinroq qayta urinib ko'ring" : r.error);
  await db.agentRun.update({ where: { id: c.runId }, data: { sessionId: r.sessionId, costUsd: r.costUsd, durationMs: r.durationMs } }).catch(() => null);
  return r.output as Json;
}

async function assetOf(c: Ctx) {
  const id = Number(c.p.asset) || 0;
  if (!id) return null;
  const a = await db.mjAsset.findFirst({ where: { id, brandId: c.brand.id } });
  const f = a ? path.join(MEDIA_DIR, a.path) : "";
  if (!a || !fs.existsSync(f)) throw new Error("Fayl topilmadi — qayta yuklang");
  return { a, f };
}

// ---------------- PowerPoint (manba run_deck) ----------------
async function doDeck(c: Ctx) {
  c.onP(10, "Claude: taqdimot tuzilmasi va matni");
  const out = await claude(c, "us-deck", { topic: c.p.topic, brief: c.p.text, count: c.p.count, audience: c.p.audience, lang: c.p.lang });
  const slides = cleanSlides(out.slides);
  if (slides.length < 3) throw new Error("Claude slaydlarni bermadi — qayta urinib ko'ring");
  const title = String(out.title || c.p.topic || "Taqdimot").slice(0, 120);
  const theme = deckTheme(String(c.p.theme), await brandKit(c.brand));
  c.onP(65, "PowerPoint yig'ilmoqda");
  const base = safeName(title);
  addFile(c, await buildPptx(slides, theme, title, path.join(c.dir, `${base}.pptx`)), "PowerPoint (.pptx)", "file");
  c.onP(80, "PDF va slayd rasmlari");
  addFile(c, await buildDeckPdf(slides, theme, path.join(c.dir, `${base}.pdf`)), "PDF", "file");
  const pv = await deckPreviews(slides, theme, path.join(c.dir, "prev"));
  pv.forEach((f, i) => addFile(c, f, `Slayd ${i + 1}`, "image"));
  fs.writeFileSync(path.join(c.dir, "slides.json"), JSON.stringify(slides, null, 1));
  return { title, slides: slides.length, poster: pv[0] ? rel(pv[0]) : null, note: typeof out.notes === "string" ? out.notes.slice(0, 300) : null };
}

// ---------------- Post matni + muqova (manba run_caption) ----------------
async function doPost(c: Ctx) {
  const as = await assetOf(c);
  let text = String(c.p.text ?? "");
  let frame: string | null = null;
  if (as?.a.kind === "video") {
    const pr = await probe(as.f);
    if (pr.hasAudio && !text) {
      c.onP(8, "Video matnga aylantirilmoqda");
      const tr = await mjTranscribe(as.f, path.join(c.dir, "transcript.json")).catch(() => null);
      text = (tr?.segments ?? []).map((s) => s.text).join(" ").trim();
    }
    frame = path.join(c.dir, "frame.jpg");
    await ff(["-y", "-v", "error", "-ss", (pr.duration / 3).toFixed(2), "-i", as.f, "-frames:v", "1", "-vf", "scale=1080:-2", "-q:v", "2", frame]).catch(() => null);
    if (!fs.existsSync(frame)) frame = null;
  } else if (as?.a.kind === "image") frame = as.f;
  if (!text && !frame) throw new Error("Videoda nutq topilmadi — matn yozing");
  c.onP(15, "Claude: caption, hashtag, hooklar");
  const r = await claude(c, "us-post", { text: text.slice(0, 8000), note: c.p.note || "", image: frame });
  const res = {
    title: String(r.title ?? "").slice(0, 80), caption: String(r.caption ?? "").slice(0, 2200), hashtags: cleanHashtags(r.hashtags),
    hooks: (Array.isArray(r.hooks) ? r.hooks : []).map(String).slice(0, 5), cta: (Array.isArray(r.cta) ? r.cta : []).map(String).slice(0, 3),
  };
  if (!res.caption) throw new Error("Claude caption bermadi — qayta urinib ko'ring");
  const md = `# ${plain(res.title)}\n\n${res.caption}\n\n${res.hashtags.join(" ")}\n\n## Hooklar\n${res.hooks.map((h) => `- ${h}`).join("\n")}\n\n## CTA\n${res.cta.map((h) => `- ${h}`).join("\n")}\n`;
  fs.writeFileSync(path.join(c.dir, "post-matni.md"), md);
  addFile(c, path.join(c.dir, "post-matni.md"), "Caption + hashtag + hooklar", "text");
  c.onP(70, "Muqovalar chizilmoqda");
  const covers = await renderCovers(res.title || plain(text).split(/\s+/).slice(0, 6).join(" "), await brandKit(c.brand), frame, path.join(c.dir, "covers"));
  covers.forEach((x) => addFile(c, x.file, x.label, "image"));
  return { ...res, text: postText({ ...res, title: plain(res.title) }), poster: covers[0] ? rel(covers[0].file) : null };
}

// ---------------- Uslub olish (manba run_style + style.measure/describe) ----------------
async function measure(c: Ctx, f: string, kind: string): Promise<{ m: StyleMetrics; frames: string[]; sheet: string | null }> {
  const m: StyleMetrics = { kind };
  let frames: string[] = [];
  let sheet: string | null = null;
  if (kind === "video") {
    const pr = await probe(f);
    m.dur = +pr.duration.toFixed(2); m.w = pr.width; m.h = pr.height;
    c.onP(8, "O'lchanmoqda: ritm, palitra, harakat");
    const cuts = await sceneCuts(f).catch(() => [] as number[]);
    m.cuts = cuts.length; m.avg_shot = +(pr.duration / (cuts.length + 1)).toFixed(2); m.cuts_per_10s = +((cuts.length / Math.max(1, pr.duration)) * 10).toFixed(1);
    frames = await extractFrames(f, pr.duration, path.join(c.dir, "frames"), 12, 540);
    sheet = await contactSheet(f, pr.duration, path.join(c.dir, "sheet.jpg"));
    if (pr.hasAudio) {
      const tr = await mjTranscribe(f, path.join(c.dir, "transcript.json")).catch(() => null);
      if (tr?.words?.length) { m.speech_words = tr.words.length; m.wpm = Math.round((tr.words.length / Math.max(1, pr.duration)) * 60); }
    }
  } else {
    const pr = await probe(f).catch(() => null);
    if (pr) { m.w = pr.width; m.h = pr.height; }
    frames = [f];
    sheet = await thumb(f, path.join(c.dir, "sheet.jpg"), 0, 1080);
  }
  const rgbs: Uint8Array[] = [];
  for (const fr of frames.slice(0, 12)) { const x = await frameRgb(fr, 0, 32, 32); if (x) rgbs.push(x); }
  const pal = paletteOf(rgbs, 6);
  m.palette = pal.palette; m.brightness = pal.brightness ?? undefined; m.saturation = pal.saturation ?? undefined;
  if (rgbs.length > 1) {
    // harakat intensivligi: qo'shni kadrlar farqi (0–255)
    const d: number[] = [];
    for (let i = 1; i < rgbs.length; i++) { let s = 0; for (let k = 0; k < rgbs[i].length; k++) s += Math.abs(rgbs[i][k] - rgbs[i - 1][k]); d.push(s / rgbs[i].length); }
    m.motion = +(d.reduce((a, b) => a + b, 0) / d.length).toFixed(1);
  }
  return { m, frames, sheet };
}
async function doStyle(c: Ctx) {
  const as = await assetOf(c);
  const source = as ? as.a.name : String(c.p.url ?? "");
  let ms: { m: StyleMetrics; frames: string[]; sheet: string | null } = { m: {}, frames: [], sheet: null };
  if (as) ms = await measure(c, as.f, as.a.kind);
  else c.onP(8, "Havola matn sifatida saqlandi (sayt ochilmaydi)");
  c.onP(30, "Claude uslubni ko'rib tahlil qilmoqda");
  let card;
  try {
    const raw = await claude(c, "us-style", {
      frames: ms.sheet ? [ms.sheet, ...ms.frames.slice(0, 6)] : ms.frames.slice(0, 6), metrics: ms.m, source, url: as ? null : source, note: c.p.note || "", mode: c.p.mode,
      allowed: { sub_preset: CAPTION_PRESETS.map((x) => x.id), font_head: BANK_NAMES, theme: ["light", "dark", "bold"], music: Object.keys(MUSIC_MOODS), grade: ["", ...Object.keys(GRADES)] },
    });
    card = normalizeCard(raw, ms.m);
  } catch (e) {
    card = { ...heuristicStyle(ms.m), note: `Claude tahlili ishlamadi (${(e instanceof Error ? e.message : String(e)).slice(0, 120)}), o'lchovlar asosida.` };
  }
  const name = String(c.p.name || card.name || "Uslub").slice(0, 60);
  const st = await db.usStyle.create({ data: { brandId: c.brand.id, jobId: c.jobId, name, mode: c.p.mode === "copy" ? "copy" : "inspired", source: source.slice(0, 500), summary: card.summary, cardJson: JSON.stringify({ ...card, metrics: ms.m }) } });
  if (ms.sheet) {
    const keep = path.join(ensureDir(path.join(MEDIA_DIR, c.brand.slug, "mj", "styles")), `${st.id}.jpg`);
    fs.copyFileSync(ms.sheet, keep);
    await db.usStyle.update({ where: { id: st.id }, data: { sheet: rel(keep) } });
    addFile(c, ms.sheet, "Kadrlar varag'i", "image");
  }
  fs.writeFileSync(path.join(c.dir, "uslub.json"), JSON.stringify({ id: st.id, ...card, name, mode: st.mode, source, metrics: ms.m }, null, 1));
  addFile(c, path.join(c.dir, "uslub.json"), "Uslub kartasi (.json)", "file");
  return { style: st.id, name, summary: card.summary, by: card.by, poster: ms.sheet ? rel(ms.sheet) : null, note: card.note ?? null };
}

// ---------------- Formatlar (manba run_export) ----------------
async function doExport(c: Ctx) {
  const as = await assetOf(c);
  if (!as || as.a.kind !== "video") throw new Error("Videoni tanlang");
  const pr = await probe(as.f);
  const fmts = (c.p.formats as string[]).filter((f) => f in FORMATS);
  let poster: string | null = null;
  for (let i = 0; i < fmts.length; i++) {
    const fmt = fmts[i];
    c.onP(10 + Math.round((i / fmts.length) * 85), `${fmt} formatga keltirilmoqda`);
    const out = path.join(c.dir, `format_${fmt.replace(":", "x")}.mp4`);
    await ff(["-y", "-v", "error", "-i", as.f, "-filter_complex", exportFilter(fmt, String(c.p.fit)), "-map", "[v]", ...(pr.hasAudio ? ["-map", "0:a?", "-c:a", "aac", "-b:a", "160k"] : []),
      "-c:v", "libx264", "-preset", process.env.MONTAGE_PRESET || "veryfast", "-crf", "21", "-movflags", "+faststart", out], { cwd: c.dir, timeoutMs: 30 * 60_000 });
    addFile(c, out, `Video ${fmt}`, "video");
    if (!poster) { const p = await thumb(out, path.join(c.dir, "poster.jpg"), Math.min(0.5, pr.duration / 2), 540); poster = p ? rel(p) : null; }
  }
  return { formats: fmts, poster, mp4: c.files[0]?.path ?? null };
}
