/** v2.7-port P3: ffmpeg yordamchilari — kadr piksellari (yuz/odam chizig'i), pauzalar, kontakt varag'i.
 *  ML modeli yo'q (Windows, Python'siz): odamni teri rangi evristikasi bilan topamiz (src/lib/montaj/reframe.ts). */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { ensureDir } from "@/lib/agent/paths";
import { ff, ffmpegBin } from "@/lib/media/ffmpeg";
import { DEFAULT_FACE } from "./fx";
import { faceBandOf, fillMissing, skinStats, smoothTrack, type Sample } from "./reframe";
import { parseSilences } from "./speech";

/** t soniyadagi kadr → w×h RGB baytlari */
export function frameRgb(file: string, t: number, w: number, h: number): Promise<Uint8Array | null> {
  return new Promise((resolve) => {
    const ch = spawn(ffmpegBin(), ["-hide_banner", "-v", "error", ...(t > 0 ? ["-ss", t.toFixed(2)] : []), "-i", file, "-frames:v", "1", "-vf", `scale=${w}:${h}`, "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1"], { windowsHide: true });
    const bufs: Buffer[] = [];
    ch.stdout.on("data", (d: Buffer) => bufs.push(d));
    ch.stderr.on("data", () => {});
    ch.on("error", () => resolve(null));
    ch.on("close", () => {
      const b = Buffer.concat(bufs);
      resolve(b.length >= w * h * 3 ? new Uint8Array(b.buffer, b.byteOffset, w * h * 3) : null);
    });
  });
}

/** n ta kadrda odam (teri) statistikasi. Kenglik 64 px — tez. */
export async function personSamples(file: string, duration: number, srcW: number, srcH: number, n = 8): Promise<{ t: number; s: Sample }[]> {
  const w = 64, h = Math.max(16, Math.round((64 * srcH) / Math.max(1, srcW)));
  const out: { t: number; s: Sample }[] = [];
  for (let i = 0; i < n; i++) {
    const t = Math.max(0, Math.min(duration - 0.05, (duration * (i + 0.5)) / n));
    const rgb = await frameRgb(file, t, w, h);
    if (rgb) out.push({ t, s: skinStats(rgb, w, h) });
  }
  return out;
}

/** Yuz chizig'i (kadr balandligi ulushi). Topilmasa — standart (pastki uchdan bir xavfsiz zona). */
export async function detectFaceBand(file: string, duration: number, srcW: number, srcH: number): Promise<{ band: [number, number]; detected: boolean }> {
  const ss = await personSamples(file, duration, srcW, srcH, 6).catch(() => []);
  const ok = ss.filter((x) => x.s.n >= 0.004);
  if (ok.length < 2) return { band: DEFAULT_FACE, detected: false };
  return { band: faceBandOf(ok.map((x) => x.s), DEFAULT_FACE), detected: true };
}

/** 9:16 reframe: odam markazi trek (0..1, har `step` soniyada) */
export async function trackPerson(file: string, duration: number, srcW: number, srcH: number, step = 0.5) {
  const n = Math.max(2, Math.min(48, Math.ceil(duration / step)));
  const ss = await personSamples(file, duration, srcW, srcH, n);
  const found = ss.filter((x) => x.s.n >= 0.004).length;
  const xs = fillMissing(ss.map((x) => x.s));
  return { track: smoothTrack(xs), step: duration / n, found, total: ss.length };
}

/** Pauzalar (silencedetect) */
export async function silences(file: string, duration: number, noiseDb = -32, minS = 0.35): Promise<[number, number][]> {
  const err = await ff(["-nostats", "-i", file, "-vn", "-af", `silencedetect=noise=${noiseDb}dB:d=${minS}`, "-f", "null", "-"]).catch((e: Error) => String(e.message));
  return parseSilences(err, duration);
}

/** Kontakt varag'i: har ~1 s kadr, 6 ustun */
export async function contactSheet(mp4: string, duration: number, out: string): Promise<string | null> {
  ensureDir(path.dirname(out));
  const n = Math.max(1, Math.min(36, Math.ceil(duration)));
  const cols = 6, rows = Math.ceil(n / cols);
  const fps = (n / Math.max(0.5, duration)).toFixed(3);
  await ff(["-y", "-v", "error", "-i", mp4, "-vf", `fps=${fps},scale=180:320,tile=${cols}x${rows}`, "-frames:v", "1", "-q:v", "4", out]).catch(() => null);
  return fs.existsSync(out) ? out : null;
}

/** Kichik poster (galereya, aktivlar) */
export async function thumb(file: string, out: string, t = 0.5, w = 360): Promise<string | null> {
  ensureDir(path.dirname(out));
  await ff(["-y", "-v", "error", "-ss", t.toFixed(2), "-i", file, "-frames:v", "1", "-vf", `scale=${w}:-2`, "-q:v", "4", out]).catch(() => null);
  return fs.existsSync(out) ? out : null;
}
