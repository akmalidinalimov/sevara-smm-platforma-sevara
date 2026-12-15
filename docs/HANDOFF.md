# HANDOFF — hozirgi holat va keyingi qadamlar (2026-12-14)

## Qisqa holat
- Bu repo — **to'liq topshirilgan loyiha** (manba kod, agentlar, skillar, sinovlar, hujjatlar). Endi uni Sevaraning
  ishlab chiquvchisi (ustoz) o'zi olib boradi. Avvalgi muallif bilan aloqa shart emas — avval `docs/USTOZGA.md` ni o'qing.
- Versiya: **v2.7 + Umumiy studiya (P7)**. Tarkib: Studiya rejimi, G'oyalar/Reja, Kontent oqimi (kf-*), Kontent zavodi
  (cf-*), Videomontaj markazi + Uslub o'rgatish, Kuzatuv akkauntlari, Jamoa/trener/Nazoratchi, Umumiy studiya
  (PowerPoint, Post matni + 6 muqova, Uslub olish, Formatlar), Windows o'rnatish skriptlari.
- Profillar: faqat Sevaraning 2 brendi — `sevara-shuhratbekovna`, `greenleaf` (`agents-pack/brands/`) + brendsiz Umumiy studiya.
- Sinov: soxta Claude (`tests/claude-stub.mjs`) bilan to'liq regressiya o'tgan (natija pastda, "Sinov natijasi").
  Haqiqiy Claude bilan to'liq zanjir hali sinalmagan (ochiq ish 2).
- Litsenziya qulfi yoki foydalanuvchi soni cheklovi **yo'q**.

## Tarix (qisqa)
M0–M9 asos (Content Lab, brend, reja/kalendar, tasdiq, moliya, dashboard, sozlamalar, mobil+uz/ru) → M10 video montaj →
M11 Sevara qo'shimchalari (audit, reklama, maqsadlar) + kirill → v2.2 Hamkorlar/Loyihalar/Akademiya (menyuda yashirin) →
v2.3 Dashboard v3 → premium skillar → v2.4 Kontent zavodi (cf-*, A–E) → v2.5–2.6 Studiya rejimi (liquid glass, Jamoa) →
v2.7 P1–P6 (G'oyalar/Reja, Kontent oqimi kf-*, Videomontaj markazi + Uslub o'rgatish, Dizayn bento,
Kuzatuv rival-*, Jamoa/trener) → P7 Umumiy studiya. Batafsil: `docs/PROGRESS.md`, `spec/SPEC.md` oxiridagi qo'shimchalar, `docs/PORT-V27.md`.

## Ochiq ishlar
1. Sevara kompyuteriga o'rnatish — `docs/START-PROMPT.md` 0-prompt (malumot/ bilan to'liq), `docs/MIJOZGA-ORNATISH.md`. Integratsiyalar — `docs/ULASH-QOLLANMA.md`.
2. Haqiqiy Claude bilan to'liq zanjir sinovi: 1 g'oya → hook → ssenariy → tanqid → video/karusel → QA — `tests/REAL-CLAUDE-TEST.md`.
   Yangi agentlar (cf-scripter, cf-dnk, kf-*, montaj-director, uslub-organuvchi, rival-*, us-*) haqiqiy Claude bilan hali sinalmagan.
3. Montaj R16–R18 haqiqiy sinov (Whisper + Claude), render tezligi.
4. Avtopilot (`FACTORY_SCHEDULER`) — standart o'chiq; yoqish Sevara obunasini sarflaydi, Sevara qarori.
5. PDF oylik hisobotni Dashboard v3 bilan moslash; R28 rang chegaralari Sevara tasdig'i.
6. cf-ssenariy → reels-writer ulash (o'chiq, qaror kutilmoqda).
7. Windows skriptlari (`scripts/windows/*`) hali haqiqiy Windows'da sinalmagan — birinchi o'rnatishda tekshiriladi.
8. Integratsiyalar (IG/Telegram avto-joylash, Meta Ads API, Telegram bot, ElevenLabs) — QONUN 3: oxirida, topshirilgandan keyin.
9. Yuz segmentatsiyasi modeli yo'q (teri rangi evristikasi), SFX kutubxonasi bo'sh.
10. Serverga chiqish bo'lsa: `NO_LOGIN=0` SHART, HTTPS, zaxira jadvali.

## Ishga tushirish va sinov
`CLAUDE.md` → "Ishga tushirish" va "Ish tartibi". Sinov muhiti: `docs/PORT-V27.md` → "Sinov muhiti".
Muhim tuzoqlar: `prisma migrate dev` ishlatilmaydi (faqat `deploy`); `next build` bazani seed qiladi
(`ADMIN_INITIAL_PASSWORD` build oldidan `.env` da bo'lsin, aks holda standart parol qoladi); `CLAUDE_BIN` mutlaq yo'l;
sinovda `FACTORY_SCHEDULER=0`; `tests/reset.mjs` va `run-all.mjs` ga serverdagi bilan bir xil `DATA_DIR` bering
(aks holda Studiya rejimi bayrog'i boshqa papkaga yoziladi va eski sinovlar yiqiladi); `run-all.mjs` 30+ daqiqa — qismlarga bo'ling; sinovda `queued` holatdagi demo AgentRun qo'shmang;
Umumiy studiya PowerPoint uchun `pptxgenjs` (npm ci o'rnatadi).

## Sinov natijasi (topshirishdan oldin, bulut, Linux, soxta Claude)
Toza clone → `npm ci` → `next build` → sinovlar. Natija PR tavsifida va `docs/USTOZGA.md` da.
