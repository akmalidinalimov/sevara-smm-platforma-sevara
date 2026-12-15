// Yarat formasi orqali kontent yaratish va zanjir tugashini kutish
import { db, B, sleep } from "./common.mjs";
export async function create(page, { brand = "Greenleaf", format = "carousel", topic, extra }) {
  await page.goto(B + "/yarat");
  await page.click(`.chips button:has-text('${brand}')`);
  const lbl = { carousel: "Karusel", post: "Post", reels: "Reels", stories: "Stories" }[format];
  await page.click(`.chips button:text-is('${lbl}')`);
  await page.fill("#topic", topic);
  if (extra) await extra(page);
  const before = db.prepare("select max(id) m from ContentItem").get().m ?? 0;
  await page.click("button:has-text('✨ Yaratish')");
  for (let i = 0; i < 60; i++) { const r = db.prepare("select id from ContentItem where id>? order by id desc").get(before); if (r) return r.id; await sleep(1000); }
  throw new Error("kontent yaratilmadi");
}
/** chainState done/failed/awaiting_script bo'lguncha; sahifani yangilab navbatni turtadi */
export async function waitChain(page, id, states = ["done", "failed"], timeoutMs = 20 * 60e3) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const it = db.prepare("select * from ContentItem where id=?").get(id);
    if (states.includes(it.chainState)) return { it, mins: (Date.now() - t0) / 60e3 };
    await page.goto(`${B}/kontent/${id}`).catch(() => {}); await sleep(15000);
  }
  return { it: db.prepare("select * from ContentItem where id=?").get(id), mins: (Date.now() - t0) / 60e3, timeout: true };
}
export const cur = (id, kind) => { const v = db.prepare("select payloadJson from ContentVersion where itemId=? and kind=? and isCurrent=1 order by id desc").get(id, kind); return v ? JSON.parse(v.payloadJson) : null; };
