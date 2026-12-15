/** v2.7-port P7: taqdimot (.pptx — pptxgenjs, PDF va slayd rasmlari — Playwright) va muqovalar (HTML → PNG) */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { PACK_DIR } from "@/lib/agent/paths";
import { renderHtmlToPng, renderPdfSized } from "@/lib/agent/render";
import { FONT_BANK, bankFont } from "@/lib/montaj/fonts";
import { COVERS, H_IN, W_IN, fitSize, mix, runs, slidePrims, type CoverSpec, type DeckTheme, type Kit, type Prim, type Slide } from "./core";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
/** Bank shriftlari (agents-pack/fonts) — lokal HTML renderi uchun */
export function fontCss() {
  return FONT_BANK.map((f) => `@font-face{font-family:'${f.name}';src:url('${pathToFileURL(path.join(PACK_DIR, "fonts", f.file)).href}') format('truetype')}`).join("");
}
const fam = (name: string) => `'${bankFont(name)?.name ?? name}',system-ui,sans-serif`;
const rich = (text: string, acc?: string) =>
  runs(text).map((r) => {
    const t = esc(r.t).replace(/\n/g, "<br>");
    return r.acc && acc ? `<span style="color:${acc}">${t}</span>` : t;
  }).join("");

// ---------------- Taqdimot ----------------
const PX = 96; // 1 dyuym = 96 px (1280×720)
function primHtml(p: Prim) {
  const box = `left:${p.x * PX}px;top:${p.y * PX}px;width:${p.w * PX}px;height:${p.h * PX}px`;
  if (p.t === "rect") return `<div style="position:absolute;${box};background:${p.fill};border-radius:${(p.r ?? 0) * PX}px"></div>`;
  const al = p.valign === "middle" ? "center" : p.valign === "bottom" ? "flex-end" : "flex-start";
  return `<div style="position:absolute;${box};display:flex;flex-direction:column;justify-content:${al};text-align:${p.align ?? "left"};color:${p.color};font:${p.italic ? "italic " : ""}${p.bold ? 800 : 500} ${(p.size * 96) / 72}px/1.15 ${fam(p.font)};overflow:hidden;white-space:pre-wrap"><div>${rich(p.text, p.acc)}</div></div>`;
}
export function deckHtml(slides: Slide[], t: DeckTheme, only?: number) {
  const pages = slides.map((s, i) => (only !== undefined && i !== only ? "" : `<section class="sl" style="background:${t.bg}">${slidePrims(s, i, slides.length, t).map(primHtml).join("")}</section>`)).join("");
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${fontCss()}*{margin:0;padding:0;box-sizing:border-box}@page{size:${W_IN}in ${H_IN}in;margin:0}
  .sl{position:relative;width:${W_IN * PX}px;height:${H_IN * PX}px;overflow:hidden;page-break-after:always}</style></head><body>${pages}</body></html>`;
}
export async function buildPptx(slides: Slide[], t: DeckTheme, title: string, out: string) {
  const { default: PptxGenJS } = await import("pptxgenjs");
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.title = title;
  const C = (h: string) => h.replace("#", "").toUpperCase();
  slides.forEach((s, i) => {
    const sl = pptx.addSlide();
    sl.background = { color: C(t.bg) };
    for (const p of slidePrims(s, i, slides.length, t)) {
      if (p.t === "rect") {
        sl.addShape(p.r ? pptx.ShapeType.roundRect : pptx.ShapeType.rect, { x: p.x, y: p.y, w: p.w, h: p.h, fill: { color: C(p.fill) }, line: { color: C(p.fill), width: 0 }, ...(p.r ? { rectRadius: p.r } : {}) });
        continue;
      }
      const parts = runs(p.text).flatMap((r) => r.t.split("\n").map((seg, k, all) => ({ text: seg, options: { color: C(r.acc && p.acc ? p.acc : p.color), breakLine: k < all.length - 1 } })));
      sl.addText(parts, { x: p.x, y: p.y, w: p.w, h: p.h, fontSize: p.size, fontFace: bankFont(p.font)?.name ?? p.font, bold: !!p.bold, italic: !!p.italic, align: p.align ?? "left", valign: p.valign ?? "top", margin: 0, fit: "shrink" });
    }
    if (typeof s.notes === "string" && s.notes) sl.addNotes(s.notes);
  });
  const buf = (await pptx.write({ outputType: "nodebuffer" })) as Buffer;
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, buf);
  return out;
}
export async function buildDeckPdf(slides: Slide[], t: DeckTheme, out: string) {
  const pdf = await renderPdfSized(deckHtml(slides, t), `${W_IN}in`, `${H_IN}in`);
  fs.writeFileSync(out, pdf);
  return out;
}
/** Har slayd rasmi (natija varag'ida ko'rish uchun) */
export async function deckPreviews(slides: Slide[], t: DeckTheme, dir: string) {
  fs.mkdirSync(dir, { recursive: true });
  const outs: string[] = [];
  for (let i = 0; i < slides.length; i++) {
    const html = path.join(dir, `s${i + 1}.html`);
    fs.writeFileSync(html, deckHtml(slides, t, i));
    const png = path.join(dir, `slayd-${String(i + 1).padStart(2, "0")}.png`);
    await renderHtmlToPng(html, png, Math.round(W_IN * PX), Math.round(H_IN * PX));
    fs.rmSync(html, { force: true });
    outs.push(png);
  }
  return outs;
}

// ---------------- Muqovalar ----------------
export function coverHtml(c: CoverSpec, title: string, kit: Kit, bg: string | null) {
  const M = 80, W = c.w, H = c.h;
  const photo = bg ? `<div style="position:absolute;inset:0;background:url('${pathToFileURL(bg).href}') center/cover"></div>` : `<div style="position:absolute;inset:0;background:linear-gradient(160deg,${kit.bg},${mix(kit.accent2, "#000000", 0.25)})"></div>`;
  let body = "";
  if (c.style === 0) {
    const s = fitSize(title, W - 2 * M, 4, 190, 70, 0.5);
    body = `<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0) 35%,rgba(0,0,0,.92))"></div>
      <div style="position:absolute;left:${M}px;right:${M}px;bottom:${Math.round(H * 0.12)}px;color:#fff;font:900 ${s}px/0.98 ${fam(kit.fontHead)};text-transform:uppercase">${rich(title, mix(kit.accent, "#FFFFFF", 0.35))}</div>`;
  } else if (c.style === 1) {
    const s = fitSize(title, W - 2 * M - 60, 4, 170, 60, 0.52);
    body = `<div style="position:absolute;left:${M - 10}px;right:${M - 10}px;top:${Math.round(H * 0.16)}px;background:${kit.accent};border-radius:28px;padding:35px 30px;color:#fff;font:900 ${s}px/1 ${fam(kit.fontHead)};text-transform:uppercase">${rich(title, "#FFE45C")}</div>`;
  } else {
    const s = fitSize(title, W - 2 * M - 80, 4, 92, 40, 0.55);
    body = `<div style="position:absolute;left:${M}px;right:${M}px;bottom:${Math.round(H * 0.16)}px;background:rgba(255,255,255,.93);border-radius:36px;padding:40px;color:#1D1D1F;font:800 ${s}px/1.1 ${fam(kit.fontBody)}">${rich(title, kit.accent)}</div>`;
  }
  const handle = kit.handle ? `<div style="position:absolute;left:${M}px;top:${M / 2}px;color:#fff;font:700 30px ${fam(kit.fontBody)};text-shadow:0 2px 8px rgba(0,0,0,.5)">${esc(kit.handle)}</div>` : "";
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${fontCss()}*{margin:0;padding:0;box-sizing:border-box}body{width:${W}px;height:${H}px;position:relative;overflow:hidden}</style></head><body>${photo}${body}${handle}</body></html>`;
}
export async function renderCovers(title: string, kit: Kit, bg: string | null, dir: string) {
  fs.mkdirSync(dir, { recursive: true });
  const outs: { file: string; label: string }[] = [];
  for (const c of COVERS) {
    const html = path.join(dir, `cover_${c.id}.html`);
    fs.writeFileSync(html, coverHtml(c, title, kit, bg));
    const png = path.join(dir, `muqova_${c.id}.png`);
    await renderHtmlToPng(html, png, c.w, c.h);
    fs.rmSync(html, { force: true });
    outs.push({ file: png, label: c.label });
  }
  return outs;
}
