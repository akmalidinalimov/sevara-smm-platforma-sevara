import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { DATA_DIR, ensureDir } from "@/lib/agent/paths";

/**
 * F52 mahsulot rasmi — agents-pack/scripts/product-bg.py ning Node versiyasi (Python o'rnatilmagan, D-log):
 *  key — bir xil rangli fon (qizil/oq/kulrang): burchak rangi kalit → shaffof
 *  ai  — murakkab fon: U2-Net (rembg modeli) ONNX orqali
 * Natija: <id>.png (fonsiz), <id>-1x1.png, <id>-4x5.png (Brand Kit foni + aksent doira + soya)
 */

type Kit = { colors?: Record<string, string> };
type Raw = { data: Buffer; width: number; height: number };

const MODEL_URL = "https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net.onnx";
const MAX_SIDE = 1600;

async function loadRaw(src: string): Promise<Raw> {
  const { data, info } = await sharp(src).rotate().resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Fon bir xilmi? (to'rt burchak rangi bir-biriga yaqin) */
export function uniformBackground(im: Raw): number[] | null {
  const { data, width: W, height: H } = im;
  const at = (x: number, y: number) => { const i = (y * W + x) * 4; return [data[i], data[i + 1], data[i + 2]]; };
  const cs = [at(2, 2), at(W - 3, 2), at(2, H - 3), at(W - 3, H - 3)];
  const bg = [0, 1, 2].map((k) => cs.reduce((s, c) => s + c[k], 0) / 4);
  return Math.max(...cs.map((c) => dist(c, bg))) > 60 ? null : bg;
}

/** Faqat chetdan bog'langan fon piksellari (yorliqdagi oq matn teshik bo'lib qolmasin) */
function keyOut(im: Raw, bg: number[], tol = 45, soft = 45): Raw {
  const { width: W, height: H } = im;
  const out = Buffer.from(im.data);
  const seen = new Uint8Array(W * H);
  const q = new Int32Array(W * H);
  let head = 0, tail = 0;
  const d = (p: number) => dist([out[p * 4], out[p * 4 + 1], out[p * 4 + 2]], bg);
  const push = (p: number) => { if (!seen[p] && d(p) < tol + soft) { seen[p] = 1; q[tail++] = p; } };
  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
  while (head < tail) {
    const p = q[head++];
    const dd = d(p);
    out[p * 4 + 3] = dd < tol ? 0 : Math.round(((dd - tol) / soft) * 255);
    if (dd >= tol) continue; // yumshoq chegara — ichkariga yoyilmaydi
    const x = p % W, y = (p / W) | 0;
    if (x > 0) push(p - 1);
    if (x < W - 1) push(p + 1);
    if (y > 0) push(p - W);
    if (y < H - 1) push(p + W);
  }
  return { ...im, data: out };
}

async function modelPath(): Promise<string> {
  const p = path.join(ensureDir(path.join(DATA_DIR, "models")), "u2net.onnx");
  if (fs.existsSync(p) && fs.statSync(p).size > 100_000_000) return p;
  const r = await fetch(MODEL_URL);
  if (!r.ok) throw new Error(`Fon olib tashlash modeli yuklanmadi (${r.status})`);
  fs.writeFileSync(p + ".part", Buffer.from(await r.arrayBuffer()));
  fs.renameSync(p + ".part", p);
  return p;
}

const g = globalThis as unknown as { __u2net?: Promise<import("onnxruntime-node").InferenceSession> };

async function aiCut(im: Raw): Promise<Raw> {
  const ort = await import("onnxruntime-node");
  g.__u2net ??= modelPath().then((p) => ort.InferenceSession.create(p));
  const session = await g.__u2net;
  const S = 320;
  const small = await sharp(im.data, { raw: { width: im.width, height: im.height, channels: 4 } }).removeAlpha().resize(S, S, { fit: "fill" }).raw().toBuffer();
  let max = 1;
  for (const v of small) if (v > max) max = v;
  const mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225];
  const input = new Float32Array(3 * S * S);
  for (let i = 0; i < S * S; i++) for (let c = 0; c < 3; c++) input[c * S * S + i] = (small[i * 3 + c] / max - mean[c]) / std[c];
  const feeds = { [session.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, S, S]) };
  const res = await session.run(feeds);
  const pred = res[session.outputNames[0]].data as Float32Array;
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < S * S; i++) { lo = Math.min(lo, pred[i]); hi = Math.max(hi, pred[i]); }
  const mask = Buffer.alloc(S * S);
  for (let i = 0; i < S * S; i++) mask[i] = Math.round(((pred[i] - lo) / (hi - lo || 1)) * 255);
  const big = await sharp(mask, { raw: { width: S, height: S, channels: 1 } }).resize(im.width, im.height, { fit: "fill" }).extractChannel(0).raw().toBuffer();
  const out = Buffer.from(im.data);
  for (let i = 0; i < im.width * im.height; i++) out[i * 4 + 3] = big[i];
  return { ...im, data: out };
}

async function place(cutPng: Buffer, kit: Kit, W: number, H: number): Promise<Buffer> {
  const c = kit.colors ?? {};
  const bgc = c.bg || c.background || "#FFFFFF";
  const acc = c.accent || "#F9A825";
  const r = Math.round(Math.min(W, H) * 0.36), cx = Math.round(W / 2), cy = Math.round(H * 0.55);
  const trimmed = await sharp(cutPng).trim({ threshold: 1 }).png().toBuffer().catch(() => cutPng);
  const resized = await sharp(trimmed).resize(Math.round(W * 0.85), Math.round(H * 0.7), { fit: "inside" }).png().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = resized.info;
  const pad = 60;
  const alpha = await sharp(resized.data).ensureAlpha().extractChannel(3).raw().toBuffer();
  const sh = Buffer.alloc((w + 2 * pad) * (h + 2 * pad) * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) sh[((y + pad) * (w + 2 * pad) + x + pad) * 4 + 3] = Math.round(alpha[y * w + x] * 0.35);
  const shadow = await sharp(sh, { raw: { width: w + 2 * pad, height: h + 2 * pad, channels: 4 } }).blur(22).png().toBuffer();
  const x = Math.round((W - w) / 2), y = Math.max(0, Math.round(H * 0.88) - h);
  const circle = Buffer.from(`<svg width="${W}" height="${H}"><circle cx="${cx}" cy="${cy}" r="${r}" fill="${acc}"/></svg>`);
  return sharp({ create: { width: W, height: H, channels: 4, background: bgc } })
    .composite([
      { input: circle, left: 0, top: 0 },
      { input: shadow, left: Math.max(0, x + 12 - pad), top: Math.max(0, y + 24 - pad) },
      { input: resized.data, left: x, top: y },
    ])
    .flatten({ background: bgc })
    .png()
    .toBuffer();
}

/** Asl rasmdan fonsiz + Brand Kit versiyalarini yasaydi. mode: agent tavsiyasi; bir xil fon bo'lmasa avtomatik ai. */
export async function processProductImage(src: string, kitJson: string, outDir: string, id: string, mode: "key" | "ai" = "key") {
  ensureDir(outDir);
  const kit = JSON.parse(kitJson || "{}") as Kit;
  const im = await loadRaw(src);
  const bg = mode === "key" ? uniformBackground(im) : null;
  const used: "key" | "ai" = bg ? "key" : "ai";
  const cut = bg ? keyOut(im, bg) : await aiCut(im);
  const cutPng = await sharp(cut.data, { raw: { width: cut.width, height: cut.height, channels: 4 } }).png().toBuffer();
  const files = { cut: path.join(outDir, `${id}.png`), sq: path.join(outDir, `${id}-1x1.png`), p45: path.join(outDir, `${id}-4x5.png`) };
  fs.writeFileSync(files.cut, cutPng);
  fs.writeFileSync(files.sq, await place(cutPng, kit, 1080, 1080));
  fs.writeFileSync(files.p45, await place(cutPng, kit, 1080, 1350));
  return { ...files, mode: used };
}
