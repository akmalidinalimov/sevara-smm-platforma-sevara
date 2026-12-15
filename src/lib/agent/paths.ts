import path from "node:path";
import fs from "node:fs";

// Loyiha ildizi (next dev/start shu papkadan ishga tushadi)
export const ROOT = process.cwd();
export const PACK_DIR = path.join(/*turbopackIgnore: true*/ ROOT, "agents-pack");

// DATA_DIR — loyiha papkasidan TASHQARIDA (SPEC D43). Standart: ../ai-smm-data
export const DATA_DIR = path.resolve(/*turbopackIgnore: true*/ ROOT, process.env.DATA_DIR || "../ai-smm-data");
export const RUNS_DIR = path.join(DATA_DIR, "runs");
export const MEDIA_DIR = path.join(DATA_DIR, "media");

export function ensureDir(p: string) {
  fs.mkdirSync(p, { recursive: true });
  return p;
}

export type AgentConfig = {
  model: string;
  enabled: boolean;
  mode?: string;
};

export function readAgentsConfig(): {
  timeout_sec: number;
  max_parallel_runs: number;
  agents: Record<string, AgentConfig>;
} {
  return JSON.parse(fs.readFileSync(path.join(PACK_DIR, "config", "agents.json"), "utf8"));
}

export type SkillConfig = { name: string; agents: string[]; brands: string[]; default_on: boolean };

export function skillsFor(agent: string, brandSlug: string): string[] {
  const cfg = JSON.parse(fs.readFileSync(path.join(PACK_DIR, "config", "skills.json"), "utf8")) as {
    skills: SkillConfig[];
  };
  const list = cfg.skills
    .filter((s) => s.default_on && s.agents.includes(agent) && (s.brands.length === 0 || s.brands.includes(brandSlug)))
    .map((s) => s.name);
  // Kontent zavodi (v2.4): zavod standartlari Content Lab agentlariga ham — Zavod → Sozlama'da o'chiriladi
  const extra = zavodFlags().labSkills ? LAB_SKILLS[agent] : undefined;
  return extra && !list.includes(extra) ? [...list, extra] : list;
}

/** Zavod skill'lari → mavjud Content Lab agentlari (ega tasdig'i 2026-12-11, 12–13-band) */
export const LAB_SKILLS: Record<string, string> = { "reels-writer": "cf-ssenariy", "motion-designer": "cf-reel-standart", "carousel-designer": "cf-karusel" };
const FLAGS = () => path.join(DATA_DIR, "zavod-flags.json");
export function zavodFlags(): { labSkills: boolean } {
  try { return { labSkills: true, ...JSON.parse(fs.readFileSync(FLAGS(), "utf8")) }; } catch { return { labSkills: true }; }
}
export function setZavodFlags(v: { labSkills: boolean }) {
  ensureDir(DATA_DIR);
  fs.writeFileSync(FLAGS(), JSON.stringify({ ...zavodFlags(), ...v }));
}
