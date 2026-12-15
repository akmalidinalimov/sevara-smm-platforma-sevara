// R7: Stories — 1080×1920 kadrlar 1–6
import fs from "node:fs"; import path from "node:path";
import { db, B, ok, open, finish, DATA, pngSize } from "./common.mjs";
import { create, waitChain, cur } from "./create.mjs";
const { br, page } = await open();
const id = await create(page, { format: "stories", topic: "Greenleaf: yangi haftaga 3 ta foydali uy odati (so'rovnoma bilan)" });
fs.writeFileSync("tests/real/out/r7.id", String(id));
const { it, mins } = await waitChain(page, id);
ok("stories zanjiri tugadi", it.chainState === "done", `${it.chainState} · ${mins.toFixed(1)} daq`);
const sl = cur(id, "slides"); const n = sl?.slides?.length ?? 0;
const pngs = db.prepare("select path from MediaAsset where itemId=? and mime='image/png' order by id desc limit ?").all(id, n || 1);
const dims = pngs.map((m) => { try { return pngSize(path.join(DATA, "media", m.path)); } catch { return { w: 0, h: 0 }; } });
ok("kadrlar soni 1–6", n >= 1 && n <= 6, n);
ok("kadrlar 1080×1920", dims.length > 0 && dims.every((d) => d.w === 1080 && d.h === 1920), JSON.stringify(dims.slice(0, 2)));
await page.goto(`${B}/kontent/${id}`); await page.waitForTimeout(2500); await page.screenshot({ path: "tests/real/out/r7.png", fullPage: true });
await br.close(); finish("R7");
