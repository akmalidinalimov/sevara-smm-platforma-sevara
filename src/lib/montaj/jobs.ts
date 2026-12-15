/** v2.7-port P3: Videomontaj markazi va Uslub o'rgatish ishlari — AgentRun navbati (purpose "mj-*", chain.execute dan).
 *  Lokal (Claude'siz): mj-caption, mj-format, mj-preview. Claude: mj-auto (montaj-director), mj-learn / mj-finalize (uslub-organuvchi). */
import fs from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { runClaude } from "@/lib/agent/claude-runner";
import { prepareChainDir } from "@/lib/agent/workdir";
import { MEDIA_DIR, PACK_DIR, ensureDir, readAgentsConfig } from "@/lib/agent/paths";
import { brandExport, kick } from "@/lib/agent/chain";
import { weightFor } from "@/lib/finance";
import { modelFor } from "@/lib/settings";
import { downloadLink, ff, probe, sceneCuts, extractFrames } from "@/lib/media/ffmpeg";
import { renderMontage, type EditPlan } from "@/lib/media/montage";
import { cacheGet, cachePut, fileKey, previewKey, stableJson } from "./cache";
import { capToStyle, type CapSpec } from "./captions";
import { autoFx } from "./fx";
import { EXPERT_TEMPLATES, GRADES, PACES, type ExpertTpl } from "./library";
import { clampDraft, defaultQuestions, guessKind, heuristicAnalysis, isKbKind, skillMd, uniqueName, wantsCopy, type KbKind } from "./kb";
import { captionSpec, mjTranscribe, proPrinciples, type MjParams } from "./hooks";
import { contactSheet, detectFaceBand, frameRgb, trackPerson } from "./media";
import { cropXExpr } from "./reframe";
import { BANK_NAMES } from "./fonts";
import { CAPTION_PRESETS } from "./captions";
import { CAROUSEL_GENRES, HOOK_STYLES, MUSIC_MOODS } from "./library";
import { displayText, type Word } from "./speech";

type Json = Record<string, unknown>;
const LOCAL = new Set(["mj-caption", "mj-format", "mj-preview"]);
const AGENT_OF: Record<string, string> = { "mj-auto": "montaj-director", "mj-learn": "uslub-organuvchi", "mj-finalize": "uslub-organuvchi" };
const rel = (abs: string) => path.relative(MEDIA_DIR, abs).replaceAll("\\", "/");
const parse = <T,>(s: string | null | undefined, d: T): T => { try { return s ? (JSON.parse(s) as T) : d; } catch { return d; } };

/** Navbatga qo'yish (mavjud max_parallel_runs, kechki navbat qoidalari ishlaydi) */
export async function startMjRun(brandId: number, purpose: string, params: Json) {
  const agent = AGENT_OF[purpose] ?? "mj-local";
  const r = await db.agentRun.create({
    data: {
      brandId, purpose, agent, chainId: `${purpose}-${brandId}-${Date.now().toString(36)}`, chainStep: 1,
      model: LOCAL.has(purpose) ? "local" : await modelFor(agent, "sonnet"), paramsJson: JSON.stringify(params), stage: "navbatda",
    },
  });
  kick();
  return r.id;
}

export function mjDir(slug: string, ...p: string[]) {
  return ensureDir(path.join(MEDIA_DIR, slug, "mj", ...p));
}

async function assetFile(id: number, brandId: number) {
  const a = await db.mjAsset.findFirst({ where: { id, brandId } });
  if (!a) throw new Error("Fayl topilmadi — qayta yuklang");
  const f = path.join(MEDIA_DIR, a.path);
  if (!fs.existsSync(f)) throw new Error("Fayl topilmadi — qayta yuklang");
  return { a, f };
}

export async function executeMj(runId: number) {
  const run = await db.agentRun.findUniqueOrThrow({ where: { id: runId }, include: { brand: true } });
  const params = parse<Json>(run.paramsJson, {});
  const set = (progress: number, stage: string) => db.agentRun.update({ where: { id: runId }, data: { progress, stage } }).catch(() => {});
  const jobId = Number(params.jobId) || null;
  const sampleId = Number(params.sampleId) || null;
  const job = (data: Json) => (jobId ? db.mjJob.update({ where: { id: jobId }, data }).catch(() => null) : null);
  await db.agentRun.update({ where: { id: runId }, data: { status: "running", startedAt: new Date(), modelWeight: LOCAL.has(run.purpose) ? 0 : await weightFor(run.model), progress: 3, stage: "boshlandi" } });
  await job({ status: "running", progress: 3, stage: "boshlandi", error: null });
  const onP = (p: number, s: string) => { void set(p, s); void job({ progress: p, stage: s }); };
  try {
    let out: Json = {};
    if (run.purpose === "mj-caption") out = await doCaption(run.brand, jobId!, onP);
    else if (run.purpose === "mj-format") out = await doFormat(run.brand, jobId!, onP);
    else if (run.purpose === "mj-auto") out = await doAuto(run, jobId!, onP);
    else if (run.purpose === "mj-preview") out = await doPreviews(run.brand, Number(params.assetId), String(params.lib ?? "expert"), onP);
    else if (run.purpose === "mj-learn") out = await doLearn(run, sampleId!, onP);
    else if (run.purpose === "mj-finalize") out = await doFinalize(run, sampleId!, onP);
    else throw new Error(`Noma'lum ish: ${run.purpose}`);
    await db.agentRun.update({ where: { id: runId }, data: { status: "succeeded", progress: 100, stage: "tayyor", finishedAt: new Date(), outputJson: JSON.stringify(out) } });
    await job({ status: "done", progress: 100, stage: "tayyor", resultJson: JSON.stringify(out) });
  } catch (e) {
    const msg = (e instanceof Error ? e.message : String(e)).slice(0, 500);
    await db.agentRun.update({ where: { id: runId }, data: { status: "failed", finishedAt: new Date(), errorMessage: msg, stage: "xato" } });
    await job({ status: "failed", stage: "xato", error: msg });
    if (sampleId) await db.mjSample.update({ where: { id: sampleId }, data: { status: "failed", error: msg } }).catch(() => null);
  }
}

type Brand = { id: number; slug: string; name: string; contentLang: string; kitJson: string };
type Run = Awaited<ReturnType<typeof db.agentRun.findUniqueOrThrow>> & { brand: Brand };

/** Claude (mavjud runner) — schema bilan, 1 qayta urinish */
async function claude(run: Run, agent: string, envParams: Json, workName: string, onP: (p: number, s: string) => void) {
  const cfg = readAgentsConfig();
  const dir = prepareChainDir(workName, await brandExport(run.brandId), []);
  const outDir = ensureDir(path.join(dir, "output", String(run.id)));
  const envelope = { run_id: String(run.id), agent, brand: run.brand.slug, content_lang: run.brand.contentLang, item: null, previous_version: null, feedback: null as string | null, params: envParams, skills: [] };
  let last = 0;
  const attempt = () => runClaude({
    cwd: dir, agent, model: run.model, schemaPath: path.join(dir, "schemas", `${agent}.json`), envelope, canWrite: false,
    timeoutSec: cfg.timeout_sec || 600, logFile: path.join(outDir, `${agent}.log.jsonl`),
    onProgress: ({ progress, stage }) => { const n = Date.now(); if (n - last < 700) return; last = n; onP(Math.min(85, 20 + Math.round(progress * 0.6)), stage); },
  });
  let r = await attempt();
  if (!r.ok && !r.limit) { envelope.feedback = "Return only valid JSON per schema."; r = await attempt(); }
  if (!r.ok) throw new Error(r.limit ? "Claude limiti tugadi — keyinroq qayta urinib ko'ring" : r.error);
  await db.agentRun.update({ where: { id: run.id }, data: { sessionId: r.sessionId, costUsd: r.costUsd, durationMs: r.durationMs } }).catch(() => null);
  return r.output as Json;
}

// ---------------- Caption: videoga subtitr (transkript keshi bilan) ----------------
async function doCaption(brand: Brand, jobId: number, onP: (p: number, s: string) => void) {
  const j = await db.mjJob.findUniqueOrThrow({ where: { id: jobId } });
  const P = parse<MjParams>(j.paramsJson, {});
  const [aid] = parse<number[]>(j.assetsJson, []);
  const { f } = await assetFile(aid, brand.id);
  const work = mjDir(brand.slug, "jobs", String(jobId));
  const pr = await probe(f);
  onP(10, pr.hasAudio ? "nutq tanilmoqda" : "videoda ovoz yo'q");
  const tr = pr.hasAudio ? await mjTranscribe(f, path.join(work, "transcript.json"), (p) => onP(10 + Math.round(p * 0.3), "nutq tanilmoqda")) : null;
  const spec = (await captionSpec(P.caption ?? "bold", brand.id)) ?? CAPTION_PRESETS[0];
  const fb = await detectFaceBand(f, pr.duration, pr.width, pr.height);
  const words: Word[] = tr?.words ?? [];
  const captions = (tr?.segments ?? []).map((s) => ({ start: s.start, end: s.end, text: displayText(s.text) })).filter((c) => c.text);
  const plan: EditPlan = {
    segments: [{ start: 0, end: pr.duration }], captions, zooms: [], face_band: fb.band,
    caption_style: capToStyle(P.transparent ? { ...spec, box_opacity: Math.min(spec.box_opacity, 0.35) } : spec, { faceBand: fb.band, pos: P.capPos ?? undefined, brandAccent: P.brandColors ? accentOf(brand) : null }),
    grade: P.grade && GRADES[P.grade] ? GRADES[P.grade].grade : undefined,
  };
  onP(45, "video render");
  const r = await renderMontage({ source: f, plan, workDir: path.join(work, "w"), outMp4: path.join(work, "video.mp4"), poster: path.join(work, "poster.jpg"), onProgress: (p) => onP(45 + Math.round(p * 0.5), `video render: ${p}%`) });
  return { mp4: rel(path.join(work, "video.mp4")), preview: r.preview ? rel(r.preview) : null, poster: rel(path.join(work, "poster.jpg")), duration_s: r.duration_s, captions: captions.length, words: words.length, qa: { lufs: r.measured.lufs, frames_ok: r.measured.frames_ok, face: fb } };
}

function accentOf(b: Brand) {
  return (parse<{ colors?: { accent?: string } }>(b.kitJson, {}).colors?.accent as string) || null;
}

// ---------------- Format: 9:16 reframe (odamni kuzatib) ----------------
async function doFormat(brand: Brand, jobId: number, onP: (p: number, s: string) => void) {
  const j = await db.mjJob.findUniqueOrThrow({ where: { id: jobId } });
  const [aid] = parse<number[]>(j.assetsJson, []);
  const { f } = await assetFile(aid, brand.id);
  const work = mjDir(brand.slug, "jobs", String(jobId));
  const pr = await probe(f);
  const out = path.join(work, "video.mp4");
  const cropW = Math.min(pr.width, Math.round((pr.height * 9) / 16 / 2) * 2);
  let note = "Video allaqachon vertikal — faqat 1080×1920 ga keltirildi.";
  let vf = "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920";
  if (cropW < pr.width - 4) {
    onP(15, "odam kuzatilmoqda");
    const tk = await trackPerson(f, pr.duration, pr.width, pr.height);
    const x = cropXExpr(tk.track, tk.step, pr.width, cropW);
    vf = `crop=${cropW}:${pr.height}:x='${x}':y=0,scale=1080:1920,setsar=1`;
    note = tk.found ? `Odam ${tk.found}/${tk.total} kadrda topildi — kadr uning orqasidan yuradi.` : "Odam topilmadi — markazdan kesildi.";
  }
  onP(40, "video render");
  await ff(["-y", "-v", "error", "-i", f, "-vf", `${vf},fps=30,format=yuv420p`, "-c:v", "libx264", "-preset", process.env.MONTAGE_PRESET || "veryfast", "-crf", "20", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", out], { cwd: work, timeoutMs: 30 * 60_000 });
  await ff(["-y", "-v", "error", "-ss", "0.5", "-i", out, "-frames:v", "1", "-q:v", "3", path.join(work, "poster.jpg")]).catch(() => null);
  const prev = out.replace(/\.mp4$/, "-720.mp4");
  await ff(["-y", "-v", "error", "-i", out, "-vf", "scale=720:-2", "-c:v", "libx264", "-preset", "veryfast", "-crf", "26", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", prev]).catch(() => null);
  return { mp4: rel(out), preview: fs.existsSync(prev) ? rel(prev) : null, poster: rel(path.join(work, "poster.jpg")), note };
}

// ---------------- Avto: bir nechta klip → BITTA video (montaj-director) ----------------
async function doAuto(run: Run, jobId: number, onP: (p: number, s: string) => void) {
  const j = await db.mjJob.findUniqueOrThrow({ where: { id: jobId } });
  const P = parse<MjParams>(j.paramsJson, {});
  const ids = parse<number[]>(j.assetsJson, []);
  if (ids.length < 1) throw new Error("Kamida bitta klip tanlang");
  const work = mjDir(run.brand.slug, "jobs", String(jobId));
  const clips: { id: number; f: string; name: string; duration_s: number; has_audio: boolean; cuts: number[]; frames: string[] }[] = [];
  for (const id of ids.slice(0, 12)) {
    const { a, f } = await assetFile(id, run.brandId);
    if (a.kind !== "video") continue;
    const pr = await probe(f);
    const cuts = await sceneCuts(f).catch(() => []);
    const frames = await extractFrames(f, pr.duration, path.join(work, "frames", String(id)), 3, 270);
    clips.push({ id, f, name: a.name, duration_s: +pr.duration.toFixed(2), has_audio: pr.hasAudio, cuts, frames });
  }
  if (!clips.length) throw new Error("Tanlangan fayllar orasida video yo'q");
  onP(15, "rejissyor tartib tanlamoqda");
  const out = await claude(run, "montaj-director", {
    clips: clips.map((c) => ({ id: c.id, name: c.name, duration_s: c.duration_s, has_audio: c.has_audio, cuts: c.cuts, frames: c.frames })), target_s: Math.min(60, Math.max(8, clips.reduce((s, c) => s + Math.min(c.duration_s, 4), 0))),
    chips: P, pro_principles: proPrinciples("avtomontaj") + "\n" + proPrinciples("backstage").split("\n").slice(-4).join("\n"),
  }, `mj-auto-${jobId}-${run.id}`, onP);
  const byId = new Map(clips.map((c) => [c.id, c]));
  const order = ((out.order as { clip: number; start: number; end: number }[]) ?? [])
    .map((o) => { const c = byId.get(Number(o.clip)); if (!c) return null; const s = Math.max(0, Math.min(c.duration_s - 0.6, Number(o.start) || 0)); const e = Math.min(c.duration_s, Math.max(s + 0.6, Number(o.end) || s + 1.5)); return { c, s, e }; })
    .filter((x): x is { c: (typeof clips)[number]; s: number; e: number } => !!x).slice(0, 40);
  if (!order.length) throw new Error("Rejissyor birorta bo'lak tanlamadi");
  const T = Math.min(0.5, Math.max(0.2, Number(out.transition_s) || 0.4), ...order.map((o) => (o.e - o.s) / 2));
  const gk = P.grade && GRADES[P.grade] ? P.grade : GRADES[String(out.grade)] ? String(out.grade) : "";
  const g = gk ? GRADES[gk].grade : null;
  const track = P.music && P.music !== "none" ? await db.kfTrack.findFirst({ where: { id: Number(P.music), brandId: run.brandId } }) : null;
  const music = track && fs.existsSync(path.join(MEDIA_DIR, track.path)) ? path.join(MEDIA_DIR, track.path) : null;
  const parts: string[] = [];
  order.forEach((o, i) => {
    const eq = g ? `,eq=brightness=${g.brightness}:contrast=${g.contrast}:saturation=${g.saturation}` : "";
    parts.push(`[${i}:v]trim=start=${o.s.toFixed(2)}:end=${o.e.toFixed(2)},setpts=PTS-STARTPTS,fps=30,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1${eq},format=yuv420p[v${i}]`);
    parts.push(o.c.has_audio && !music ? `[${i}:a]atrim=start=${o.s.toFixed(2)}:end=${o.e.toFixed(2)},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo[a${i}]` : `anullsrc=r=48000:cl=stereo,atrim=0:${(o.e - o.s).toFixed(3)}[a${i}]`);
  });
  let L = order[0].e - order[0].s, vl = "v0", al = "a0";
  for (let i = 1; i < order.length; i++) {
    parts.push(`[${vl}][v${i}]xfade=transition=fade:duration=${T.toFixed(2)}:offset=${(L - T).toFixed(3)}[x${i}]`);
    parts.push(`[${al}][a${i}]acrossfade=d=${T.toFixed(2)}[y${i}]`);
    vl = `x${i}`; al = `y${i}`; L += order[i].e - order[i].s - T;
  }
  if (music) {
    parts.push(`[${order.length}:a]volume=0.8,atrim=0:${L.toFixed(2)},afade=t=out:st=${Math.max(0, L - 1.2).toFixed(2)}:d=1.2[mus]`);
    parts.push(`[${al}][mus]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5[aout]`);
  } else parts.push(`[${al}]loudnorm=I=-16:TP=-1.5[aout]`);
  fs.writeFileSync(path.join(work, "graph.txt"), parts.join(";\n"));
  const mp4 = path.join(work, "video.mp4");
  onP(60, "video render");
  await ff(["-y", "-v", "error", "-stats", ...order.flatMap((o) => ["-i", o.c.f]), ...(music ? ["-stream_loop", "-1", "-i", music] : []), "-filter_complex_script", "graph.txt", "-map", `[${vl}]`, "-map", "[aout]",
    "-c:v", "libx264", "-preset", process.env.MONTAGE_PRESET || "veryfast", "-crf", "20", "-r", "30", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-t", L.toFixed(2), mp4], { cwd: work, timeoutMs: 30 * 60_000 });
  await ff(["-y", "-v", "error", "-ss", Math.min(1, L / 2).toFixed(2), "-i", mp4, "-frames:v", "1", "-q:v", "3", path.join(work, "poster.jpg")]).catch(() => null);
  const prev = mp4.replace(/\.mp4$/, "-720.mp4");
  await ff(["-y", "-v", "error", "-i", mp4, "-vf", "scale=720:-2", "-c:v", "libx264", "-preset", "veryfast", "-crf", "26", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", prev]).catch(() => null);
  const sheet = await contactSheet(mp4, L, path.join(work, "sheet.jpg"));
  return { mp4: rel(mp4), preview: fs.existsSync(prev) ? rel(prev) : null, poster: rel(path.join(work, "poster.jpg")), duration_s: +L.toFixed(1), title: out.title, summary: out.summary,
    order: order.map((o) => ({ clip: o.c.id, name: o.c.name, start: o.s, end: o.e })), qa: { contact_sheet: sheet ? rel(sheet) : null, music: track?.name ?? null, grade: gk || null } };
}

// ---------------- Shablon ko'rinishlari: tanlangan video ustida 2,5 s (bir marta, keshlanadi) ----------------
export function previewSpecs(lib: string, learned: { id: number; name: string; kind: string; specJson: string }[]): { id: string; name: string; caption: CapSpec | null; tpl: ExpertTpl | null }[] {
  if (lib === "caption") return [...CAPTION_PRESETS.map((c) => ({ id: c.id, name: c.name, caption: c, tpl: null })), ...learned.filter((t) => t.kind === "caption").map((t) => ({ id: `mj:${t.id}`, name: t.name, caption: { ...CAPTION_PRESETS[0], ...parse<Partial<CapSpec>>(t.specJson, {}), id: `mj:${t.id}`, name: t.name }, tpl: null }))];
  return EXPERT_TEMPLATES.map((t) => ({ id: t.id, name: t.name, caption: t.caption, tpl: t }));
}
export const previewPath = (slug: string, key: string) => path.join(MEDIA_DIR, slug, "mj", "pv", `${key}.mp4`);
export function previewKeyFor(vkey: string, s: { id: string; caption: CapSpec | null; tpl: ExpertTpl | null }) {
  return previewKey(vkey, s.id, cryptoHash(stableJson({ c: s.caption, f: s.tpl?.fx ?? null, g: s.tpl?.params.grade ?? null })));
}
function cryptoHash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16);
}

async function doPreviews(brand: Brand, assetId: number, lib: string, onP: (p: number, s: string) => void) {
  const { f } = await assetFile(assetId, brand.id);
  const pr = await probe(f);
  const vkey = fileKey(f);
  const learned = await db.mjTemplate.findMany({ where: { brandId: brand.id, kind: "caption" } });
  const specs = previewSpecs(lib, learned);
  const D = Math.min(2.5, pr.duration);
  // ko'rinish matni: videoning o'z so'zlari (transkript keshida bo'lsa), aks holda shablon nomi
  const tr = cacheGet<{ words: Word[] }>(`mjpv-words-${vkey}`) ?? (pr.hasAudio ? await mjTranscribe(f, path.join(mjDir(brand.slug, "pv"), `${vkey}.transcript.json`)).catch(() => null) : null);
  if (tr) cachePut(`mjpv-words-${vkey}`, { words: tr.words });
  const fb = await detectFaceBand(f, pr.duration, pr.width, pr.height);
  let n = 0;
  for (const s of specs) {
    const out = previewPath(brand.slug, previewKeyFor(vkey, s));
    n++;
    if (fs.existsSync(out)) continue;
    onP(5 + Math.round((n / specs.length) * 90), `ko'rinish: ${s.name}`);
    const words = (tr?.words ?? []).filter((w) => w.e <= D);
    const text = words.length ? words.map((w) => w.w).join(" ") : s.name;
    const plan: EditPlan = {
      segments: [{ start: 0, end: D }], captions: [{ start: 0.1, end: D, text: displayText(text) }], zooms: [], face_band: fb.band,
      caption_style: s.caption ? capToStyle(s.caption, { faceBand: fb.band }) : undefined,
      grade: s.tpl?.params.grade && GRADES[s.tpl.params.grade] ? GRADES[s.tpl.params.grade].grade : undefined,
      fx: s.tpl ? autoFx(words.length ? words : [{ w: "100%", s: 0.3, e: 0.9 }, { w: s.name, s: 1, e: 2 }], { ...s.tpl.fx, words: s.tpl.fx.words ? { ...s.tpl.fx.words, every_s: 1 } : undefined, glass: s.tpl.fx.glass ? { ...s.tpl.fx.glass, every_s: 1, first_s: 0.2 } : undefined }, D).slice(0, 2) : [],
    };
    const tmp = ensureDir(path.join(path.dirname(out), "w-" + previewKeyFor(vkey, s)));
    await renderMontage({ source: f, plan, workDir: tmp, outMp4: path.join(tmp, "o.mp4"), poster: path.join(tmp, "p.jpg") });
    await ff(["-y", "-v", "error", "-i", path.join(tmp, "o.mp4"), "-an", "-vf", "scale=270:-2", "-c:v", "libx264", "-preset", "veryfast", "-crf", "30", "-movflags", "+faststart", out]);
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  return { lib, count: specs.length, vkey };
}

// ---------------- Uslub o'rgatish ----------------
async function measureSample(files: string[], dir: string) {
  const vids = files.filter((f) => /\.(mp4|mov|m4v|webm)$/i.test(f));
  const imgs = files.filter((f) => /\.(png|jpe?g|webp)$/i.test(f));
  const frames: string[] = [];
  const m: Json = { files: files.length };
  if (vids[0]) {
    const pr = await probe(vids[0]);
    const cuts = await sceneCuts(vids[0]).catch(() => []);
    m.duration_s = +pr.duration.toFixed(2); m.width = pr.width; m.height = pr.height; m.has_audio = pr.hasAudio;
    m.cuts = cuts.length; m.cuts_per_10s = +((cuts.length / Math.max(1, pr.duration)) * 10).toFixed(1);
    m.avg_shot_s = +(pr.duration / (cuts.length + 1)).toFixed(2);
    frames.push(...(await extractFrames(vids[0], pr.duration, path.join(dir, "frames"), Math.min(12, Math.max(4, Math.ceil(pr.duration))), 360)));
    const sheet = await contactSheet(vids[0], pr.duration, path.join(dir, "sheet.jpg"));
    if (sheet) m.contact_sheet = rel(sheet);
  }
  for (const f of imgs.slice(0, 10)) frames.push(f);
  // palitra: kadrlardagi eng ko'p rang (32 darajaga kvantlangan) + yorug'lik
  const counts = new Map<string, number>();
  let lum = 0, px = 0;
  for (const f of frames.slice(0, 8)) {
    const rgb = await frameRgb(f, 0, 32, 32);
    if (!rgb) continue;
    for (let i = 0; i < rgb.length; i += 3) {
      const q = (v: number) => Math.min(255, Math.round(v / 32) * 32);
      const k = "#" + [q(rgb[i]), q(rgb[i + 1]), q(rgb[i + 2])].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
      counts.set(k, (counts.get(k) ?? 0) + 1);
      lum += (0.299 * rgb[i] + 0.587 * rgb[i + 1] + 0.114 * rgb[i + 2]) / 255; px++;
    }
  }
  m.palette = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k]) => k);
  m.brightness = px ? +(lum / px).toFixed(2) : null;
  return { metrics: m, frames, video: vids[0] ?? null };
}

const ALLOWED = () => ({ fonts: BANK_NAMES, caption_presets: CAPTION_PRESETS.map((c) => c.id), grades: Object.keys(GRADES), music_moods: Object.keys(MUSIC_MOODS), hook_styles: Object.keys(HOOK_STYLES), karusel_genres: Object.keys(CAROUSEL_GENRES), paces: Object.keys(PACES) });

async function doLearn(run: Run, sampleId: number, onP: (p: number, s: string) => void) {
  const s = await db.mjSample.findUniqueOrThrow({ where: { id: sampleId } });
  const kind = (isKbKind(s.kind) ? guessKind(s.kind, s.note) : "uslub") as KbKind;
  await db.mjSample.update({ where: { id: s.id }, data: { status: "measuring", kind, error: null } });
  const dir = mjDir(run.brand.slug, "samples", String(s.id));
  let files = parse<string[]>(s.filesJson, []).map((f) => path.join(MEDIA_DIR, f)).filter((f) => fs.existsSync(f));
  if (!files.length && s.sourceUrl) {
    // havola ixtiyoriy: faqat kompyuterda yt-dlp bo'lsa
    onP(5, "havoladan yuklanmoqda");
    const got = await downloadLink(s.sourceUrl, path.join(dir, "source"));
    if (got) { files = [got]; await db.mjSample.update({ where: { id: s.id }, data: { filesJson: JSON.stringify([rel(got)]) } }); }
  }
  if (!files.length) {
    await db.mjSample.update({ where: { id: s.id }, data: { status: "needs_upload", error: s.sourceUrl ? "Havoladan yuklab bo'lmadi (sayt bloklaydi yoki yt-dlp o'rnatilmagan). Videoni MP4 qilib yuklang." : "Namuna fayli yo'q — videoni yoki rasmlarni yuklang." } });
    return { needs_upload: true };
  }
  onP(10, "o'lchanmoqda");
  const ms = await measureSample(files, dir);
  let transcript = "";
  if (ms.video && ms.metrics.has_audio) {
    const tr = await mjTranscribe(ms.video, path.join(dir, "transcript.json")).catch(() => null);
    if (tr) { transcript = tr.segments.map((x) => x.text).join(" ").slice(0, 600); ms.metrics.wps = +((tr.words.length || 0) / Math.max(1, Number(ms.metrics.duration_s) || 1)).toFixed(2); }
  }
  const dossier = { metrics: ms.metrics, frames: ms.frames.map(rel), transcript };
  await db.mjSample.update({ where: { id: s.id }, data: { dossierJson: JSON.stringify(dossier) } });
  const copy = wantsCopy(s.note);
  let analysis: Json;
  try {
    analysis = await claude(run, "uslub-organuvchi", { mode: "analyze", kind, note: s.note, copy, metrics: ms.metrics, frames: ms.frames, transcript, allowed: ALLOWED(), questions_default: defaultQuestions(kind) }, `mj-learn-${s.id}-${run.id}`, onP);
  } catch (e) {
    // Claude ishlamasa — faqat o'lchovlardan halol qoralama (ega ko'radi: "Claude ishlamadi")
    analysis = { ...heuristicAnalysis(kind, ms.metrics as { cuts_per_10s?: number; palette?: string[]; brightness?: number }), error: e instanceof Error ? e.message : String(e) };
  }
  analysis.draft = clampDraft(kind, analysis.draft as Json);
  const qs = (analysis.questions as unknown[] | undefined) ?? [];
  if (!qs.length && !copy) analysis.questions = defaultQuestions(kind);
  await db.mjSample.update({ where: { id: s.id }, data: { analysisJson: JSON.stringify(analysis), status: "asking" } });
  if (copy) {
    // "to'liq ko'chir" — savolsiz yakunlash
    await db.mjSample.update({ where: { id: s.id }, data: { answersJson: JSON.stringify({ copy: true }), status: "finalizing" } });
    await startMjRun(s.brandId, "mj-finalize", { sampleId: s.id });
  }
  return { asked: (analysis.questions as unknown[]).length };
}

async function doFinalize(run: Run, sampleId: number, onP: (p: number, s: string) => void) {
  const s = await db.mjSample.findUniqueOrThrow({ where: { id: sampleId } });
  const kind = (isKbKind(s.kind) ? s.kind : "uslub") as KbKind;
  const analysis = parse<Json>(s.analysisJson, {});
  const answers = parse<Json>(s.answersJson, {});
  const dossier = parse<{ metrics?: Json; frames?: string[] }>(s.dossierJson, {});
  let fin: Json;
  try {
    fin = await claude(run, "uslub-organuvchi", { mode: "final", kind, note: s.note, metrics: dossier.metrics ?? {}, frames: (dossier.frames ?? []).map((f) => path.join(MEDIA_DIR, f)).filter((f) => fs.existsSync(f)), previous: analysis, answers, allowed: ALLOWED() }, `mj-fin-${s.id}-${run.id}`, onP);
  } catch (e) {
    if (!analysis.draft) throw e;
    fin = { ...analysis, error: e instanceof Error ? e.message : String(e) };
  }
  const draft = clampDraft(kind, (fin.draft as Json) ?? (analysis.draft as Json));
  const taken = (await db.mjTemplate.findMany({ where: { brandId: s.brandId, kind }, select: { name: true } })).map((t) => t.name);
  const name = uniqueName(String((answers.name as string) || fin.name || analysis.name || s.title), [...taken, ...(kind === "expert" ? EXPERT_TEMPLATES.map((t) => t.name) : kind === "caption" ? CAPTION_PRESETS.map((c) => c.name) : [])]);
  const old = s.templateId ? await db.mjTemplate.findUnique({ where: { id: s.templateId } }) : null;
  const t = old
    ? await db.mjTemplate.update({ where: { id: old.id }, data: { name, specJson: JSON.stringify(draft) } })
    : await db.mjTemplate.create({ data: { brandId: s.brandId, kind, name, source: "learned", sampleId: s.id, specJson: JSON.stringify(draft) } });
  const slug = `learned-${t.id}`;
  const sd = ensureDir(path.join(PACK_DIR, ".claude", "skills", slug));
  fs.writeFileSync(path.join(sd, "SKILL.md"), skillMd({ slug, name, kind, summary: String(fin.summary ?? analysis.summary ?? ""), skill: fin.skill as { when?: string; steps?: string[]; checks?: string[] }, draft, note: s.note }));
  await db.mjTemplate.update({ where: { id: t.id }, data: { skill: slug } });
  await db.mjSample.update({ where: { id: s.id }, data: { status: "learned", templateId: t.id, analysisJson: JSON.stringify({ ...analysis, final: fin }), error: null } });
  return { templateId: t.id, name, kind };
}
