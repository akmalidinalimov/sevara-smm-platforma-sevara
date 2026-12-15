const fs = require("fs");
const keep = require(__dirname + "/keep.json");
const tr = {};
for (const f of ["ru1.txt", "ru2.txt", "ru3.txt"]) for (const l of fs.readFileSync(__dirname + "/" + f, "utf8").split("\n")) { const m = l.match(/^(\d+)\|(.*)$/); if (m) tr[+m[1]] = m[2]; }
const exact = {}, pats = [];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
let bad = 0;
for (const [i, ru] of Object.entries(tr)) {
  const uz = keep[i];
  if (uz.startsWith("§")) {
    const p = uz.slice(1).trim(), n = (p.match(/\{\}/g) || []).length, m = (ru.match(/\{\}/g) || []).length;
    if (n !== m) { console.error("COUNT", i, uz, ru); bad++; continue; }
    const parts = p.split("{}").map((x) => esc(x.trim() === "" ? x : x));
    const src = "^" + parts.join("(.+?)") + "$";
    let k = 0; const rep = ru.trim().replace(/\{\}/g, () => "$" + ++k);
    pats.push([src, rep]);
  } else exact[uz.trim()] = ru.trim();
}
for (const l of (fs.existsSync(__dirname + "/extra.txt") ? fs.readFileSync(__dirname + "/extra.txt", "utf8") : "").split("\n")) { const i = l.indexOf("|"); if (i > 0) exact[l.slice(0, i).trim()] = l.slice(i + 1).trim(); }
const extraPats = [["^Muammo: Oy rejasi (.+) — bugungacha (.+)% bo'lishi kerak edi$", "Проблема: план месяца $1 — к сегодняшнему дню нужно $2%"], ["^E'tibor kerak: Oy rejasi (.+) — bugungacha (.+)% bo'lishi kerak edi$", "Нужно внимание: план месяца $1 — к сегодняшнему дню нужно $2%"], ["^Oy rejasi (.+) — bugungacha (.+)% bo'lishi kerak edi$", "План месяца $1 — к сегодняшнему дню нужно $2%"], ["^(\\d+) ta to'lov muddati o'tgan — (.+)$", "Просрочено платежей: $1 — $2"], ["^(\\d+) ta hamkor lidiga follow-up muddati o'tgan$", "Просрочен follow-up у лидов-партнёров: $1"], ["^(\\d+) ta kontent kechikmoqda$", "Контент опаздывает: $1"], ["^(\\d+) hamkor$", "$1 партнёр(ов)"], ["^yana (\\d+) ta →$", "ещё $1 →"], ["^(\\d+) ta follow-up kechikkan$", "просрочено follow-up: $1"], ["^(\\d+) tasi tasdiq kutmoqda$", "ждут подтверждения: $1"], ["^tushumning (\\d+)%$", "$1% от выручки"], ["^(.+) hali kutilmoqda$", "ещё ожидается $1"], ["^(✓ )?(\\d+)-kun$", "$1День $2"], ["^Dars · (\\d+) daqiqa$", "Урок · $1 мин"], ["^Vazifa · (\\d+) daqiqa$", "Задание · $1 мин"], ["^Skript · (\\d+) daqiqa$", "Скрипт · $1 мин"], ["^marja (.+)$", "маржа $1"], ["^kechikayotganlar (\\d+)$", "опаздывают $1"], ["^· (\\d+) slayd$", "· слайдов: $1"], ["^Haftalik reja (\\d+) soat — 40 soatdan oshdi, fokusni qisqartiring$", "План недели $1 ч — больше 40 ч, сократите фокус"], ["^(Dushanba|Seshanba|Chorshanba|Payshanba|Juma|Shanba|Yakshanba), (\\d\\d\\.\\d\\d)$", "@WD $1, $2"]];
pats.push(...extraPats);
// sana/valyuta umumiy qoidalari
const MON = ["yanvar","fevral","mart","aprel","may","iyun","iyul","avgust","sentyabr","oktyabr","noyabr","dekabr"];
const MON_RU_GEN = ["января","февраля","марта","апреля","мая","июня","июля","августа","сентября","октября","ноября","декабря"];
const DAYS = { dushanba: "понедельник", seshanba: "вторник", chorshanba: "среда", payshanba: "четверг", juma: "пятница", shanba: "суббота", yakshanba: "воскресенье" };
const out = `// AUTO: /tmp/i18n/gen.cjs — uz → ru lug'ati (D10). Kalit = interfeysdagi o'zbekcha matn.
export const RU_EXACT: Record<string, string> = ${JSON.stringify(exact, null, 0).replace(/","/g, '",\n"')};
export const RU_PAT: [string, string][] = ${JSON.stringify(pats, null, 0).replace(/\],\[/g, "],\n[")};
export const MON_UZ = ${JSON.stringify(MON)};
export const MON_RU_GEN = ${JSON.stringify(MON_RU_GEN)};
export const DAYS_RU: Record<string, string> = ${JSON.stringify(DAYS)};
`;
fs.writeFileSync(__dirname + "/../../src/lib/i18n-ru.ts", out);
console.log(Object.keys(exact).length, pats.length, bad);
