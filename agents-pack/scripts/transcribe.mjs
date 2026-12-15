#!/usr/bin/env node
// Lokal transkript (SPEC D58): ffmpeg → 16 kHz mono → Whisper (transformers.js, ONNX, internet faqat birinchi model yuklashda).
// Foydalanish: node transcribe.mjs <video> --out <json> [--lang uzbek]
// Natija: { engine, model, language, duration, segments:[{start,end,text}], words:[{w,s,e}] }
// Sinov: TRANSCRIBE_STUB=1 — <video>.transcript.json bo'lsa o'shani, bo'lmasa soxta matn.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const input = args[0];
const out = args[args.indexOf("--out") + 1];
const lang = args.includes("--lang") ? args[args.indexOf("--lang") + 1] : process.env.WHISPER_LANG || "uzbek";
const FF = process.env.FFMPEG_BIN || "ffmpeg";
if (!input || !out) { console.error("usage: transcribe.mjs <video> --out <json>"); process.exit(2); }

function pcm(file) {
  return new Promise((resolve, reject) => {
    const ch = spawn(FF, ["-v", "error", "-i", file, "-vn", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], { windowsHide: true });
    const bufs = []; let err = "";
    ch.stdout.on("data", (d) => bufs.push(d));
    ch.stderr.on("data", (d) => (err += d));
    ch.on("error", reject);
    ch.on("close", (c) => {
      if (c !== 0) return reject(new Error("ffmpeg audio: " + err.slice(0, 300)));
      const b = Buffer.concat(bufs);
      resolve(new Float32Array(b.buffer, b.byteOffset, Math.floor(b.length / 4)));
    });
  });
}

/** Segment matnini so'zlarga bo'lib vaqtni harf uzunligiga mutanosib taqsimlaydi */
export function splitWords(segments) {
  const words = [];
  for (const s of segments) {
    const ws = s.text.trim().split(/\s+/).filter(Boolean);
    const total = ws.reduce((a, w) => a + w.length + 1, 0) || 1;
    let t = s.start;
    for (const w of ws) {
      const d = ((s.end - s.start) * (w.length + 1)) / total;
      words.push({ w, s: +t.toFixed(2), e: +(t + d).toFixed(2) });
      t += d;
    }
  }
  return words;
}

const say = (p, msg) => console.log(`PROGRESS ${p} ${msg ?? ""}`);

async function main() {
  const audio = await pcm(input);
  const duration = audio.length / 16000;
  say(10, "audio tayyor");
  let res;
  if (process.env.TRANSCRIBE_STUB) {
    const side = input + ".transcript.json";
    const segments = fs.existsSync(side)
      ? JSON.parse(fs.readFileSync(side, "utf8")).segments
      : [{ start: 0.2, end: Math.min(duration, 3), text: "Salom, bugun sizga muhim sir aytaman" }, { start: Math.min(duration, 3.4), end: Math.min(duration, 7), text: "eee xullas bu usul sotuvni ikki barobar oshiradi" }];
    res = { engine: "stub", model: "stub", language: lang, duration, segments };
  } else {
    if (audio.length < 1600) throw new Error("Videoda ovoz yo'q yoki juda qisqa");
    const model = process.env.WHISPER_MODEL || "Xenova/whisper-small";
    const { pipeline, env } = await import("@huggingface/transformers");
    if (process.env.WHISPER_CACHE) env.cacheDir = process.env.WHISPER_CACHE;
    say(15, "model yuklanmoqda (birinchi marta ~250 MB)");
    const asr = await pipeline("automatic-speech-recognition", model, { dtype: process.env.WHISPER_DTYPE || "q8" });
    say(35, "nutq tanilmoqda");
    const r = await asr(audio, { language: lang, task: "transcribe", return_timestamps: true, chunk_length_s: 30, stride_length_s: 5 });
    const chunks = r.chunks ?? [{ timestamp: [0, duration], text: r.text }];
    const segments = chunks
      .map((c) => ({ start: +(c.timestamp[0] ?? 0).toFixed(2), end: +(c.timestamp[1] ?? Math.min(duration, (c.timestamp[0] ?? 0) + 5)).toFixed(2), text: String(c.text).trim() }))
      .filter((s) => s.text);
    res = { engine: "whisper", model, language: lang, duration, segments };
  }
  res.duration = +duration.toFixed(2);
  res.words = splitWords(res.segments);
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(res, null, 1));
  say(100, "tayyor");
}
main().catch((e) => { console.error(e?.message ?? String(e)); process.exit(1); });
