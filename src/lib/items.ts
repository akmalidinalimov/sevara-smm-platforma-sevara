import { db } from "@/lib/db";
import { WEIGHTS } from "@/lib/agent/chain";

export const AGENT_LABEL: Record<string, string> = {
  "carousel-designer": "Karusel dizayneri",
  "stories-designer": "Stories dizayneri",
  "reels-writer": "Reels ssenaristi",
  "motion-designer": "Motion dizayner (video)",
  copywriter: "Kopirayter",
  "qa-reviewer": "Sifat nazorati (QA)",
  strategist: "Strateg",
  "idea-refiner": "G'oyalar agenti",
  "brand-analyst": "Brend tahlilchisi",
  "product-curator": "Mahsulot kuratori",
  "results-analyst": "Natijalar tahlilchisi",
  "smm-manager": "SMM menejer",
  transcriber: "Subtitr (Whisper, kompyuterda)",
  "montage-editor": "Montaj rejasi",
  "expert-editor": "Ekspert montaj rejasi",
  "montage-render": "Video render (ffmpeg)",
  "style-analyst": "Uslub tahlilchisi",
};

export const STATUS_LABEL: Record<string, string> = {
  idea: "G'oya",
  draft: "Qoralama",
  in_review: "Ichki tasdiq",
  client_review: "Mijozda",
  approved: "Tasdiqlandi",
  published: "Joylandi",
  changes_requested: "Tuzatish kerak",
};

export const FORMAT_LABEL: Record<string, string> = { carousel: "Karusel", post: "Post", reels: "Reels", stories: "Stories" };

export async function itemView(id: number) {
  const it = await db.contentItem.findUnique({
    where: { id },
    include: {
      brand: { select: { id: true, name: true, slug: true, kitJson: true, clientApproval: true, team: true, contentLang: true } },
      comments: { orderBy: { id: "asc" } },
      statusLog: { orderBy: { id: "asc" } },
      runs: { orderBy: [{ createdAt: "desc" }, { chainStep: "asc" }] },
      versions: { orderBy: { id: "desc" } },
      chat: { orderBy: { id: "asc" } },
      metric: true,
      styleRef: { select: { id: true, name: true } },
    },
  });
  if (!it) return null;
  const lastChain = it.runs[0]?.chainId;
  const runs = it.runs.filter((r) => r.chainId === lastChain).sort((a, b) => a.chainStep - b.chainStep);
  const total = runs.reduce((s, r) => s + (WEIGHTS[r.agent] ?? 10), 0) || 1;
  const done = runs.reduce((s, r) => s + ((WEIGHTS[r.agent] ?? 10) * (r.status === "succeeded" ? 100 : r.status === "running" ? r.progress : 0)) / 100, 0);
  const cur = (k: string) => {
    const x = it.versions.find((y) => y.kind === k && y.isCurrent);
    return x ? JSON.parse(x.payloadJson) : null;
  };
  const kit = JSON.parse(it.brand.kitJson || "{}");
  return {
    id: it.id,
    title: it.title,
    ideaText: it.ideaText,
    format: it.format,
    formatLabel: FORMAT_LABEL[it.format] ?? it.format,
    production: it.production,
    rawVideo: it.rawVideo,
    hasMusic: !!it.musicPath,
    styleRef: it.styleRef ? { id: it.styleRef.id, name: it.styleRef.name } : null,
    durationS: it.durationS,
    status: it.status,
    statusLabel: STATUS_LABEL[it.status] ?? it.status,
    chainState: it.chainState,
    plannedDate: it.plannedDate,
    plannedTime: it.plannedTime,
    plannedTimeReason: it.plannedTimeReason,
    hook: it.hook,
    pillar: it.pillar,
    assignee: it.assignee,
    dueDate: it.dueDate,
    publishedUrl: it.publishedUrl,
    createdAt: it.createdAt.toISOString(),
    brand: { id: it.brand.id, name: it.brand.name, slug: it.brand.slug, colors: kit.colors ?? {}, clientApproval: it.brand.clientApproval, team: JSON.parse(it.brand.team || "[]") as string[], contentLang: it.brand.contentLang },
    publishedAt: it.publishedAt?.toISOString() ?? null,
    comments: it.comments.map((c) => ({ id: c.id, author: c.authorName, source: c.source, text: c.text, at: c.createdAt.toISOString() })),
    statusLog: it.statusLog.map((c) => ({ id: c.id, from: c.from, to: c.to, actor: c.actorName, source: c.source, note: c.note, at: c.createdAt.toISOString() })),
    progress: Math.round((done / total) * 100),
    runs: runs.map((r) => ({
      id: r.id,
      agent: r.agent,
      label: AGENT_LABEL[r.agent] ?? r.agent,
      model: r.model,
      status: r.status,
      progress: r.progress,
      stage: r.stage,
      error: r.errorMessage,
      durationMs: r.durationMs,
    })),
    slides: cur("slides"),
    script: cur("script"),
    video: cur("video"),
    caption: cur("caption"),
    qa: cur("qa"),
    versions: it.versions.map((v) => ({ id: v.id, kind: v.kind, isCurrent: v.isCurrent, createdBy: v.createdBy, createdAt: v.createdAt.toISOString() })),
    chat: it.chat.map((c) => ({ id: c.id, kind: c.kind, role: c.role, text: c.text, createdAt: c.createdAt.toISOString() })),
    metric: it.metric,
  };
}

export type ItemView = NonNullable<Awaited<ReturnType<typeof itemView>>>;
