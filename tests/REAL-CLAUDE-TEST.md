# Yakuniy sinov — haqiqiy Claude bilan (noutbukda)

Maqsad: platforma haqiqiy agentlar bilan ishlashini tekshirish. Talab (ega qonuni): **umumiy natija ≥ 95%**, bo'lmasa tuzatish → qayta sinash.

## 0. Xavfsizlik (majburiy)
- Egani haqiqiy bazasi va papkasiga TEGMANG (`C:\CONTENT LAB\ai-smm-agentlik\ai-smm-data`, `app\data\app.db`). Sinov alohida nusxada:
  - `DATABASE_URL="file:./data/test.db"`, `DATA_DIR=C:\CONTENT LAB\ai-smm-agentlik\ai-smm-test-data`, port **3200**.
- Sinov paroli: tasodifiy yarating, faqat lokal `.env.test`/muhit o'zgaruvchisida; chatga yozmang. `ADMIN_INITIAL_PASSWORD` = `TEST_PW` (yangi bazada admin va sevara shu parol bilan yaratiladi).
- Parol/kalit so'ramang. Claude — kompyuterdagi `claude` login (ishlab chiquvchi obunasi faqat sinov uchun, SPEC D30).
- Serverga tegmang. Integratsiyalar yo'q (K bosqichi oxirida).

## 1. Avtomatik to'plam (stub bilan, Windows regressiya)
1. `AGENT_RUNNER=claude-cli`, `CLAUDE_BIN` = `node tests/claude-stub.mjs` ni chaqiradigan `.cmd` o'ram (Windows `spawn` .mjs ni to'g'ridan-to'g'ri ishga tushirmaydi).
2. Server: `npx next dev -p 3200` (test muhiti bilan). Testlar `BASE_URL` (standart http://localhost:3100) ga qaraydi: `BASE_URL=http://localhost:3200`.
3. `node tests/run-all.mjs` → `tests/last-run.json`. Bulutda 261/261.

## 2. Haqiqiy agent ssenariylari (server qayta: CLAUDE_BIN = haqiqiy `claude`)
Har ssenariy UI orqali (Playwright yoki qo'lda) bajariladi, tekshiruvlar sanaladi:

| # | Ssenariy | Tekshiruvlar |
|---|---|---|
| R1 | `npm run doctor`; Sozlamalar → Tizim → Tekshirish | ping "ishlayapti ✅"; API kaliti qiymati ko'rinmaydi |
| R2 | Greenleaf → Bilim bazasini yaratish (fayllar agents-pack'dan) | ≥1500 belgi; faktlarda manba; savollar/ziddiyatlar bo'limi; xato yo'q |
| R3 | SMM → 2027-01 Oylik reja yaratish | paket aynan 8/4/12; sanalar oy ichida; vaqtlar faollik jadvalidan; strategiya matni bor |
| R4 | Yarat → Karusel (Greenleaf, mavzu A) | PNG 1080×1350, slayd soni 5–8; caption + hashtag + Telegram; QA verdict; holat "Ichki tasdiq"; ≤ 10 daqiqa |
| R5 | Yarat → Karusel (mavzu B) | R4 bilan kompozitsiya/rang/joylashuv farqli (QONUN: bir xil emas) — skrinshot taqqoslash |
| R6 | Yarat → Reels motion | avval ssenariy, tasdiqsiz video yo'q; tasdiqdan keyin MP4 1080×1920 30fps, davomiylik ±1 s; matn + QA |
| R7 | Yarat → Stories | 1080×1920 kadrlar 1–6 |
| R8 | Kontent chati: "3-slaydda sarlavha kattaroq" | yangi versiya; oldingiga qaytish ishlaydi |
| R9 | Mahsulot banki: 1 ta mahsulot rasmi | nom yorliqdan; fon olib tashlangan; 1:1 va 4:5; manba |
| R10 | Kontentni ichki tasdiq → mijoz havolasi → /p/{token} da tasdiqlash | holatlar to'g'ri; bildirishnoma |
| R11 | Natija kiritish → Oylik hisobot → AI xulosa | ≤120 so'z, 3 tavsiya, moliya yo'q; PDF yuklanadi |
| R12 | SMM → 2 band → 🌙 Kechasi | hozir boshlanmaydi (scheduledFor); kechki oynada o'zi boshlanadi (oynani 2 daqiqaga qo'yib tekshiring) |
| R13 | Har run | AgentRun.model = Sozlamalardagi model; modelWeight yozilgan; AI ulushi Moliya'da |
| R14 | RU interfeys bilan R4 natijasini ochish | interfeys ruscha, kontent o'zbekcha qoladi |
| R15 | Telefon (390px) — R4/R6 natijasi, Yarat, Kalendar | surishsiz, tab-bar |
| R16 | Video montaj → Namuna: ega bergan (yoki istalgan) 15–40 s reels MP4 | uslub kartasi ≤ 3 daqiqa; shrift ruxsat etilganidan; xulosa o'zbekcha; "dont" da "namunaning matni… ishlatilmaydi" |
| R17 | Uslubli montaj: o'zbekcha gapirilgan 30–60 s xom video (telefon) + R16 uslubi | haqiqiy Whisper transkripti (model birinchi marta yuklanadi); reja: pauza/parazit so'zlar kesilgan, subtitr o'zbekcha, ≤ 30% xato so'z; subtitrni qo'lda tuzatish → tasdiq → MP4 1080×1920 30 fps, davomiylik = reja ±0.5 s; subtitr kadrda o'qiladi (QA kadrlarini ko'ring); render 60 s xom uchun ≤ 3 daqiqa |
| R18 | Ekspert video: xuddi shu xom video, uslubsiz | expert-editor + expert-reel: hook ≤ 7 so'z, CTA, zoomlar har 3–5 s; MP4 tayyor; chat "boshini kesing" → yangi reja + video |

Ball: har jadval qatoridagi tekshiruvlar soni (taxminan 60 ta). **Umumiy foiz = (avtomatik o'tgan + haqiqiy o'tgan) / (jami)**. Xato topilsa — kodni tuzating, tegishli to'plamni qayta ishga tushiring, commit qiling.

## 3. Hisobot
`tests/REAL-RESULT.md`: sana, model, har ssenariy natijasi (o'tdi/yo'q, vaqt, izoh), foiz, tuzatilgan xatolar, commitlar. Egaga qisqa o'zbekcha xulosa.
