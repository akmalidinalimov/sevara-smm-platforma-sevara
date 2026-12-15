import fs from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { runClaude } from "./claude-runner";
import { prepareChainDir, type BrandExport } from "./workdir";
import { renderHtmlToPng } from "./render";
import { renderVideo } from "./video";
import { processProductImage } from "@/lib/product-image";
import { MEDIA_DIR, ensureDir, readAgentsConfig, skillsFor } from "./paths";
import { assignDates, countByPkg, parseActivity, pickTime } from "@/lib/schedule";
import { weightFor } from "@/lib/finance";
import { modelFor } from "@/lib/settings";
import { policyHits, parseRubrics, offerShare, OFFER_LIMIT, rubricsError } from "@/lib/m11";
import { pushNotification } from "@/lib/notify";
import { probe, sceneCuts, extractFrames, transcribe, downloadLink, type Transcript } from "@/lib/media/ffmpeg";
import { renderMontage, normalizePlan, FONT_NAMES, type EditPlan } from "@/lib/media/montage";
import { executeFactory, rulesFor } from "@/lib/factory/core";
import { flowAfterOutput, flowEnvelope, flowOnVersion, gateBeforeRender } from "@/lib/kontent/flow"; // v2.7-port P2
import { mjAfterPlan, mjAfterRender, mjEnvelope, mjTranscribe } from "@/lib/montaj/hooks"; // v2.7-port P3

/**
 * Yagona ishlab chiqarish zanjiri (SPEC D32) — platforma kodi, LLM orkestr emas.
 * karusel/post: carousel-designer → copywriter → qa-reviewer
 * stories:      stories-designer → qa-reviewer
 * reels:        reels-writer → [ssenariy tasdig'i] → motion-designer (motion) → copywriter → qa-reviewer
 * montaj (F54): transcriber (lokal) → montage-editor | expert-editor → [reja tasdig'i] → montage-render (ffmpeg) → copywriter → qa-reviewer
 */
export const KIND_OF: Record<string, string> = {
  "carousel-designer": "slides",
  "stories-designer": "slides",
  "reels-writer": "script",
  "motion-designer": "video",
  copywriter: "caption",
  "qa-reviewer": "qa",
  transcriber: "transcript",
  "montage-editor": "script",
  "expert-editor": "script",
  "montage-render": "video",
};
/** Claude chaqirilmaydigan, kompyuterda bajariladigan qadamlar */
export const LOCAL_STEPS = new Set(["transcriber", "montage-render"]);
export const isMontage = (production: string | null | undefined) => production === "montage" || production === "expert";
const WRITERS = new Set(["carousel-designer", "stories-designer", "motion-designer"]);
export const WEIGHTS: Record<string, number> = {
  "carousel-designer": 60,
  "stories-designer": 70,
  "reels-writer": 30,
  "motion-designer": 70,
  copywriter: 15,
  "qa-reviewer": 25,
  transcriber: 20,
  "montage-editor": 30,
  "expert-editor": 30,
  "montage-render": 40,
};

export function supportedFormat(f: string) {
  return ["carousel", "post", "stories", "reels"].includes(f);
}

function stepsFor(item: { format: string; production: string | null }, phase: "start" | "after_script"): string[] {
  if (item.format === "carousel" || item.format === "post") return ["carousel-designer", "copywriter", "qa-reviewer"];
  if (item.format === "stories") return ["stories-designer", "qa-reviewer"];
  if (item.format === "reels" && isMontage(item.production)) {
    const editor = item.production === "expert" ? "expert-editor" : "montage-editor";
    return phase === "start" ? ["transcriber", editor] : ["montage-render", "copywriter", "qa-reviewer"];
  }
  if (item.format === "reels") {
    if (phase === "start") return ["reels-writer"];
    return item.production === "filmed" ? ["copywriter", "qa-reviewer"] : ["motion-designer", "copywriter", "qa-reviewer"];
  }
  throw new Error(`Noma'lum format: ${item.format}`);
}

async function createRuns(item: { id: number; brandId: number }, steps: string[], purpose = "chain", params: Record<string, unknown> = {}, scheduledFor: Date | null = null) {
  const cfg = readAgentsConfig();
  const chainId = `c${item.id}-${Date.now().toString(36)}`;
  for (let i = 0; i < steps.length; i++) {
    await db.agentRun.create({
      data: {
        brandId: item.brandId,
        itemId: item.id,
        chainId,
        chainStep: i + 1,
        agent: steps[i],
        model: LOCAL_STEPS.has(steps[i]) ? "local" : await modelFor(steps[i]),
        purpose: i === 0 ? purpose : "chain",
        paramsJson: JSON.stringify(i === 0 ? params : {}),
        stage: i === 0 ? (scheduledFor ? "kechki navbatda" : "navbatda") : "oldingi qadamni kutmoqda",
        scheduledFor: i === 0 ? scheduledFor : null,
      },
    });
  }
  await db.contentItem.update({ where: { id: item.id }, data: { chainState: "running" } });
  kick();
  return chainId;
}

/** Yangi kontent yoki "Qayta urinish" / "Boshqa variant" */
export async function startChain(itemId: number, opts: { night?: boolean } = {}) {
  const item = await db.contentItem.findUniqueOrThrow({ where: { id: itemId } });
  const at = opts.night ? await nextNightStart() : null;
  // reels: ssenariy allaqachon tasdiqlangan bo'lsa va oxirgi xato keyingi bosqichda bo'lsa — o'sha bosqichdan
  if (item.format === "reels" && item.chainState === "failed") {
    const lastFailed = await db.agentRun.findFirst({ where: { itemId, status: "failed" }, orderBy: { id: "desc" } });
    const hasScript = await db.contentVersion.findFirst({ where: { itemId, kind: "script", isCurrent: true } });
    if (lastFailed && !stepsFor(item, "start").includes(lastFailed.agent) && hasScript) return createRuns(item, stepsFor(item, "after_script"));
  }
  return createRuns(item, stepsFor(item, "start"), "chain", {}, at);
}

/** D31: kechki oyna (Sozlamalar → Ish tartibi). Hozir oyna ichida bo'lsa — null (darhol). */
export async function nextNightStart(now = new Date()): Promise<Date | null> {
  const get = async (k: string, d: string) => (await db.appMeta.findUnique({ where: { key: k } }))?.value ?? d;
  const [fh, fm] = (await get("night_from", "22:00")).split(":").map(Number);
  const [th, tm] = (await get("night_to", "07:00")).split(":").map(Number);
  const t = new Date(now.getTime() + 5 * 3600e3); // Toshkent
  const mins = t.getUTCHours() * 60 + t.getUTCMinutes();
  const from = fh * 60 + fm, to = th * 60 + tm;
  const inside = from <= to ? mins >= from && mins < to : mins >= from || mins < to;
  if (inside) return null;
  const startT = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate(), fh, fm));
  if (mins >= from) startT.setUTCDate(startT.getUTCDate() + 1);
  return new Date(startT.getTime() - 5 * 3600e3);
}

/** Reels: ega ssenariyni tasdiqladi → video va matn bosqichi (ega qoidasi: avval ssenariy tasdig'i) */
export async function approveScript(itemId: number) {
  const item = await db.contentItem.findUniqueOrThrow({ where: { id: itemId } });
  if (item.chainState !== "awaiting_script") throw new Error("Ssenariy tasdiq kutmayapti");
  if (await gateBeforeRender(itemId)) return "gate"; // P2: sifat darvozasi (3 s testi + fakt) renderdan oldin
  return createRuns(item, stepsFor(item, "after_script"));
}

/** Tahrirlash chati (D20): agent shu kontentni o'zgartiradi → yangi versiya → QA qayta */
export async function startChatEdit(itemId: number, kind: string, message: string) {
  const item = await db.contentItem.findUniqueOrThrow({ where: { id: itemId } });
  if (isMontage(item.production) && (kind === "script" || kind === "video")) {
    // montaj: reja qayta yoziladi; video bor bo'lsa — qayta render va QA ham
    const editor = item.production === "expert" ? "expert-editor" : "montage-editor";
    await db.chatMessage.create({ data: { itemId, kind, role: "user", text: message } });
    const rendered = await db.contentVersion.findFirst({ where: { itemId, kind: "video", isCurrent: true } });
    const steps = kind === "video" || (rendered && item.chainState !== "awaiting_script") ? [editor, "montage-render", "qa-reviewer"] : [editor];
    return createRuns(item, steps, "chat", { kind: "script", message });
  }
  const agent =
    kind === "slides" ? (item.format === "stories" ? "stories-designer" : "carousel-designer")
    : kind === "script" ? "reels-writer"
    : kind === "video" ? "motion-designer"
    : "copywriter";
  await db.chatMessage.create({ data: { itemId, kind, role: "user", text: message } });
  const steps = kind === "script" && item.format === "reels" ? [agent] : [agent, "qa-reviewer"];
  return createRuns(item, steps, "chat", { kind, message });
}

/** Mahsulot banki (F52): product-curator — nom (yorliqdan), manbali tavsif, rasm rejasi; so'ng fon olib tashlash */
export async function startProductCurator(productId: number, feedback?: string) {
  const p = await db.product.findUniqueOrThrow({ where: { id: productId } });
  const cfg = readAgentsConfig();
  await db.product.update({ where: { id: p.id }, data: { status: "processing", error: null } });
  await db.agentRun.create({
    data: {
      brandId: p.brandId,
      productId: p.id,
      chainId: `p${p.id}-${Date.now().toString(36)}`,
      chainStep: 1,
      agent: "product-curator",
      model: await modelFor("product-curator", "sonnet"),
      purpose: "product",
      paramsJson: JSON.stringify({ feedback: feedback ?? null }),
      stage: "navbatda",
    },
  });
  kick();
}

/** F6: brand-analyst — fayllardan bilim bazasi (natija DB'ga, eski nusxa tarixga) */
export async function startBrandAnalyst(brandId: number) {
  const running = await db.agentRun.findFirst({ where: { brandId, purpose: "brand", status: { in: ["queued", "running"] } } });
  if (running) return running.id;
  const cfg = readAgentsConfig();
  const r = await db.agentRun.create({
    data: {
      brandId,
      chainId: `b${brandId}-${Date.now().toString(36)}`,
      chainStep: 1,
      agent: "brand-analyst",
      model: await modelFor("brand-analyst", "sonnet"),
      purpose: "brand",
      stage: "navbatda",
    },
  });
  kick();
  return r.id;
}

/** F8: oylik reja (strategist). Qayta yaratishda faqat shu oyning reja bandlaridan "idea" holatdagilari almashtiriladi. */
export async function startPlan(brandId: number, month: string) {
  const running = await db.agentRun.findFirst({ where: { brandId, purpose: "plan", status: { in: ["queued", "running"] } } });
  if (running) return running.id;
  const cfg = readAgentsConfig();
  const r = await db.agentRun.create({
    data: {
      brandId,
      chainId: `m${brandId}-${month}-${Date.now().toString(36)}`,
      chainStep: 1,
      agent: "strategist",
      model: await modelFor("strategist", "opus"),
      purpose: "plan",
      paramsJson: JSON.stringify({ month }),
      stage: "navbatda",
    },
  });
  kick();
  return r.id;
}

/** F40: oylik hisobot xulosasi (results-analyst) */
export async function startReport(brandId: number, month: string) {
  const running = await db.agentRun.findFirst({ where: { brandId, purpose: "report", status: { in: ["queued", "running"] } } });
  if (running) return running.id;
  const cfg = readAgentsConfig();
  const r = await db.agentRun.create({
    data: {
      brandId,
      chainId: `r${brandId}-${month}-${Date.now().toString(36)}`,
      chainStep: 1,
      agent: "results-analyst",
      model: await modelFor("results-analyst", "sonnet"),
      purpose: "report",
      paramsJson: JSON.stringify({ month }),
      stage: "navbatda",
    },
  });
  kick();
  return r.id;
}

export function tashkentToday() {
  return new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
}

// ---------------- navbat (bitta jarayon ichida, max_parallel_runs) ----------------
const g = globalThis as unknown as { __worker?: { active: Set<number>; booted: boolean } };
const W = (g.__worker ??= { active: new Set(), booted: false });

export function kick() {
  // kechki navbat uchun daqiqada bir tekshiruv
  const gg = g as unknown as { __nightTimer?: NodeJS.Timeout };
  if (!gg.__nightTimer) gg.__nightTimer = setInterval(() => void tick(), 60_000);
  void tick();
}

async function tick() {
  if (!W.booted) {
    W.booted = true;
    // server qayta ishga tushganda yarim qolgan ishlar navbatga qaytadi (ish yo'qolmaydi)
    await db.agentRun.updateMany({ where: { status: "running" }, data: { status: "queued", progress: 0 } });
  }
  const max = Number(process.env.MAX_PARALLEL_RUNS || readAgentsConfig().max_parallel_runs || 2);
  if (W.active.size >= max) return;
  await checkRunLimit();
  const queued = await db.agentRun.findMany({
    where: { status: "queued", OR: [{ scheduledFor: null }, { scheduledFor: { lte: new Date() } }] },
    orderBy: [{ createdAt: "asc" }, { chainStep: "asc" }],
  });
  for (const run of queued) {
    if (W.active.size >= max) break;
    if (W.active.has(run.id)) continue;
    if (run.chainStep > 1) {
      const prev = await db.agentRun.findFirst({ where: { chainId: run.chainId, chainStep: run.chainStep - 1 } });
      if (!prev || prev.status !== "succeeded") continue; // oldingisi tugamaguncha boshlanmaydi
    }
    W.active.add(run.id);
    void execute(run.id).finally(() => {
      W.active.delete(run.id);
      kick();
    });
  }
}

export async function brandExport(brandId: number): Promise<BrandExport> {
  const b = await db.brand.findUniqueOrThrow({
    where: { id: brandId },
    include: { products: true, files: { select: { filename: true, extractedText: true }, orderBy: { id: "asc" } } },
  });
  // history.md — DB'dagi so'nggi kontentlardan (D55: "hech qachon bir xil emas")
  const items = await db.contentItem.findMany({
    where: { brandId, status: { not: "idea" } },
    orderBy: { createdAt: "desc" },
    take: 15,
    include: { versions: { where: { kind: { in: ["slides", "video"] }, isCurrent: true } } },
  });
  const rows = items.map((it) => {
    const s = it.versions.find((v) => v.kind === "slides");
    const vd = it.versions.find((v) => v.kind === "video");
    const sp = s ? JSON.parse(s.payloadJson) : {};
    const vp = vd ? JSON.parse(vd.payloadJson) : {};
    const notes = String(sp.notes ?? "");
    const comp = (notes.match(/cover_composition[^.;\n]*/i) ?? [""])[0];
    const rhythm = (notes.match(/color_rhythm[^.;\n]*/i) ?? [""])[0];
    const motion = (String(vp.notes ?? "").match(/(motion_idea|theme)[^.;\n]*/gi) ?? []).join("; ");
    return `| ${it.createdAt.toISOString().slice(0, 10)} | ${it.format} | ${it.title.replaceAll("|", "/")} | ${(it.hook || sp.slides?.[0]?.headline || "").replaceAll("|", "/")} | ${sp.concept?.family ?? ""} | ${comp} ${rhythm} | ${motion} | ${it.status} |`;
  });
  const historyMd = `# ${b.name} — kontent tarixi (eng yangisi tepada)\n\n| Sana | Format | Sarlavha | Hook | Konsepsiya | Kompozitsiya | Motion | Holat |\n|---|---|---|---|---|---|---|---|\n${rows.join("\n")}\n`;
  return { ...b, historyMd, products: b.products, sourceFiles: b.files };
}

async function currentVersion(itemId: number, kind: string) {
  return db.contentVersion.findFirst({ where: { itemId, kind, isCurrent: true }, orderBy: { id: "desc" } });
}
async function currentPayload(itemId: number, kind: string) {
  const v = await currentVersion(itemId, kind);
  return v ? JSON.parse(v.payloadJson) : null;
}

async function execute(runId: number) {
  const run = await db.agentRun.findUniqueOrThrow({ where: { id: runId }, include: { item: true, brand: true } });
  if (run.purpose === "product") return executeProduct(runId);
  if (run.purpose === "brand") return executeBrandAnalyst(runId);
  if (run.purpose === "plan") return executePlan(runId);
  if (run.purpose === "report") return executeReport(runId);
  if (run.purpose === "style") return executeStyle(runId);
  if (run.purpose === "audit") return executeAudit(runId);
  if (run.purpose === "ads") return executeAds(runId);
  if (run.purpose === "partner") return runBrandJob(runId, "partner");
  if (run.purpose === "lesson") return runBrandJob(runId, "lesson");
  if (run.purpose.startsWith("cf-")) return executeFactory(runId); // Kontent zavodi (v2.4)
  if (run.purpose.startsWith("mj-")) return (await import("@/lib/montaj/jobs")).executeMj(runId); // v2.7-port P3
  if (run.purpose.startsWith("us-")) return (await import("@/lib/umumiy/jobs")).executeUs(runId); // v2.7-port P7: Umumiy studiya
  const item = run.item!;
  const cfg = readAgentsConfig();
  const params = JSON.parse(run.paramsJson || "{}");
  const local = LOCAL_STEPS.has(run.agent);
  await db.agentRun.update({ where: { id: runId }, data: { status: "running", startedAt: new Date(), modelWeight: local ? 0 : await weightFor(run.model), progress: 3, stage: "ish papkasi tayyorlanmoqda" } });

  try {
    const skills = skillsFor(run.agent, run.brand.slug);
    const dir = prepareChainDir(`item-${item.id}`, await brandExport(run.brandId), skills);
    const outDir = ensureDir(path.join(dir, "output", String(run.id)));
    let res: { sessionId?: string; costUsd?: number; durationMs?: number };
    let output: Record<string, unknown>;
    if (local) {
      const t0 = Date.now();
      output = await runLocalStep(run.id, run.agent, item.id, run.brandId, run.brand.slug, dir, outDir);
      res = { durationMs: Date.now() - t0 };
    } else {
    const envelope = await buildEnvelope(run.id, run.agent, item.id, run.brand, skills, run.purpose, params, dir, outDir);

    let last = 0;
    const attempt = () =>
      runClaude({
        cwd: dir,
        agent: run.agent,
        model: run.model,
        schemaPath: path.join(dir, "schemas", `${run.agent}.json`),
        envelope,
        canWrite: WRITERS.has(run.agent),
        timeoutSec: cfg.timeout_sec || 600,
        logFile: path.join(outDir, `${run.agent}.log.jsonl`),
        onProgress: ({ progress, stage }) => {
          const now = Date.now();
          if (now - last < 700) return;
          last = now;
          const p = run.agent === "motion-designer" ? Math.round(progress * 0.6) : progress;
          void db.agentRun.update({ where: { id: runId }, data: { progress: p, stage } }).catch(() => {});
        },
      });

    let rr = await attempt();
    if (!rr.ok && !rr.limit) {
      // D25: sxemaga mos kelmasa — 1 qayta urinish
      await db.agentRun.update({ where: { id: runId }, data: { progress: 5, stage: "qayta urinish" } });
      rr = await attempt();
    }
    if (!rr.ok) throw new Error(rr.limit ? "Claude limiti tugadi — keyinroq qayta urinib ko'ring" : rr.error);
    res = rr;
    output = rr.output as Record<string, unknown>;
    }
    if (run.agent === "carousel-designer") {
      await db.agentRun.update({ where: { id: runId }, data: { progress: 94, stage: "slaydlar PNG ga aylantirilmoqda" } });
      output = await renderFrames(run.id, dir, item.id, run.brandId, run.brand.slug, output, "slides", 1080, 1350);
    }
    if (run.agent === "stories-designer") {
      await db.agentRun.update({ where: { id: runId }, data: { progress: 94, stage: "kadrlar PNG ga aylantirilmoqda" } });
      output = await renderFrames(run.id, dir, item.id, run.brandId, run.brand.slug, output, "frames", 1080, 1920);
    }
    if (run.agent === "motion-designer") {
      output = await renderMotion(run.id, dir, outDir, item.id, run.brandId, run.brand.slug, output);
    }
    if (run.agent === "montage-editor" || run.agent === "expert-editor") {
      const src = await probe(path.join(MEDIA_DIR, item.rawVideo ?? ""));
      output = { ...normalizePlan(output as unknown as EditPlan, src.duration), mode: run.agent === "expert-editor" ? "expert" : "style" } as unknown as Record<string, unknown>;
      output = { ...normalizePlan(await mjAfterPlan(run.agent, item.id, output as unknown as EditPlan), src.duration) } as unknown as Record<string, unknown>; // P3
    }

    output = await flowAfterOutput(run.agent, item.id, output); // P2: tanlangan caption
    const kind = KIND_OF[run.agent];
    await db.contentVersion.updateMany({ where: { itemId: item.id, kind }, data: { isCurrent: false } });
    await db.contentVersion.create({
      data: { itemId: item.id, kind, payloadJson: JSON.stringify(output), createdBy: run.agent, runId: run.id },
    });
    await flowOnVersion(item.id, kind); // P2: kadr izohlari yopiladi, video tekshiruvi
    await db.agentRun.update({
      where: { id: runId },
      data: {
        status: "succeeded",
        progress: 100,
        stage: "tayyor",
        finishedAt: new Date(),
        sessionId: res.sessionId,
        costUsd: res.costUsd,
        durationMs: res.durationMs,
        outputJson: JSON.stringify(output),
      },
    });
    if (run.purpose === "chat") {
      await db.chatMessage.create({
        data: { itemId: item.id, kind: params.kind ?? kind, role: "agent", agent: run.agent, runId: run.id, text: String(output.notes ?? "Yangi versiya tayyor") },
      });
    }

    const fresh = await db.contentItem.findUniqueOrThrow({ where: { id: item.id } });
    if (fresh.status === "idea") await db.contentItem.update({ where: { id: item.id }, data: { status: "draft" } });
    const remaining = await db.agentRun.count({ where: { chainId: run.chainId, status: { in: ["queued", "running"] }, id: { not: runId } } });
    if (remaining === 0) {
      if (run.agent === "reels-writer" || run.agent === "montage-editor" || run.agent === "expert-editor") {
        // ega qoidasi: video ssenariy tasdiqlangandan keyin
        await db.contentItem.update({ where: { id: item.id }, data: { chainState: "awaiting_script" } });
      } else {
        // R11: zanjir oxirida tayyor kontent ichki tasdiqqa; tasdiqlangan/mijozdagi kontent o'zgarsa — qayta ichki tasdiqqa
        const st = fresh.status === "published" ? "published" : "in_review";
        await db.contentItem.update({ where: { id: item.id }, data: { status: st, chainState: "done" } });
        if (st !== fresh.status) {
          await db.statusChange.create({ data: { itemId: item.id, from: fresh.status, to: st, actorName: "Agentlar jamoasi", source: "system", note: run.purpose === "chat" ? "Tahrirlash chatidan yangi versiya" : null } });
        }
        await notify(item.brandId, item.id, "review", `Tayyor: «${fresh.title}» — ichki tasdiq kutmoqda`);
      }
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await db.agentRun.update({ where: { id: runId }, data: { status: "failed", finishedAt: new Date(), errorMessage: msg.slice(0, 1000), stage: "xato" } });
    await db.agentRun.updateMany({
      where: { chainId: run.chainId, status: "queued" },
      data: { status: "failed", stage: "to'xtatildi", errorMessage: "Oldingi qadam xato bilan tugadi" },
    });
    await db.contentItem.update({ where: { id: item.id }, data: { chainState: "failed" } });
    await notify(item.brandId, item.id, "bad", `Xato: «${item.title}» — ${msg.slice(0, 120)}`);
  }
}

async function executeProduct(runId: number) {
  const run = await db.agentRun.findUniqueOrThrow({ where: { id: runId }, include: { brand: true } });
  const p = await db.product.findUniqueOrThrow({ where: { id: run.productId! } });
  const cfg = readAgentsConfig();
  const params = JSON.parse(run.paramsJson || "{}");
  const set = (progress: number, stage: string) => db.agentRun.update({ where: { id: runId }, data: { progress, stage } }).catch(() => {});
  await db.agentRun.update({ where: { id: runId }, data: { status: "running", startedAt: new Date(), modelWeight: await weightFor(run.model), progress: 3, stage: "ish papkasi tayyorlanmoqda" } });
  try {
    const skills = skillsFor(run.agent, run.brand.slug);
    const dir = prepareChainDir(`product-${p.id}`, await brandExport(run.brandId), skills);
    const outDir = ensureDir(path.join(dir, "output", String(run.id)));
    const orig = path.join(MEDIA_DIR, p.origPath ?? "");
    if (!p.origPath || !fs.existsSync(orig)) throw new Error("Mahsulot rasmi topilmadi");
    const upRel = `brands/${run.brand.slug}/products/uploads/${p.code}${path.extname(orig)}`;
    ensureDir(path.dirname(path.join(dir, upRel)));
    fs.copyFileSync(orig, path.join(dir, upRel));
    const sites = JSON.parse(run.brand.productSites || "[]") as string[];
    const envelope = {
      run_id: String(run.id),
      agent: run.agent,
      brand: run.brand.slug,
      content_lang: run.brand.contentLang,
      product: { id: p.code, name: p.nameSource === "owner" && p.name ? p.name : "", category: p.category || undefined, owner_text: p.ownerText || undefined, page_url: p.pageUrl || undefined, image_path: upRel },
      feedback: params.feedback ?? null,
    };
    let last = 0;
    const attempt = () =>
      runClaude({
        cwd: dir, agent: run.agent, model: run.model,
        schemaPath: path.join(dir, "schemas", `${run.agent}.json`),
        envelope, canWrite: true, webDomains: sites,
        timeoutSec: cfg.timeout_sec || 600,
        logFile: path.join(outDir, `${run.agent}.log.jsonl`),
        onProgress: ({ progress, stage }) => {
          const now = Date.now();
          if (now - last < 700) return;
          last = now;
          void set(Math.round(progress * 0.8), stage);
        },
      });
    let res = await attempt();
    if (!res.ok && !res.limit) res = await attempt();
    if (!res.ok) throw new Error(res.limit ? "Claude limiti tugadi — keyinroq qayta urinib ko'ring" : res.error);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const out = res.output as Record<string, any>;

    await set(85, "fon olib tashlanmoqda, Brand Kit'ga joylanmoqda");
    const rel = `${run.brand.slug}/products/${p.code}`;
    const img = await processProductImage(orig, run.brand.kitJson, path.join(MEDIA_DIR, rel), p.code, out.photo?.cutout === "ai" ? "ai" : "key");
    out.photo = { ...(out.photo ?? {}), cutout_used: img.mode };
    const name = String(out.name || p.name || "").trim();
    await db.product.update({
      where: { id: p.id },
      data: {
        name: name || p.name,
        nameSource: out.name_source === "label" && !(p.nameSource === "owner" && p.name) ? "label" : p.nameSource,
        category: out.category || p.category,
        description: out.description_uz || "",
        dataJson: JSON.stringify(out),
        imagePath: `${rel}/${p.code}.png`,
        img1x1: `${rel}/${p.code}-1x1.png`,
        img4x5: `${rel}/${p.code}-4x5.png`,
        status: out.status === "needs_info" ? "needs_info" : "ready",
        question: out.status === "needs_info" ? out.question ?? "Ma'lumot yetarli emas" : null,
        error: null,
      },
    });
    await db.agentRun.update({
      where: { id: runId },
      data: { status: "succeeded", progress: 100, stage: "tayyor", finishedAt: new Date(), sessionId: res.sessionId, costUsd: res.costUsd, durationMs: res.durationMs, outputJson: JSON.stringify(out) },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await db.agentRun.update({ where: { id: runId }, data: { status: "failed", finishedAt: new Date(), errorMessage: msg.slice(0, 1000), stage: "xato" } });
    await db.product.update({ where: { id: p.id }, data: { status: "failed", error: msg.slice(0, 300) } });
  }
}

async function executeBrandAnalyst(runId: number) {
  const run = await db.agentRun.findUniqueOrThrow({ where: { id: runId }, include: { brand: true } });
  const cfg = readAgentsConfig();
  const set = (progress: number, stage: string) => db.agentRun.update({ where: { id: runId }, data: { progress, stage } }).catch(() => {});
  await db.agentRun.update({ where: { id: runId }, data: { status: "running", startedAt: new Date(), modelWeight: await weightFor(run.model), progress: 3, stage: "brend fayllari yig'ilmoqda" } });
  try {
    const exp = await brandExport(run.brandId);
    const files = (exp.sourceFiles ?? []).filter((f) => f.extractedText?.trim());
    if (files.length === 0) throw new Error("Fayllardan matn ajratilmadi — boshqa fayl yuklang");
    const dir = prepareChainDir(`brand-${run.brandId}-${run.id}`, exp, skillsFor(run.agent, run.brand.slug));
    const outDir = ensureDir(path.join(dir, "output", String(run.id)));
    await set(10, "Brend ma'lumotlari yuklanmoqda");
    const envelope = {
      run_id: String(run.id),
      agent: run.agent,
      brand: run.brand.slug,
      content_lang: run.brand.contentLang,
      today: new Date().toISOString().slice(0, 10),
      params: { mode: run.brand.knowledgeMd.trim().split("\n").length > 5 ? "update" : "full" },
      output_file: `output/${run.id}/knowledge.md`,
    };
    let last = 0;
    const attempt = () =>
      runClaude({
        cwd: dir, agent: run.agent, model: run.model,
        schemaPath: path.join(dir, "schemas", `${run.agent}.json`),
        envelope, canWrite: true,
        timeoutSec: cfg.timeout_sec || 600,
        logFile: path.join(outDir, `${run.agent}.log.jsonl`),
        onProgress: ({ progress, stage }) => {
          const now = Date.now();
          if (now - last < 700) return;
          last = now;
          void set(Math.min(80, 15 + Math.round(progress * 0.7)), stage);
        },
      });
    let res = await attempt();
    if (!res.ok && !res.limit) res = await attempt();
    if (!res.ok) throw new Error(res.limit ? "Claude limiti tugadi — keyinroq qayta urinib ko'ring" : res.error);
    await set(90, "Natija tekshirilmoqda");
    const out = res.output as Record<string, unknown>;
    let kb = path.join(outDir, "knowledge.md");
    if (!fs.existsSync(kb) && typeof out.knowledge_path === "string") kb = path.resolve(dir, out.knowledge_path);
    if (!kb.startsWith(dir) || !fs.existsSync(kb)) throw new Error("Agent knowledge.md yozmadi");
    const md = fs.readFileSync(kb, "utf8").trim();
    if (md.length < 50) throw new Error("Bilim bazasi juda qisqa chiqdi");
    await saveKnowledge(run.brandId, md, "brand-analyst");
    await db.agentRun.update({
      where: { id: runId },
      data: { status: "succeeded", progress: 100, stage: "tayyor", finishedAt: new Date(), sessionId: res.sessionId, costUsd: res.costUsd, durationMs: res.durationMs, outputJson: JSON.stringify(out) },
    });
    await notifyBrand(run.brandId, "ok", `${run.brand.name}: bilim bazasi yangilandi`, `/brendlar/${run.brand.slug}?tab=kb`);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await db.agentRun.update({ where: { id: runId }, data: { status: "failed", finishedAt: new Date(), errorMessage: msg.slice(0, 1000), stage: "xato" } });
    await notifyBrand(run.brandId, "bad", `${run.brand.name}: bilim bazasi yaratilmadi — ${msg.slice(0, 120)}`, `/brendlar/${run.brand.slug}?tab=files`);
  }
}

async function executePlan(runId: number) {
  const run = await db.agentRun.findUniqueOrThrow({ where: { id: runId }, include: { brand: true } });
  const cfg = readAgentsConfig();
  const { month } = JSON.parse(run.paramsJson || "{}") as { month: string };
  const set = (progress: number, stage: string) => db.agentRun.update({ where: { id: runId }, data: { progress, stage } }).catch(() => {});
  await db.agentRun.update({ where: { id: runId }, data: { status: "running", startedAt: new Date(), modelWeight: await weightFor(run.model), progress: 3, stage: "ish papkasi tayyorlanmoqda" } });
  try {
    const b = run.brand;
    const kept = await db.contentItem.findMany({ where: { brandId: b.id, planItem: true, planMonth: month, status: { not: "idea" } } });
    const have = countByPkg(kept.filter((k) => k.format));
    const need = {
      posts: Math.max(0, b.pkgPosts - have.posts),
      reels: Math.max(0, b.pkgReels - have.reels),
      stories: Math.max(0, b.pkgStories - have.stories),
    };
    const total = need.posts + need.reels + need.stories;
    const dir = prepareChainDir(`plan-${b.id}-${month}`, await brandExport(b.id), skillsFor(run.agent, b.slug));
    const outDir = ensureDir(path.join(dir, "output", String(run.id)));
    await set(10, "Brend ma'lumotlari yuklanmoqda");
    const prevMonth = (() => { const [y, m] = month.split("-").map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`; })();
    const last = await db.contentItem.findMany({ where: { brandId: b.id, planMonth: prevMonth }, select: { title: true }, take: 60 });
    const envelope = {
      run_id: String(run.id),
      agent: run.agent,
      brand: b.slug,
      content_lang: b.contentLang,
      month,
      item: null,
      previous_version: null,
      feedback: null as string | null,
      params: {
        package: need,
        rule: `topics must contain EXACTLY ${need.posts} items with format post or carousel, ${need.reels} reels, ${need.stories} stories (total ${total}). Weeks 1–5 of ${month}.`,
        keep_existing: kept.map((k) => ({ format: k.format, title: k.title, date: k.plannedDate })),
        last_month_titles: last.map((l) => l.title),
        rubrics: parseRubrics(b.rubricsJson),
      },
      skills: skillsFor(run.agent, b.slug),
    };
    let lastT = 0;
    const attempt = () =>
      runClaude({
        cwd: dir, agent: run.agent, model: run.model,
        schemaPath: path.join(dir, "schemas", `${run.agent}.json`),
        envelope, canWrite: false,
        timeoutSec: cfg.timeout_sec || 600,
        logFile: path.join(outDir, `${run.agent}.log.jsonl`),
        onProgress: ({ progress, stage }) => {
          const now = Date.now();
          if (now - lastT < 700) return;
          lastT = now;
          void set(Math.min(80, 15 + Math.round(progress * 0.7)), stage);
        },
      });
    const check = (o: Record<string, unknown> | null) => {
      const topics = ((o?.topics as { format: string }[]) ?? []).filter(Boolean);
      const c = countByPkg(topics);
      return c.posts === need.posts && c.reels === need.reels && c.stories === need.stories
        ? null
        : `Reja paketga mos emas: kerak ${need.posts}/${need.reels}/${need.stories}, keldi ${c.posts}/${c.reels}/${c.stories}`;
    };
    const rubrics = parseRubrics(b.rubricsJson);
    // R22: taklif rubrikasi ≤ 30 % (bir marta qaytariladi)
    const share = (o: Record<string, unknown> | null) => offerShare(((o?.topics as { rubric?: string | null }[]) ?? []), rubrics);
    let res = await attempt();
    let bad = res.ok ? check(res.output as Record<string, unknown>) : null;
    if (!bad && res.ok && rubrics.length && share(res.output as Record<string, unknown>) > OFFER_LIMIT) bad = `Offer-rubric topics are ${share(res.output as Record<string, unknown>)}% (limit ${OFFER_LIMIT}%, rule R22)`;
    if ((!res.ok && !res.limit) || bad) {
      envelope.feedback = bad ? `${bad}. Return exactly the package counts and keep offer rubrics ≤ ${OFFER_LIMIT}%.` : "Return only valid JSON per schema.";
      await set(12, "qayta urinish");
      res = await attempt();
      bad = res.ok ? check(res.output as Record<string, unknown>) : null;
    }
    const offerPct = res.ok && rubrics.length ? share(res.output as Record<string, unknown>) : 0;
    if (!res.ok) throw new Error(res.limit ? "Claude limiti tugadi — keyinroq qayta urinib ko'ring" : res.error);
    if (bad) throw new Error(bad);
    await set(90, "Sanalar va vaqtlar qo'yilmoqda");
    const out = res.output as { topics: { n: number; week: number; format: string; pillar: string; title: string; hook_direction: string; purpose: string; rubric?: string | null }[] } & Record<string, unknown>;
    const rkeys = new Set(rubrics.map((r) => r.key));
    const act = parseActivity(b.audienceJson);
    const dated = assignDates(month, out.topics, act, tashkentToday(), kept.map((k) => ({ date: k.plannedDate, format: k.format })));
    await db.$transaction(async (tx) => {
      // T16: faqat "G'oya" holatidagi reja bandlari almashtiriladi
      await tx.contentItem.deleteMany({ where: { brandId: b.id, planItem: true, planMonth: month, status: "idea", chainState: { not: "running" } } });
      for (const t of dated) {
        const tm = pickTime(act, t.date, t.format);
        await tx.contentItem.create({
          data: {
            brandId: b.id, format: t.format, title: t.title.slice(0, 120), hook: t.hook_direction, ideaText: t.title,
            source: "plan", planItem: true, planMonth: month, pillar: t.pillar, purpose: t.purpose, status: "idea",
            rubric: t.rubric && rkeys.has(t.rubric) ? t.rubric : null,
            plannedDate: t.date, plannedTime: tm.time, plannedTimeReason: tm.reason,
            production: t.format === "reels" ? b.reelsProd : null,
            durationS: t.format === "reels" ? 30 : null,
          },
        });
      }
      const { topics: _t, ...strategy0 } = out;
      const strategy = { ...strategy0, offer_share: rubrics.length ? offerPct : null, offer_warning: rubrics.length > 0 && offerPct > OFFER_LIMIT };
      void _t;
      await tx.monthPlan.upsert({
        where: { brandId_month: { brandId: b.id, month } },
        create: { brandId: b.id, month, dataJson: JSON.stringify(strategy), runId: run.id },
        update: { dataJson: JSON.stringify(strategy), runId: run.id },
      });
    });
    await db.agentRun.update({
      where: { id: runId },
      data: { status: "succeeded", progress: 100, stage: "tayyor", finishedAt: new Date(), sessionId: res.sessionId, costUsd: res.costUsd, durationMs: res.durationMs, outputJson: JSON.stringify(out) },
    });
    await notifyBrand(b.id, "ok", `${b.name}: ${month} oylik reja tayyor (${dated.length} ta band)`, `/smm?brand=${b.slug}&month=${month}`);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await db.agentRun.update({ where: { id: runId }, data: { status: "failed", finishedAt: new Date(), errorMessage: msg.slice(0, 1000), stage: "xato" } });
    await notifyBrand(run.brandId, "bad", `${run.brand.name}: oylik reja yaratilmadi — ${msg.slice(0, 120)}`, `/smm?brand=${run.brand.slug}&month=${month}`);
  }
}

async function executeReport(runId: number) {
  const run = await db.agentRun.findUniqueOrThrow({ where: { id: runId }, include: { brand: true } });
  const cfg = readAgentsConfig();
  const { month } = JSON.parse(run.paramsJson || "{}") as { month: string };
  const set = (progress: number, stage: string) => db.agentRun.update({ where: { id: runId }, data: { progress, stage } }).catch(() => {});
  await db.agentRun.update({ where: { id: runId }, data: { status: "running", startedAt: new Date(), modelWeight: await weightFor(run.model), progress: 3, stage: "natijalar yig'ilmoqda" } });
  const b = run.brand;
  try {
    const { reportData } = await import("@/lib/report");
    const r = await reportData(b.id, month);
    const plan = await db.monthPlan.findUnique({ where: { brandId_month: { brandId: b.id, month } } });
    let kpis: unknown = [];
    try { kpis = JSON.parse(plan?.dataJson || "{}").kpis ?? []; } catch { /* */ }
    const items = await db.contentItem.findMany({ where: { id: { in: r.published.map((p) => p.id) } }, include: { metric: true } });
    const dir = prepareChainDir(`report-${b.id}-${month}`, await brandExport(b.id), skillsFor(run.agent, b.slug));
    const outDir = ensureDir(path.join(dir, "output", String(run.id)));
    const envelope = {
      run_id: String(run.id), agent: run.agent, brand: b.slug, content_lang: b.contentLang, month, item: null, previous_version: null, feedback: null as string | null,
      params: {
        metrics: items.map((i) => ({
          item_id: String(i.id), title: i.title, format: i.format, pillar: i.pillar, date: i.publishedAt?.toISOString().slice(0, 10) ?? null,
          reach: i.metric?.reach ?? null, views: i.metric?.views ?? null, likes: i.metric?.likes ?? null, comments: i.metric?.comments ?? null,
          saves: i.metric?.saves ?? null, shares: i.metric?.shares ?? null, profile_visits: i.metric?.profileVisits ?? null, leads: i.metric?.dms ?? null, follows: i.metric?.follows ?? null,
        })),
        account: r.stat ? { followers_start: r.stat.followersStart, followers_end: r.stat.followersEnd } : null,
        kpis,
        plan_done: { planned: r.rows.reduce((a, x) => a + x.plan, 0), approved: r.rows.reduce((a, x) => a + x.approved, 0), published: r.rows.reduce((a, x) => a + x.published, 0) },
        rule: "notes = client-facing summary in the brand content language, max 120 words, no finance, no AI mentions. recommendations = exactly 3 short actions for next month.",
      },
      skills: skillsFor(run.agent, b.slug),
    };
    await set(15, "tahlil qilinmoqda");
    let lastT = 0;
    const res = await runClaude({
      cwd: dir, agent: run.agent, model: run.model,
      schemaPath: path.join(dir, "schemas", `${run.agent}.json`),
      envelope, canWrite: true,
      timeoutSec: cfg.timeout_sec || 600,
      logFile: path.join(outDir, `${run.agent}.log.jsonl`),
      onProgress: ({ progress, stage }) => {
        const now = Date.now();
        if (now - lastT < 700) return;
        lastT = now;
        void set(Math.min(85, 15 + Math.round(progress * 0.7)), stage);
      },
    });
    if (!res.ok) throw new Error(res.limit ? "Claude limiti tugadi — keyinroq qayta urinib ko'ring" : res.error);
    const out = res.output as { notes?: string; insights?: { observation: string }[]; recommendations?: string[] };
    const words = (t: string) => t.split(/\s+/).filter(Boolean);
    let summary = (out.notes ?? "").trim() || (out.insights ?? []).map((x) => x.observation).join(" ");
    if (words(summary).length > 120) summary = words(summary).slice(0, 120).join(" ") + "…";
    const recs = (out.recommendations ?? []).map((x) => String(x).trim()).filter(Boolean).slice(0, 3);
    await db.brandMonthStat.upsert({
      where: { brandId_month: { brandId: b.id, month } },
      create: { brandId: b.id, month, summary, recsJson: JSON.stringify(recs), summaryBy: "results-analyst" },
      update: { summary, recsJson: JSON.stringify(recs), summaryBy: "results-analyst" },
    });
    await db.agentRun.update({
      where: { id: runId },
      data: { status: "succeeded", progress: 100, stage: "tayyor", finishedAt: new Date(), sessionId: res.sessionId, costUsd: res.costUsd, durationMs: res.durationMs, outputJson: JSON.stringify(out) },
    });
    await notifyBrand(b.id, "ok", `${b.name}: ${month} hisobot xulosasi tayyor`, `/hisobot?brand=${b.slug}&month=${month}`);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await db.agentRun.update({ where: { id: runId }, data: { status: "failed", finishedAt: new Date(), errorMessage: msg.slice(0, 1000), stage: "xato" } });
    await notifyBrand(b.id, "bad", `${b.name}: hisobot xulosasi yaratilmadi — ${msg.slice(0, 120)}`, `/hisobot?brand=${b.slug}&month=${month}`);
  }
}

/** D48: AI ishlatish chegarasi — oyda 80% va 100% da bitta bildirishnoma (ishlar to'xtamaydi) */
async function checkRunLimit() {
  const lim = Number((await db.appMeta.findUnique({ where: { key: "run_limit" } }))?.value ?? 0);
  if (!lim) return;
  const month = tashkentToday().slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const from = new Date(Date.UTC(y, m - 1, 1) - 5 * 3600e3);
  const n = await db.agentRun.count({ where: { createdAt: { gte: from } } });
  for (const p of [100, 80]) {
    if (n < (lim * p) / 100) continue;
    const key = `run_limit_note:${month}:${p}`;
    if (await db.appMeta.findUnique({ where: { key } })) return;
    await db.appMeta.create({ data: { key, value: "1" } });
    const admins = await db.user.findMany({ where: { status: "active" }, select: { id: true } });
    for (const u of admins) await db.notification.create({ data: { userId: u.id, kind: "bad", text: `AI ishlatish chegarasining ${p}% iga yetildi (${n} / ${lim} ish). Ishlar to'xtamaydi.`, link: "/sozlamalar?tab=tizim" } });
    return;
  }
}

/** Bilim bazasini saqlash: avvalgisi tarixga (oxirgi 20 tasi qoladi) */
export async function saveKnowledge(brandId: number, md: string, source: "manual" | "brand-analyst") {
  const b = await db.brand.findUniqueOrThrow({ where: { id: brandId } });
  if (b.knowledgeMd.trim() && b.knowledgeMd !== md) {
    await db.knowledgeHistory.create({ data: { brandId, contentMd: b.knowledgeMd, source: "previous" } });
    const old = await db.knowledgeHistory.findMany({ where: { brandId }, orderBy: { id: "desc" }, skip: 20, select: { id: true } });
    if (old.length) await db.knowledgeHistory.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
  }
  await db.brand.update({ where: { id: brandId }, data: { knowledgeMd: md, kbUpdatedAt: new Date() } });
  void source;
}

async function notifyBrand(brandId: number, kind: string, text: string, link: string) {
  await pushNotification({ brandId, kind, text, link });
}

async function notify(brandId: number, itemId: number, kind: string, text: string) {
  await pushNotification({ brandId, itemId, kind, text, link: `/kontent/${itemId}` });
}

/** Oldingi natija fayllarini yangi run papkasiga ko'chiradi (tahrirlashda agent shu fayllarni o'zgartiradi) */
function carryFiles(dir: string, outDir: string, payload: Record<string, unknown> | null, listKey: string, prefix: string) {
  if (!payload) return payload;
  const rel = (p: string) => path.relative(dir, p).replaceAll("\\", "/");
  if (listKey === "video") {
    const src = path.resolve(dir, String(payload.html_path ?? ""));
    if (fs.existsSync(src)) {
      const dst = path.join(outDir, "video.html");
      fs.copyFileSync(src, dst);
      return { ...payload, html_path: rel(dst) };
    }
    return payload;
  }
  const list = (payload[listKey] as { n: number; html_path: string }[]) ?? [];
  return {
    ...payload,
    [listKey]: list.map((s) => {
      const src = path.resolve(dir, s.html_path);
      const dst = path.join(outDir, `${prefix}-${s.n}.html`);
      if (fs.existsSync(src)) fs.copyFileSync(src, dst);
      return { ...s, html_path: rel(dst), png: undefined };
    }),
  };
}

async function buildEnvelope(
  runId: number,
  agent: string,
  itemId: number,
  brand: { slug: string; contentLang: string },
  skills: string[],
  purpose: string,
  params: { kind?: string; message?: string },
  dir: string,
  outDir: string,
) {
  const it = await db.contentItem.findUniqueOrThrow({ where: { id: itemId } });
  const product = it.productId ? await db.product.findUnique({ where: { id: it.productId } }) : null;
  const base = {
    run_id: String(runId),
    agent,
    brand: brand.slug,
    content_lang: brand.contentLang,
    month: new Date().toISOString().slice(0, 7),
    item: {
      id: String(it.id),
      format: it.format,
      title: it.title,
      hook: it.hook || undefined,
      idea: it.ideaText || undefined,
      date: undefined as string | undefined,
      product_id: product?.code,
      placement: it.placement,
      rubric: it.rubric ?? undefined,
    } as Record<string, unknown>,
    previous_version: null as unknown,
    feedback: null as string | null,
    params: {} as Record<string, unknown>,
    skills,
    chat: null as unknown,
  };
  const script = await currentPayload(itemId, "script");
  const slides = await currentPayload(itemId, "slides");

  if (agent === "carousel-designer") base.params.slides = it.format === "post" ? 1 : it.slides ?? undefined;
  if (agent === "stories-designer") base.params.frames = it.slides ?? undefined;
  if (agent === "reels-writer") {
    base.params.duration = it.durationS ?? 30;
    base.params.production = it.production ?? "motion";
  }
  if (agent === "motion-designer") {
    base.previous_version = script;
    base.item.versions = { script };
    base.params.duration = script?.duration_s ?? it.durationS ?? 30;
    base.params.music = null;
  }
  if (agent === "copywriter") {
    if (slides) {
      base.item.slides = (slides.slides ?? []).map((x: { n: number; headline?: string; body?: string; text?: string }) => ({ n: x.n, headline: x.headline ?? x.text, body: x.body ?? "" }));
      base.item.cta = slides.cta;
    }
    if (script) {
      base.item.script = { hook: script.hook, scenes: script.scenes?.map((s: { n: number; voiceover: string; on_screen_text: string }) => ({ n: s.n, voiceover: s.voiceover, on_screen_text: s.on_screen_text })), cta: script.cta, caption_idea: script.caption_idea };
    }
    base.params.platforms = ["instagram", "telegram"];
  }
  if (agent === "qa-reviewer") {
    const c = await currentPayload(itemId, "caption");
    const v = await currentPayload(itemId, "video");
    const strip = (p: Record<string, unknown> | null, key: string) =>
      p ? { ...p, [key]: ((p[key] as Record<string, unknown>[]) ?? []).map((x) => ({ ...x, png: undefined })) } : null;
    const target: Record<string, unknown> = {};
    let ta: string[] = [];
    if (slides) { target.slides = strip(slides, it.format === "stories" ? "frames" : "slides"); ta.push(it.format === "stories" ? "stories-designer" : "carousel-designer"); }
    if (script) { target.script = script; ta.push("reels-writer"); }
    if (v) { target.video = { ...v, video_html_path: v.html_path, mp4: undefined }; ta.push("motion-designer"); }
    if (c) { target.caption = c; ta.push("copywriter"); }
    if (it.format === "reels" && !slides) ta = ta.filter((x) => x !== "carousel-designer");
    base.params.target_agent = ta.join("+");
    base.params.target = target;
    // D64: platforma o'zi topgan taqiqlangan iboralar — QA major qiladi
    base.params.policy_hits = policyHits(JSON.stringify({ slides, script, caption: c, hook: it.hook, title: it.title }), it.placement === "ad" ? "ad" : "organic");
  }

  if (isMontage(it.production)) {
    const plan = script as EditPlan | null;
    if (agent === "montage-editor" || agent === "expert-editor") {
      const tr = (await currentPayload(itemId, "transcript")) as Transcript | null;
      const src = await probe(path.join(MEDIA_DIR, it.rawVideo ?? ""));
      const ref = it.styleRefId ? await db.styleRef.findUnique({ where: { id: it.styleRefId } }) : null;
      base.params.source = { duration_s: +src.duration.toFixed(2), width: src.width, height: src.height, has_audio: src.hasAudio };
      base.params.transcript = tr ? { language: tr.language, engine: tr.engine, segments: tr.segments, words: tr.words } : null;
      base.params.style_card = ref?.status === "ready" ? JSON.parse(ref.cardJson) : null;
      base.params.target_duration = it.durationS ?? null;
      base.params.allowed_fonts = FONT_NAMES;
      base.params.has_music = !!it.musicPath;
    }
    if (agent === "copywriter" && plan) {
      base.item.script = { hook: plan.hook_text, spoken_text: (plan.captions ?? []).map((c) => c.text).join(" "), cta: plan.cta_text, summary: plan.summary };
    }
    if (agent === "qa-reviewer") {
      const v = await currentPayload(itemId, "video");
      const target = base.params.target as Record<string, unknown>;
      if (v) {
        const m = (v.measured ?? null) as Record<string, unknown> | null;
        target.video = {
          duration_s: v.duration_s,
          frames_to_read: [...((v.qa_frames as string[]) ?? []), ...(m?.safe_zone_sheet ? [m.safe_zone_sheet as string] : [])],
          measured: m,
          note: "Read every frame image: check captions are readable, not cut off, not covering the face, correct spelling; text blocks; overall look vs plan. safe-zone.jpg: one frame per second, red bands = forbidden zones (no text there), yellow = paid-ad zone. Use `measured` numbers as facts (frames, LUFS, true peak).",
        };
        if (it.production === "expert") base.params.scoring = "reel-qa-critic: score = the skill's 100-point table; verdict pass only if score >= 85 and no critical; 70-84 -> pass_with_notes with the 2 weakest criteria as issues; < 70 -> fail.";
      }
      base.params.target_agent = [it.production === "expert" ? "expert-editor" : "montage-editor", "montage-render", "copywriter"].join("+");
    }
  }

  // Tahrirlash chati: oldingi versiya + so'rov
  if (purpose === "chat" && params.kind) {
    const prev = await currentPayload(itemId, params.kind);
    const listKey = params.kind === "video" ? "video" : it.format === "stories" ? "frames" : "slides";
    const prevCarried = ["slides", "video"].includes(params.kind) ? carryFiles(dir, outDir, prev, listKey, it.format === "stories" ? "frame" : "slide") : prev;
    const history = await db.chatMessage.findMany({ where: { itemId, kind: params.kind }, orderBy: { id: "asc" }, take: 20 });
    base.previous_version = prevCarried;
    base.chat = {
      message: params.message,
      history: history.slice(0, -1).map((h) => ({ role: h.role, text: h.text })),
      files_note: ["slides", "video"].includes(params.kind)
        ? `Previous files were copied into output/${runId}/ — edit them there (keep the same file names) and return html_path values pointing to output/${runId}/.`
        : undefined,
    };
    if (agent === "motion-designer") base.item.versions = { script };
  }
  Object.assign(base.params, await flowEnvelope(it, agent, purpose)); // P2: seriya, natija darslari, uslub, caption, kadr izohlari
  Object.assign(base.params, await mjEnvelope(it, agent)); // P3: pro tamoyillar, markaz tanlovlari
  { const tr = await rulesFor(agent, it.brandId); if (tr.length) base.params.trainer_rules = tr; } // v2.7-port P6: trener darsi zanjirning har bo'g'iniga
  return base;
}

async function renderFrames(
  runId: number,
  dir: string,
  itemId: number,
  brandId: number,
  slug: string,
  output: Record<string, unknown>,
  key: "slides" | "frames",
  width: number,
  height: number,
) {
  const list = (output[key] as { n: number; html_path: string }[]) ?? [];
  const rel = path.join(slug, String(itemId), `r${runId}`);
  const outDir = ensureDir(path.join(MEDIA_DIR, rel));
  const prefix = key === "frames" ? "frame" : "slide";
  const result = [];
  for (const s of list) {
    let html = path.resolve(dir, s.html_path);
    if (!fs.existsSync(html)) html = path.join(dir, "output", String(runId), `${prefix}-${s.n}.html`);
    const png = path.join(outDir, `${prefix}-${String(s.n).padStart(2, "0")}.png`);
    await renderHtmlToPng(html, png, width, height);
    fs.copyFileSync(html, png.replace(/\.png$/, ".html"));
    const relPng = path.join(rel, path.basename(png)).replaceAll("\\", "/");
    await db.mediaAsset.create({
      data: { brandId, itemId, type: "render", filename: path.basename(png), path: relPng, mime: "image/png", width, height, runId },
    });
    result.push({ ...s, png: relPng });
  }
  if (result.length === 0) throw new Error("Agent birorta slayd yaratmadi");
  const out: Record<string, unknown> = { ...output, [key]: result };
  if (key === "frames") {
    // UI va copywriter uchun yagona ko'rinish
    out.slides = (result as unknown as { n: number; png: string; text: string; html_path: string }[]).map((f) => ({ n: f.n, png: f.png, headline: f.text, body: "", html_path: f.html_path, image_prompt_en: null }));
  }
  return out;
}

async function renderMotion(runId: number, dir: string, outDir: string, itemId: number, brandId: number, slug: string, output: Record<string, unknown>) {
  let html = path.resolve(dir, String(output.html_path ?? ""));
  if (!fs.existsSync(html)) html = path.join(outDir, "video.html");
  if (!fs.existsSync(html)) throw new Error("video.html topilmadi — agent kompozitsiya yozmadi");
  const rel = path.join(slug, String(itemId), `r${runId}`);
  const mediaOut = ensureDir(path.join(MEDIA_DIR, rel));
  const mp4 = path.join(mediaOut, "video.mp4");
  const poster = path.join(mediaOut, "poster.jpg");
  let last = 0;
  await renderVideo(html, mp4, poster, (p) => {
    const now = Date.now();
    if (now - last < 1000) return;
    last = now;
    void db.agentRun.update({ where: { id: runId }, data: { progress: 60 + Math.round(p * 0.38), stage: `video render: ${p}%` } }).catch(() => {});
  });
  fs.copyFileSync(html, path.join(mediaOut, "video.html"));
  const relMp4 = path.join(rel, "video.mp4").replaceAll("\\", "/");
  const relPoster = path.join(rel, "poster.jpg").replaceAll("\\", "/");
  await db.mediaAsset.create({ data: { brandId, itemId, type: "video", filename: "video.mp4", path: relMp4, mime: "video/mp4", width: 1080, height: 1920, runId } });
  return { ...output, mp4: relMp4, poster: relPoster };
}

// ---------------- Video montaj (F53–F55) ----------------

/** Kompyuterda bajariladigan qadamlar: transkript (Whisper) va ffmpeg render */
async function runLocalStep(runId: number, agent: string, itemId: number, brandId: number, slug: string, dir: string, outDir: string): Promise<Record<string, unknown>> {
  const it = await db.contentItem.findUniqueOrThrow({ where: { id: itemId } });
  const raw = path.join(MEDIA_DIR, it.rawVideo ?? "");
  if (!it.rawVideo || !fs.existsSync(raw)) throw new Error("Montaj uchun video topilmadi — qayta yuklang");
  const set = (progress: number, stage: string) => db.agentRun.update({ where: { id: runId }, data: { progress, stage } }).catch(() => {});
  if (agent === "transcriber") {
    const pr = await probe(raw);
    await set(5, pr.hasAudio ? "ovoz ajratilmoqda" : "videoda ovoz yo'q");
    if (!pr.hasAudio) return { engine: "none", model: "", language: "", duration: pr.duration, segments: [], words: [] };
    let last = 0;
    const tr = await mjTranscribe(raw, path.join(outDir, "transcript.json"), (p, msg) => { // P3: kesh + filtr
      const now = Date.now();
      if (now - last < 800) return;
      last = now;
      void set(Math.max(5, p), msg || "nutq tanilmoqda");
    });
    return tr as unknown as Record<string, unknown>;
  }
  // montage-render
  const plan = await currentPayload(itemId, "script");
  if (!plan) throw new Error("Montaj rejasi yo'q");
  const rel = path.join(slug, String(itemId), `r${runId}`);
  const mediaOut = ensureDir(path.join(MEDIA_DIR, rel));
  let last = 0;
  const r = await renderMontage({
    source: raw,
    plan,
    workDir: outDir,
    outMp4: path.join(mediaOut, "video.mp4"),
    poster: path.join(mediaOut, "poster.jpg"),
    music: it.musicPath ? path.join(MEDIA_DIR, it.musicPath) : null,
    onProgress: (p) => {
      const now = Date.now();
      if (now - last < 1000) return;
      last = now;
      void set(5 + Math.round(p * 0.85), `video render: ${p}%`);
    },
  });
  const relMp4 = path.join(rel, "video.mp4").replaceAll("\\", "/");
  await db.mediaAsset.create({ data: { brandId, itemId, type: "video", filename: "video.mp4", path: relMp4, mime: "video/mp4", width: 1080, height: 1920, runId } });
  return {
    mp4: relMp4,
    poster: path.join(rel, "poster.jpg").replaceAll("\\", "/"),
    duration_s: r.duration_s,
    qa_frames: r.qaFrames.map((f) => path.relative(dir, f).replaceAll("\\", "/")),
    measured: { ...r.measured, safe_zone_sheet: r.measured.safe_zone_sheet ? path.relative(dir, r.measured.safe_zone_sheet).replaceAll("\\", "/") : null },
    montage: true,
    notes: `Montaj: ${r.plan.segments.length} bo'lak, ${r.plan.captions.length} subtitr, ${(r.plan.zooms ?? []).length} zoom.`,
    ...(await mjAfterRender(itemId, r, path.join(mediaOut, "video.mp4"))), // P3: 720p, QA hisoboti
  };
}

/** F53: namuna → uslub kartasi */
export async function startStyleAnalysis(styleRefId: number) {
  const ref = await db.styleRef.findUniqueOrThrow({ where: { id: styleRefId } });
  await db.styleRef.update({ where: { id: ref.id }, data: { status: "processing", error: null } });
  const r = await db.agentRun.create({
    data: {
      brandId: ref.brandId,
      chainId: `s${ref.id}-${Date.now().toString(36)}`,
      chainStep: 1,
      agent: "style-analyst",
      model: await modelFor("style-analyst", "sonnet"),
      purpose: "style",
      paramsJson: JSON.stringify({ styleRefId: ref.id }),
      stage: "navbatda",
    },
  });
  kick();
  return r.id;
}

async function executeStyle(runId: number) {
  const run = await db.agentRun.findUniqueOrThrow({ where: { id: runId }, include: { brand: true } });
  const { styleRefId } = JSON.parse(run.paramsJson || "{}") as { styleRefId: number };
  const cfg = readAgentsConfig();
  const set = (progress: number, stage: string) => db.agentRun.update({ where: { id: runId }, data: { progress, stage } }).catch(() => {});
  await db.agentRun.update({ where: { id: runId }, data: { status: "running", startedAt: new Date(), modelWeight: await weightFor(run.model), progress: 3, stage: "namuna tayyorlanmoqda" } });
  try {
    let ref = await db.styleRef.findUniqueOrThrow({ where: { id: styleRefId } });
    const base = ensureDir(path.join(MEDIA_DIR, run.brand.slug, "styles", String(ref.id)));
    if (!ref.videoPath && ref.sourceUrl) {
      await set(5, "havoladan yuklanmoqda");
      const got = await downloadLink(ref.sourceUrl, path.join(base, "namuna"));
      if (!got) {
        await db.styleRef.update({ where: { id: ref.id }, data: { status: "needs_upload", error: "Havoladan yuklab bo'lmadi (sayt bloklaydi yoki yt-dlp o'rnatilmagan). Videoni MP4 qilib yuklang." } });
        await db.agentRun.update({ where: { id: runId }, data: { status: "failed", finishedAt: new Date(), stage: "xato", errorMessage: "Havoladan yuklab bo'lmadi" } });
        return;
      }
      ref = await db.styleRef.update({ where: { id: ref.id }, data: { videoPath: path.relative(MEDIA_DIR, got).replaceAll("\\", "/") } });
    }
    const video = path.join(MEDIA_DIR, ref.videoPath ?? "");
    if (!ref.videoPath || !fs.existsSync(video)) throw new Error("Namuna video topilmadi");
    await set(10, "video o'lchanmoqda");
    const pr = await probe(video);
    const cuts = await sceneCuts(video);
    await set(20, "kadrlar olinmoqda");
    const dir = prepareChainDir(`style-${ref.id}`, await brandExport(run.brandId), skillsFor(run.agent, run.brand.slug));
    const outDir = ensureDir(path.join(dir, "output", String(run.id)));
    const frames = await extractFrames(video, pr.duration, path.join(dir, "input", "frames"), 12, 540);
    // kadrlar ekranda ko'rsatish uchun media'ga ham
    const mframes: string[] = [];
    for (const f of frames) {
      const to = path.join(base, path.basename(f));
      fs.copyFileSync(f, to);
      mframes.push(path.relative(MEDIA_DIR, to).replaceAll("\\", "/"));
    }
    let tr: Transcript | null = null;
    if (pr.hasAudio) {
      await set(30, "nutq tanilmoqda");
      try {
        tr = await transcribe(video, path.join(outDir, "transcript.json"), (p) => void set(30 + Math.round(p * 0.25), "nutq tanilmoqda"));
      } catch {
        tr = null; // musiqa bo'lishi mumkin — uslub kartasi transkriptsiz ham chiqadi
      }
    }
    const words = tr?.words.length ?? 0;
    const stats = {
      duration_s: +pr.duration.toFixed(2),
      width: pr.width,
      height: pr.height,
      fps: pr.fps,
      has_audio: pr.hasAudio,
      cuts,
      cuts_per_10s: +((cuts.length / Math.max(1, pr.duration)) * 10).toFixed(2),
      avg_shot_s: +(pr.duration / (cuts.length + 1)).toFixed(2),
      words_per_min: words ? Math.round((words / pr.duration) * 60) : null,
    };
    await db.styleRef.update({ where: { id: ref.id }, data: { statsJson: JSON.stringify(stats), framesJson: JSON.stringify(mframes), transcript: tr ? tr.segments.map((x) => x.text).join(" ") : "" } });
    await set(58, "uslub tahlil qilinmoqda");
    const envelope = {
      run_id: String(run.id),
      agent: run.agent,
      brand: run.brand.slug,
      content_lang: run.brand.contentLang,
      params: {
        stats,
        frames: frames.map((f) => path.relative(dir, f).replaceAll("\\", "/")),
        transcript: tr ? tr.segments.map((x) => `[${x.start.toFixed(1)}–${x.end.toFixed(1)}] ${x.text}`).join("\n").slice(0, 6000) : "",
        allowed_fonts: FONT_NAMES,
        name: ref.name,
      },
    };
    let last = 0;
    const attempt = () =>
      runClaude({
        cwd: dir, agent: run.agent, model: run.model,
        schemaPath: path.join(dir, "schemas", `${run.agent}.json`),
        envelope, canWrite: false,
        timeoutSec: cfg.timeout_sec || 600,
        logFile: path.join(outDir, `${run.agent}.log.jsonl`),
        onProgress: ({ progress, stage }) => {
          const now = Date.now();
          if (now - last < 700) return;
          last = now;
          void set(58 + Math.round(progress * 0.38), stage);
        },
      });
    let res = await attempt();
    if (!res.ok && !res.limit) res = await attempt();
    if (!res.ok) throw new Error(res.limit ? "Claude limiti tugadi — keyinroq qayta urinib ko'ring" : res.error);
    const card = res.output as Record<string, unknown>;
    await db.styleRef.update({ where: { id: ref.id }, data: { cardJson: JSON.stringify(card), status: "ready", error: null } });
    await db.agentRun.update({
      where: { id: runId },
      data: { status: "succeeded", progress: 100, stage: "tayyor", finishedAt: new Date(), sessionId: res.sessionId, costUsd: res.costUsd, durationMs: res.durationMs, outputJson: JSON.stringify(card) },
    });
    await notifyBrand(run.brandId, "ok", `${run.brand.name}: «${ref.name}» uslub kartasi tayyor`, `/montaj`);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await db.agentRun.update({ where: { id: runId }, data: { status: "failed", finishedAt: new Date(), errorMessage: msg.slice(0, 1000), stage: "xato" } });
    await db.styleRef.update({ where: { id: styleRefId }, data: { status: "failed", error: msg.slice(0, 300) } });
  }
}

// ---------------- M11: F57 profil auditi, F58 reklama strategiyasi ----------------

/** F57: profile-auditor (skrinshot ≥1 → full, aks holda positioning) */
export async function startAudit(brandId: number) {
  const running = await db.agentRun.findFirst({ where: { brandId, purpose: "audit", status: { in: ["queued", "running"] } } });
  if (running) return running.id;
  const shots = await db.mediaAsset.count({ where: { brandId, type: "profile_shot" } });
  const r = await db.agentRun.create({
    data: {
      brandId, chainId: `a${brandId}-${Date.now().toString(36)}`, chainStep: 1,
      agent: "profile-auditor", model: await modelFor("profile-auditor", "opus"), purpose: "audit",
      paramsJson: JSON.stringify({ mode: shots > 0 ? "full" : "positioning" }), stage: "navbatda",
    },
  });
  kick();
  return r.id;
}

/** F58: ad-strategist — AdPlan yozuvi bo'yicha */
export async function startAds(planId: number) {
  const p = await db.adPlan.findUniqueOrThrow({ where: { id: planId } });
  const running = await db.agentRun.findFirst({ where: { brandId: p.brandId, purpose: "ads", status: { in: ["queued", "running"] } } });
  if (running) return running.id;
  const r = await db.agentRun.create({
    data: {
      brandId: p.brandId, chainId: `ad${p.id}-${Date.now().toString(36)}`, chainStep: 1,
      agent: "ad-strategist", model: await modelFor("ad-strategist", "sonnet"), purpose: "ads",
      paramsJson: JSON.stringify({ planId: p.id }), stage: "navbatda",
    },
  });
  await db.adPlan.update({ where: { id: p.id }, data: { runId: r.id } });
  kick();
  return r.id;
}

/** F59 (D68): partner-kit — brend bo'yicha hamkor to'plami */
export async function startPartnerKit(brandId: number, note: string) {
  const running = await db.agentRun.findFirst({ where: { brandId, purpose: "partner", status: { in: ["queued", "running"] } } });
  if (running) return running.id;
  const r = await db.agentRun.create({
    data: {
      brandId, chainId: `pk${brandId}-${Date.now().toString(36)}`, chainStep: 1,
      agent: "partner-kit", model: await modelFor("partner-kit", "sonnet"), purpose: "partner",
      paramsJson: JSON.stringify({ note }), stage: "navbatda",
    },
  });
  kick();
  return r.id;
}

/** F61 (D70): academy-writer — bitta dars matni (brend = jamoa rahbari) */
export async function startLessonWriter(brandId: number, lessonId: number) {
  const running = await db.agentRun.findFirst({ where: { purpose: "lesson", status: { in: ["queued", "running"] }, paramsJson: { contains: `"lessonId":${lessonId}` } } });
  if (running) return running.id;
  const r = await db.agentRun.create({
    data: {
      brandId, chainId: `ls${lessonId}-${Date.now().toString(36)}`, chainStep: 1,
      agent: "academy-writer", model: await modelFor("academy-writer", "sonnet"), purpose: "lesson",
      paramsJson: JSON.stringify({ lessonId }), stage: "navbatda",
    },
  });
  await db.lesson.update({ where: { id: lessonId }, data: { runId: r.id } });
  kick();
  return r.id;
}

/** D70: dars tekshiruvi (≥400 belgi, 3 savol, D64 organik + tibbiy/kafolat) */
export function verifyLesson(o: Record<string, unknown>): string[] {
  const iss: string[] = [];
  const body = String(o.body_md ?? "");
  if ([...body].length < 400) iss.push(`body_md is ${[...body].length} chars — must be at least 400`);
  if (((o.check_questions as unknown[]) ?? []).length !== 3) iss.push("check_questions must be exactly 3");
  const t = JSON.stringify({ b: body, t: o.task, q: o.check_questions });
  const hits = [...policyHits(t, "organic"), ...policyHits(t, "ad").filter((h) => ["medical", "guarantee"].includes(h.id))];
  if (hits.length) iss.push(`policy D64 violated: ${hits.map((h) => `"${h.quote}" (${h.why})`).join("; ")} — rewrite without income promises or health claims`);
  return iss;
}

/** D68: hamkor to'plami tekshiruvi (sxema sonlari + D64 organik) */
export function verifyPartnerKit(o: Record<string, unknown>): string[] {
  const iss: string[] = [];
  const obj = (o.objections as { key: string }[]) ?? [];
  const keys = ["time", "money", "mlm", "family", "confidence"];
  if (obj.length !== 5 || keys.some((k) => !obj.find((x) => x.key === k))) iss.push("objections must be exactly 5 with keys time, money, mlm, family, confidence");
  if (((o.followups as unknown[]) ?? []).length !== 3) iss.push("followups must be exactly 3 (days 1, 3, 7)");
  if ((((o.presentation as { slides?: unknown[] })?.slides) ?? []).length !== 8) iss.push("presentation must have exactly 8 slides");
  if (((o.offer_posts as unknown[]) ?? []).length !== 3) iss.push("offer_posts must be exactly 3");
  if (((o.risks as unknown[]) ?? []).length < 1) iss.push("risks must have at least 1 item");
  const hits = [...policyHits(JSON.stringify(o), "organic"), ...policyHits(JSON.stringify(o), "ad").filter((h) => ["medical", "guarantee"].includes(h.id))];
  if (hits.length) iss.push(`policy D64 violated: ${hits.map((h) => `"${h.quote}" (${h.why})`).join("; ")} — rewrite without income promises or health claims`);
  return iss;
}

const PRAISE = /\b(ajoyib|zo'r|zo‘r|a'lo|mukammal|отлично|прекрасно|великолепно)\b/gi;
const cut = (x: unknown, n: number) => String(x ?? "").slice(0, n);

/** F57 natijasini tekshirish va tozalash (sxema + V20 + D63) */
export function normalizeAudit(o: Record<string, unknown>, mode: "full" | "positioning") {
  const rubrics = parseRubrics(JSON.stringify(o.rubrics ?? []));
  const issues: string[] = [];
  if (rubricsError(rubrics)) issues.push(`rubrics: ${rubricsError(rubrics)}`);
  if (rubrics.length && offerShareOfRubrics(rubrics) > OFFER_LIMIT) issues.push(`offer rubrics ${offerShareOfRubrics(rubrics)}% > ${OFFER_LIMIT}%`);
  const bios = ((o.bio_variants as { text: string; cta: string }[]) ?? []).map((b) => ({ text: cut(b.text, 300), cta: cut(b.cta, 80) }));
  if (bios.length !== 3) issues.push("bio_variants must be exactly 3");
  bios.forEach((b, i) => { if ([...b.text].length > 150) issues.push(`bio ${i + 1} is ${[...b.text].length} chars (max 150)`); });
  const posts = (o.starter_posts as Record<string, unknown>[]) ?? [];
  if (posts.length !== 9) issues.push("starter_posts must be exactly 9");
  const risks = (o.risks as unknown[]) ?? [];
  if (risks.length < 1) issues.push("risks must have at least 1 item (D63)");
  const text = JSON.stringify({ p: o.positioning, s: o.story, m: o.mission, b: bios, h: o.highlights, sp: posts });
  const praise = [...new Set((text.match(PRAISE) ?? []).map((x) => x.toLowerCase()))];
  const result = {
    ...o,
    mode,
    scores: mode === "full" ? o.scores ?? null : null,
    bio_variants: bios,
    rubrics,
    risks,
    qa: { praise_words: praise, policy_hits: policyHits(text, "organic") },
  };
  return { result, issues };
}
function offerShareOfRubrics(r: { share: number; offer: boolean }[]) {
  return r.filter((x) => x.offer).reduce((a, x) => a + x.share, 0);
}

async function runBrandJob(runId: number, kind: "audit" | "ads" | "partner" | "lesson") {
  const run = await db.agentRun.findUniqueOrThrow({ where: { id: runId }, include: { brand: true } });
  const cfg = readAgentsConfig();
  const params = JSON.parse(run.paramsJson || "{}");
  const set = (progress: number, stage: string) => db.agentRun.update({ where: { id: runId }, data: { progress, stage } }).catch(() => {});
  await db.agentRun.update({ where: { id: runId }, data: { status: "running", startedAt: new Date(), modelWeight: await weightFor(run.model), progress: 3, stage: "ish papkasi tayyorlanmoqda" } });
  const b = run.brand;
  const label = kind === "audit" ? "profil auditi" : kind === "ads" ? "reklama strategiyasi" : kind === "lesson" ? "dars matni" : "hamkor to'plami";
  const link = kind === "audit" ? `/brendlar/${b.slug}?tab=audit` : kind === "ads" ? `/smm?brand=${b.slug}&tab=ads` : kind === "lesson" ? `/akademiya?lesson=${params.lessonId}` : `/hamkorlar?brand=${b.slug}`;
  try {
    const dir = prepareChainDir(`${kind}-${b.id}-${run.id}`, await brandExport(b.id), skillsFor(run.agent, b.slug));
    const outDir = ensureDir(path.join(dir, "output", String(run.id)));
    const envParams: Record<string, unknown> = {};
    let plan: Awaited<ReturnType<typeof db.adPlan.findUnique>> = null;
    if (kind === "audit") {
      const shots = await db.mediaAsset.findMany({ where: { brandId: b.id, type: "profile_shot" }, orderBy: { id: "asc" }, take: 6 });
      const inDir = ensureDir(path.join(dir, "input", "profile"));
      const rel: string[] = [];
      shots.forEach((m, i) => {
        const src = path.join(MEDIA_DIR, m.path);
        if (!fs.existsSync(src)) return;
        const name = `shot-${i + 1}${path.extname(m.path) || ".jpg"}`;
        fs.copyFileSync(src, path.join(inDir, name));
        rel.push(`input/profile/${name}`);
      });
      envParams.mode = rel.length ? "full" : "positioning";
      envParams.screenshots = rel;
      envParams.ig_handle = b.igHandle ? `@${b.igHandle}` : null;
      envParams.rubrics = parseRubrics(b.rubricsJson);
      envParams.kit_status = b.kitStatus;
    } else if (kind === "partner") {
      const gl = await db.brand.findFirst({ where: { slug: "greenleaf" } });
      Object.assign(envParams, { leader: b.name, offer_rubric: parseRubrics(b.rubricsJson).find((r) => r.offer)?.key ?? "offer", team_brand: gl && gl.id !== b.id ? gl.knowledgeMd.slice(0, 4000) : "", note: params.note ?? "" });
    } else if (kind === "lesson") {
      const l = await db.lesson.findUniqueOrThrow({ where: { id: params.lessonId } });
      const gl = await db.brand.findFirst({ where: { slug: "greenleaf" } });
      Object.assign(envParams, { day: l.day, title: l.title, kind: l.kind, outline: l.outline, minutes: l.minutes, leader: b.name, company_knowledge: gl && gl.id !== b.id ? gl.knowledgeMd.slice(0, 4000) : "" });
    } else {
      plan = await db.adPlan.findUniqueOrThrow({ where: { id: params.planId } });
      const ids = JSON.parse(plan.productIds || "[]") as number[];
      const prods = await db.product.findMany({ where: { brandId: b.id, id: { in: ids } } });
      Object.assign(envParams, {
        month: plan.month, goal: plan.goal, budget: plan.budget, currency: plan.currency, note: plan.note,
        products: prods.map((p) => ({ id: p.code, name: p.name, category: p.category, description: p.description })),
      });
    }
    const envelope = {
      run_id: String(run.id), agent: run.agent, brand: b.slug, content_lang: b.contentLang,
      today: tashkentToday(), item: null, previous_version: null, feedback: null as string | null,
      params: envParams, skills: skillsFor(run.agent, b.slug),
    };
    await set(10, kind === "audit" ? "profil o'rganilmoqda" : kind === "ads" ? "auditoriya va kreativlar" : kind === "lesson" ? "dars yozilmoqda" : "skriptlar va taqdimot");
    let lastT = 0;
    const attempt = () =>
      runClaude({
        cwd: dir, agent: run.agent, model: run.model,
        schemaPath: path.join(dir, "schemas", `${run.agent}.json`),
        envelope, canWrite: false,
        timeoutSec: cfg.timeout_sec || 600,
        logFile: path.join(outDir, `${run.agent}.log.jsonl`),
        onProgress: ({ progress, stage }) => {
          const now = Date.now();
          if (now - lastT < 700) return;
          lastT = now;
          void set(Math.min(80, 15 + Math.round(progress * 0.7)), stage);
        },
      });
    const verify = (o: Record<string, unknown>): string[] => {
      if (kind === "audit") return normalizeAudit(o, envParams.mode as "full" | "positioning").issues;
      if (kind === "partner") return verifyPartnerKit(o);
      if (kind === "lesson") return verifyLesson(o);
      const iss: string[] = [];
      if (((o.creatives as unknown[]) ?? []).length !== 3) iss.push("creatives must be exactly 3");
      const hits = policyHits(JSON.stringify(o.creatives ?? []), "ad");
      if (hits.length) iss.push(`ad policy D64 violated: ${hits.map((h) => `"${h.quote}" (${h.why})`).join("; ")} — rewrite these copies`);
      if (plan && plan.budget == null && o.budget_plan) iss.push("budget is null — budget_plan must be null");
      return iss;
    };
    let res = await attempt();
    let iss = res.ok ? verify(res.output as Record<string, unknown>) : [];
    if ((!res.ok && !res.limit) || iss.length) {
      envelope.feedback = iss.length ? `Fix: ${iss.join("; ")}.` : "Return only valid JSON per schema.";
      await set(12, "qayta urinish");
      res = await attempt();
      iss = res.ok ? verify(res.output as Record<string, unknown>) : [];
    }
    if (!res.ok) throw new Error(res.limit ? "Claude limiti tugadi — keyinroq qayta urinib ko'ring" : res.error);
    const out = res.output as Record<string, unknown>;
    if (kind === "audit") {
      const { result } = normalizeAudit(out, envParams.mode as "full" | "positioning");
      await db.profileAudit.create({ data: { brandId: b.id, mode: envParams.mode as string, resultJson: JSON.stringify({ ...result, check_issues: iss }), runId: run.id } });
    } else if (kind === "lesson") {
      const mins = Number.isInteger(out.minutes) ? Math.min(60, Math.max(3, out.minutes as number)) : undefined;
      await db.lesson.update({ where: { id: params.lessonId }, data: { bodyMd: String(out.body_md ?? "").slice(0, 6000), task: String(out.task ?? "").slice(0, 300), questionsJson: JSON.stringify(((out.check_questions as string[]) ?? []).slice(0, 3)), ...(mins ? { minutes: mins } : {}), status: "draft", runId: run.id } });
    } else if (kind === "partner") {
      await db.partnerKit.create({ data: { brandId: b.id, resultJson: JSON.stringify({ ...out, check_issues: iss }), runId: run.id } });
    } else {
      // budjet bor bo'lsa kunlik summa platformada hisoblanadi (oylik ÷ 30)
      const bp = plan!.budget != null ? { ...(out.budget_plan as Record<string, unknown> ?? {}), monthly: plan!.budget, currency: plan!.currency, daily: Math.floor(plan!.budget / 30) } : null;
      await db.adPlan.update({ where: { id: plan!.id }, data: { resultJson: JSON.stringify({ ...out, budget_plan: bp, check_issues: iss }) } });
    }
    await db.agentRun.update({
      where: { id: runId },
      data: { status: "succeeded", progress: 100, stage: "tayyor", finishedAt: new Date(), sessionId: res.sessionId, costUsd: res.costUsd, durationMs: res.durationMs, outputJson: JSON.stringify(out) },
    });
    await notifyBrand(b.id, "ok", `${b.name}: ${label} tayyor`, link);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await db.agentRun.update({ where: { id: runId }, data: { status: "failed", finishedAt: new Date(), errorMessage: msg.slice(0, 1000), stage: "xato" } });
    await notifyBrand(b.id, "bad", `${b.name}: ${label} yaratilmadi — ${msg.slice(0, 120)}`, link);
  }
}
const executeAudit = (id: number) => runBrandJob(id, "audit");
const executeAds = (id: number) => runBrandJob(id, "ads");
