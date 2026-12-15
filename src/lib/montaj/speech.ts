/** v2.7-port P3: Whisper mustahkamligi va ekspert dubl kesish (sof funksiyalar, unit sinov bilan).
 *  - ekranda tinish belgisi yo'q (displayWord)
 *  - gallyutsinatsiya filtri: 3+ marta ketma-ket takrorlangan ibora, nol uzunlikdagi so'zlar
 *  - nutq qo'riqchisi: <35% audio tanilgan yoki <0.6 so'z/s → pauzalar bo'yicha kesish, so'zma-so'z subtitr o'chadi
 *  - dubl kesish: vergul / 0.3 s pauza / 8 so'z bo'yicha bo'laklar, takror olingan (xato) dubllar tashlanadi */
export type Word = { w: string; s: number; e: number };
export type Seg = { start: number; end: number; text?: string };

/** Ekrandagi so'z: tinish belgilarisiz (apostrof ‘ ’ ʻ ', so'z ichidagi chiziqcha, %, $, + qoladi) */
export function displayWord(w: string): string {
  return w
    .replace(/[.,!?;:…"«»“”„()[\]]/g, "")
    .replace(/^[-–—]+|[-–—]+$/g, "")
    .trim();
}
export function displayText(t: string): string {
  return t.split(/\s+/).map(displayWord).filter(Boolean).join(" ");
}

const key = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Gallyutsinatsiya filtri: nol uzunlik (≤10 ms) so'zlar va 1–6 so'zli iboraning 3+ marta ketma-ket takrori (birinchisi qoladi) */
export function filterHallucinations(words: Word[]): { words: Word[]; dropped: number } {
  let ws = words.filter((w) => w.e - w.s > 0.01 && key(w.w));
  const before = words.length;
  for (let n = 1; n <= 6; n++) {
    const out: Word[] = [];
    let i = 0;
    while (i < ws.length) {
      const ph = ws.slice(i, i + n).map((w) => key(w.w)).join(" ");
      let reps = 1;
      while (i + (reps + 1) * n <= ws.length && ws.slice(i + reps * n, i + (reps + 1) * n).map((w) => key(w.w)).join(" ") === ph) reps++;
      if (reps >= 3 && ws.slice(i, i + n).length === n) {
        out.push(...ws.slice(i, i + n));
        i += reps * n;
      } else {
        out.push(ws[i]);
        i++;
      }
    }
    ws = out;
  }
  return { words: ws, dropped: before - ws.length };
}

export type Guard = { ok: boolean; coverage: number; wps: number; note: string | null };
/** Nutq qo'riqchisi: tanilgan nutq vaqti / davomiylik va so'z/s */
export function speechGuard(words: Word[], duration: number, hasAudio = true): Guard {
  if (!hasAudio || duration <= 0) return { ok: false, coverage: 0, wps: 0, note: "Videoda ovoz yo'q — so'zma-so'z subtitr qo'yilmadi." };
  // so'z oraliqlari birlashmasi (0.3 s gacha bo'shliq — bitta nutq)
  const iv = words.map((w) => [w.s, w.e] as [number, number]).sort((a, b) => a[0] - b[0]);
  let covered = 0, cur: [number, number] | null = null;
  for (const [a, b] of iv) {
    if (cur && a <= cur[1] + 0.3) cur[1] = Math.max(cur[1], b);
    else { if (cur) covered += cur[1] - cur[0]; cur = [a, b]; }
  }
  if (cur) covered += cur[1] - cur[0];
  const coverage = +(Math.min(1, covered / duration)).toFixed(3);
  const wps = +(words.length / duration).toFixed(2);
  const ok = coverage >= 0.35 && wps >= 0.6;
  return { ok, coverage, wps, note: ok ? null : `Nutq yaxshi tanilmadi (${Math.round(coverage * 100)}% audio, ${wps} so'z/s) — video pauzalar bo'yicha kesildi, so'zma-so'z subtitr o'chirildi.` };
}

/** Jimlik oraliqlari → saqlanadigan bo'laklar (har tomondan pad s qo'shiladi) */
export function pauseSegments(silences: [number, number][], duration: number, minSilence = 0.45, pad = 0.12): Seg[] {
  const cut = silences.filter(([a, b]) => b - a >= minSilence).sort((x, y) => x[0] - y[0]);
  const out: Seg[] = [];
  let t = 0;
  for (const [a, b] of cut) {
    const e = Math.min(duration, a + pad);
    if (e - t >= 0.3) out.push({ start: +t.toFixed(2), end: +e.toFixed(2) });
    t = Math.max(t, b - pad);
  }
  if (duration - t >= 0.3) out.push({ start: +t.toFixed(2), end: +duration.toFixed(2) });
  return out.length ? out : [{ start: 0, end: +duration.toFixed(2) }];
}

/** ffmpeg silencedetect chiqishi → [start,end] */
export function parseSilences(stderr: string, duration: number): [number, number][] {
  const out: [number, number][] = [];
  let st: number | null = null;
  for (const l of stderr.split(/\r?\n/)) {
    const a = l.match(/silence_start:\s*(-?[\d.]+)/);
    if (a) st = Math.max(0, Number(a[1]));
    const b = l.match(/silence_end:\s*([\d.]+)/);
    if (b && st !== null) { out.push([st, Number(b[1])]); st = null; }
  }
  if (st !== null) out.push([st, duration]);
  return out;
}

// ---------- dubl kesish ----------
export type Chunk = { start: number; end: number; words: Word[]; text: string };
/** Kichik bo'laklar: vergul/nuqta, 0.3 s pauza yoki 8 so'z */
export function chunkWords(words: Word[], maxWords = 8, gap = 0.3): Chunk[] {
  const out: Chunk[] = [];
  let cur: Word[] = [];
  const flush = () => { if (cur.length) out.push({ start: cur[0].s, end: cur[cur.length - 1].e, words: cur, text: cur.map((w) => w.w).join(" ") }); cur = []; };
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1];
    if (cur.length >= maxWords || /[,.!?;:…]$/.test(w.w) || (next && next.s - w.e >= gap)) flush();
  });
  flush();
  return out;
}
const toks = (c: Chunk) => c.words.map((w) => key(w.w)).filter(Boolean);
/** Ikki bo'lak o'xshashligi: umumiy so'zlar / qisqasining uzunligi (boshlanishi bir xil bo'lsa ham dubl) */
export function similarity(a: Chunk, b: Chunk): number {
  const x = toks(a), y = toks(b);
  if (!x.length || !y.length) return 0;
  const sy = new Set(y);
  const common = x.filter((t) => sy.has(t)).length;
  const prefix = x.slice(0, 3).join(" ") === y.slice(0, 3).join(" ") && Math.min(x.length, y.length) >= 3 ? 1 : 0;
  return Math.max(prefix ? 0.8 : 0, common / Math.min(x.length, y.length));
}
/** Takror olingan dubllar: bo'lak keyingi 3 bo'lakdan biriga ≥0.7 o'xshasa — oldingisi (xato dubl) tashlanadi, oxirgisi qoladi */
export function duplicateTakes(chunks: Chunk[], window = 3, thr = 0.7): Chunk[] {
  const drop: Chunk[] = [];
  chunks.forEach((c, i) => {
    if (toks(c).length < 3) return;
    for (let j = i + 1; j <= Math.min(chunks.length - 1, i + window); j++) {
      if (toks(chunks[j]).length >= 3 && similarity(c, chunks[j]) >= thr) { drop.push(c); return; }
    }
  });
  return drop;
}
/** Bo'laklardan oraliqlarni ayirish */
export function subtractIntervals(segs: Seg[], drops: { start: number; end: number }[]): Seg[] {
  let out = segs.map((s) => ({ ...s }));
  for (const d of drops) {
    const nx: Seg[] = [];
    for (const s of out) {
      if (d.end <= s.start || d.start >= s.end) { nx.push(s); continue; }
      if (d.start - s.start >= 0.15) nx.push({ ...s, end: d.start });
      if (s.end - d.end >= 0.15) nx.push({ ...s, start: d.end });
    }
    out = nx;
  }
  return out;
}
