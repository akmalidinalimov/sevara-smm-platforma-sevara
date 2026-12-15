# manba studiya → Sevara platformasi: ko'chirish qoidalari (v2.7, 2026-12-14)

Ega qarori (2026-12-14): manba studiya loyihasining funksiyalari va ish uslubi Sevara platformasi ICHIGA to'liq quriladi.
Platforma hozir kompyuterda (Windows noutbuk, `next dev/start -p 3100`) ishlaydi, keyin bir martada Sevara kompyuteriga o'rnatiladi.

## Manba (topshirilgan repo'da yo'q)
- Manba tizim bu repo'ga kirmaydi va kerak emas: kerakli mantiq allaqachon TS/React'da qayta yozilgan.
- manba stek: Python (aiohttp) + oddiy JS. Sevara: Next.js 16 + React 19 + Prisma/SQLite + TypeScript. Kod NUSXA qilinmaydi — mantiq, oqim, matn, joylashuv va animatsiya TS/React'da qayta yoziladi.

## Qat'iy qoidalar (ega)
1. UI rangi Sevara yashili: `--accent #1DBD10`, `--accent2 #0E8A0A`, globals.css tokenlari. manba'ning shokolad/karamel/ipak ranglari, manba nomi, logotipi, manba seriya nomi, egasining shaxsiy brendi, manba diktor ovozi OLINMAYDI.
2. Chap yon panel (qorong'i, Sevara uslubi) QOLADI; tugmalar Sevara `.btn/.chip/.st-btn` uslubida. manba'dan: joylashuv, kartalar, kalendar, animatsiyalar, ish tartibi.
3. manba `content/`, `state/`, `voices/` ma'lumotlari ko'chirilmaydi.
4. Integratsiyalar hozir QURILMAYDI (oxirgi bosqich): Telegram bot/Mini App, Zernio, IG Graph API, ElevenLabs, Flow (Nano Banana/Veo), avto joylash, izoh-javob, kalit so'z DM. Ularga bog'liq tugma ham ko'rsatilmaydi.
5. Robot maskot olinmaydi.
6. Soxta placeholder (bo'sh "video/rasm", yolg'on raqam) hech qachon ko'rsatilmaydi: ma'lumot yo'q bo'lsa — halol bo'sh holat matni.
7. Kontent hech qachon bir xil bo'lmasin (har karusel/video o'z kompozitsiyasi).
8. Ssenariy tasdiqlanmaguncha ishlab chiqarish boshlanmaydi. Hammasini Sevara tasdiqlaydi (tasdiq platformada).
9. Matnlar o'zbek lotin (‘ ’ apostrof qoidasi mavjud koddagidek). Har yangi matn uchun RU tarjima `src/lib/i18n-ru.ts` (yoki `i18n-ru-zavod.ts`) lug'atiga.
10. Claude faqat mavjud runner orqali (`src/lib/agent/claude-runner.ts`, agentlar `agents-pack/.claude/agents/*.md`, sxema `agents-pack/schemas/*.json`, `agents-pack/config/agents.json`). Sinovda `tests/claude-stub.mjs` (yangi agent → `tests/stubs/<paket>.mjs`). API kalit yo'q — Sevaraning Claude obunasi.
11. Mavjud funksiya buzilmaydi: eski sahifalar o'z manzilida ishlaydi, mavjud e2e sinovlar o'tishi shart (ayniqsa `tests/e2e-studio.mjs` 57/57).
12. DB: yangi narsalar faqat YANGI jadval yoki yangi ixtiyoriy (default'li) ustun; mavjud ma'lumot o'chirilmaydi. Migratsiya nomi `bq<paket>_<nom>`. Yangi modellar `schema.prisma` oxiriga, `// ===== v2.7-port P<n> =====` izohi ostida.
13. Avto ishlar (cron/jadval) `FACTORY_SCHEDULER=0` bo'lsa ishlamaydi. Claude obunasini sarflaydigan avto ishlar standart O'CHIQ, sozlamada yoqiladi.

## Paketlar (har biri alohida branch, alohida e2e)
- P1 G'oyalar va Reja · P2 Kontent oqimi · P3a Videomontaj markazi UI + Uslub o'rgatish · P3b Montaj dvigateli (FX, Whisper, dubl) · P4 Dizayn (Bosh bento, hero, vidjetlar) · P5 Kuzatuv akkauntlari · P6 Agentlar zanjiri, trener, yordamchi.
- Studiya Bosh sahifasi (`src/app/(app)/studio/page.tsx`) va `studio.css` asosiy joylashuvi — P4 egasi. Boshqa paketlar Bosh uchun vidjet komponentini o'z faylida yozadi va hisobotda "Bosh'ga qanday ulanadi"ni aytadi (integrator ulaydi).
- Umumiy fayllar (schema.prisma, i18n-ru*.ts, tests/run-all.mjs, tests/claude-stub.mjs, nav) — faqat qo'shish, mavjud qatorlarni qayta yozmaslik.

## Sinov muhiti (bulut)
- `.env`: `DATABASE_URL="file:./data/test.db"`, `AGENT_RUNNER="claude-cli"`, `CLAUDE_BIN="<worktree>/tests/claude-stub.mjs"` (to'liq yo'l), `TRANSCRIBE_STUB=1`, `FACTORY_SCHEDULER=0`, `CHROME_PATH=/usr/bin/google-chrome`, `NO_LOGIN=0`, `ADMIN_INITIAL_PASSWORD="TestPw12345!"`, `SESSION_SECRET` (uzun), `DATA_DIR` worktree'ga xos.
- `npx prisma migrate deploy`; `npx next dev -p <paket porti>`; sinov: `TEST_PW='TestPw12345!' TEST_DB=data/test.db BASE_URL=http://localhost:<port> node tests/<fayl>.mjs` (login `sevara`).
- `node tests/reset.mjs` har sinov oldidan.

## P7 — Umumiy studiya (branch `cloud/bq-p7-umumiy`)
- Yon panelda «Umumiy studiya» → `/studio/umumiy` (Bosh · Yaratish · Kutubxona · Navbat · Sozlama). `/studio` va `/studio/umumiy` tepasida almashtirgich «✦ Umumiy studiya | Brend: <nom> ▾».
- Mavjud vositalar (Avto, Expert, Montaj, Caption, Format, Motion, Karusel, Uslub o'rgatish) Videomontaj markaziga brend bilan ochiladi (standart — oxirgi ishlatilgan brend).
- Yangi vositalar mavjud ish navbati orqali (MjJob `tool` = deck | post | style | export, AgentRun `us-*`, `src/lib/umumiy/jobs.ts`): PowerPoint (.pptx pptxgenjs + PDF + slayd rasmlari), Post matni + muqova (caption, hashtag, hooklar + 6 muqova), Uslub olish (fayl → kadrlar varag'i, palitra, ritm; havola faqat matn), Formatlar (9:16/1:1/4:5/16:9, crop yoki xira fon).
- Yangi jadvallar: UsStyle, UsKit, UsTemplate (migratsiya `20261214070000_bqp7_umumiy`). Sozlama: `DATA_DIR/umumiy-studiya.json` (standart brend, caption, musiqa kayfiyati; Videomontaj standart tanlovi shundan).
- Bosh vidjeti `umumiy` (widgets-extra.ts). RU lug'at `src/lib/i18n-ru-bq-p7.ts`. Sinov: `tests/unit-bq-p7.ts`, `tests/e2e-bq-p7.mjs` (run-all ga ulangan).
