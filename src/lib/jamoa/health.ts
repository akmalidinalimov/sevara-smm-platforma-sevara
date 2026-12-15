import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

/** v2.7-port P6 (manba d54146f /health): ishlayotgan kod versiyasi — git sha bo'lsa, aks holda package.json versiyasi */
let REV: { rev: string; source: "git" | "package"; at: string } | null = null;
export function codeRevision() {
  if (REV) return REV;
  const root = process.cwd();
  try {
    const sha = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: root, stdio: ["ignore", "pipe", "ignore"], timeout: 3000 }).toString().trim();
    if (/^[0-9a-f]{6,40}$/.test(sha)) REV = { rev: sha, source: "git", at: new Date().toISOString() };
  } catch { /* git yo'q — package versiyasi */ }
  if (!REV) {
    let v = "?";
    try { v = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version ?? "?"; } catch { /* */ }
    REV = { rev: `v${v}`, source: "package", at: new Date().toISOString() };
  }
  return REV;
}
