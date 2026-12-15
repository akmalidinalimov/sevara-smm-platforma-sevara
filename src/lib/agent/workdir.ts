import fs from "node:fs";
import path from "node:path";
import { DATA_DIR, PACK_DIR, RUNS_DIR, MEDIA_DIR, ensureDir } from "./paths";

export type BrandExport = {
  slug: string;
  brandMd: string;
  instructionMd: string;
  knowledgeMd: string;
  kitJson: string;
  audienceJson: string;
  historyMd: string;
  productSites: string;
  /** S3 Tab 1 fayllaridan ajratilgan matn — agentlar brands/<slug>/files/ dan o'qiydi */
  logoPath?: string | null;
  sourceFiles?: { filename: string; extractedText: string | null }[];
  products: { code: string; name: string; category: string; description: string; dataJson: string; imagePath: string | null; img1x1?: string | null; img4x5?: string | null; status?: string }[];
};

/**
 * Zanjir uchun ishchi papka (SPEC D43): agents-pack nusxasi + DB'dan brend fayllari.
 * Bitta zanjir qadamlari bitta papkada ishlaydi (QA oldingi qadam HTML fayllarini o'qiy olishi uchun),
 * har qadam natijasi alohida output/<run_id>/ da.
 */
export function prepareChainDir(chainId: string, brand: BrandExport, skills: string[]): string {
  const dir = ensureDir(path.join(RUNS_DIR, chainId));
  if (!fs.existsSync(path.join(dir, "CLAUDE.md"))) {
    fs.copyFileSync(path.join(PACK_DIR, "CLAUDE.md"), path.join(dir, "CLAUDE.md"));
    fs.cpSync(path.join(PACK_DIR, ".claude", "agents"), path.join(dir, ".claude", "agents"), { recursive: true });
    fs.cpSync(path.join(PACK_DIR, "schemas"), path.join(dir, "schemas"), { recursive: true });
  }
  copyAgentOverrides(dir); // v2.7-port P6
  for (const s of skills) {
    const from = path.join(PACK_DIR, ".claude", "skills", s);
    const to = path.join(dir, ".claude", "skills", s);
    if (fs.existsSync(from) && !fs.existsSync(to)) fs.cpSync(from, to, { recursive: true });
  }
  writeBrand(dir, brand);
  return dir;
}

function writeBrand(dir: string, b: BrandExport) {
  const bd = ensureDir(path.join(dir, "brands", b.slug));
  fs.writeFileSync(path.join(bd, "brand.md"), b.brandMd);
  fs.writeFileSync(path.join(bd, "instruction.md"), b.instructionMd);
  fs.writeFileSync(path.join(bd, "knowledge.md"), b.knowledgeMd);
  fs.writeFileSync(path.join(bd, "brand-kit.json"), b.kitJson);
  fs.writeFileSync(path.join(bd, "audience-activity.json"), b.audienceJson);
  fs.writeFileSync(path.join(bd, "history.md"), b.historyMd);
  if (b.logoPath && fs.existsSync(path.join(MEDIA_DIR, b.logoPath))) {
    fs.copyFileSync(path.join(MEDIA_DIR, b.logoPath), path.join(bd, `logo${path.extname(b.logoPath)}`));
  }
  const fd = ensureDir(path.join(bd, "files"));
  for (const f of b.sourceFiles ?? []) {
    if (!f.extractedText) continue;
    const ext = path.extname(f.filename).toLowerCase();
    const name = ext === ".md" || ext === ".txt" ? f.filename : `${f.filename}.txt`;
    fs.writeFileSync(path.join(fd, name), f.extractedText);
  }
  const pd = ensureDir(path.join(bd, "products", "images"));
  const copy = (rel: string | null | undefined, name: string) => {
    if (!rel) return null;
    const src = path.join(MEDIA_DIR, rel);
    if (!fs.existsSync(src)) return null;
    fs.copyFileSync(src, path.join(pd, name));
    return `products/images/${name}`;
  };
  // agentlar faqat tayyor (ready) kartalardan foydalanadi; rasm yo'llari run papkasiga nisbatan brands/<slug>/ dan
  const products = b.products
    .filter((p) => !p.status || p.status === "ready" || p.status === "needs_info")
    .map((p) => ({
      ...JSON.parse(p.dataJson || "{}"),
      id: p.code,
      name: p.name,
      category: p.category,
      description: p.description,
      image: copy(p.imagePath, `${p.code}.png`),
      image_1x1: copy(p.img1x1, `${p.code}-1x1.png`),
      image_4x5: copy(p.img4x5, `${p.code}-4x5.png`),
      image_base: `brands/${b.slug}/`,
    }));
  fs.writeFileSync(
    path.join(bd, "products", "products.json"),
    JSON.stringify({ sites: JSON.parse(b.productSites || "[]"), products }, null, 2),
  );
}

/** v2.7-port P6: trener taklif qilib, Sevara tasdiqlagan agent prompt tahrirlari — DATA_DIR/agent-overrides/<agent>.md.
 *  Loyiha fayli (agents-pack) o'zgarmaydi; har ishda avval asl fayl, keyin tahrir qo'yiladi (qaytarilsa — asl holat). */
export const AGENT_OVERRIDES = path.join(DATA_DIR, "agent-overrides");
function copyAgentOverrides(dir: string) {
  const ad = path.join(dir, ".claude", "agents");
  for (const f of fs.readdirSync(path.join(PACK_DIR, ".claude", "agents"))) fs.copyFileSync(path.join(PACK_DIR, ".claude", "agents", f), path.join(ad, f));
  if (!fs.existsSync(AGENT_OVERRIDES)) return;
  for (const f of fs.readdirSync(AGENT_OVERRIDES)) if (f.endsWith(".md")) fs.copyFileSync(path.join(AGENT_OVERRIDES, f), path.join(ad, f));
}
