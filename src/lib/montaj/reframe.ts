/** v2.7-port P3: 9:16 reframe (gorizontal videoda odamni kuzatish) va yuz chizig'i.
 *  Model yo'q (Windows, faqat Node): har 0.5 s past o'lchamli kadr (RGB) → teri rangi piksellari markazi.
 *  Teri topilmasa — markaz (deterministik zaxira). Sof funksiyalar, unit sinov bilan. */

/** YCbCr teri chegarasi (klassik Chai & Ngan oralig'i) */
export function isSkin(r: number, g: number, b: number): boolean {
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  return cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173 && r > 60 && r > b;
}

export type Sample = { cx: number; cy: number; top: number; bottom: number; n: number };
/** Bitta kadr (RGB24, w×h) → teri markazi va vertikal chegarasi (ulushlarda). n — teri ulushi */
export function skinStats(rgb: Uint8Array, w: number, h: number): Sample {
  let n = 0, sx = 0, sy = 0;
  const rows = new Array<number>(h).fill(0);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3;
      if (isSkin(rgb[i], rgb[i + 1], rgb[i + 2])) { n++; sx += x; sy += y; rows[y]++; }
    }
  }
  if (n === 0) return { cx: 0.5, cy: 0.35, top: -1, bottom: -1, n: 0 };
  const minRow = Math.max(1, w * 0.04);
  const top = rows.findIndex((c) => c >= minRow);
  let bottom = -1;
  for (let y = h - 1; y >= 0; y--) if (rows[y] >= minRow) { bottom = y; break; }
  return { cx: sx / n / w, cy: sy / n / h, top: top < 0 ? -1 : top / h, bottom: bottom < 0 ? -1 : (bottom + 1) / h, n: n / (w * h) };
}

/** Markazlar ketma-ketligi → silliq kuzatuv (eksponensial + o'lik zona: kamera titramaydi) */
export function smoothTrack(xs: number[], alpha = 0.35, dead = 0.04): number[] {
  const out: number[] = [];
  let cur = xs.length ? xs[0] : 0.5;
  for (const x of xs) {
    if (Math.abs(x - cur) > dead) cur = cur + alpha * (x - cur);
    out.push(+cur.toFixed(4));
  }
  return out;
}

/** Odam topilmagan kadrlar — qo'shni topilganidan (yo'q bo'lsa markaz) */
export function fillMissing(samples: Sample[], minSkin = 0.004): number[] {
  const xs = samples.map((s) => (s.n >= minSkin ? s.cx : NaN));
  const firstOk = xs.find((x) => !Number.isNaN(x));
  let last = firstOk ?? 0.5;
  return xs.map((x) => (Number.isNaN(x) ? last : (last = x)));
}

/** Kuzatuv → ffmpeg crop x ifodasi (t vaqt, piksel). Bo'laklar orasida chiziqli o'tish; ≤ 48 nuqta */
export function cropXExpr(track: number[], step: number, srcW: number, cropW: number): string {
  const maxX = Math.max(0, srcW - cropW);
  const xAt = (c: number) => Math.round(Math.min(maxX, Math.max(0, c * srcW - cropW / 2)));
  if (track.length === 0) return String(Math.round(maxX / 2));
  const k = Math.max(1, Math.ceil(track.length / 48));
  const pts = track.filter((_, i) => i % k === 0).map((c, i) => ({ t: +(i * k * step).toFixed(2), x: xAt(c) }));
  if (pts.length === 1 || pts.every((p) => p.x === pts[0].x)) return String(pts[0].x);
  let e = String(pts[pts.length - 1].x);
  for (let i = pts.length - 2; i >= 0; i--) {
    const a = pts[i], b = pts[i + 1];
    const d = Math.max(0.01, b.t - a.t);
    e = `if(lt(t,${b.t}),${a.x}+(${b.x - a.x})*(t-${a.t})/${d.toFixed(2)},${e})`;
  }
  return e;
}

/** Yuz chizig'i (vertikal, ulushlarda): teri piksellarining yuqori qismi. Topilmasa — standart. */
export function faceBandOf(samples: Sample[], def: [number, number] = [0.14, 0.5]): [number, number] {
  const ok = samples.filter((s) => s.n >= 0.004 && s.top >= 0);
  if (ok.length < Math.max(1, samples.length * 0.3)) return def;
  const med = (a: number[]) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const top = med(ok.map((s) => s.top));
  // yuz ≈ teri chizig'ining yuqori 45% i (bo'yin va qo'llar pastroq) — 0.18..0.42 balandlik oralig'ida
  const span = Math.min(0.42, Math.max(0.18, (med(ok.map((s) => s.bottom)) - top) * 0.45));
  const a = Math.max(0.04, top - 0.03), b = Math.min(0.7, top + span);
  return [+a.toFixed(3), +b.toFixed(3)];
}
