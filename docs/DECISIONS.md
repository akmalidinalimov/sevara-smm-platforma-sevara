# Qarorlar jurnali

| Sana | Spec bo'limi | Nima yetishmadi | Qaror | Daraja |
|---|---|---|---|---|
| 2026-12-07 | 15 (Node 24) | bulut muhitida Node 22 | `engines: >=22`; doctor 22–23 da ogohlantiradi, 24 tavsiya | MINOR |
| 2026-12-07 | 15 (Prisma) | Prisma 7 drayver adapter talab qiladi | Prisma 7.10.1 + better-sqlite3 adapter | MINOR |
| 2026-12-07 | 15 (shriftlar) | create-next-app Google Fonts qo'shadi | lokal @fontsource/work-sans | MINOR |
| 2026-12-08 | D43 | har run alohida papka bo'lsa QA oldingi qadam HTML'ini o'qiy olmaydi | bitta zanjir qadamlari bitta papkada (`runs/<chain_id>/`), har qadam natijasi `output/<run_id>/` | MINOR |
| 2026-12-08 | D43 (tool'lar) | Write'ni faqat `output/` ga cheklash CLI'da yo'q | run papkasi loyihadan tashqarida izolyatsiya qilingan; Write faqat format agentlarida yoqiladi | MINOR |
| 2026-12-08 | 10 (user.email) | D50: login (email emas) | `user.login` (admin, sevara) | MINOR |
| 2026-12-08 | 10 (history.md) | tarix fayli qayerdan | DB'dagi so'nggi 15 kontentdan har runda generatsiya (D55 konsepsiya ustuni bilan) | MINOR |
| 2026-12-08 | Next 16 | `cacheComponents` M0 da yoqilgan edi | o'chirildi (oddiy dinamik sahifalar) | MINOR |
| 2026-12-08 | D43 (papka) | chat tahriri va qayta urinishlar oldingi HTML'ni topishi kerak | papka kontent bo'yicha: `runs/item-<id>/`, har run `output/<run_id>/` (avvalgi `<chain_id>` o'rniga) | MINOR |
| 2026-12-08 | D43 (yozish) | `Write(...)` qoidasi CLI'da ishlamaydi | `--permission-mode dontAsk` + `Edit(./output/**)` — faqat output/ ga yozadi, tekshirildi | MINOR |
| 2026-12-08 | D20 (chat) | `--resume` sessiyasi run papkasiga bog'liq | chat tahriri yangi run: envelope ichida `previous_version` + chat tarixi; agent + QA qayta | MINOR |
| 2026-12-08 | D42 (reels) | ssenariy tasdig'i | reels-writer → `awaiting_script` → "Ssenariyni tasdiqlash" → motion-designer (filmed bo'lsa o'tkaziladi) → copywriter → QA | MINOR |
| 2026-12-08 | F52 (rasm) | `product-bg.py` Python+rembg talab qiladi, kompyuterda Python yo'q | Node'ga ko'chirildi: `src/lib/product-image.ts` — sharp (rang kaliti, chetdan flood-fill, Brand Kit joylash) + U2-Net ONNX (rembg modeli, `DATA_DIR/models/u2net.onnx`, yo'q bo'lsa birinchi marta yuklab oladi) | MINOR |
| 2026-12-08 | F52 (rang kaliti) | skript fon rangini butun rasmdan o'chiradi → yorliqdagi oq matn teshik bo'ladi | faqat chetdan bog'langan fon pikseli o'chiriladi | MINOR |
| 2026-12-08 | D43 (internet) | product-curator rasmiy saytlarni o'qishi kerak | faqat shu agentda WebSearch + `WebFetch(domain:<products.json.sites>)`; boshqa agentlarda internet yo'q | MINOR |
| 2026-12-08 | F52 (yuklash) | server action 1 MB chegarasi | yuklash `POST /api/brands/<id>/products` (multipart, 20 tagacha, 15 MB/rasm) | MINOR |

## M-D (2026-12-08)
- F5 "data/brands/{slug}/ papkasi" — MINOR: D43 bo'yicha yagona manba DB; fayllar `DATA_DIR/media/<slug>/files/`, agent uchun run papkasiga yoziladi.
- F6 "suggested qiymatlar Brand Kit bo'sh maydonlariga" — MINOR: brand-analyst sxemasida `suggested` maydoni yo'q; hozir Brand Kit'ga avtomatik hech narsa yozilmaydi (to'lgan maydon o'zgarmasin qoidasi buzilmaydi). Kerak bo'lsa sxemaga qo'shiladi.
- Brend sozlamalari S3 da 4 tab + Mahsulotlar (F52) + "Sozlamalar" modal (prototip bo'yicha).
- Sana/son formatlash o'z funksiyamiz (`lib/fmt.ts`), Intl emas — server/brauzer bir xil chiqishi uchun.

## M-E (2026-12-08)
- R15 "Haqiqiy natija (history) faollikdan ustun" — MINOR: hozir metrikalar yo'q; G bosqichida (natijalar kiritilgach) qo'shiladi.
- Strateg mavzulari sanasiz (faqat hafta) keladi — sanani platforma kodi qo'yadi (calendar-planner o'chiq, D40).
- Kalendarda telefonda sudrash yo'q (HTML5 drag) — telefonda sana SMM reja jadvalidan o'zgartiriladi.

## M-H (2026-12-08)
- H G dan oldin qurildi: Dashboard (G) moliya raqamlariga tayanadi.
- Grafik — o'z SVG'imiz (Recharts qo'shilmadi: bitta grafik uchun og'ir kutubxona keraksiz).
- Ko'rsatish valyutasi hozir cookie'da; I bosqichida foydalanuvchi sozlamasiga (prefs) ko'chiriladi.
- AI obuna narxi hozir Moliya ekranida (faqat Admin); I bosqichida Sozlamalar → Tizim ga ham qo'yiladi.
- R18 avto yozuv o'chirilsa shu oy uchun qayta yaratilmaydi (AppMeta `contract_auto:{brand}:{oy}`) — aks holda o'chirib bo'lmas edi.
- R2: AI narxi faqat shu oyda run bo'lgan brendlarga bo'linadi; oyda umuman run bo'lmasa AI xarajati 0 (SPEC "jami 0 → 0").

## M-G (2026-12-08)
- "Kerakli materiallar" bloki: mahsulot ma'lumoti kerak (needs_info) + agent ishi xato bilan tugagan kontent. Syomka (filmed) reels uchun video yuklash hali yo'q — shuning uchun u blokka qo'shilmadi (aks holda yechib bo'lmas edi). Video yuklash keyin qo'shiladi.
- Hisobotdagi "agent ishlari soni" faqat ekranda (rahbarga), PDF'da yo'q — results-analyst qoidasi: brend hisobotida AI eslatilmaydi.
- results-analyst 3 tadan ko'p tavsiya bersa, birinchi 3 tasi olinadi; xulosa 120 so'zdan oshsa qisqartiriladi.
- R15 "haqiqiy natija faollikdan ustun" — metrikalar endi bor, lekin joylash soati bo'yicha yetarli statistika yig'ilgach (≥ 3 oy) qo'shiladi; hozircha faollik jadvali.
- Mentor Dashboard'da SVG (three.js yuklanmaydi), faqat voqea bo'lganda.

## M-I (2026-12-08)
- Interfeys tili almashtirgichi J bosqichida (uz/ru) "Til va valyuta" tabiga qo'shiladi.
- Ko'rsatish valyutasi cookie'da qoladi (har qurilmada alohida), kurslar va sozlamalar bazada.
- AI obuna narxi ikki joyda tahrirlanadi (Moliya va Tizim) — bitta qiymat (AppMeta).
- Zaxiradan Session jadvali chiqarilmaydi: tiklashdan keyin hozirgi kirish saqlanadi.
- Shablon faqat sozlamalarni ko'chiradi (paket, kechki oyna, chegara, og'irliklar, ko'rinish) — kontent, moliya, foydalanuvchilar yo'q; yangi agentlik nusxasi uchun.
- Tiklash formasi onSubmit bilan: noto'g'ri tasdiq so'zida tanlangan fayl o'chib ketmaydi (React form action formani tozalardi).

## M-J (2026-12-08)
- Tarjima usuli: har komponentga t() o'rniga bitta lug'at + brauzerda almashtirish (translator.tsx). Sabab: 4 500 qator UI'ni qayta yozmasdan to'liq qamrov; o'zbekcha kod o'zgarmaydi. React hydration buzilmasligi uchun faqat "jonlantirilgan" elementlarga tegiladi; ru'da sahifa lug'at qo'llanguncha yashirin (≤1.5 s).
- Mijoz tasdiq sahifasi (/p/…) cookie bo'yicha tilni oladi (login'siz).
- Oylik hisobot PDF/iframe tarjima qilinmaydi — u brend kontent tilida.
- Telefonda kalendar foydalanuvchi o'zi "Oy"ni tanlamaguncha Hafta ochiladi.
- PWA (D53) — M9 (HTTPS server) bosqichida.

## M10 Video montaj (2026-12-09)
- Render — ffmpeg (trim+concat, zoompan, eq/colorbalance, ASS subtitr libass bilan, loudnorm, sidechain ducking), Playwright emas: 60 s xom video bir necha soniyada/daqiqada, kadr-kadr HTML render kerak emas.
- Subtitr shriftlari — agents-pack/fonts (OFL, 14 ta TTF); ASS `fontsdir` bilan, kompyuter shriftlariga bog'liq emas (Windows'da ham bir xil).
- Whisper — @huggingface/transformers alohida jarayonda (agents-pack/scripts/transcribe.mjs), ONNX Next bundle'ga kirmaydi. Model segment vaqtlari beradi; so'z vaqtlari harf uzunligiga mutanosib taqsimlanadi (2–4 so'zli subtitr uchun yetarli). Standart Xenova/whisper-small (q8); WHISPER_MODEL bilan almashtiriladi.
- Reja kind="edit" sifatida `script` versiyasi: mavjud "ssenariy tasdig'i" oqimi, chat, versiyalar, Pipeline o'zgarishsiz ishlaydi. Vaqtlar manba video bo'yicha; normalizePlan vaqtlarni videoga qisadi va bo'laklarni tartiblaydi (agent xatosi videoni buzmaydi).
- Segmentlar faqat vaqt tartibida (qayta tartiblash yo'q) — kuchli o'rta jumla hook_text orqali boshga chiqadi.
- transcriber va montage-render — "local" model, AI ulushi (modelWeight) 0.
- Yuklash — PUT xom oqim (/api/montaj/upload, 600 MB), xotiraga to'liq o'qilmaydi; /media katta videoni bo'lak (Range) bilan beradi.
- Havola (D57) faqat kompyuterda yt-dlp bo'lsa; bo'lmasa namuna "MP4 kerak" holatida, shu kartadan MP4 yuklanadi.
- QA montajda render kadrlarini (6 ta JPG) o'qiydi.

## M10.1 — Ekspert video: ega skillari ulandi (2026-12-09)
- Tahlil: reel-motion-director (talking-head A-roll → reel) = eng mos; explainer-reel-editor ekran yozuvi + 3 storyboard uchun (Ekspert video uchun ortiqcha, keyin "Ekspert + ekran" sifatida); aziza-reel-maker boshqa shaxs brendi — ulanmaydi; reel-qa-critic = QA bahosi.
- Ulandi: agents-pack/.claude/skills/reel-motion-director (expert-editor), reel-qa-critic (qa-reviewer). expert-reel = platforma moslamasi (qoidalar → EDL maydonlari).
- Renderer: placement organic|ad (ad: subtitr/CTA y ≤ 1248), hook y ≥ 300, transition "scale" (kesimda 0.25 s scale-through), grade.grain, caption dim_others (urg'u 100 %, qolgan 62 %), subtitr 0.18 s so'nishi, ekspertda -14 LUFS / -1.2 dBTP.
- O'lchangan QA: kadr soni, LUFS, true peak, xavfsiz zona varag'i (qa-frames/safe-zone.jpg) → qa-reviewer; ekspertda 100 ballik reel-qa-critic bahosi (≥85 o'tadi).

## 2026-12-09 — M11 (SPEC v2.1)
- Qo'shimcha sifatida qurildi: yangi tablar/modellar, eski sahifa va oqimlar o'zgarmadi.
- Avto "lid" fakti = oy ichida joylangan kontentning ContentMetric.dms yig'indisi + qo'lda kiritilgan; obunachi = BrandMonthStat oxir − bosh.
- Reklama siyosati (daromad va'dasi, tibbiy da'vo, biznes imkoniyati) regex bilan platformada ham tekshiriladi; QA agentiga policy_hits beriladi; topilsa client_review/approved bloklanadi.
- seedM11 bir marta (AppMeta seed_m11): Sevara rubrikalari + kitStatus temporary, Greenleaf adsEnabled.
- Test stubga carousel/stories-designer qo'shildi (avval reklama karusel kreativi zanjiri stub'da sinalmas edi).

## 2026-12-09 — D10.1 O'zbek kirill interfeysi
- Til tanlovi 3 ta: UZ (lotin) · ЎЗ (kirill) · RU. Qiymat UserPrefs.lang/cookie "uzc", html lang="uz-Cyrl".
- Kirill alohida lug'at emas: translator.tsx ko'rinadigan UI matnini src/lib/uz-cyrl.ts bilan avtomatik o'giradi (yangi matn ham avtomatik qamraladi).
- Himoya: foydalanuvchi/agent kontenti ([data-notr], input/textarea, .caption, .md), havola, email, @handle, #hashtag, harf+raqam kodlari, KATTA qisqartmalar, texnik/brend nomlari (Content Lab, Instagram, Greenleaf...).
- Sinov: unit-uzcyrl 20/20, e2e-uzcyrl 25/25; to'liq regressiya 578/578.

## 2026-12-10 — M12 F59 Hamkorlar voronkasi (SPEC v2.2)
- Qo'shimcha: yangi menyu /hamkorlar, PartnerLead/PartnerKit, Brand.partnersEnabled (seed_v22: Sevara + Greenleaf). Eski sahifalar o'zgarmadi (nav'ga bitta havola).
- partners maqsadi (F60) endi avto: shu oyda `joined` bo'lgan lidlar + qo'lda.
- partner-kit natijasi platformada tekshiriladi (5 e'tiroz, 3 follow-up, 8 slayd, 3 post, D64 organik + tibbiy/kafolat) — buzilsa 1 marta qayta yozdiriladi.
- Lid o'chirish tasdiqsiz (bitta lid, qayta qo'shish oson) — MINOR.

## 2026-12-10 — M13 F62 Loyihalar (SPEC v2.2)
- Yangi menyu /loyihalar: 3 seed loyiha (Shaxsiy brend, Greenleaf jamoasi, SMM agentlik — seed_projects bir marta), ko'pi bilan 4; qo'shimcha loyiha (kind other) arxivlanadi, asosiy 3 tasi arxivlanmaydi.
- Hafta = ISO hafta (YYYY-Www, Toshkent vaqti). Haftalik fokus ≤3 ta, har biri ≤80 belgi; soat reja/fakt 0–168.
- R26: barcha loyihalar reja soati >40 → T66 ogohlantirish (bloklamaydi).
- Kartalar mavjud ma'lumotdan hisoblanadi (yangi hisob-kitob yo'q): shaxsiy → F60 maqsad halqasi + R7; jamoa → hafta lidlari/kechikkan/qo'shilgan; agentlik → Moliya mijoz foydasi, marja, qarzdorlar.

## 2026-12-10 — M14 F61 Jamoa akademiyasi (SPEC v2.2)
- Yangi menyu /akademiya: "Darslar" va "Jamoa" tablari. Seed (seed_academy bir marta): 7 dars, 1-dars to'liq namuna `ready`, 2–7 reja (outline) bilan `draft`.
- `academy-writer` agenti (Sonnet, faqat o'qiydi) brend = Sevara, company_knowledge = Greenleaf bilimi; natija doim `draft` (T67), rahbar o'qib "Tayyor" qiladi. Platforma tekshiruvi: matn ≥400 belgi, 3 savol, D64 organik + tibbiy/kafolat — buzilsa 1 marta qayta yozdiriladi.
- Tayyor darsni AI qayta yozmaydi (avval qoralamaga qaytariladi); matn <100 belgi bo'lsa "Tayyor" qilinmaydi.
- Jamoa a'zosi login'siz, faqat ism + boshlagan sana + bosqich (T65 minimal ma'lumot). Faqat `ready` darslar belgilanadi; birinchi belgi bosqichni Yangi → O'qiyapti qiladi.
- R27: progress = o'tilgan ready ÷ ready × 100 (butun), ready 0 → "—"; Loyihalar → jamoa kartasida a'zolar soni va o'rtacha progress.
- A'zoni o'chirish brauzer tasdig'i bilan (mavjud sahifalardagi kabi).

## 2026-12-10 — D71 Dashboard v3 (SPEC v2.3)
- Rahbariyat e'tirozi bo'yicha: zid signallar ("Hammasi joyida" + reja 0%), takror foyda kartasi, manfiy prognoz chalkashligi, moliya to'liq emasligi tuzatildi.
- R28 chegaralari (15 punkt, 10%, 30 kun, 20%, follow-up 1–2/3) — egaga taklif qilingan boshlang'ich qiymatlar, MINOR; ega o'zgartirishi mumkin. Qoidalar src/lib/health.ts, unit testlar bilan.
- Dashboarddagi "Hammasi joyida ✅" (kutayotgan ishlar satri) → "Kutayotgan ish yo'q ✅" — umumiy holat bilan adashmasligi uchun.
- 3 oylik prognoz faqat dashboarddan olib tashlandi (heroMoney hisoblashi qoldi).

## 2026-12-14 — v2.7-port P1: G'oyalar va Reja (PORT-V27 v2.7)
- MINOR: 3/3/1 davomiylik qoidasi faqat P1 da (G'oyalar «Avto» va 10 mavzuli reja). Zavod `ishlab` ning 3/2/2 qoidasi unit-zavod-ishlab bilan qulflangan — tegilmadi.
- MINOR: «Mening g'oyam» (source=owner) ga hook va ssenariy avtomatik yozilmaydi, faqat «Hook va ssenariy yozish» tugmasi bilan (manba 8584941). Zavod bank to'ldirish ishlari owner g'oyalarini o'tkazib yuboradi.
- MINOR: Yaratish (ishlab chiqarish) faqat tanlangan hook bilan ham ishlaydi (e2e-studio talabi); g'oyada ssenariy bo'lsa, u ishlab chiqarish matniga qo'shiladi, zanjirdagi ssenariy tasdig'i (avval ssenariy, keyin ishlab chiqarish) o'zgarmaydi.
- MINOR: hook tanlash Sevara uslubida bitta (manba 1–3 ta emas) — mavjud pickHook/produceIdea oqimi saqlandi.
- MINOR: G'oya manbasi natijasi bankka yoziladi va darhol 10 mavzuli reja (⚡ reyting: 7 kun + 3 zaxira) tuziladi. Yakshanba avtopiloti ham shu reytingli rejani tuzadi (FACTORY_SCHEDULER=0 da o'chiq).
- MINOR: Reja «Haftani tasdiqlash» faqat 7 kun mavzularini ishlab chiqarishga beradi (mavjud approveWeek); zaxira mavzu faqat «Video»/«Karusel» bosilganda ketadi (rejadagi kuni bo'lmasa — ertangi sana).
- MINOR: cf-dnk qoralamasi Sevara «Saqlash»ni bosmaguncha agents-pack/brands/<slug>/dnk.md ga yozilmaydi; oldingi fayl CfBrandProfile.dnkPrev da saqlanadi.
- MINOR: savolnomadan ochilgan yangi brend zanjiri pauzada boshlanadi (CfSetting.enabled=false) — Sevara DNK'ni ko'rib, o'zi yoqadi.
- MINOR: manba'dagi «⚡ HOZIROQ VIDEO YASASH», Flow/Premium navbat, manba diktor ovozi, Telegram xabarlari ko'chirilmadi (integratsiyalar yo'q); savolnomada «manba diktor ovozi» varianti olib tashlandi, «Loyiha» → «Brend».
- MINOR: manba emoji (🥇, 📚, 🪝) o'rniga raqamli o'rin belgilari va SVG ikonlar; ⚡ belgisi qoldi (brief talabi).
- MINOR: yangi ichki (Sevara uchun) matnlar manba matnlaridan moslashtirildi; RU tarjimalari src/lib/i18n-ru-bq-p1.ts da. Mijozga ko'rinadigan yangi matn yo'q.
## 2026-12-14 — v2.7-port P2 «Kontent oqimi» (docs/PORT-V27.md)
- Holat faqat yangi jadvallarda: KfItem, KfNote, KfIdea, KfTrack, KfBrand (migratsiya `20261214034053_bqp2_kontent`, faqat CREATE TABLE). Mavjud jadvallarga ustun qo'shilmadi.
- Sifat darvozasi (3 s testi + fakt, BITTA Claude chaqiruvi, WebSearch bilan) Sevara ssenariyni tasdiqlaganda, renderdan oldin ishlaydi. manba ssenariyni joyida o'zgartirib davom etardi; bizda 8-qoida (ssenariy tasdig'i) bo'yicha darvoza o'zgartirsa — yangi versiya (`kf-gate`), xabar va QAYTA tasdiq. Darvoza yozgan versiya qayta tekshirilmaydi (new_score bor) — bir versiyaga bitta chaqiruv. Darvoza xato bersa ishlab chiqarish to'xtamaydi (manba kabi). Montaj (video+ovoz) reellari darvozadan o'tmaydi — ssenariy yo'q. MINOR.
- Darvoza standart YONIQ (Sevara tugmasi bilan boshlanadi, Claude sarfi tasdiq bosilganda); Avtomatikada o'chiriladi. Kechki avtopilot, haftaning eng zo'r reeli, avto qayta urinish — standart O'CHIQ, FACTORY_SCHEDULER=0 bo'lsa umuman ishlamaydi. MINOR.
- Caption 3 variant: faqat video yo'q paytda taklif qilinadi; tanlov copywriter natijasini deterministik almashtiradi (instagram.caption/hashtags/first_comment). Tanlanmagan bo'lsa, render bilan parallel 3 variant yoziladi va Shablonlardagi standart (yoki 1-) variant avto tanlanadi (manba on_produce). Matnlar manba yorliqlari: «Qisqa va zarbali / Hikoya ohangida / Savol bilan». MINOR.
- Kechki avtopilot "tasdiqlangan g'oya" = bankdagi ★ VA hook tanlangan reels g'oya; natija ssenariy (tasdiqni kutadi), ≤3/kecha, 07:30 hisobot. MINOR.
- Motion videolar ovozsiz → sifat ballida «Ovoz» qismi baholanmaydi, jami 100 ga keltiriladi. MINOR.
- Savat = yumshoq o'chirish (KfItem.trashedAt); rejadagi sana olib tashlanadi (kalendardan chiqadi), «Qaytarish» sana/vaqtni qaytaradi. Haqiqiy o'chirish yo'q. MINOR.
- Shablonlar = tayyor StyleRef uslublari (★ sevimli — har reelga ilhom; «Keyingisiga» — bitta keyingi reel) + standart caption uslubi. Musiqa faqat montaj renderida ishlatiladi (motion ovozsiz) — tanlov ContentItem.musicPath ga yoziladi (P3a montaj dvigateli o'qiydi). MINOR.
- IG to'r ko'rinishi Kontent sahifasida («Instagram to'ri» oynasi va muqova panelida); Reja (P1) va Bosh (P4) tegilmadi — `ZaxiraWidget` Bosh uchun eksport qilingan. MINOR.
- Natija kartasi va retention — qo'lda kiritilgan natija (Metrics) va o'rtacha ko'rish/ketish soniyasidan; IG Graph yo'q (PORT-V27 6-qoida). Retention saboqlari, 48 soatlik kartalar va haftaning eng zo'r reeli keyingi ssenariy yozuvchiga `lessons` sifatida beriladi. MINOR.
- O'tkazib yuborildi: #9 #10 #11 #17 #18 (integratsiyalar / kurs / robot) — topshiriq bo'yicha.
## 2026-12-14 — v2.7-port P3 «Videomontaj markazi + Uslub o'rgatish + montaj dvigateli» (docs/PORT-V27.md)
- Holat faqat yangi jadvallarda: MjAsset, MjJob, MjTemplate, MjSample (migratsiya `20261214044042_bqp3_montaj`, faqat CREATE TABLE). EditPlan/CaptionStyle ga faqat ixtiyoriy maydonlar (fx, face_band, sfx, broll, box_color, y, kw_*) — eski rejalar o'zgarishsiz render qilinadi. MINOR.
- Markaz `/studio/videomontaj`, Uslub o'rgatish `/studio/uslub` (Kontent yorliqlari, Content Lab 4-yorliq, Kontent sahifasidagi tugma). Expert/Montaj/Motion/Karusel mavjud zanjirdan o'tadi (reja tasdig'i — ega qoidasi saqlandi: markazda «Rejani tasdiqlash»); Caption/Format/Avto — markaz ishlari (AgentRun purpose `mj-*`, mavjud navbat). MINOR.
- Segmentatsiya/yuz modeli yo'q (Windows, Python'siz; HF bloklangan, MediaPipe — tflite): yuz chizig'i va 9:16 kuzatuv teri rangi evristikasi bilan, topilmasa standart chiziq (yuqori 14–50 %), subtitr iyakdan pastda. «So'z odam ortida» (behind_word) ulkan so'z sifatida yuzdan tashqarida chiziladi. Haqiqiy kompyuterda modelli variant keyin. MINOR.
- Zoom/punch-in standart O'CHIQ: faqat shablon `zoom_core`/`zoom>0` yoki o'rganilgan uslub kartasida zoom bo'lsa qoladi. Nutq himoyasi (<35 % tanilgan yoki <0,6 so'z/s) → pauza bo'yicha kesiladi, so'zma-so'z subtitr o'chadi, izoh rejaga yoziladi. Takroriy dubl: oldingi dubl olinadi, oxirgisi qoladi. MINOR.
- SFX faqat mahalliy kutubxonadan (`agents-pack/library/sfx` yoki SFX_DIR) — hozir bo'sh, UI halol bo'sh holat ko'rsatadi. B-roll: motion grafika (FX shisha karta) yoki o'z galereyasi/yuklangan fayl; Flow/AI generatsiya yo'q. MINOR.
- Shablon ko'rinishlari tanlangan video ustida 2,5 s, bir marta render qilinib MEDIA_DIR/<brend>/mj/pv da keshlanadi (kalit: video + shablon spec). Ko'rinish matni — videoning o'z so'zlari (transkript), bo'lmasa shablon nomi. MINOR.
- manba shablon nomlari neytral (`src/lib/montaj/data/expert.json`, «ega» → «ega», akkaunt/URL olib tashlandi); pro-montajyor tamoyillari `agents-pack/knowledge/pro-montaj.md` da odam/akkaunt nomisiz qayta yozildi. PT Serif (ParaType litsenziyasi) bankka olinmadi — 20 shrift OFL. MINOR.
- Uslub o'rgatish: Claude ishlamasa faqat o'lchovlardan qoralama («Claude ishlamadi» belgisi). O'rganilgan shablon o'z SKILL.md fayli bilan `agents-pack/.claude/skills/learned-<id>/` (git'ga kirmaydi — har kompyuter o'z bazasidan) va editor konvertiga `params.mj.learned_skill` bo'lib boradi. Havola faqat kompyuterda yt-dlp bo'lsa. MINOR.
- Yangi matnlar faqat ichki (ega/SMM) interfeys uchun; mijozga ko'rinadigan yangi matn yo'q. RU: `src/lib/i18n-ru-bq-p3.ts`. MINOR.
## 2026-12-14 — v2.7-port P5 «Kuzatuv akkauntlari + Analitika» (docs/PORT-V27.md)
- Joy: Analitika → yangi «👀 Kuzatuv» yorlig'i (`/analitika?tab=kuzatuv&brand=…`). Tepada o'z natijalarimiz KPI (ContentMetric, tanlangan oy), pastda kuzatuv akkauntlari. Brend tanlanmasa — halol izoh. Eski yorliqlar o'zgarmadi. MINOR.
- BITTA MANBA: kuzatiladigan ro'yxat = Tahlilchi sozlamasidagi raqobatchilar (CfInsight kind=config). Kuzatuvda qo'shish/o'chirish shu ro'yxatni yozadi; sozlamada qo'shilgan Instagram nomi Kuzatuvda darhol ko'rinadi. Instagram nomi bo'lmagan qatorlar ("Oddiy nom") sozlamada qoladi, kartaga chiqmaydi. Ro'yxatdan chiqarilgan akkaunt ma'lumoti (KzAccount) yashiriladi, Kuzatuvdan o'chirilsa — o'chadi. Chegara 20 ta (sozlama bilan bir xil; manba 40). MINOR.
- Ma'lumot faqat qo'lda, matn/JSON (kod o'qiydi, manba rival_import formati) yoki skrinshot (yangi agent `rival-scan`, rasmlar ish papkasidagi `screens/` ga ko'chiriladi, o'qilgach o'chiriladi). IG skan/scrape (manba scrape_meta), «Skan so'rash», Zernio — qurilmadi (4-qoida). Hisoblangan ko'rsatkichlar: o'rtacha ko'rish = videolar median'i (video yo'q bo'lsa qo'lda kiritilgan), «x» = video/median (kamida 3 video), 10 kundan eski — «N kun oldin». MINOR.
- Claude: `rival-report` (mode account — manba analyze; mode report — manba make_report, o'z natijalarimiz bilan solishtiradi). Faqat tugma bilan (avto ish yo'q). Hisobotdagi ro'yxatda yo'q akkaunt nomlari tashlanadi. MINOR.
- Uzatish: cf-analyst `params.tracked_accounts` va cf-ideagen G'oya manbasi (`source.tracked_accounts`, Raqobatchi/Birlashtirish; tanlangan raqobatchilar bo'yicha). Agent ko'rsatmalariga bitta qator qo'shildi. MINOR.
- O'z natijalar: «eng yaxshi format» (ER bo'yicha) va «eng yaxshi vaqt» (soat, o'rtacha qamrov) kamida 2 ta natija bo'lsa ko'rsatiladi, aks holda «—» va sabab. MINOR.
- Bosh vidjeti «kuzatuv» (standart ko'rinadi): hisobotning 1-xulosasi yoki eng ko'p ko'rilgan video, akkauntlar soni. MINOR.
- Yangi matnlar manba matnlaridan moslashtirilgan ichki (Sevara uchun) matnlar; RU — src/lib/i18n-ru-bq-p5.ts (mavjud tarjimalar ustidan yozilmaydi). Mijozga ko'rinadigan matn yo'q.

## 2026-12-14 — v2.7-port P6 «Jamoa: zanjir, trener, Nazoratchi, yordamchi» (docs/PORT-V27.md)
- Holat faqat yangi jadvallarda: JmEvent (yagona lenta uchun voqealar), JmEdit (prompt tahriri taklifi + arxiv: before/after). Migratsiya `20261214043929_bqp6_jamoa`, faqat CREATE TABLE. Sozlamalar AppMeta'da (`jamoa_trainer_weekly`, `jamoa_trainer_seen`, `jamoa_hr`). MINOR.
- Zanjir kartasi manba tartibida 12 qator: 11 agent bo'g'ini + «Sizning tasdig'ingiz». Sonlar bazadan (CfRule, StyleRef, CfInsight, CfIdea bank/maqsad, ssenariy, tanqid, KfItem sifat, ContentItem holatlari, ContentMetric, Nazoratchi hisoboti). «Joylash» bo'g'ini qo'lda (avto joylash yo'q — PORT-V27 6-qoida). MINOR.
- Trener darslari manba kabi darhol amalga kiradi — global CfRule (`@` yo'q, hamma brendga), har zanjir bo'g'ini konvertida `params.trainer_rules` sifatida boradi; bitta o'qitish darslarini «Darslarni qaytarish» bilan arxivlash mumkin. Prompt tahrirlari esa FAQAT Sevara tasdiqlagandan keyin qo'llanadi. MINOR.
- Prompt tahriri repo faylini o'zgartirmaydi: DATA_DIR/agent-overrides/<agent>.md ustqatlamasi, har ish papkasiga pack'dan keyin ustidan ko'chiriladi. «Qaytarish» `before` matnini tiklaydi (pack bilan bir xil bo'lsa ustqatlama o'chadi); keyinroq shu agentga boshqa tahrir qo'llangan bo'lsa qaytarish bloklanadi. MINOR.
- Trener uchun «uy» brendi = tanlangan yoki birinchi faol brend (AgentRun.brandId majburiy); darslar baribir global. Noma'lum agentli dars tekshiruvda xato hisoblanmaydi — shunchaki tashlanadi (qayta urinish = ortiqcha token). Haftalik trener standart O'CHIQ, FACTORY_SCHEDULER=0 bo'lsa ishlamaydi. MINOR.
- Nazoratchi tokensiz (manba hr.py): hisobot + tavsiya, o'zi hech narsani o'zgartirmaydi. Tavsiya tugmalari: qayta ishga tushirish (faqat cf-analyst/cf-ideagen), qotgan ishni to'xtatish, kuchliroq model (Opus — faqat Admin, D51). MINOR.
- Yordamchi SOZ oq ro'yxati 11 kalit (ko'rinish: mode/size/motion; brend: autopilot/zavod/bank/gate/night/best/retry; global: trener). Joylash vaqti SOZ'da yo'q — uni P2 hisoblaydi. Parol, model, kalitlar SOZ orqali o'zgarmaydi. OCH — faqat platforma ichidagi ma'lum ekranlar, javobda ko'pi bilan 1 OCH va 4 SOZ. MINOR.
- kf-gate modeli manba xaritasi bo'yicha Opus; kf-hooks/kf-captions/kf-best — Sonnet (agents.json, Sozlamalar → Tizim'da o'zgartiriladi). MINOR.
- AssistantFab Bosh'da Yordamchi chizig'i bor bo'lsa yashiriladi (CSS `:has`), boshqa sahifalarda qoladi. MINOR.
- O'tkazib yuborildi: manba montaj_scan (IG skanerlash — integratsiya, PORT-V27 6-qoida).

## 2026-12-14 — v2.7-port P7 «Umumiy studiya» (docs/PORT-V27.md)
- Yangi vositalar ishlari mavjud MjJob jadvalida (`tool` = deck/post/style/export), ijrochi AgentRun `us-*` (chain.ts → `umumiy/jobs.ts`). Videomontaj markazi ro'yxati bu ishlarni ko'rsatmaydi; Navbat hamma brend ishlarini (P3 ishlari ham) birga ko'rsatadi. Yangi jadvallar faqat UsStyle, UsKit, UsTemplate (faqat CREATE TABLE). MINOR.
- Brend-kit (UsKit) taqdimot («Brend-kit» dizayni) va muqovalarga qo'llanadi. Videomontaj karusel/motion avvalgidek Brendlar sahifasidagi `Brand.kitJson` ni ishlatadi (mavjud oqim o'zgarmaydi). UsKit bo'lmasa qiymatlar `Brand.kitJson` dan olinadi. MINOR.
- Uslub olish: havola faqat matn sifatida saqlanadi — sayt ochilmaydi, yuklab olinmaydi (integratsiya/skreyping yo'q, PORT-V27 6-qoida). Aniq tahlil uchun fayl yuklanadi. Claude ishlamasa karta faqat o'lchovlardan (halol belgi bilan). MINOR.
- Muqovalar media bo'lmasa ham brend-kit gradientida chiziladi (manba faqat media bilan). Taqdimotga rasm qo'yilmaydi (V1 da faqat matnli maketlar). MINOR.
- Formatlar — yangi lokal vosita (mavjud Videomontaj «Format» faqat 9:16 kuzatuv-kesish). MINOR.
- Shablonlar faqat 4 yangi vosita uchun (fayl tanlovi saqlanmaydi); Videomontaj o'z shablonlarini (Uslub o'rgatish) saqlaydi. MINOR.
- To'xtatish: Umumiy studiya ishi — navbatda yoki ishlayotganida; Videomontaj ishi — faqat navbatda va kontentga bog'lanmagan bo'lsa. MINOR.
- `pptxgenjs@4.0.1` qo'shildi (package.json + lock, serverExternalPackages). Bulut sinovida umumiy node_modules ga qo'lda ko'chirildi — integratsiyadan keyin `npm install` kerak. PDF mavjud Playwright chromium orqali. MINOR.
- Sozlama «Mavzu» (kun/tun) mavjud ModeToggle; caption/musiqa standarti Videomontaj markazida boshlang'ich tanlov (musiqa — shu kayfiyatdagi birinchi trek). MINOR.
