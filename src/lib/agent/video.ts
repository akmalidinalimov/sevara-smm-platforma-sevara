import { spawn } from "node:child_process";
import path from "node:path";
import { PACK_DIR } from "./paths";
import { ffmpegBin } from "@/lib/media/ffmpeg";


/** Motion video (D29/F36): agents-pack/scripts/render-video.mjs — Playwright kadrlari → ffmpeg H.264 */
export function renderVideo(html: string, mp4: string, poster: string, onProgress: (p: number) => void): Promise<void> {
  const script = path.join(PACK_DIR, "scripts", "render-video.mjs");
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script, html, "--out", mp4], {
      cwd: process.cwd(),
      env: { ...process.env, FFMPEG_BIN: ffmpegBin() },
      windowsHide: true,
    });
    let err = "";
    let buf = "";
    child.stdout.on("data", (d: Buffer) => {
      buf += d.toString();
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        const m = line.match(/^PROGRESS (\d+)/);
        if (m) onProgress(Number(m[1]));
      }
    });
    child.stderr.on("data", (d: Buffer) => (err += d.toString()));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) return reject(new Error(`Video render xatosi: ${err.trim().slice(0, 400) || "kod " + code}`));
      // muqova kadri (1.5 s)
      const ff = spawn(ffmpegBin(), ["-y", "-loglevel", "error", "-ss", "1.5", "-i", mp4, "-frames:v", "1", "-q:v", "3", poster], { windowsHide: true });
      ff.on("close", () => resolve());
      ff.on("error", () => resolve());
    });
  });
}
