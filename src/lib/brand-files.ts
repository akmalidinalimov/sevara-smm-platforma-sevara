import fs from "node:fs";
import path from "node:path";

export const SOURCE_EXT = [".srt", ".txt", ".md", ".pdf", ".docx"];
export const SOURCE_MAX = 20 * 1024 * 1024; // V5
export const SOURCE_MAX_COUNT = 10;

/** .srt: raqam va vaqt kodlari olib tashlanadi, qatorlar nutqqa birlashadi (F6) */
export function srtToText(raw: string): string {
  const out: string[] = [];
  for (const block of raw.replace(/\r/g, "").split(/\n\s*\n/)) {
    const lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && !/^\d+$/.test(l) && !/-->/.test(l))
      .map((l) => l.replace(/<[^>]+>/g, ""));
    if (lines.length) out.push(lines.join(" "));
  }
  // bir xil ketma-ket qatorlarni (avto-subtitr takrorlari) olib tashlash
  return out.filter((l, i) => l !== out[i - 1]).join("\n");
}

export async function extractText(file: string): Promise<string> {
  const ext = path.extname(file).toLowerCase();
  if (ext === ".srt") return srtToText(fs.readFileSync(file, "utf8"));
  if (ext === ".txt" || ext === ".md") return fs.readFileSync(file, "utf8").replace(/^﻿/, "");
  if (ext === ".pdf") {
    const { extractText: pdf, getDocumentProxy } = await import("unpdf");
    const doc = await getDocumentProxy(new Uint8Array(fs.readFileSync(file)));
    const { text } = await pdf(doc, { mergePages: true });
    return String(text).trim();
  }
  if (ext === ".docx") {
    const mammoth = await import("mammoth");
    const r = await mammoth.extractRawText({ path: file });
    return r.value.trim();
  }
  throw new Error("Bu fayl turi qo'llab-quvvatlanmaydi");
}

export function safeName(name: string) {
  const ext = path.extname(name).toLowerCase();
  const base = path.basename(name, path.extname(name)).replace(/[^\p{L}\p{N}._-]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "fayl";
  return base + ext;
}
