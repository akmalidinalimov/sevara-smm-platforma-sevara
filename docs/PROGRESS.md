# Progress

| Bosqich | Holat | Nima tekshirildi | Ochiq qolgan |
|---|---|---|---|
| M0 Sozlash | ✅ (noutbukda, 2026-12-08) | `npm install`, Prisma migratsiya, Playwright Chromium, `claude` CLI (obuna) | — |
| Bugungi kesim (M1–M4 minimal) | ✅ ishlaydi | Login (admin/rahbar) → Yarat (brend, karusel/post, mavzu) → zanjir carousel-designer → copywriter → qa-reviewer (haqiqiy Claude CLI) → slaydlar 1080×1350 PNG → Kutubxona, kontent kartasi (slaydlar, caption, QA), ZIP | reels/motion, stories, tahrirlash chati, mahsulot banki yuklash UI, Admin Tizim, SMM, moliya, mijoz havolasi, i18n ru |

## Qanday ishga tushiriladi
```
cd "C:\CONTENT LAB\ai-smm-agentlik\app"
npx next dev -p 3100
```
Brauzer: http://localhost:3100 — seed foydalanuvchilar: `admin`, `sevara` (parol `.env` dagi `ADMIN_INITIAL_PASSWORD`, bo'lmasa SPEC 10-bo'lim sinov paroli).

## Arxitektura (bugungi)
- `src/lib/agent/claude-runner.ts` — `claude -p --agent X --model M --json-schema … --output-format stream-json`, prompt (envelope) stdin orqali; tool'lar faqat Read/Grep/Glob/Skill (+Write format agentlariga); Bash/Web/MCP yo'q; `--setting-sources project`. Progress stream'dagi tool qadamlaridan.
- `src/lib/agent/workdir.ts` — run papkasi `DATA_DIR/runs/<chain>/` (loyihadan tashqarida): agents-pack nusxasi + brend fayllari DB'dan + mahsulot banki DB'dan.
- `src/lib/agent/chain.ts` — D32 zanjiri platforma kodida, navbat `MAX_PARALLEL_RUNS` (2), oldingi qadam `succeeded` bo'lmasa keyingisi boshlanmaydi, xato → zanjir to'xtaydi, 1 qayta urinish (D25), server qayta yonganda `running` → `queued`.
- `src/lib/agent/render.ts` — Playwright Chromium, HTML → PNG.
- Media: `DATA_DIR/media/<brend>/<item>/r<run>/slide-NN.png` (+ .html), `/media/...` faqat login bilan.

## M-A — Content Lab to'liq (2026-12-08) — TAYYOR
- Reels: reels-writer → "Ssenariyni tasdiqlash" → motion-designer (Playwright+ffmpeg MP4 1080×1920) → copywriter → QA. Sinov: Greenleaf 20 s reel, MP4 brauzerda o'ynadi, QA 70.
- Stories: stories-designer → QA, 9:16 PNG kadrlar. Sinov: Sevara 5 kadr, QA 62.
- Tahrirlash chati (D20): stories'da "rasm blokini olib tashla…" → agent + QA qayta → QA 86. Versiyalar ro'yxati va "Shu versiyaga qaytish".
- Xato tuzatildi: bundler ichida ffmpeg-static yo'li (\ROOT\…) — endi node_modules'dan to'g'ridan.
- "Qayta urinish" reels'da tasdiqlangan ssenariydan keyingi bosqichdan davom etadi (sinovdan o'tdi).
- Video uchun Range so'rovlari (seek) qo'llab-quvvatlanadi.

## M-C — Mahsulot banki (F52) (2026-12-08) — TAYYOR (yakuniy reklama sinovi ketmoqda)
- Brendlar → brend sahifasi → Mahsulotlar: bir nechta rasmni birdan yuklash (`POST /api/brands/<id>/products`), nom/tavsif ixtiyoriy.
- product-curator: rasm yorlig'idan nom (sinov: YIBEILE to'plami to'g'ri o'qildi), faqat green-leaf.uz dan qidiradi (WebSearch + WebFetch domen cheklovi), topilmasa `needs_info` + bitta aniq savol; javob → qayta ishlaydi → `ready`.
- Fon: rang kaliti (chetdan flood-fill) yoki U2-Net AI kesish; 1:1 va 4:5 Brand Kit versiyalari. Qizil fon sinovi o'tdi.
- Kartada "Reklama karusel / reels" → `item.productId` bilan zanjir.

## M-D — Brend profili (S2, S3, F5, F6) (2026-12-08, bulutda) — TAYYOR
- Brendlar: "Yangi brend" (nomi, qisqa tavsif, kontent tili, shartnoma narxi), slug lotin/kirilldan, takror → `-2`; paket 8/4/12; filtr Faol/Arxiv/Hammasi; menyu: Arxivlash (T6), Arxivdan chiqarish, O'chirish (faqat admin, nomni yozib — T7; rahbarda tugma yo'q, server ham rad etadi).
- Brend profili: sarlavha (logo, tavsif, til, turi, shartnoma, mijoz tasdig'i, paket) + "Sozlamalar" (turi, to'lov kuni 1–28, reels standart turi, mijoz tasdig'i, jamoa).
- Tab 1 Fayllar: drag&drop, .srt/.txt/.md/.pdf/.docx, ≤20 MB, ≤10 ta; matn darhol ajratiladi (srt vaqt kodlarisiz; pdf — unpdf; docx — mammoth); jadval + o'chirish; "Bilim bazasini yaratish" → brand-analyst (fayl yo'q → T40), jonli %; agentning savollari (gaps) va ziddiyatlar ko'rsatiladi.
- Tab 2 Instruksiya, Tab 4 Bilim bazasi (oxirgi yangilangan sana, oldingi 20 nusxa, "Shu nusxaga qaytish").
- Tab 3 Brand Kit: 5 rang (HEX tekshiruvi), 13 shrift (lokal @fontsource, kirill), uslub minimal/bold/editorial, rasm uslubi, ovoz, taqiqlangan so'zlar, AI video/avatar, oylik paket 0–60, logo PNG/SVG (SVG tozalanadi, CSP bilan beriladi); jonli ko'rinish — 2 namunaviy slayd.
- Agentlar: run papkasiga `brands/<slug>/files/*.txt` (ajratilgan matn) va logo ko'chiriladi.
- Sinov (bulut, Chrome): `tests/e2e-brand-profile.mjs` — 24/24; brand-analyst zanjiri soxta `claude` bilan 4/4 (haqiqiy Claude bilan sinov noutbukda, yakuniy sinovda).
- Tuzatildi: `/media` Range regex (`d*` → `\d*`).

## M-E — Oylik reja + Kalendar (S5, S6, F8, F15, F30, R15) (2026-12-08, bulutda) — TAYYOR
- SMM reja (/smm): brend va oy tanlash, "Oylik reja yaratish" → strategist (paket = brend paketi − ishlangan bandlar), soni paketga mos kelmasa 1 qayta urinish (izoh bilan), so'ng xato. "Rejani qayta yaratish" (T16) faqat `idea` bandlarni almashtiradi.
- Oy strategiyasi (maqsad, KPI, ustunlar %, muhim sanalar, kampaniyalar) `MonthPlan` da.
- Sana: strateg haftasi bo'yicha, bir kunda bir xil turdagi kontent kam, faolroq kun avval, o'tgan kunlar ishlatilmaydi, saqlangan bandlar hisobga olinadi. Vaqt R15 (`lib/schedule.ts`): feed — kunning eng faol sloti, reels — kechki eng faol, stories — 2–3 faol slot, jadval yo'q → standart Toshkent vaqtlari; sababi `plannedTimeReason`.
- Jadval: sana (bosib o'zgartirish), vaqt (sababi tooltipda), format, ustun, mavzu → kontent, hook, holat; belgilab "Ishlab chiqarishga yuborish" (D32 zanjiri, T42); g'oya bandini o'chirish (T19).
- Auditoriya faolligi 7×6 (0–3), saqlanganda kelajakdagi g'oya bandlarining vaqti qayta hisoblanadi.
- Kalendar (/kalendar): Oy / Hafta, barcha brendlar yoki bittasi, format va holat filtri, holat ranglari, sudrab ko'chirish → sana + vaqt (T18).
- Kontent sahifasi: sana-vaqt, ustun, hook; natijasi yo'q band uchun "Hozir yaratish".
- Sinov: `tests/e2e-smm-calendar.mjs` 17/17 (soxta strateg), D qayta 24/24.
- Kechiktirildi (MINOR, DECISIONS): R15 "haqiqiy natija faollikdan ustun" — metrikalar G bosqichida kiritilgach qo'shiladi.

## M-F — Tasdiq jarayoni, mijoz havolasi, Pipeline, joylash paketi (R11, F13, F14, F33, F37, F39, F42, S7, S14, S15) (2026-12-08, bulutda) — TAYYOR
- `lib/workflow.ts`: R11 o'tishlari bitta joyda (boshqalari rad), `StatusChange` jurnali (kim, qachon, manba user/client_link/system), `Comment`.
- Kontent sahifasi: Ichki tasdiqqa yuborish (natija yo'q bo'lsa avval yaratiladi — F33), Mijozga yuborish (havola), Mijozsiz tasdiqlash / Tasdiqlash (brendda mijoz tasdig'i o'chiq bo'lsa), Mijoz tasdiqladi (qo'lda), Qaytarish (izoh majburiy, T38/T34), Joylash paketi, Tahrirga qaytarish, O'chirish (T19); mas'ul (jamoa ro'yxati + erkin) va muddat, "Kechikmoqda"; izohlar va holat tarixi.
- Zanjir oxirida tayyor kontent `in_review` ga (tahrirlash chatidan keyin ham — R11), tizim yozuvi bilan.
- Mijoz sahifasi `/p/{token}` (login'siz, 7 kun, noindex): brend ranglari, slaydlar / video, caption; ism majburiy; "Tasdiqlayman" / "Izoh qoldirish"; bildirishnoma; muddati o'tgan/bekor → "Havola faol emas"; 30 so'rov/daqiqa; media faqat havoladagi kontentlarniki.
- Joylash paketi: slaydlar ZIP / MP4, caption va hashtaglar alohida nusxalash, Telegram matni, havola (https) → `published`.
- Pipeline (/pipeline): 7 ustun Kanban, sudrab o'tkazish (faqat ruxsat etilgan o'tishlar), qaytarishda izoh oynasi, belgilab bitta havola bilan mijozga yuborish, filtrlar: brend, format, mas'ul, kechikmoqda, qidiruv.
- Tuzatildi: telefonda sahifa kengayib ketishi (`.shell` → minmax(0,1fr)).
- Sinov: `tests/e2e-approval.mjs` 30/30; D 24/24, E 17/17 qayta o'tdi.

## M-H — Moliya (S9/S10, F17, F18, F24, F41; R1–R6, R14, R17–R19) (2026-12-08, bulutda) — TAYYOR
- Jadvallar: IncomeEntry (contract / extra / ad_commission, paid/unpaid, muddat, avto), ExpenseEntry (ai / ads / ad_transit / other), StaffEntry (soat × stavka), ExchangeRate (oy), Brand.contractCurrency, AgentRun.modelWeight.
- `lib/finance-core.ts` — sof hisob (unit testli), `lib/finance.ts` — DB, avto shartnoma (R18), qarzdorlar, 6 oy.
- Analitika → Moliya (/analitika): brend filtri (Hammasi | brend), oy, so'm/$ almashtirgich (cookie, butun platformada), "1 $ = … so'm" (oy kursi; yo'q bo'lsa oldingi oy), Admin uchun AI obuna narxi.
  - Hammasi: KPI (daromad/olingan, xarajat, agentlik foydasi + marja, mijozlardan foyda, qarz, tranzit), brendlar jadvali (foyda bo'yicha, manfiy qizil), ichki brend = "Agentlik marketingi", 6 oylik grafik, Qarzdorlar.
  - Brend: KPI R3–R6, Daromadlar (Shartnoma to'lovini yozish → T21, qo'shish/tahrir/o'chirish T19, holatni bosib almashtirish), Xarajatlar (1-qator AI ulushi avto), Tranzit alohida, Xodim vaqti.
- R2 AI ulushi: run og'irligi (opus 5, sonnet 1, haiku 0.25) run boshlanganda yoziladi; failed hisobga kirmaydi.
- R18: har ochilishda (idempotent, AppMeta belgisi bilan) client brendga oyiga bitta unpaid shartnoma; o'chirilsa qayta yaratilmaydi.
- Brend profilida "Foyda (oy) →" qisqa raqam + havola (D39-5).
- Sinov: unit 22/22 (SPEC misollari aynan), `tests/e2e-finance.mjs` 37/37.

## M-G — Dashboard, Vazifalar, Natijalar, Oylik hisobot (D47/F48, F38, F40, S8, S16; R7, R8, R16, R21) (2026-12-08, bulutda) — TAYYOR
- Kirish ekrani endi Dashboard (/dashboard): Hero — salomlashuv, sana, agentlik (yoki brend) foydasi + o'tgan oyga ↑↓, "Ma'lumot kiritilgan N%" (R21) va 15-sanagacha prognoz, qizil "N ta ish sizni kutyapti" (yoki yashil "Hammasi joyida"), "Nima yaratamiz?" (Yarat'ga matn + format bilan o'tadi), kichik 2D Mentor faqat voqea bo'lsa (agent ishlayapti / yangi xabar).
- 4 KPI mini grafik bilan: foyda va marja (6 oy), qarzdorlik (oylar), reja bajarilishi (R7 + "bugungi kun" belgisi), bu hafta joylanadi (7 kun). Brend kartalari: logo, turi, foyda/marja (ichki — marketing xarajati), reja halqasi, "kutyapti: N · sabab".
- Tepada "Vazifalar (N)" tugmasi va 🔔 bildirishnomalar (F35: ro'yxat, bosilsa o'qildi + o'tish, "Hammasini o'qildi").
- Vazifalar (/vazifalar): 6 blok (bugun joylanadi → Joylash paketi ochiladi, kechikayotganlar, mijozda > 48 soat, ichki tasdiq, kerakli materiallar va xatolar, qarzdorlar) — Dashboard soni, tugma soni va bloklar BITTA `waitOf()` dan; KPI qatori, bu hafta lentasi, so'nggi agent ishlari.
- Natijalar: joylangan kontent kartasida metrika kiritish (9 ko'rsatkich, ER jonli); Analitika → "Kontent natijalari" tabi: formatlar donuti, holatlar, natijalar jami ±% o'tgan oyga, joylangan kontentlar ER bilan, akkaunt (obunachilar boshi/oxiri, Direct).
- Oylik hisobot (/hisobot, SMM reja sahifasidan ham): R8 jadvali, natijalar ±%, top-3 (ER, teng bo'lsa reach), joylangan ro'yxat, xulosa (≤120 so'z) va 3 tavsiya — results-analyst yozadi, rahbar tahrirlaydi; PDF A4 brend logosi/rangi bilan, moliyasiz, `{slug}-hisobot-{YYYY-MM}.pdf`. Ko'rinish va PDF bitta HTML'dan.
- `CHROME_PATH` (ixtiyoriy) — Playwright Chromium o'rniga tizim Chrome.
- Sinov: `tests/e2e-dashboard-report.mjs` 45/45; D 24/24, E 17/17, F 30/30, H 37/37, unit 22/22 qayta o'tdi.

## M-I — Sozlamalar va Admin (D48–D51, F44, F49, F50) (2026-12-08, bulutda) — TAYYOR
- /sozlamalar 5 tab: Ko'rinish (6 mavzu, rejim avto/yorug'/qorong'i, 4 shrift, o'lcham, zichlik, kontrast, animatsiya, Mentor; "Standartga qaytarish"), Til va valyuta (ko'rsatish valyutasi, oylik kurslar, kalkulyator; til — J bosqichida), Profil (ism, lavozim, rasm 160px; login/parol yo'q — D50), Ish tartibi (yangi brend standart paketi, kechki navbat soatlari, bildirishnoma turlari, jim rejim, Ctrl+K, oxirgi joyni eslash), Tizim (faqat Admin).
- Tizim: Claude ulanishi (rejim, kalit bor/yo'q — qiymati ko'rinmaydi, "Tekshirish" ping), oylik AI ish chegarasi (80%/100% bildirishnoma), AI obuna narxi, agent modellari (ruxsat etilgan ro'yxat, Opus ogohlantirishi, "o'zgartirilgan" belgisi, standartga qaytarish — D51), foydalanuvchilar (login/parol, vaqtinchalik parol bir marta ko'rsatiladi, eski sessiyalar yopiladi — D50), faol sessiyalar, zaxira JSON yuklab olish / tiklash (TIKLASH tasdig'i + avtomatik oldingi nusxa), sozlamalar shabloni eksport/import, jurnal.
- Kechki navbat haqiqiy: "🌙 Kechasi" → run scheduledFor = keyingi kechki oyna boshi; navbat har 60 soniyada tekshiriladi.
- Ctrl+K qidiruv: bo'limlar, sozlamalar, amallar (rejim, valyuta) + brendlar va kontent (server qidiruvi).
- Login'dan keyin oxirgi ochilgan sahifa (eslash yoqilgan bo'lsa).
- Sinov: `tests/e2e-settings.mjs` 51/51; D 24/24, E 17/17, F 30/30, H 37/37, G 45/45, unit 22/22 qayta o'tdi.

## M-J — Mobil (D52/F51) va uz/ru interfeys (D10) (2026-12-08, bulutda) — TAYYOR
- ≤760px: pastki tab-bar (Bosh, Pipeline + ichki tasdiq soni, markazda ✨ Yarat — agent ishlayotganda aylanadi, Kalendar, Menyu → yon panel), ixcham yopishqoq header, barcha jadvallar kartaga (ustun nomi yorliq), kalendar standarti Hafta (kunlar ro'yxati), Oy — ixcham rangli chiziqlar, Pipeline ustunlari snap bilan suriladi, modal va Ctrl+K to'liq ekran, bosish zonalari ≥44px, maydonlar 16px, safe-area. 3D Mentor ilovada yo'q (faqat SVG).
- Til: tepada UZ | RU (login sahifasida ham), Sozlamalar → Til va valyuta. Profilda saqlanadi (UserPrefs.lang) + cookie. ~920 matn + 88 shablon + sana/oy/so'm qoidalari. Brend nomlari, kontent, agent natijalari tarjima qilinmaydi; kontent tili brendda alohida.
- Sinov: `tests/e2e-mobile-lang.mjs` 35/35; D 24, E 17, F 30, H 37, G 45, I 51, unit 22 — hammasi o'tdi. Dev-indikator o'chirildi.

## M10 — Video montaj (D56–D60, F53–F56) (2026-12-09, bulutda) — TAYYOR (noutbukda haqiqiy sinov R16–R18 qoldi)
- Menyu: 🎬 Video montaj (/montaj), 2 tab: Uslubli montaj (avval Namuna uslublar, keyin Yangi montaj) va Ekspert video.
- Namuna (MP4 yoki havola) → o'lchash (davomiylik, sahna kesimlari, kesim/10 s, o'rtacha kadr) → 12 kadr → Whisper → style-analyst → uslub kartasi (shrift, subtitr animatsiyasi, ajratish rangi, zoom, rang, energiya, qilinadi/qilinmaydi). Kartada kadrlar va asosiy belgilar; o'chirish, qayta tahlil, MP4 qo'shish.
- Montaj: o'z video (600 MB gacha, foizli yuklash) + uslub + ko'rsatma + maks. davomiylik + ixtiyoriy musiqa → transcriber (kompyuterda) → montage-editor | expert-editor → REJA tasdiq kutadi: bo'laklar, subtitrlar (qo'lda tuzatish → yangi versiya), zoom, matn bloklari, hook, CTA, xom videoni ko'rish → "✓ Rejani tasdiqlash va render" → ffmpeg MP4 1080×1920 30fps → kopirayter → QA (kadrlarni ko'radi) → ichki tasdiq.
- Chat "Montaj rejasi": yangi reja; video bor bo'lsa avtomatik qayta render + QA.
- expert-reel skill (agents-pack/.claude/skills/expert-reel) — faqat expert-editor uchun.
- Sinov: `tests/e2e-montage.mjs` 38/38 (stub Claude + TRANSCRIBE_STUB=1); haqiqiy Whisper/Claude — REAL-CLAUDE-TEST R16–R18 (noutbuk).
- Noutbukda: `npm install` (yangi paket @huggingface/transformers), `npx prisma migrate deploy`; birinchi transkriptda model (~250 MB) internetdan yuklanadi.
- 2026-12-09 (ega tanlovi): menyuda bitta "🧪 Content Lab" — ichida 3 tab: ✨ Yaratish (/yarat), 🎬 Video montaj (/montaj), 🗂 Kutubxona (/kutubxona); eski manzillar o'zgarmadi. RU tarjimalar qo'shildi. Sinov: montaj 38/38, G 45/45, J 35/35.

## M11 — Sevara qo'shimchalari, SPEC v2.1 (2026-12-09) — TAYYOR (bulut)
- Migratsiya `20261209123107_m11_sevara`: Brand.rubricsJson/igHandle/adsEnabled/kitStatus, ContentItem.rubric/placement, yangi ProfileAudit, AdPlan, BrandGoal. Eski maydonlar o'zgarmadi.
- F57 Profil auditi: Brend → "🔎 Profil auditi" tab, skrinshot (≤6) + handle, `profile-auditor` agenti (ball, pozitsiya, 3 bio ≤150, 6 rubrika, 9 boshlang'ich post, xavflar), "Rubrikalarni qo'llash", "Postlarni g'oyalarga".
- F58 Reklama: SMM → "📣 Reklama" (faqat adsEnabled brend), `ad-strategist` agenti, kunlik budjet = budjet/30, Moliyaga o'tkazish, kreativ → zanjir (placement ad, QA reklama siyosati), siyosat buzilsa mijozga/tasdiqqa o'tmaydi (D64).
- F60 Maqsadlar: Analitika → "Maqsadlar" tab, obunachi/lid avto fakt, R24 sur'at holati, dashboard halqa, hisobot jadvali.
- R22: strateg rejasida taklif rubrikasi ≤30%, oshsa T61 ogohlantirish.
- Sinov: unit-m11 20/20, e2e-m11 45/45 (run-all ga qo'shildi).
- Noutbukka: yangi migratsiya bor → avval test nusxada (test.db, 3200), jonli bazani ega skript bilan yangilaydi.
| M12 Hamkorlar (v2.2) | ✓ | e2e-f59 28/28, unit-v22 9/9 | F61/F62 keyin |
| M13 Loyihalar (v2.2) | ✓ | e2e-loyihalar, unit-v22 17/17 | F61 keyin |
| M14 Akademiya (v2.2) | ✓ | e2e-akademiya, unit-v22 23/23 | integratsiyalar oxirida |
| D71 Dashboard v3 (v2.3) | ✓ | unit-health, e2e-dashboard-v3 | PDF hisobotni dashboard bilan moslash — keyin |
| v2.7-port P2 Kontent oqimi | ✓ | unit-bq-p2 47/47, e2e-bq-p2 77/77, e2e-studio 57/57 | Bosh: ZaxiraWidget ulash (P4) |
