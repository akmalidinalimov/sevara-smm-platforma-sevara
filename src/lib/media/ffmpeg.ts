import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { PACK_DIR, ensureDir } from "@/lib/agent/paths";

export function ffmpegBin(): string {
  if (process.env.FFMPEG_BIN) return process.env.FFMPEG_BIN;
  // bundler ichida require("ffmpeg-static") virtual yo'l qaytaradi — haqiqiy yo'lni o'zimiz topamiz
  const exe = path.join(/*turbopackIgnore: true*/ process.cwd(), "node_modules", "ffmpeg-static", process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg");
  if (fs.existsSync(exe)) return exe;
  return "ffmpeg";
}

/** ffmpeg'ni ishga tushiradi; stderr matni qaytadi. onLine — har stderr qatori (progress uchun). */
export function ff(args: string[], opts: { cwd?: string; onLine?: (l: string) => void; timeoutMs?: number } = {}): Promise<string> {
  return new Promise((resolve, reject) => {
    const ch = spawn(ffmpegBin(), ["-hide_banner", ...args], { cwd: opts.cwd, windowsHide: true });
    let err = "";
    let buf = "";
    const t = opts.timeoutMs ? setTimeout(() => ch.kill("SIGKILL"), opts.timeoutMs) : null;
    ch.stderr.on("data", (d: Buffer) => {
      const s = d.toString();
      err += s;
      if (err.length > 2_000_000) err = err.slice(-1_000_000);
      if (opts.onLine) {
        buf += s;
        const parts = buf.split(/\r|\n/);
        buf = parts.pop() ?? "";
        for (const p of parts) opts.onLine(p);
      }
    });
    ch.stdout.on("data", () => {});
    ch.on("error", reject);
    ch.on("close", (code) => {
      if (t) clearTimeout(t);
      if (code === 0) resolve(err);
      else reject(new Error(`ffmpeg: ${err.trim().split("\n").slice(-4).join(" ").slice(0, 500)}`));
    });
  });
}

export type Probe = { duration: number; width: number; height: number; fps: number; hasAudio: boolean };

/** ffprobe ffmpeg-static'da yo'q — `ffmpeg -i` chiqishidan o'qiymiz */
export async function probe(file: string): Promise<Probe> {
  // `ffmpeg -i` chiqish faylisiz xato kodi bilan tugaydi — stderr matnini olamiz
  const out = await new Promise<string>((res) => {
    const ch = spawn(ffmpegBin(), ["-hide_banner", "-i", file], { windowsHide: true });
    let e = "";
    ch.stderr.on("data", (d: Buffer) => (e += d.toString()));
    ch.on("close", () => res(e));
    ch.on("error", () => res(e));
  });
  const dm = out.match(/Duration:\s*(\d+):(\d+):([\d.]+)/);
  if (!dm) throw new Error("Video o'qilmadi (fayl buzilgan yoki video emas)");
  const duration = Number(dm[1]) * 3600 + Number(dm[2]) * 60 + Number(dm[3]);
  const vm = out.match(/Stream #[^\n]*Video:[^\n]*?(\d{2,5})x(\d{2,5})/);
  const rot = /rotate\s*:\s*(-?90|270)/.test(out) || /rotation of -?90/.test(out);
  const fm = out.match(/Stream #[^\n]*Video:[^\n]*?([\d.]+) fps/);
  let width = vm ? Number(vm[1]) : 0;
  let height = vm ? Number(vm[2]) : 0;
  if (rot) [width, height] = [height, width];
  if (!width) throw new Error("Faylda video oqimi yo'q");
  return { duration, width, height, fps: fm ? Number(fm[1]) : 30, hasAudio: /Stream #[^\n]*Audio:/.test(out) };
}

/** Sahna kesimlari (soniyalar) */
export async function sceneCuts(file: string, threshold = 0.32): Promise<number[]> {
  const out = await ff(["-i", file, "-an", "-vf", `scale=240:-2,select='gt(scene,${threshold})',showinfo`, "-f", "null", "-"]);
  return [...out.matchAll(/pts_time:([\d.]+)/g)].map((m) => +Number(m[1]).toFixed(2));
}

/** n ta teng oraliqli kadr (JPG, kenglik w) */
export async function extractFrames(file: string, duration: number, dir: string, n = 12, w = 540): Promise<string[]> {
  ensureDir(dir);
  const res: string[] = [];
  for (let i = 0; i < n; i++) {
    const t = Math.max(0, Math.min(duration - 0.05, (duration * (i + 0.5)) / n));
    const out = path.join(dir, `f${String(i + 1).padStart(2, "0")}.jpg`);
    await ff(["-y", "-v", "error", "-ss", t.toFixed(2), "-i", file, "-frames:v", "1", "-vf", `scale=${w}:-2`, "-q:v", "4", out]);
    if (fs.existsSync(out)) res.push(out);
  }
  return res;
}

export type Transcript = { engine: string; model: string; language: string; duration: number; segments: { start: number; end: number; text: string }[]; words: { w: string; s: number; e: number }[] };

/** Lokal Whisper (D58) — alohida jarayonda (ONNX Next bundle'ga kirmaydi) */
export function transcribe(file: string, outJson: string, onProgress?: (p: number, msg: string) => void): Promise<Transcript> {
  const script = path.join(PACK_DIR, "scripts", "transcribe.mjs");
  return new Promise((resolve, reject) => {
    const ch = spawn(process.execPath, [script, file, "--out", outJson], {
      cwd: process.cwd(),
      env: { ...process.env, FFMPEG_BIN: ffmpegBin() },
      windowsHide: true,
    });
    let err = "";
    ch.stdout.on("data", (d: Buffer) => {
      for (const l of d.toString().split("\n")) {
        const m = l.match(/^PROGRESS (\d+) ?(.*)$/);
        if (m && onProgress) onProgress(Number(m[1]), m[2]);
      }
    });
    ch.stderr.on("data", (d: Buffer) => (err += d.toString()));
    ch.on("error", reject);
    ch.on("close", (code) => {
      if (code !== 0) return reject(new Error(`Transkript xatosi: ${err.trim().split("\n").slice(-3).join(" ").slice(0, 400)}`));
      resolve(JSON.parse(fs.readFileSync(outJson, "utf8")));
    });
  });
}

/** D57: havoladan yuklash — faqat kompyuterda yt-dlp bo'lsa */
export function downloadLink(url: string, outBase: string): Promise<string | null> {
  const bin = process.env.YTDLP_BIN || "yt-dlp";
  return new Promise((resolve) => {
    const ch = spawn(bin, ["-f", "mp4/best", "--no-playlist", "--max-filesize", "300M", "-o", outBase + ".%(ext)s", url], { windowsHide: true });
    ch.on("error", () => resolve(null));
    ch.on("close", (code) => {
      if (code !== 0) return resolve(null);
      const dir = path.dirname(outBase);
      const f = fs.readdirSync(dir).find((x) => x.startsWith(path.basename(outBase) + "."));
      resolve(f ? path.join(dir, f) : null);
    });
  });
}
