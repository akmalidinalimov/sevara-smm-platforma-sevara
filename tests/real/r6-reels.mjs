// R6: Reels motion — avval ssenariy, tasdiqdan keyin MP4 1080×1920 30fps
import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process";
import { db, B, ok, open, finish, DATA, sleep } from "./common.mjs";
import { create, waitChain, cur } from "./create.mjs";
const { br, page } = await open();
const id = await create(page, { format: "reels", topic: "Greenleaf choyi: kechki 3 daqiqalik dam olish odati", extra: async (p) => { await p.selectOption("#production", "motion"); await p.fill("#durationS", "30"); } });
fs.writeFileSync("tests/real/out/r6.id", String(id));
const s1 = await waitChain(page, id, ["awaiting_script", "done", "failed"]);
ok("ssenariy tayyor, tasdiq kutilmoqda", s1.it.chainState === "awaiting_script", `${s1.it.chainState} · ${s1.mins.toFixed(1)} daq`);
const vids0 = db.prepare("select count(*) c from MediaAsset where itemId=? and mime='video/mp4'").get(id).c;
ok("tasdiqsiz video yo'q", vids0 === 0, vids0);
await sleep(60000);
ok("1 daqiqa kutildi — hali ham tasdiq kutilmoqda", db.prepare("select chainState from ContentItem where id=?").get(id).chainState === "awaiting_script");
await page.goto(`${B}/kontent/${id}`); await page.click("button:has-text('✓ Ssenariyni tasdiqlash')");
const s2 = await waitChain(page, id, ["done", "failed"], 25 * 60e3);
ok("video zanjiri tugadi", s2.it.chainState === "done", `${s2.it.chainState} · ${s2.mins.toFixed(1)} daq`);
const v = db.prepare("select * from MediaAsset where itemId=? and mime='video/mp4' order by id desc").get(id);
let probe = {};
if (v) { try { probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate:format=duration", "-of", "json", path.join(DATA, "media", v.path)]).toString()); } catch (e) { probe = { err: String(e).slice(0, 100) }; } }
const st = probe.streams?.[0] ?? {}; const dur = +(probe.format?.duration ?? 0);
const script = cur(id, "script");
ok("MP4 1080×1920 30fps", st.width === 1080 && st.height === 1920 && /^30(\/1)?$/.test(st.r_frame_rate), JSON.stringify(st));
ok("davomiylik ±1 s", script && Math.abs(dur - (script.duration_s ?? 30)) <= 1, `video ${dur.toFixed(2)} s, ssenariy ${script?.duration_s}`);
const cap = cur(id, "caption"), qa = cur(id, "qa");
ok("matn (caption) + QA", !!cap && !!qa, `cap=${!!cap} qa=${!!qa}`);
await page.goto(`${B}/kontent/${id}`); await page.waitForTimeout(2500); await page.screenshot({ path: "tests/real/out/r6.png", fullPage: true });
await br.close(); finish("R6");
