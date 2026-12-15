// `npm run doctor` — M0 tekshiruvi: hammasi ✅ bo'lsa, qurishni davom ettirish mumkin.
import "dotenv/config";
import { runAll } from "../src/lib/checks.mjs";

const noPing = process.argv.includes("--no-ping");
console.log("\nAI SMM Studio · tizim tekshiruvi\n");
const res = await runAll({ ping: !noPing });
for (const r of res) {
  console.log(`${r.ok ? "✅" : "❌"} ${r.title}: ${r.detail}`);
  if (!r.ok && r.fix) console.log(`   → Nima qilish kerak: ${r.fix}`);
}
const n = res.filter((r) => !r.ok).length;
console.log(n ? `\n${n} ta muammo bor. Yuqoridagi ko'rsatmalarni bajaring va qayta ishga tushiring.\n` : "\nHammasi tayyor ✅  Yoqish: scripts\\windows\\yoqish.bat → http://localhost:3100\n");
process.exit(n ? 1 : 0);
