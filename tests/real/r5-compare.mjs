// R5: A va B karusellar kompozitsiya/rang/joylashuv bo'yicha farqli bo'lishi kerak (QONUN: bir xil emas)
import fs from "node:fs"; import path from "node:path";
import sharp from "sharp";
import { ok, finish, DATA } from "./common.mjs";
const A = JSON.parse(fs.readFileSync("tests/real/out/r4-A-slides.json", "utf8")), Bs = JSON.parse(fs.readFileSync("tests/real/out/r4-B-slides.json", "utf8"));
const f = (p) => path.join(DATA, "media", p);
const small = async (p) => (await sharp(f(p)).resize(27, 34, { fit: "fill" }).removeAlpha().raw().toBuffer());
const mean = (b) => { const s = [0, 0, 0]; for (let i = 0; i < b.length; i += 3) for (let k = 0; k < 3; k++) s[k] += b[i + k]; return s.map((x) => Math.round(x / (b.length / 3))); };
const diff = (x, y) => { let d = 0; for (let i = 0; i < x.length; i++) d += Math.abs(x[i] - y[i]); return d / x.length; };
const a1 = await small(A[0]), b1 = await small(Bs[0]);
const ma = mean(a1), mb = mean(b1);
const colorDist = Math.hypot(ma[0] - mb[0], ma[1] - mb[1], ma[2] - mb[2]);
const pix = diff(a1, b1);
ok("muqova: piksel farqi (kompozitsiya)", pix > 25, `o'rtacha farq ${pix.toFixed(1)}/255`);
ok("muqova: rang farqli", colorDist > 20, `A rgb(${ma}) B rgb(${mb}) · masofa ${colorDist.toFixed(0)}`);
// ichki slaydlar ham juft-juft farqli
const n = Math.min(A.length, Bs.length); let same = 0;
for (let i = 1; i < n; i++) if (diff(await small(A[i]), await small(Bs[i])) < 12) same++;
ok("ichki slaydlar bir xil emas", same === 0, `${same}/${n - 1} juft juda o'xshash`);
await sharp({ create: { width: 2160 + 20, height: 1350, channels: 3, background: "#fff" } })
  .composite([{ input: f(A[0]), left: 0, top: 0 }, { input: f(Bs[0]), left: 1100, top: 0 }]).png().toFile("tests/real/out/r5-compare.png");
finish("R5");
