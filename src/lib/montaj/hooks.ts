/** v2.7-port P3: montaj zanjiriga ulanadigan ilgaklar (chain.ts dan bir qatorli chaqiruvlar).
 *  - mjEnvelope: pro-montajyor tamoyillari + Videomontaj markazi tanlovlari agent konvertiga
 *  - mjTranscribe: transkript keshi + gallyutsinatsiya filtri (qayta montajda Whisper ishlamaydi)
 *  - mjAfterPlan: zoom standart o'chiq, nutq himoyasi, takroriy dubllar, shablon caption/FX/rang, B-roll, SFX
 *  - mjAfterRender: 720p nusxa, QA hisoboti (kontakt varag'i, LUFS, pauzalar, dubllar) */
import fs from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { MEDIA_DIR, PACK_DIR } from "@/lib/agent/paths";
import { probe, transcribe, type Transcript } from "@/lib/media/ffmpeg";
import { mapTime, type EditPlan } from "@/lib/media/montage";
import { cacheGet, cachePut, fileKey, stableJson, transcriptEngine, transcriptKey } from "./cache";
import { CAPTION_PRESETS, capToStyle, normCap, type CapPos, type CapSpec } from "./captions";
import { autoFx, type FxConfig, type FxItem } from "./fx";
import { CAROUSEL_STYLES, EXPERT_TEMPLATES, GRADES, tplNeedsZoom, type ExpertTpl } from "./library";
import { chunkWords, duplicateTakes, filterHallucinations, pauseSegments, speechGuard, subtractIntervals, type Word } from "./speech";
import { contactSheet, detectFaceBand, silences } from "./media";

/** Markaz job parametrlari (MjJob.paramsJson) */
export type MjParams = {
  template?: string | null; // expert shablon id | "mj:<MjTemplate id>"
  caption?: string | null; // preset id | "mj:<id>" | "none"
  capPos?: CapPos | null;
  transparent?: boolean; // plashka shaffof
  hook?: string | null; // HOOK_STYLES kaliti | "none"
  music?: string | null; // "none" | KfTrack id
  sfx?: string | null; // "none" | kutubxonadagi fayl nomi
  grade?: string | null; // GRADES kaliti
  pace?: string | null;
  format?: string | null; // "9:16" | "asis"
  broll?: string | null; // none | avto | motion | galereya | yuklash
  brollAssets?: number[];
  brandColors?: boolean;
  images?: string | null; // karusel: none | own
  note?: string;
};

/** Pro-montajyor tamoyillari (agents-pack/knowledge/pro-montaj.md) — rejimga mos bo'limlar */
export function proPrinciples(mode: string): string {
  const f = path.join(PACK_DIR, "knowledge", "pro-montaj.md");
  if (!fs.existsSync(f)) return "";
  const md = fs.readFileSync(f, "utf8");
  const sec = (name: string) => md.match(new RegExp(`## ${name}\\n([\\s\\S]*?)(?=\\n## |$)`))?.[1]?.trim() ?? "";
  return [sec("umumiy"), sec(mode), mode === "expert" ? sec("caption") : ""].filter(Boolean).join("\n");
}

/** SFX kutubxonasi — faqat mahalliy fayllar (agents-pack/library/sfx yoki SFX_DIR). Bo'sh bo'lishi mumkin. */
export function sfxDir() {
  return process.env.SFX_DIR ? path.resolve(process.env.SFX_DIR) : path.join(PACK_DIR, "library", "sfx");
}
export function listSfx(): string[] {
  const d = sfxDir();
  try { return fs.readdirSync(d).filter((f) => /\.(mp3|wav|m4a|ogg)$/i.test(f)).sort(); } catch { return []; }
}

export async function jobOfItem(itemId: number) {
  const j = await db.mjJob.findFirst({ where: { itemId }, orderBy: { id: "desc" } });
  return j ? { job: j, params: JSON.parse(j.paramsJson || "{}") as MjParams } : null;
}

/** Expert shablon (tayyor yoki o'rganilgan) */
export async function expertTemplate(id: string | null | undefined, brandId: number): Promise<ExpertTpl | null> {
  if (!id) return null;
  if (id.startsWith("mj:")) {
    const t = await db.mjTemplate.findFirst({ where: { id: Number(id.slice(3)), brandId } });
    if (!t || (t.kind !== "expert" && t.kind !== "montaj" && t.kind !== "uslub")) return null;
    const d = JSON.parse(t.specJson || "{}");
    return {
      id, name: t.name, desc: String(d.desc ?? d.summary ?? ""), rules: String(d.rules ?? ""),
      params: { zoom: 0, zoom_core: false, progress: false, ...(d.params ?? {}) },
      caption: d.caption ? normCap({ ...d.caption, id, name: t.name }) : null, cards: d.cards ?? null, fx: (d.fx ?? {}) as FxConfig,
      source: "learned", skill: t.skill,
    };
  }
  return EXPERT_TEMPLATES.find((t) => t.id === id) ?? null;
}

export async function captionSpec(id: string | null | undefined, brandId: number): Promise<CapSpec | null> {
  if (!id || id === "none") return null;
  if (id.startsWith("mj:")) {
    const t = await db.mjTemplate.findFirst({ where: { id: Number(id.slice(3)), brandId, kind: "caption" } });
    return t ? normCap({ ...JSON.parse(t.specJson || "{}"), id, name: t.name }) : null;
  }
  return CAPTION_PRESETS.find((p) => p.id === id) ?? null;
}

async function brandAccent(brandId: number): Promise<string | null> {
  const b = await db.brand.findUnique({ where: { id: brandId } });
  try { return (JSON.parse(b?.kitJson || "{}").colors?.accent as string) || null; } catch { return null; }
}

/** O'rganilgan shablonning SKILL.md matni (agents-pack/.claude/skills/learned-<id>/) */
export function readSkill(slug: string): string | null {
  const f = path.join(PACK_DIR, ".claude", "skills", path.basename(slug), "SKILL.md");
  return fs.existsSync(f) ? fs.readFileSync(f, "utf8").slice(0, 6000) : null;
}

/** Konvertga qo'shimcha (chain.buildEnvelope oxirida) */
export async function mjEnvelope(it: { id: number; brandId: number; production: string | null }, agent: string): Promise<Record<string, unknown>> {
  if (agent === "carousel-designer") {
    // Karusel uslubi (10 tayyor + o'rganilgan) va rasm manbasi (yo'q / o'z rasmlari) — faqat markazdan yaratilganda
    const mj = await jobOfItem(it.id);
    if (!mj || mj.job.tool !== "karusel") return {};
    const id = mj.params.template ?? "light";
    let style: Record<string, unknown> | null = CAROUSEL_STYLES.find((x) => x.id === id) ?? null;
    if (id.startsWith("mj:")) {
      const t = await db.mjTemplate.findFirst({ where: { id: Number(id.slice(3)), brandId: it.brandId, kind: "karusel" } });
      if (t) style = { id, name: t.name, ...JSON.parse(t.specJson || "{}") };
    }
    const imgs = mj.params.images === "own" ? await db.mjAsset.findMany({ where: { id: { in: (mj.params.brollAssets ?? []).map(Number) }, brandId: it.brandId, kind: "image" } }) : [];
    return {
      carousel_style: style, carousel_genre: mj.params.pace ?? null, pro_principles: proPrinciples("karusel"),
      image_source: imgs.length ? "own" : "none", own_images: imgs.map((a) => path.join(MEDIA_DIR, a.path)),
      mj_note: "Use carousel_style colours and heading font exactly. image_source none = typographic slides only, no stock or generated photos.",
    };
  }
  if (agent !== "montage-editor" && agent !== "expert-editor") return {};
  const out: Record<string, unknown> = { pro_principles: proPrinciples(agent === "expert-editor" ? "expert" : "avtomontaj") };
  const mj = await jobOfItem(it.id);
  if (mj) {
    const tpl = await expertTemplate(mj.params.template, it.brandId);
    out.mj = {
      tool: mj.job.tool,
      chips: mj.params,
      template: tpl ? { name: tpl.name, desc: tpl.desc, rules: tpl.rules, params: tpl.params } : null,
      learned_skill: tpl?.skill ? readSkill(tpl.skill) : null,
      note: "Zoom/punch-in qo'ymang (shablon talab qilmasa). Caption, FX, rang va B-roll platforma tomonidan shablondan qo'llanadi — segments, captions, hook_text va cta_text ga e'tibor bering.",
    };
  }
  return out;
}

/** Transkript: kesh (DATA_DIR/cache/montaj) + gallyutsinatsiya filtri */
export async function mjTranscribe(raw: string, outJson: string, onProgress?: (p: number, msg: string) => void): Promise<Transcript> {
  let vkey = fileKey(raw);
  if (process.env.TRANSCRIBE_STUB) {
    const side = raw.replace(/\.[^.]+$/, "") + ".transcript.json";
    const sc = fs.existsSync(raw + ".transcript.json") ? raw + ".transcript.json" : side;
    if (fs.existsSync(sc)) vkey += "-" + fileKey(sc);
  }
  const key = transcriptKey(vkey, transcriptEngine(), process.env.WHISPER_LANG || "auto");
  const hit = cacheGet<Transcript>(key);
  if (hit) {
    fs.writeFileSync(outJson, JSON.stringify(hit));
    onProgress?.(100, "transkript keshdan olindi");
    return { ...hit, cached: true } as Transcript;
  }
  const tr = await transcribe(raw, outJson, onProgress);
  const f = filterHallucinations(tr.words ?? []);
  const clean = { ...tr, words: f.words, hallucinations_dropped: f.dropped } as Transcript;
  cachePut(key, clean);
  fs.writeFileSync(outJson, JSON.stringify(clean));
  return clean;
}

/** Reja normallashgandan keyin (chain: montage-editor | expert-editor) */
export async function mjAfterPlan(agent: string, itemId: number, plan: EditPlan): Promise<EditPlan> {
  const it = await db.contentItem.findUniqueOrThrow({ where: { id: itemId } });
  const raw = path.join(MEDIA_DIR, it.rawVideo ?? "");
  const src = await probe(raw);
  const D = src.duration;
  const mj = await jobOfItem(itemId);
  const P = mj?.params ?? {};
  const tpl = await expertTemplate(P.template, it.brandId);
  const report: Record<string, unknown> = {};
  const notes: string[] = plan.notes ? [plan.notes] : [];

  // 1) Zoom standart o'chiq: faqat shablon (zoom_core) yoki o'rganilgan uslub kartasi talab qilsa
  const ref = it.styleRefId ? await db.styleRef.findUnique({ where: { id: it.styleRefId } }) : null;
  const cardZoom = (() => { try { return !!JSON.parse(ref?.cardJson || "{}").zoom?.every_s; } catch { return false; } })();
  if (!tplNeedsZoom(tpl) && !cardZoom) plan.zooms = [];

  // 2) Nutq himoyasi + takroriy dubllar
  const trV = await db.contentVersion.findFirst({ where: { itemId, kind: "transcript", isCurrent: true }, orderBy: { id: "desc" } });
  const tr = trV ? (JSON.parse(trV.payloadJson) as Transcript & { hallucinations_dropped?: number }) : null;
  const words: Word[] = tr?.words ?? [];
  const guard = speechGuard(words, D, src.hasAudio);
  report.speech = { ok: guard.ok, coverage: +guard.coverage.toFixed(2), wps: +guard.wps.toFixed(2), hallucinations_dropped: tr?.hallucinations_dropped ?? 0 };
  if (!guard.ok && mj?.job.tool !== "auto") {
    if (src.hasAudio) {
      const segs = pauseSegments(await silences(raw, D), D);
      if (segs.length) plan.segments = segs.map((s) => ({ start: +s.start.toFixed(2), end: +s.end.toFixed(2), reason: "pauza bo'yicha" }));
    }
    plan.captions = [];
    if (guard.note) notes.push(guard.note);
    report.speech_note = guard.note;
  } else if (words.length && (agent === "expert-editor" || mj)) {
    const drops = duplicateTakes(chunkWords(words));
    if (drops.length) {
      plan.segments = subtractIntervals(plan.segments, drops).filter((s) => s.end - s.start >= 0.15).map((s) => ({ ...s, start: +s.start.toFixed(2), end: +s.end.toFixed(2) }));
      plan.captions = plan.captions.filter((c) => !drops.some((d) => c.start >= d.start - 0.05 && c.end <= d.end + 0.05));
      notes.push(`Takroriy dubl olib tashlandi: ${drops.length} ta.`);
    }
    report.duplicates = drops.map((d) => ({ start: +d.start.toFixed(2), end: +d.end.toFixed(2), text: d.text }));
  }

  if (!mj) {
    plan.notes = notes.join(" ");
    return { ...plan, mj_report: report } as EditPlan;
  }

  // 3) Yuz chizig'i (FX va subtitr yuzni yopmasin)
  const fb = await detectFaceBand(raw, D, src.width, src.height);
  plan.face_band = fb.band;
  report.face = { band: fb.band, detected: fb.detected };

  // 4) Caption: tanlov → shablon → rejadagi
  if (P.caption === "none") plan.captions = [];
  const cap = (await captionSpec(P.caption, it.brandId)) ?? tpl?.caption ?? null;
  if (cap) {
    const spec = P.transparent ? { ...cap, box_opacity: Math.min(cap.box_opacity, 0.35) } : cap;
    const acc = P.brandColors ? await brandAccent(it.brandId) : null;
    plan.caption_style = capToStyle(spec, { faceBand: fb.band, brandAccent: acc, pos: P.capPos ?? undefined });
  }

  // 5) Hook
  if (P.hook === "none") plan.hook_text = null;

  // 6) Rang
  const gk = P.grade && GRADES[P.grade] ? P.grade : tpl?.params.grade && GRADES[tpl.params.grade] ? tpl.params.grade : null;
  if (gk) plan.grade = { ...GRADES[gk].grade };

  // 7) FX (shablon) + motion B-roll
  const fxCfg: FxConfig = { ...(tpl?.fx ?? {}) };
  if (P.broll === "motion" || P.broll === "avto") fxCfg.glass = { every_s: fxCfg.broll?.every_s ?? 6, dur: fxCfg.broll?.dur ?? 2, ...(fxCfg.glass ?? {}) };
  let fx: FxItem[] = [];
  if (guard.ok && words.length && Object.keys(fxCfg).length) fx = autoFx(words, fxCfg, D);
  plan.fx = [...(plan.fx ?? []), ...fx];

  // 8) B-roll: o'z galereyasi / yuklangan (yakuniy vaqt bo'yicha)
  const ids = (P.brollAssets ?? []).map(Number).filter(Boolean);
  if ((P.broll === "galereya" || P.broll === "yuklash") && ids.length) {
    const assets = await db.mjAsset.findMany({ where: { id: { in: ids }, brandId: it.brandId, kind: { in: ["image", "video"] } } });
    const total = plan.segments.reduce((a, s) => a + s.end - s.start, 0);
    const br: NonNullable<EditPlan["broll"]> = [];
    let t = 2.5;
    for (const a of assets) {
      if (t + 1.8 > total - 1) break;
      br.push({ start: +t.toFixed(2), end: +(t + 1.8).toFixed(2), file: path.join(MEDIA_DIR, a.path), kind: a.kind === "image" ? "image" : "video" });
      t += 5;
    }
    plan.broll = br;
  }

  // 9) SFX — faqat mahalliy kutubxonadan, FX/caption urg'usiga
  if (P.sfx && P.sfx !== "none") {
    const f = path.join(sfxDir(), path.basename(P.sfx));
    if (fs.existsSync(f)) {
      const marks = (plan.fx ?? []).map((x) => x.start).concat(plan.hook_text ? [plan.segments[0]?.start ?? 0] : []);
      plan.sfx = marks.map((m) => mapTime(plan.segments, m)).filter((x): x is number => x !== null).slice(0, 20).map((t) => ({ t: +t.toFixed(2), file: f, vol: 0.5 }));
    }
  }
  plan.notes = notes.join(" ");
  return { ...plan, mj_report: report } as EditPlan;
}

/** Render natijasiga qo'shimcha: 720p nusxa, QA hisoboti */
export async function mjAfterRender(itemId: number, r: { preview: string | null; duration_s: number; measured: Record<string, unknown>; plan: EditPlan }, mp4Abs: string): Promise<Record<string, unknown>> {
  const rel = (p: string | null) => (p ? path.relative(MEDIA_DIR, p).replaceAll("\\", "/") : null);
  const sheet = await contactSheet(mp4Abs, r.duration_s, mp4Abs.replace(/\.mp4$/, "-sheet.jpg"));
  const sil = await silences(mp4Abs, r.duration_s, -35, 0.7).catch(() => []);
  const rep = (r.plan as EditPlan & { mj_report?: Record<string, unknown> }).mj_report ?? {};
  const qa = {
    contact_sheet: rel(sheet),
    lufs: r.measured.lufs ?? null,
    true_peak_db: r.measured.true_peak_db ?? null,
    frames_ok: r.measured.frames_ok ?? null,
    long_pauses: sil.map(([a, b]) => ({ start: +a.toFixed(2), end: +b.toFixed(2) })),
    duplicates: (rep.duplicates as unknown[] | undefined)?.length ?? 0,
    speech: rep.speech ?? null,
    speech_note: rep.speech_note ?? null,
    face: rep.face ?? null,
    fx: (r.plan.fx ?? []).length,
    broll: (r.plan.broll ?? []).length,
    zooms: (r.plan.zooms ?? []).length,
  };
  const mj = await jobOfItem(itemId);
  if (mj) await db.mjJob.update({ where: { id: mj.job.id }, data: { resultJson: stableJson({ ...JSON.parse(mj.job.resultJson || "{}"), qa }) } });
  return { preview: rel(r.preview), qa_report: qa };
}
