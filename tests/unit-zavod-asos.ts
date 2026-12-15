// Zavod ichki jadvali: isDue (Toshkent vaqti, kuniga/haftasiga bir marta)
import { isDue } from "../src/lib/factory/scheduler.ts";
import { nextMonday, tashkentNow } from "../src/lib/factory/core.ts";
import { skillsFor, setZavodFlags, zavodFlags } from "../src/lib/agent/paths.ts";
let p = 0, t = 0; const ok = (n: string, c: boolean) => { t++; if (c) p++; console.log(`${c ? "PASS" : "FAIL"} | ${n}`); };
const at = (iso: string) => new Date(iso); // UTC
ok("Toshkent vaqti +5", tashkentNow(at("2026-12-11T02:30:00Z")).hm === "07:30");
ok("daily 07:00 dan oldin — yo'q", !isDue({ every: "daily", at: "07:00" }, undefined, at("2026-12-11T01:59:00Z")));
ok("daily 07:00 dan keyin — ha", isDue({ every: "daily", at: "07:00" }, undefined, at("2026-12-11T02:01:00Z")));
ok("daily bugun bajarilgan — yo'q", !isDue({ every: "daily", at: "07:00" }, "2026-12-11", at("2026-12-11T05:00:00Z")));
ok("daily kecha bajarilgan — ha", isDue({ every: "daily", at: "07:00" }, "2026-12-10", at("2026-12-11T05:00:00Z")));
ok("weekly yakshanba emas — yo'q", !isDue({ every: "weekly", weekday: 0, at: "10:00" }, undefined, at("2026-12-11T06:00:00Z")));
ok("weekly yakshanba 10:00 — ha", isDue({ every: "weekly", weekday: 0, at: "10:00" }, undefined, at("2026-12-13T05:30:00Z")));
ok("minute — doim", isDue({ every: "minute" }, "2026-12-11", at("2026-12-11T05:00:00Z")));
ok("keyingi dushanba (juma)", nextMonday("2026-12-11") === "2026-12-14");
ok("keyingi dushanba (yakshanba)", nextMonday("2026-12-13") === "2026-12-14");
ok("keyingi dushanba (dushanba)", nextMonday("2026-12-14") === "2026-12-21");
// 12–13-band: zavod skill'lari Content Lab agentlariga (bayroq bilan)
const was = zavodFlags().labSkills;
setZavodFlags({ labSkills: true });
ok("yoqiq: reels-writer ← cf-ssenariy", skillsFor("reels-writer", "sevara-shuhratbekovna").includes("cf-ssenariy"));
ok("yoqiq: motion-designer ← cf-reel-standart, carousel-designer ← cf-karusel", skillsFor("motion-designer", "greenleaf").includes("cf-reel-standart") && skillsFor("carousel-designer", "greenleaf").includes("cf-karusel"));
ok("eski skill'lar joyida (sevara-motion-style)", skillsFor("motion-designer", "sevara-shuhratbekovna").includes("sevara-motion-style"));
ok("boshqa agentlarga tegmaydi (copywriter)", !skillsFor("copywriter", "greenleaf").some((x: string) => x.startsWith("cf-")));
setZavodFlags({ labSkills: false });
ok("o'chiq: Content Lab avvalgidek", !skillsFor("reels-writer", "sevara-shuhratbekovna").some((x: string) => x.startsWith("cf-")));
setZavodFlags({ labSkills: was });
console.log(`${p}/${t}`);
