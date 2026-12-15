import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium, type Browser } from "playwright";

const g = globalThis as unknown as { __browser?: Promise<Browser> };

function browser() {
  if (!g.__browser) g.__browser = chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  return g.__browser;
}

/** HTML slaydni aniq o'lchamda PNG ga (SPEC: karusel 1080×1350, stories 1080×1920). */
export async function renderHtmlToPng(htmlFile: string, outFile: string, width: number, height: number) {
  if (!fs.existsSync(htmlFile)) throw new Error(`Slayd fayli topilmadi: ${path.basename(htmlFile)}`);
  const b = await browser();
  const page = await b.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  try {
    await page.goto(pathToFileURL(htmlFile).href, { waitUntil: "networkidle", timeout: 30000 }).catch(() => {});
    await page.evaluate(() => document.fonts.ready).catch(() => {});
    await page.waitForTimeout(250);
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    await page.screenshot({ path: outFile, clip: { x: 0, y: 0, width, height } });
  } finally {
    await page.close();
  }
}

/** F19/F40: HTML → A4 PDF (hisobot) */
export async function renderPdf(html: string): Promise<Buffer> {
  const b = await browser();
  const page = await b.newPage();
  try {
    await page.setContent(html, { waitUntil: "load", timeout: 30000 });
    await page.evaluate(() => document.fonts.ready).catch(() => {});
    return await page.pdf({ format: "A4", printBackground: true, margin: { top: "14mm", bottom: "14mm", left: "12mm", right: "12mm" } });
  } finally {
    await page.close();
  }
}

/** v2.7-port P7: HTML → PDF aniq sahifa o'lchami bilan (taqdimot 16:9: 13.333in × 7.5in) */
export async function renderPdfSized(html: string, width: string, height: string): Promise<Buffer> {
  const b = await browser();
  const page = await b.newPage();
  try {
    await page.setContent(html, { waitUntil: "load", timeout: 30000 });
    await page.evaluate(() => document.fonts.ready).catch(() => {});
    return await page.pdf({ width, height, printBackground: true, margin: { top: "0", bottom: "0", left: "0", right: "0" } });
  } finally {
    await page.close();
  }
}
