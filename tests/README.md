# Sinovlar (Playwright, haqiqiy brauzer)
Server: `CLAUDE_BIN=tests/claude-stub.mjs npx next dev -p 3100` (soxta claude — agent zanjiri mexanikasi uchun).
Ishga tushirish: `TEST_PW=<admin paroli> CHROME_PATH=<chrome yo'li, ixtiyoriy> node tests/e2e-brand-profile.mjs`
- e2e-brand-profile.mjs — D bosqichi (S2/S3, F5/F6) — 24 tekshiruv
- e2e-smm-calendar.mjs — E bosqichi (S5/S6, F8/F15/F30, R15) — 17 tekshiruv (Greenleaf 2027-01 bo'sh bo'lishi kerak)
Haqiqiy agent sifati — noutbukda, yakuniy sinovda.
- e2e-approval.mjs — F bosqichi (R11, F13/F14/F37/F39/F42, S14/S15, Pipeline) — 30 tekshiruv (tests/seed-f.mjs tayyor kontent yaratadi)
- reset.mjs — sinov ma'lumotlarini tozalaydi (har to'liq yugurishdan oldin)
- e2e-finance.mjs — H bosqichi (S9/S10, F17/F24/F41, R1–R6, R14, R17–R19) — 37 tekshiruv (seed-h.mjs SPEC 12-bo'lim dekabr misolini yozadi)
- unit-finance.ts — R1–R6/R14/R19 SPEC misollari: `node --experimental-strip-types tests/unit-finance.ts` — 22 tekshiruv
- e2e-dashboard-report.mjs — G bosqichi (Dashboard D47/F48, R21, Vazifalar F38, S16 natijalar, R16 ER, oylik hisobot + PDF F40) — 45 tekshiruv (seed-g.mjs; PDF tekshiruvi uchun `pdftotext`)
- e2e-settings.mjs — I bosqichi (D48–D51, F44, F49/F50: Ko'rinish, Til va valyuta, Profil, Ish tartibi + kechki navbat, Ctrl+K, Tizim: Claude ping, AI chegara, modellar, login/parol + vaqtinchalik parol, sessiyalar, zaxira/tiklash, shablon, jurnal) — 51 tekshiruv. Oxirida o'z sinov ma'lumotini tozalaydi; reset.mjs tizim sozlamalarini standartga qaytaradi.
- e2e-mobile-lang.mjs — J bosqichi (D52/F51 mobil: 360/390/430 px da 24 ekran surishsiz, tab-bar, yon panel, kalendar Hafta, jadval→karta, to'liq ekran modal/qidiruv, ≥44px, 16px; D10 uz/ru: login, tepadagi almashtirgich, Sozlamalar, qayta kirish) — 35 tekshiruv
- ru-scan.mjs — ruscha qamrov hisobotini chiqaradi (sinov emas)
