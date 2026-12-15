import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export type RunInput = {
  cwd: string;
  agent: string;
  model: string;
  schemaPath: string;
  envelope: unknown;
  canWrite: boolean;
  /** faqat product-curator: brendning rasmiy saytlari (D43 istisnosi) */
  webDomains?: string[];
  timeoutSec: number;
  logFile: string;
  onProgress?: (p: { progress: number; stage: string }) => void;
};

export type RunResult = {
  ok: boolean;
  output: unknown;
  sessionId?: string;
  costUsd?: number;
  durationMs?: number;
  error?: string;
  limit?: boolean;
};

// Bosqich nomlari egaga tushunarli bo'lsin
function stageOf(tool: string, input: Record<string, unknown>): string {
  const f = typeof input?.file_path === "string" ? path.basename(input.file_path as string) : "";
  if (tool === "Write") return f ? `${f} yozilmoqda` : "fayl yozilmoqda";
  if (tool === "Read") return f ? `${f} o'qilmoqda` : "brend fayllari o'qilmoqda";
  if (tool === "Skill") return `skill: ${String(input?.skill ?? input?.name ?? "")}`;
  if (tool === "Glob" || tool === "Grep") return "brend fayllari qidirilmoqda";
  if (tool === "WebSearch") return "rasmiy saytdan qidirilmoqda";
  if (tool === "WebFetch") return `sahifa o'qilmoqda: ${String(input?.url ?? "").replace(/^https?:\/\//, "").slice(0, 60)}`;
  if (tool === "StructuredOutput") return "natija yig'ilmoqda";
  return tool;
}

/** Claude Code headless (SPEC D5, D43): bitta agent, qat'iy JSON sxema, tarmoq/Bash/MCP yo'q. */
export function runClaude(inp: RunInput): Promise<RunResult> {
  const bin = process.env.CLAUDE_BIN || "claude";
  const web = (inp.webDomains ?? []).filter((d) => /^[a-z0-9.-]+$/i.test(d));
  const tools = (inp.canWrite ? "Read,Grep,Glob,Skill,Write" : "Read,Grep,Glob,Skill") + (web.length ? ",WebFetch,WebSearch" : "");
  const allowed = (inp.canWrite ? "Read,Grep,Glob,Skill,Edit(./output/**)" : "Read,Grep,Glob,Skill") + (web.length ? "," + web.flatMap((d) => [`WebFetch(domain:${d})`, `WebFetch(domain:www.${d.replace(/^www\./, "")})`]).join(",") + ",WebSearch" : "");
  const schema = fs.readFileSync(inp.schemaPath, "utf8");
  const args = [
    "-p",
    "--agent", inp.agent,
    "--model", inp.model,
    "--output-format", "stream-json",
    "--verbose",
    "--json-schema", JSON.stringify(JSON.parse(schema)),
    "--tools", tools,
    "--disallowedTools", web.length ? "Bash,PowerShell" : "Bash,PowerShell,WebFetch,WebSearch",
    // D43: yozish faqat output/ ichiga; boshqa hamma narsa so'ralmasdan rad etiladi
    "--allowedTools", allowed,
    "--permission-mode", "dontAsk",
    "--strict-mcp-config",
    "--setting-sources", "project",
  ];
  const env = { ...process.env };
  if (!env.ANTHROPIC_API_KEY) delete env.ANTHROPIC_API_KEY; // bo'sh bo'lsa — kompyuterdagi Claude login
  const log = fs.createWriteStream(inp.logFile, { flags: "a" });

  return new Promise((resolve) => {
    // Windows: .mjs/.js (sinov stub'i) to'g'ridan-to'g'ri spawn bo'lmaydi — node orqali ishga tushiriladi
    const isScript = /\.(mjs|cjs|js)$/i.test(bin);
    const child = isScript
      ? spawn(process.execPath, [bin, ...args], { cwd: inp.cwd, env, windowsHide: true })
      : spawn(bin, args, { cwd: inp.cwd, env, windowsHide: true });
    let buf = "";
    let toolCount = 0;
    let final: Record<string, unknown> | null = null;
    let sessionId: string | undefined;
    let stderr = "";
    const timer = setTimeout(() => child.kill(), inp.timeoutSec * 1000);

    child.stdout.on("data", (d: Buffer) => {
      log.write(d);
      buf += d.toString("utf8");
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line) continue;
        let ev: Record<string, unknown>;
        try { ev = JSON.parse(line); } catch { continue; }
        if (ev.type === "system" && ev.session_id) sessionId = ev.session_id as string;
        if (ev.type === "assistant") {
          const content = ((ev.message as { content?: unknown[] })?.content ?? []) as {
            type: string; name?: string; input?: Record<string, unknown>;
          }[];
          for (const c of content) {
            if (c.type === "tool_use" && c.name) {
              toolCount++;
              // taxminiy foiz: har tool qadam ~ 6%, 92% dan oshmaydi
              const progress = Math.min(92, 8 + toolCount * 6);
              inp.onProgress?.({ progress, stage: stageOf(c.name, c.input ?? {}) });
            }
          }
        }
        if (ev.type === "result") final = ev;
      }
    });
    child.stderr.on("data", (d: Buffer) => { stderr += d.toString("utf8"); log.write(d); });
    child.on("error", (e) => {
      clearTimeout(timer);
      log.end();
      resolve({ ok: false, output: null, error: `claude ishga tushmadi: ${e.message}` });
    });
    child.stdin.write(JSON.stringify(inp.envelope));
    child.stdin.end();

    child.on("close", (code) => {
      clearTimeout(timer);
      log.end();
      if (!final) {
        const msg = stderr.trim() || `claude yakunlanmadi (kod ${code})`;
        return resolve({ ok: false, output: null, sessionId, error: msg.slice(0, 800), limit: /limit/i.test(msg) });
      }
      const f = final as Record<string, unknown>;
      const base = {
        sessionId: (f.session_id as string) ?? sessionId,
        costUsd: f.total_cost_usd as number | undefined,
        durationMs: f.duration_ms as number | undefined,
      };
      if (f.is_error || f.subtype !== "success") {
        const msg = String(f.result ?? f.subtype ?? "xato");
        return resolve({ ok: false, output: null, ...base, error: msg.slice(0, 800), limit: /usage limit|rate limit|limit reached/i.test(msg) });
      }
      let out = f.structured_output ?? f.result;
      if (typeof out === "string") {
        try { out = JSON.parse(out); } catch { /* matn qoladi */ }
      }
      if (!out || typeof out !== "object") {
        return resolve({ ok: false, output: null, ...base, error: "Agent sxemaga mos JSON qaytarmadi" });
      }
      resolve({ ok: true, output: out, ...base });
    });
  });
}
