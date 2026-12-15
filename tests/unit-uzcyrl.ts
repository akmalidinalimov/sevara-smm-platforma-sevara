// D10.1: lotin → kirill o'giruvchi
import { toCyr } from "../src/lib/uz-cyrl";
const C: [string, string][] = [
  ["Yaratish", "Яратиш"], ["Ma'lumot yo'q", "Маълумот йўқ"], ["G'oya", "Ғоя"], ["O'zbekcha", "Ўзбекча"], ["Shuhratbekovna", "Шуҳратбековна"],
  ["Chiqish", "Чиқиш"], ["Ekspert video", "Эксперт видео"], ["1 200 000 so'm", "1 200 000 сўм"], ["Oktyabr 2026", "Октябр 2026"], ["Iyun", "Июн"],
  ["yer", "ер"], ["Instruksiya", "Инструкция"], ["pozitsiya", "позиция"], ["Mas'ul: hammasi", "Масъул: ҳаммаси"], ["SMM reja", "SMM режа"],
  ["Content Lab", "Content Lab"], ["Reklama (D64)", "Реклама (D64)"], ["@sevara #greenleaf bilan", "@sevara #greenleaf билан"],
  ["instagram.com/p/x", "instagram.com/p/x"], ["Til: uz", "Тил: uz"],
];
let p = 0;
for (const [a, b] of C) { const r = toCyr(a) ?? a; const okk = r === b; if (okk) p++; console.log(`${okk ? "PASS" : "FAIL"} | ${a} → ${r}${okk ? "" : ` (kutilgan ${b})`}`); }
console.log(`${p}/${C.length}`);
