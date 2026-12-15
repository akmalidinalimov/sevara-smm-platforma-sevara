// Motion-video render: output/<run_id>/video.html -> video.mp4 (1080x1920, 30 fps, H.264)
// Ishlatish: node scripts/render-video.mjs output/<run_id>/video.html [--music brands/x/library/track.mp3] [--out file.mp4]
// Ikki rejim: CSS animatsiya (standart) yoki canvas — window.render(f) toza funksiya (motion-studio skill).
// Talab: playwright (npx playwright install chromium) va ffmpeg (FFMPEG_BIN yoki ffmpeg-static paketi yoki PATH).
// Har kadrda progress chiqadi: "PROGRESS 42" — platforma shuni foiz sifatida ko'rsatadi (F34).
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const html = args.find((a) => !a.startsWith("--") && args[args.indexOf(a) - 1] !== "--music" && args[args.indexOf(a) - 1] !== "--out");
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
if (!html || !existsSync(html)) { console.error("video.html topilmadi: " + html); process.exit(2); }
const out = opt("--out") || join(dirname(html), "video.mp4");
const music = opt("--music");
const FPS = 30, W = 1080, H = 1920;

function ffmpegBin() {
  if (process.env.FFMPEG_BIN) return process.env.FFMPEG_BIN;
  try { return require("ffmpeg-static"); } catch { return "ffmpeg"; }
}

const { chromium } = await import("playwright");
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
// Tarmoq yopiq: faqat lokal fayllar (xavfsizlik, SPEC 16-bo'lim)
await page.route(/^(https?|wss?):/, (r) => r.abort());
await page.goto(pathToFileURL(resolve(html)).href, { waitUntil: "load" });
await page.evaluate(() => document.fonts && document.fonts.ready);
// Canvas rejimi (motion-studio skill): sahifa window.render(f) beradi va tayyor bo'lganda window.READY=true qo'yadi
const canvasMode = await page.evaluate(() => typeof window.render === "function");
if (canvasMode) await page.waitForFunction(() => window.READY === true, null, { timeout: 300000 });
const dur = await page.evaluate(() => Number(window.DURATION) || 0);
if (!(dur >= 5 && dur <= 90)) { console.error("window.DURATION noto'g'ri: " + dur); await browser.close(); process.exit(3); }
const total = Math.round(dur * FPS);

const ff = [
  "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-i", "-",
  ...(music ? ["-i", music, "-shortest", "-c:a", "aac", "-b:a", "160k", "-af", `afade=t=out:st=${Math.max(0, dur - 1.5)}:d=1.5`] : []),
  "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-r", String(FPS), "-movflags", "+faststart", out,
];
const proc = spawn(ffmpegBin(), ff, { stdio: ["pipe", "inherit", "inherit"] });
const done = new Promise((res, rej) => proc.on("close", (c) => (c === 0 ? res() : rej(new Error("ffmpeg kodi " + c)))));

let last = -1;
for (let f = 0; f < total; f++) {
  const ms = (f / FPS) * 1000;
  await page.evaluate(([t, f, cm]) => { if (cm) { window.render(f); return; } for (const a of document.getAnimations()) { a.pause(); a.currentTime = t; } }, [ms, f, canvasMode]);
  const buf = await page.screenshot({ type: "jpeg", quality: 92, clip: { x: 0, y: 0, width: W, height: H } });
  if (!proc.stdin.write(buf)) await new Promise((r) => proc.stdin.once("drain", r));
  const p = Math.floor(((f + 1) / total) * 100);
  if (p !== last) { console.log("PROGRESS " + p); last = p; }
}
proc.stdin.end();
await done;
await browser.close();
console.log("DONE " + out);
