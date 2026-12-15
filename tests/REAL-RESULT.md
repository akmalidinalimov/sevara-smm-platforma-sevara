# Yakuniy sinov natijasi — haqiqiy Claude bilan (noutbuk)

- Sana: 2026-12-09 (Toshkent 09:30–11:00)
- Kod: 1150f38 → tuzatishlar bilan (pastda)
- Muhit: alohida nusxa — `data/test.db`, `DATA_DIR=..\ai-smm-test-data`, port 3200. Egani haqiqiy bazasi (`data/app.db`) va `ai-smm-data` papkasi o'zgarmadi (fayl vaqti 08.12 20:01, yangi fayl yo'q).
- Claude: kompyuterdagi `claude` 2.1.332, obuna (SPEC D30 — faqat sinov). Modellar Sozlamalardagidek: opus (strategist, motion-designer, qa-reviewer), sonnet (qolganlari).

## Umumiy natija: **333 / 333 = 100%** (talab ≥ 95%)

| To'plam | Natija |
|---|---|
| Avtomatik (stub, Windows) — `node tests/run-all.mjs` | **261/261** (1-yugurish 159/163: 3 to'plam Windows'da ishga tushmadi — tuzatildi) |
| Haqiqiy agent ssenariylari R1–R15 | **72/72** |

## R1–R15 (haqiqiy agentlar)

| # | Ssenariy | Natija | Vaqt / izoh |
|---|---|---|---|
| R1 | doctor + Sozlamalar → Tizim → Tekshirish | 3/3 | 1-urinishda ❌ (Windows xatosi, pastda) → tuzatildi; "ishlayapti ✅", kalit ko'rinmaydi |
| R2 | Greenleaf bilim bazasi (brand.md, history.md, instruction.md) | 5/5 | 0,8 daq; 4 705 belgi, 17 manba, 6 savol |
| R3 | SMM → 2027-01 oylik reja | 5/5 | 2,3 daq; 24 band = 8/4/12; sanalar yanvarda; vaqtlar faollik jadvalidan; strategiya bor |
| R4 | Karusel A (qishki teri) | 7/7 | 4,7 daq; 7 slayd 1080×1350; caption+hashtag+Telegram; QA `pass_with_notes`; "Ichki tasdiq" |
| R4 | Karusel B (uy tozaligi) | 7/7 | 4,1 daq; 7 slayd; QA `fail` (56) — QA xatolarni topdi |
| R5 | A va B bir xil emas | 3/3 | muqova piksel farqi 64/255, rang masofasi 88; ichki slaydlarda o'xshash juft yo'q (`out/r5-compare.png`) |
| R6 | Reels motion | 7/7 | ssenariy 1,0 daq → tasdiqsiz video yo'q (1 daq kutildi) → tasdiqdan keyin 9,9 daq; MP4 1080×1920 30 fps, 30,00 s (ssenariy 30 s) |
| R7 | Stories | 3/3 | 5,0 daq; 4 kadr 1080×1920 |
| R8 | Chat: "3-slaydda sarlavha kattaroq" | 3/3 | 1,2 daq yangi versiya; "Shu versiyaga qaytish" ishladi |
| R9 | Mahsulot banki (yorliqli shisha rasmi) | 5/5 | 5,7 daq; nom yorliqdan "Greenleaf Aloe Vera shampun, 500 ml"; fon shaffof; 1080×1080 va 1080×1350; manba `label`; tavsif uchun savol berdi (needs_info) |
| R10 | Ichki tasdiq → mijoz havolasi → /p/{token} tasdiq | 5/5 | mijoz 7 slaydni ko'rdi, "Dilnoza" tasdiqladi → approved, bildirishnoma |
| R11 | Joylandi → natija → oylik hisobot → AI xulosa → PDF | 6/6 | results-analyst 0,7 daq; 73 so'z, 3 tavsiya, moliya yo'q; PDF yuklandi |
| R12 | 2 band → 🌙 Kechasi | 4/4 | navbatda (scheduledFor = oyna boshi), oyna kelguncha boshlanmadi, oyna kelganda o'zi boshlandi |
| R13 | Model / og'irlik / AI ulushi | 3/3 | 22 run — model Sozlamalarga mos, modelWeight yozilgan; Moliya'da "AI obuna ulushi" |
| R14 | RU interfeys + R4 natijasi | 2/2 | interfeys ruscha, kontent o'zbekcha qoldi |
| R15 | Telefon 390 px | 4/4 | kontent (karusel, reels), Yarat, Kalendar — surishsiz, tab-bar bor |

Skrinshotlar: `tests/real/out/` (git'ga kirmaydi).

## Tuzatilgan xatolar
1. **Platforma (R1): Claude tekshiruvi Windows'da ishlamasdi.** `shell` orqali chaqirilganda savol bo'laklarga bo'linib ketardi va global sozlamalar (ko'p MCP) tufayli 90 s ichida javob kelmasdi. Tuzatish: savol qo'shtirnoqda, `--strict-mcp-config --setting-sources project` (agentlar bilan bir xil) → javob 6 s da. (`src/lib/checks.mjs`)
2. **Platforma: Windows'da sinov stub'i (.mjs) ishga tushmasdi** — endi `.mjs/.js` bo'lsa node orqali chaqiriladi. (`src/lib/agent/claude-runner.ts`, `checks.mjs`)
3. **Xavfsizlik (sinovlar):** `e2e-approval.mjs`, `e2e-smm-calendar.mjs`, `seed-f.mjs` haqiqiy `data/app.db` ni ochardi (TEST_DB e'tiborsiz). Endi hammasi `TEST_DB` dan; `seed-f` media yo'li `DATA_DIR` dan. Haqiqiy baza o'zgarmagani tekshirildi (eski sxema tufayli sinov birinchi so'rovdayoq to'xtagan).
4. `e2e-settings.mjs` bulutdagi `/mnt/...` rasmga bog'langan edi → `tests/fixtures`.

Commitlar: `b8e707e` (1–4), keyingi commit — doctor ping + `tests/real/` ssenariylari + shu hisobot.

## Kuzatuvlar (xato emas, lekin egaga ma'lum bo'lsin)
- **Karusel A muqovasi:** katta "5" raqami sarlavha matnini yopib qo'ygan. QA agent buni **major** deb topdi, lekin verdict `pass_with_notes` → kontent "Ichki tasdiq"ga o'tdi. Ichki tasdiqda odam ko'rishi shart; xohlasangiz qoida qo'shamiz: QA `major` geometriya xatosi bo'lsa avtomatik qayta chizish.
- **Karusel B:** QA `fail` (56 ball, fakt/xavfsizlik) bo'lsa ham holat "Ichki tasdiq". SPEC bo'yicha shunday (odam qaror qiladi), QA eslatmalari kartada ko'rinadi.
- **Chat tahriri** kontentni "Qoralama"ga qaytaradi, lekin bu o'tish holatlar tarixiga (StatusChange) yozilmaydi — kichik kamchilik.
- R11: birinchi o'lchovda eski (stub) xulosa ko'rindi — sinov skriptining xatosi, haqiqiy results-analyst natijasi yuqorida.
- Ega sinov nusxasiga kira olmadi: sinov skriptlari o'sha `admin` paroli bilan hozir ham kiryapti (R1/R13 sinovi 10:54 da o'tdi), ya'ni parol o'zgarmagan. Ehtimol, fayldan nusxalashda qo'shtirnoq yoki `$env:...=` qismi ham olingan. Sinov tugagach parol baribir almashtiriladi.
