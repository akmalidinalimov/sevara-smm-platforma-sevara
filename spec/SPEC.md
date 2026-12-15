# SPEC: AI SMM Studio — SMM agentlik uchun AI kontent platformasi

| | |
|---|---|
| Versiya | 1.4 (mustaqil audit bo'yicha: Claude ishlatish modeli, quvvat, yagona zanjir, mijoz tasdig'i, Bugun, natijalar, moliya, scope qisqartirish) |
| Sana | 2026-12-07 |
| Holat | Ega tasdiqladi ("kod bosqichini boshla", audit: "hammasini bajar") · M0 tayyor, M1 kutilmoqda |
| Yechim turi | Mini platform (veb dashboard + AI agentlar jamoasi) |
| UI tili | uz-Latn va ru (yuqorida almashtirgich) |
| Mahsulot egasi / quruvchi | ishlab chiquvchi — super-admin |
| Birinchi mijoz | Bitta SMM agentlik (rahbari: Sevara Shuhratbekovna) |

**v1.4 da nima o'zgardi (qisqa):** mustaqil audit (`audit/AUDIT-smm-rahbar-2026-12-07.md`) bo'yicha. 1) Real ish faqat agentlikning o'z Claude obunasi yoki API kaliti bilan (D30, Anthropic qoidasi). 2) Quvvat: Sonnet standart, 2 parallel ish, kechki navbat, limit ogohlantirishi (D31). 3) Yagona ishlab chiqarish zanjiri kodda: format agenti → copywriter → QA → tasdiq (D32). 4) Mijoz tasdig'i — login'siz muddatli havola, `Mijozda` holati (D33–D34). 5) "Bugun" ekrani, mas'ul va muddat, joylash paketi (D35–D37). 6) Natijalarni qo'lda kiritish va to'liq oylik hisobot (D38). 7) Moliya: tranzit reklama budjeti, ichki brend, avtomatik shartnoma to'lovi, qarzdorlar, AI ulushi model og'irligi bilan (D39). 8) Scope qisqartirildi: smm-manager endi faqat buyruqni rejaga aylantiradi, trend/raqobatchi faqat berilgan material bilan, calendar-planner o'rniga kod, Brend yordamchisi, Batch rejim, ChatGPT tanlovi, UI'da prompt/model tahriri olib tashlandi (D40–D41). 9) Spec ↔ agentlar ziddiyatlari tozalandi (D43–D44). Eski bandlar bilan zid kelsa, **v1.4 qarorlari (D30–D46) ustun**.

**v1.3 da nima o'zgardi (qisqa):** ega tanlovi bilan reels videosi V1 da platformaning o'zida yaratiladi: yangi `motion-designer` agenti (14-agent) ssenariydan brend ranglaridagi animatsion videoni HTML/CSS ko'rinishida yozadi, platforma uni kadrma-kadr MP4 (1080×1920, 30 fps) ga render qiladi (D29, F36). Real kadrli AI video (Veo) va ovoz (TTS) — integratsiya bosqichi. Namuna: `video-namuna/greenleaf-reels.mp4`.

**v1.2 da nima o'zgardi (qisqa):** kontentning asosiy natijasi (stories/karusel/post → slaydlar, reels → ssenariy) bo'lmasa, uni tasdiqqa yuborish yoki tasdiqlash avval o'sha natijani avtomatik yaratadi, keyin o'zi tasdiqqa o'tadi (F33); har agent ishining jarayoni foizda va bosqich nomi bilan ko'rinadi (F34); yuqorida qo'ng'iroqcha — bildirishnomalar markazi (F35); reels video fayli V1 da yaratilmasligi aniq yozildi (D26). Batafsil: D26–D28, F33–F35, 13-bo'lim.

**v1.1 da nima o'zgardi (qisqa):** prototip (`spec/prototype.html`) tayyor va menyu unga moslandi; agentlar 13 ta (Content Lab + SMM jamoasi), har biri tayyor `.md` fayl (`agents-pack/`); har agent modeli alohida; moliyada $ va so'm; Content Lab'da G'oyalar sessiyasi, Kutubxona, tahrirlash chati va Brend yordamchisi; joylash vaqti auditoriya faolligi bo'yicha; ChatGPT ulanishi tartibi. Batafsil: D14–D25.

## 1. Summary
SMM agentlik rahbari uchun bitta veb platforma: u boshqaradigan har bir brend uchun alohida Brend profili (ma'lumot fayllari, instruksiya, Brand Kit, bilim bazasi), alohida Content Lab (AI agentlar kontent yaratadi) va alohida SMM bo'limi (reja, kalendar, media, hisobot) bo'ladi. Platforma kontent nazoratini, agentlik egasining vaqtini tejashni va har brend bo'yicha daromad/xarajat/foyda tahlilini bir joyga yig'adi. V1 da agentlar Claude Code (headless) orqali ishlaydi, avto joylash va tashqi integratsiyalar keyingi bosqichda, mijozga topshirilgandan keyin ulanadi.

## 2. Business context
ega platformani quradi va bitta SMM agentlikka topshiradi; kod, yangilash va takomillashtirish topshirilgandan keyin agentlik ishlab chiquvchisida. Platformadan agentlik rahbari foydalanadi, brendlar (agentlik mijozlari) platformaga kirmaydi. Agentlik bir nechta brendni yuritadi; har brendga oyiga post/karusel, reels va stories kerak. Hozir kontent g'oyasi, ssenariy, dizayn va rejalar turli joylarda (chat, Telegram, papkalar) yuritiladi, brend bo'yicha xarajat va foyda alohida hisoblanmaydi. Bu nusxa keyingi agentlik mijozlari uchun shablon bo'ladi (har agentlikka alohida nusxa, ma'lumotlar to'liq ajratilgan).

## 3. Problem and value
| ID | Muammo | Kategoriya | Hozirgi yo'qotish | Kutilgan foyda (TAXMIN) |
|----|--------|-----------|-------------------|--------------------------|
| M1 | Har brend uchun kontent reja, ssenariy, karusel, caption qo'lda tayyorlanadi | K9 | yengil paket (8 post/karusel, 4 reels, 12 stories) uchun ~2–4 kun ish (TAXMIN) | bir brend oylik paketi 1 kunda tayyor (TAXMIN) |
| M2 | Brend uslubi (rang, font, ovoz) har safar qaytadan tushuntiriladi, natija brendga mos chiqmaydi | K9 | ko'p tuzatish aylanishlari | Brand Kit + bilim bazasi har agentga avtomatik beriladi |
| M3 | Kontent holati (g'oya → tayyor → chiqdi) va tasdiq bir joyda ko'rinmaydi | K6, K7 | kechikish, unutilgan kontent | bitta kalendar va holatlar |
| M4 | Brend bo'yicha daromad, xarajat va foyda ko'rinmaydi | K7, K4 | qaysi brend zarar keltirishi noma'lum | har brend va umumiy foyda/marja dashboardda |

Raqamlar egasidan olinmagan — 1 oydan keyin real o'lchanadi (4-bo'lim).

## 4. Goals and success metrics
- Agentlik rahbari bitta brendning oylik rejasini va yengil paket kontent qoralamalarini platformada 1 ish kunida tayyorlay oladi (TAXMIN maqsad).
- Har kontent birligining holati va tasdiq tarixi kalendarda ko'rinadi.
- Har brend bo'yicha oylik daromad, xarajat, foyda va marja 1 ekranda ko'rinadi; umumiy dashboardda barcha brendlar solishtiriladi.
- Muvaffaqiyat (ega so'zi, 1 oydan keyin): "agentlik egasining vaqti tejaladi, brendlardan keladigan xarajat/foyda tahlil qilinadi, kontent nazorati — hammasi bitta platformada". O'lchov: rahbar 1 oy davomida brendlarni boshqa vosita (Excel, qog'oz) ishlatmasdan shu platformada yuritadi.

## 5. Solution and decisions
Tanlangan: Mini platform (veb dashboard) + fayl asosidagi AI agentlar jamoasi — bir nechta brend, rollar, kontent oqimi va moliya bitta joyda kerak; bot yoki oddiy dashboard buni qamramaydi.
Rad etilgan: Tayyor SMM vositalari (Hootsuite, Sprout, Later, Buffer) — o'zbekcha AI agentlar jamoasi, brend bilim bazasi va brend bo'yicha moliya yo'q, oylik obuna; SaaS (ko'p agentlik bitta platformada) — V1 uchun murakkab, ega har agentlikka alohida nusxa tanladi.

Decisions log (ega javoblari):
- D1 V1 = bitta agentlik uchun alohida nusxa; kod shablon bo'lib qoladi (keyingi agentlikka nusxa + sozlama).
- D2 Foydalanuvchi = SMM agentlik rahbari. Brendlar platformaga login bilan kirmaydi. Ichki tasdiqni rahbar qiladi; brend egasi login'siz havola orqali tasdiqlaydi (D33–D34, v1.4).
- D3 Ikki rol: `admin` (ega, to'liq boshqaruv va tizim sozlamalari), `client` (agentlik rahbari). Login/parol majburiy.
- D4 Har brendda alohida Brend profili, Content Lab va SMM bo'limi — umumiy aralash joy yo'q.
- D5 Agentlar V1 da Claude Code headless (`claude -p`) orqali ishlaydi. ishlab chiquvchi obunasi FAQAT ishlab chiqish va sinov uchun; real ish agentlikning o'z obunasi yoki API kaliti bilan (D30, v1.4); keyin Hermes. Agent ishga tushiruvchi (`AgentRunner`) almashtiriladigan modul.
- D6 Opus piksel video/rasm yaratmaydi: karusel va stories HTML → PNG qilib render qilinadi; reels uchun ssenariy, shot-list va video promptlar (inglizcha) beriladi. Motion (kod asosidagi animatsion video) — V1 da (D29, v1.3 da o'zgardi).
- D7 ChatGPT V1 da ulanmaydi (ega qoidasi: integratsiya oxirida). v1.4: "Kim yaratsin: Claude / ChatGPT" tanlovi olib tashlandi (D40) — har kontentda "Rasm prompti (EN) — nusxalash" tugmasi bor, rahbar rasmni ChatGPT'da yaratib Kutubxonaga yuklaydi. Integratsiya bosqichida AVVAL Codex CLI (ChatGPT obunasi bilan login, API'siz) sinaladi; rasm chiqarmasa — OpenAI API (`OPENAI_API_KEY`, har rasm pullik). Brauzer avtomatizatsiyasi ishlatilmaydi (beqaror, hisob bloklanish xavfi).
- D8 Avto joylash (Instagram, Telegram kanal) kerak, lekin OXIRGI bosqichda, mijozga topshirilgandan keyin. Umumiy qoida: avval asosiy tizim, tashqi ulanishlar doim oxirida.
- D9 Agentlar 14 ta (v1.3: + motion-designer), hammasi bitta jamoa (rollar takrorlanmaydi): Brend profili — brand-analyst; Content Lab (yaratuvchilar) — idea-refiner, reels-writer, carousel-designer, stories-designer, copywriter, qa-reviewer; SMM jamoasi (boshqaruv) — smm-manager (v1.4: buyruq → reja), strategist, calendar-planner (v1.4: o'chiq), results-analyst, competitor-analyst, trend-scout (v1.4: material rejimi). Ta'riflari tayyor: `agents-pack/.claude/agents/*.md`, umumiy qoidalar `agents-pack/CLAUDE.md`, javob sxemalari `agents-pack/schemas/*.json`. Motion agent V1 da (D29). Faol/o'chiq ro'yxati — D40.
- D10 Interfeys tili uz/ru, yuqorida almashtirgich. Kontent tili har brendda alohida (`uz`, `ru`, `uz+ru`).
- D11 Standart oylik paket: 8 post/karusel, 4 reels, 12 stories; har brendda mustaqil o'zgartiriladi.
- D12 Moliya moduli: daromad (shartnoma narxi, qo'shimcha xizmat, to'langan/qarz), xarajat (AI, xodim soat × stavka, reklama, boshqa), foyda va marja; V1 da qo'lda kiritiladi.
- D13 Sinov brendlari: "Sevara Shuhratbekovna" (rahbarning shaxsiy brendi) va "Greenleaf" (mahsulot sotuvi). Tafsilotlar soxta (10-bo'lim, Sample data).
- D14 Menyu (prototip bo'yicha): Dashboard (v1.6: Hero · 4 KPI · Brendlar kartalari, D47; "Bugun" → Vazifalar ekrani), Kalendar, Pipeline (Kanban; Batch rejim v1.4 da olib tashlandi), Content Lab, SMM, Analitika (tablar: Kontent natijalari | Moliya), Brendlar, Sozlamalar (v1.7, D48). Tepada: agentlik "SS" monogrammasi + "Sevara Shuhratbekovna SMM agentligi"; ranglar green-leaf.uz (#1DBD10, #23DC00, #00B018), shrift Work Sans. Greenleaf logosi faqat Greenleaf brend kartasida.
- D15 Har agent modeli `config/agents.json` da (admin fayl orqali o'zgartiradi; UI'da faqat ko'rish, v1.4). Boshlang'ich (v1.4, D31): Opus 5.5 — strategist, qa-reviewer, motion-designer; Sonnet 5.5 — qolganlari.
- D16 Valyuta: har pul yozuvi (daromad, xarajat, xodim stavkasi, shartnoma narxi) o'z valyutasida — so'm (UZS) yoki $ (USD) tanlanadi. Oylik kurs (1 $ = N so'm) qo'lda kiritiladi. Hisoblar so'mda (R14), ko'rinish tepadagi `so'm | $` almashtirgichi bilan hamma joyda (dashboard, brend, analitika) o'zgaradi.
- D17 Content Lab = 3 tab (v1.4): Studiya (g'oyalar qutisi, yaratuvchi agentlar, skillar, ishlar), Haftalik ishlab chiqarish (D41), Kutubxona. Brend yordamchisi olib tashlandi.
- D18 Kutubxona yagona: barcha tayyor kontent (karusel/stories render, reels ssenariy, caption) va yuklangan rasm/video Content Lab ichida. SMM'dagi alohida "Media kutubxona" yo'q — SMM undan havola oladi.
- D19 (v1.4 da D41 bilan almashtirildi) G'oyalar sessiyasi → "Haftalik ishlab chiqarish": oylik rejaning shu haftalik bandlari + tanlangan g'oyalar; reja bo'sh bo'lsa idea-refiner `session` rejimi to'ldiradi; joylash vaqtini platforma kodi qo'yadi (R15); har kontent D32 zanjiriga tushadi.
- D20 Tahrirlash chati: har kontent kartasida; o'sha kontentni yaratgan agent suhbatni eslab (`claude --resume`) tuzatadi; har javob AVTOMATIK yangi versiya, istalgan eski versiyaga bir bosishda qaytish; tasdiq oxirida "Tasdiqlash" bilan.
- D21 (v1.4: olib tashlandi, D40) Brend yordamchisi chati V1 da yo'q — faqat kontent kartasidagi tahrirlash chati (D20).
- D22 Joylash vaqti: auditoriya faolligi bo'yicha. V1 — rahbar Instagram Insights'dagi "Eng faol vaqtlar"ni oyiga 1 marta jadvalga kiritadi (7 kun × 6 slot, 0–3); platforma kodi (R15, v1.4) shundan va o'tgan natijalardan vaqt tanlaydi; ma'lumot bo'lmasa standart Toshkent vaqtlari. Instagram'dan avtomatik olish — integratsiya bosqichi.
- D23 Skillar: Content Lab'ga ega beradigan skillar `.claude/skills/<nom>/SKILL.md` ga qo'yiladi, `config/skills.json` da qaysi agent ishlatishi belgilanadi, Studiya'da yoqib-o'chiriladi va topshiriq bilan agentga beriladi.
- D24 SMM bo'limi: Oylik reja (+ Auditoriya faolligi jadvali), Oylik hisobot (natijalar bilan, D38), SMM jamoasi (v1.4: D40 bo'yicha — smm-manager buyruqni rejaga aylantiradi, results-analyst, trend-scout va competitor-analyst faqat berilgan material bilan; calendar-planner o'chiq; "So'nggi topilmalar", admin uchun "Agent modellari"). Raqobatchi tahlili faqat rahbar bergan havolalar va ochiq sahifalar bo'yicha (avtomatik kuzatuv/social listening emas).
- D26 (ESKIRGAN — D29 va D42 bilan almashtirildi) Reels'da V1 natijasi = ssenariy + kadr ro'yxati + Veo 3.1 Lite uchun inglizcha video promptlar + caption. Video faylning o'zi (MP4) V1 da avtomatik yaratilmaydi: tayyor video Kutubxonaga qo'lda yuklanadi. Avtomatik video yaratish — integratsiya bosqichi (2-bosqich), egaga vaqti kelganda eslatiladi.
- D27 Tasdiq faqat tayyor kontentga: asosiy natijasiz kontent `in_review`/`approved` ga o'tmaydi; o'rniga generator agent avtomatik ishga tushadi va natija tayyor bo'lgach kontent o'zi `in_review` ga o'tadi (QA bilan).
- D28 Bildirishnomalar V1 da faqat platforma ichida (qo'ng'iroqcha + toast). Telegram/email bildirishnoma — integratsiya bosqichi.
- D29 (v1.3, ega tanlovi) Reels videosi V1 da: `motion-designer` (Opus) ssenariy asosida bitta HTML kompozitsiya yozadi (faqat CSS animatsiya, `window.DURATION`, tarmoqsiz, brand-kit ranglari, subtitr); platforma Playwright Chromium bilan har kadrni (30 fps) olib ffmpeg orqali H.264 MP4 ga yig'adi. Real odam/joy kadrlari bo'lmaydi — kinetik tipografiya, shakllar, brend rasmlari. Ovoz V1 da yo'q (subtitr majburiy); musiqa ixtiyoriy (Kutubxonadagi lokal trek). Veo 3.1 Lite API va TTS — integratsiya bosqichi. D26 shu qaror bilan yumshatildi: MP4 endi V1 da bor, lekin AI kadrli emas.

### v1.4 qarorlari (audit, 2026-12-07) — eski bandlar bilan zid kelsa, SHULAR ustun
- D30 **Claude ishlatish modeli** (Anthropic rasmiy qoidasi, code.claude.com/docs/en/legal-and-compliance): obuna (OAuth) login faqat egasining oddiy foydalanishi uchun; boshqa foydalanuvchilar nomidan obuna orqali so'rov o'tkazish va Claude login/tokenlarini yig'ish taqiqlangan. Shuning uchun: ishlab chiquvchi obunasi faqat ishlab chiqish va sinov (mock + test). Agentlik real ishni boshlagan kundan (M8 qabul sinovidan oldin) platforma **agentlikning o'z hisobi** bilan ishlaydi: (a) agentlik rahbari o'z kompyuteri/serverida o'zgartirilmagan Claude Code'ga o'z obunasi (Max) bilan Anthropic oqimida kiradi (`claude` → `/login`), yoki (b) agentlikning Claude Console API kaliti `.env` dagi `ANTHROPIC_API_KEY` ga yoziladi (to'lov agentlikka). Ikkalasi ham bitta `ClaudeCliRunner` orqali ishlaydi (CLI API kalitni o'zi ishlatadi); `AnthropicApiRunner` 2-bosqichda. Obuna limitlari "oddiy individual foydalanish" uchun mo'ljallangan — oyiga 300+ run bo'lsa API kaliti tavsiya etiladi. Sozlamalar → "Claude ulanishi" (F44). Bu masala M1 dan oldin hal qilingan (M9 emas).
- D31 **Quvvat va navbat**: hisob — 1 brend ≈ 24 band × 3–4 run (format + copywriter + QA; reels'da + motion) ≈ 80–100 run/oy; 5 brend ≈ 450 run/oy. Qarorlar: standart model Sonnet 5.5, Opus 5.5 faqat strategist, qa-reviewer, motion-designer; `max_parallel_runs` = 2 (Sozlamalarda 1–3); "Kechasi bajarish" — paket 22:00–07:00 (Asia/Tashkent) oralig'ida ishlanadi; runner limit xatosini (usage/rate limit) taniydi → ish `queued` ga `retry_after` bilan qaytadi, yuqorida banner T51, ish yo'qolmaydi (F43).
- D32 **Yagona ishlab chiqarish zanjiri** (platforma kodi, LLM orkestr emas): format agenti (reels: reels-writer, `production=motion` bo'lsa + motion-designer; karusel/post: carousel-designer; stories: stories-designer) → copywriter (stories'dan tashqari) → qa-reviewer → `in_review`. **"Tayyor kontent" = asosiy natija + caption (stories'da shart emas) + QA.** Har qadam alohida `agent_run`; oldingisi `succeeded` bo'lmasa keyingisi boshlanmaydi; xato bo'lsa zanjir to'xtaydi, kartada "Xato — qayta urinish". F33 shu ta'rif bilan ishlaydi.
- D33 **Holatlar** (R11 yangilandi): `idea` → `draft` → `in_review` ("Ichki tasdiq") → `client_review` ("Mijozda") → `approved` ("Tasdiqlandi") → `published`. `changes_requested` manbasi: `internal` yoki `client`. Brend sozlamasi `client_approval` (standart: ha); "yo'q" bo'lsa `in_review` → `approved` to'g'ridan-to'g'ri. Rahbar mijoz Telegram'da tasdiqlagan bo'lsa "Mijoz tasdiqladi" ni qo'lda belgilay oladi.
- D34 **Mijoz tasdiq havolasi** (platformaning o'z sahifasi, integratsiya emas): login'siz, muddatli (standart 7 kun), faqat o'qish `/p/{token}`: tanlangan kontentlar (slaydlar, video, caption, sana-soat), har birida "Tasdiqlayman" va "Izoh qoldirish" (ism majburiy). Token ≥ 32 belgi tasodifiy, bekor qilinadi, har harakat `status_change` ga (`source=client_link`, mijoz yozgan ism). Sahifada boshqa brend, moliya, ichki izohlar, QA ko'rinmaydi. Havolani rahbar o'zi (Telegram) yuboradi.
- D35 **Mas'ul va muddat**: `content_item.assignee` (matn — menejer/dizayner/mobilograf ismi; brend sozlamasidagi jamoa ro'yxatidan yoki erkin), `content_item.due_date` (standart = `planned_date` − 2 kun). Filtr "Kimda nima kechikmoqda" (Pipeline va Bugun). Jamoa login'lari — V1.1.
- D36 **"Bugun" ekrani** = Dashboard'ning yuqori qismi (hero banner, "Faol brendlar" va "Agent ishlari" KPI olib tashlanadi): bugun joylanadiganlar (soat, brend, "Joylash paketi"), kechikayotganlar (`due_date` o'tgan, tayyor emas), mijozda > 48 soat osilganlar, ichki tasdiq kutayotganlar, kerakli materiallar (`[NARX]`, `[MAHSULOT FOTO KERAK]` belgili kontentlar), muddati o'tgan qarzlar. Pastda: bu hafta lentasi va oy KPI'lari. Bir ekrandagi barcha raqamlar bitta manbadan (R7, R8) — bir-biriga zid son bo'lmaydi.
- D37 **Joylash paketi** (avto joylashgacha qo'lda joylash): "Bugun"da va kontent kartasida tugma → oyna: media yuklab olish (PNG lar ZIP yoki MP4), caption nusxalash, hashtaglar alohida nusxalash (birinchi izoh uchun), sana-soat, "Joylandi" + havola (bir bosishda `published`).
- D38 **Natijalar** (V1 da qo'lda): har `published` kontentga `content_metric` (reach, views, likes, comments, saves, shares, profile_visits, follows, dms); brend-oy uchun `brand_month_stat` (followers_start, followers_end, dms_total). R16 ER. Oylik hisobot (F40): reja bajarilishi + natijalar jami va o'tgan oy bilan solishtirish (±%), top-3 kontent (ER), results-analyst xulosasi va keyingi oyga 3 tavsiya; PDF. Insights avtomatik olish — integratsiya bosqichi.
- D39 **Moliya tuzatishlari**: (1) `expense.category=ad_transit` "Mijoz reklama budjeti" — mijoz puli, R3/R4 ga kirmaydi, alohida "Tranzit" qatori; agentlik komissiyasi `income.type=ad_commission` (daromad). (2) Brend turi `client` | `internal` (agentlikning o'z brendi); `internal` mijozlar foyda reytingi va "Mijozlardan foyda"ga kirmaydi, xarajati umumiy moliyada "Agentlik marketingi" qatori. Sevara Shuhratbekovna = `internal`. (3) `brand.payment_day` (1–28): har oy 1-sanasida avtomatik `income_entry` (contract, unpaid, `due_date`); muddati o'tgan unpaid → "Qarzdorlar" (Bugun va Moliya). (4) AI ulushi run og'irligi bilan (R2, R19). (5) Moliya — bitta ekran (Analitika → Moliya) brend filtri bilan; brend profili va Dashboard faqat qisqa raqam + havola.
- D40 **Scope qisqartirish** (fayllar qoladi, V1 da o'chiq yoki cheklangan): smm-manager — faqat buyruqni amallar rejasiga (JSON) aylantiradi, bajarishni platforma kodi qiladi, ichma-ich agent chaqiruvi yo'q; trend-scout va competitor-analyst — faqat rahbar bergan material (havola matni, skrinshot, izoh) bilan, materialsiz ishga tushmaydi (T52), tarmoq yo'q; calendar-planner — o'chiq, joylash vaqtini kod hisoblaydi (R15); Brend yordamchisi chati, Batch rejim, "Kim yaratsin" tanlovi, Brand Kit'dagi "AI video/AI avatar kerak" — olib tashlandi; agent modeli va prompt tahriri UI'da yo'q (faqat ko'rish). 3D Mentor (SMM menejer oynasi) — ega qarori bilan QOLADI, faqat oyna ochilganda yuklanadi. V1 faol agentlar: brand-analyst, strategist, idea-refiner, reels-writer, motion-designer, carousel-designer, stories-designer, copywriter, qa-reviewer, results-analyst, smm-manager (buyruq → reja); material rejimida: trend-scout, competitor-analyst; o'chiq: calendar-planner.
- D41 **Bitta reja oqimi**: Oylik reja (strategist, SMM → Oylik reja) → Content Lab "Haftalik ishlab chiqarish": hafta tanlanadi → shu haftaning reja bandlari + G'oyalar qutisidan tanlanganlar; bo'sh bo'lsa "AI bilan to'ldirish" (idea-refiner `session`); rahbar tahrirlaydi → "Ishlab chiqarishga yuborish" (hozir yoki kechasi) → D32. Bitta oy uchun ikkinchi parallel reja yaratilmaydi.
- D42 **Reels ishlab chiqarish turi**: `content_item.production` = `motion` (motion-designer MP4) | `filmed` (syomka: mobilograf uchun ssenariy + shot-list + rekvizit, video keyin Kutubxonaga yuklanadi). Brend sozlamasi `reels_default_production` (standart `motion` — ega tanlovi D29); har kontentda almashtiriladi. Real yuz/mahsulot kerak bo'lgan reels uchun `filmed` tavsiya etiladi (audit 1.9).
- D43 **Agent ishlash muhiti** (R12 o'rniga): yagona haqiqat manbai — DB. Har run uchun `DATA_DIR/runs/{run_id}/` (standart `DATA_DIR=../ai-smm-data` — loyiha papkasidan TASHQARIDA) yaratiladi: `agents-pack` nusxasi (CLAUDE.md, `.claude/agents`, yoqilgan `.claude/skills`, `schemas`) + DB'dan `brands/{slug}/` (brand.md, instruction.md, brand-kit.json, knowledge.md, history.md, audience-activity.json, files/ matnlari) + `output/{run_id}/`. `claude -p` shu papkada ishlaydi — loyiha ildizidagi quruvchi CLAUDE.md va quruvchi agentlar aralashmaydi. Tool'lar: Read, Grep, Glob, Skill; Write faqat carousel-designer, stories-designer, motion-designer, brand-analyst (knowledge.md) va results-analyst (report.md) uchun va faqat `output/{run_id}/` ga; Bash, WebFetch, WebSearch, MCP taqiqlangan. Natija fayllarini runner DB/media'ga ko'chiradi; papka 7 kundan keyin o'chiriladi.
- D44 **Ziddiyatlar tozalandi** (yagona qiymatlar, agents-pack bilan bir xil): QA verdict `pass` | `pass_with_notes` | `fail` (`fail` ham yuborishni bloklamaydi, qizil ogohlantirish); karusel 3–10 slayd (standart 5–8); stories 1–6 kadr (standart 3–5); reels 15–90 s (standart 15–45); motion render 5–90 s; smm-manager `budget_runs` endi yo'q (D40). D26 o'rnini D29 + D42 egallaydi; "Motion agent — 2-bosqich" yozuvlari eskirgan.
- D45 **Sog'liq da'volari**: qa-reviewer matnda ham, video kompozitsiyada ham (ustidan chizish, ikonka) tibbiy/sog'liq da'volarini (allergiya, davolash, "100% xavfsiz") tekshiradi → issue `high`. Namuna video tuzatildi ("Allergiya" olib tashlandi).
- D46 **Shaxsiy ma'lumotlar**: O'zbekiston qonunchiligi fuqarolarning shaxsiy ma'lumotlarini mamlakat ichidagi serverda saqlashni talab qilishi mumkin — M9 da VPS joylashuvi yurist bilan tekshiriladi (taxmin: O'zbekistondagi hosting). Bu yuridik maslahat emas.
- D47 **Dashboard v1.6 (ega tasdig'i 2026-12-07, D36 o'rnini bosadi)** — kirish ekrani 5 soniyada 3 savolga javob beradi: pul qanday, ish qanday, mendan nima kutilyapti. 3 qavat: (1) **Hero** — salomlashuv + sana; katta raqam: shu oy agentlik foydasi (brend tanlangan bo'lsa — brend foydasi), $/so'm almashtirgichiga bo'ysunadi, o'tgan oyga nisbatan ↑↓ %; **ishonchlilik**: "Ma'lumot kiritilgan: N%" (R21), oyning 15-sanasigacha va N<100 bo'lsa yonida "Prognoz (3 oy o'rtachasi)"; bitta qizil qator "N ta ish sizni kutyapti →" (turlar bo'yicha qisqa sanoq) → Vazifalar ekrani, hech narsa bo'lmasa yashil "Hammasi joyida"; "Nima yaratamiz?" qatori (F47); kichik 2D Mentor (SVG, three.js yuklanmaydi) — faqat voqea bo'lsa jonlanadi va gapiradi (agent ishlayapti %, o'qilmagan bildirishnoma), bosilsa — o'sha kontent yoki Yarat chati. (2) **4 KPI** (mini grafik bilan): Foyda va marja (6 oy chizig'i), Qarzdorlik (muddati o'tgan, oylar ustunlari), Reja bajarilishi (% + "bugungi kun" belgisi — jadvaldan oldinda/orqada), Bu hafta joylanadi (7 kun ustunlari, nechtasi tasdiqlangan). (3) **Brendlar kartalari** — logo, turi, foyda va marja (ichki brendda — marketing xarajati), reja halqasi, qizil "kutyapti: N" (sababi bilan), bosilsa brend profili; oxirida "+ Yangi brend". "Bugun" ro'yxati **Vazifalar** ekraniga ko'chdi (menyuda emas — tepada qo'ng'iroqcha yonida "Vazifalar" tugmasi, qizil son bilan): 6 blok (D36) + bu hafta lentasi + so'nggi agent ishlari + oy rejasi halqasi. Formatlar donuti va Holatlar grafigi — Analitika → Kontent natijalari tepasida.
- D48 **Sozlamalar bo'limi (v1.7, ega tasdig'i 2026-12-07)** — menyuda "Agentlik" guruhida, 5 tab, har o'zgarish darhol qo'llanadi va saqlanadi (foydalanuvchi bo'yicha `user_prefs`): (1) **Ko'rinish** — 6 dizayn mavzusi (Greenleaf — standart, Okean, Premium qora-oltin, Minimal, Pastel, Terrakota), rejim yorug'/qorong'i/avto (tizimga qarab), shrift (Work Sans, Inter, Montserrat, tizim), matn o'lchami (kichik/o'rta/katta/juda katta — butun UI masshtabi), zichlik (keng/ixcham), yuqori kontrast, animatsiyalar yoq/o'chir (o'chsa — reduced-motion), Mentor yoq/o'chir (o'chsa — 3D umuman yuklanmaydi), "standartga qaytarish". Brendlar kontenti doim o'z Brand Kit'ida — platforma mavzusi unga ta'sir qilmaydi. (2) **Til va valyuta** — interfeys uz/ru, ko'rsatish valyutasi so'm/$, oylik kurslar jadvali (oxirgi 6 oy, qo'lda; avto CBU kursi — integratsiya bosqichi), $↔so'm kalkulyatori. (3) **Profil** — ism, lavozim (Dashboard salomlashuvi va menyu pastidagi profil), rasm (kvadratga kesib 160 px). **Login va parolni o'zgartirish Rahbarda YO'Q** (ega qarori 2026-12-07, D50) — profilda faqat "Login va parolni administrator o'zgartiradi" eslatmasi. (4) **Ish tartibi** — standart paket (yangi brendga qo'yiladi), kechki navbat soatlari (D31 oynasi endi sozlanadi), bildirishnomalar turlari bo'yicha (tasdiq, agent natijasi, muammolar), jim rejim (soatlar; qo'ng'iroqcha jiringlamaydi, xabar saqlanadi), oxirgi joyni eslab qolish, Ctrl+K. (5) **Tizim (faqat Admin)** — Claude ulanish holati + "Tekshirish" (ping), AI ishlatish chegarasi (oylik ishlar soni; 80% va 100% da bildirishnoma, ishlar to'xtamaydi) va AI xarajati (R2 uchun), agent modellari — Admin o'zgartiradi (D51), foydalanuvchilar (V1: Admin + Rahbar) — har biri uchun "Login / parol" (D50), barcha foydalanuvchilarning faol sessiyalari va chiqarish, zaxira nusxa yuklab olish/tiklash (JSON; real tizimda har kecha avto, M9), **sozlamalar shabloni eksport/import** (keyingi mijoz nusxasi uchun: ko'rinish, paket, navbat, bildirishnomalar, chegara — kontent va moliyasiz).
- D49 **Qulaylik** — Ctrl/⌘+K tezkor qidiruv (kontent sarlavhalari, brendlar, bo'limlar, amallar: Yarat, Yangi kontent, Vazifalar, rejim, valyuta, Sozlamalar tablari; ↑↓ Enter Esc), tepada "Ctrl K" tugmasi; platforma oxirgi ochilgan bo'limdan davom etadi. Kechiktirildi (ortiqcha): klaviatura yorliqlari to'plami, sevimlilar, yo'riqnoma turi, buyruq shablonlari; Telegram bildirishnoma — integratsiya bosqichi.
- D50 **Login va parol faqat Admin'da** (ega qarori 2026-12-07): Rahbar (mijoz) o'z login/parolini o'zgartira olmaydi — UI'da ham, API'da ham. Admin Tizim → Foydalanuvchilar'da istalgan foydalanuvchining loginini (3–32: a-z 0-9 . _ -, takrorlanmas) va parolini (≥ 8, harf+raqam, bcrypt) o'rnatadi; parol o'zgarganda shu foydalanuvchining barcha sessiyalari yopiladi; yangi parol egasiga chatdan tashqari xavfsiz yo'l bilan beriladi. Sessiyalar boshqaruvi ham faqat Admin'da. "Parolni unutdim" (email orqali tiklash) V1 da yo'q — Admin qayta o'rnatadi.
- D52 **Mobil (telefon) — mobile-first** (ega talabi 2026-12-07: mijoz telefondan ham ishlaydi). ≤760px da: pastki tab-bar (Bosh, Pipeline + tasdiq soni, markazda ✨ Yarat — ish ketayotganda aylanadi, Kalendar, Menyu → yon panel), header ixcham (sarlavha, Vazifalar, qo'ng'iroqcha, brend), kartalar bir ustunda (KPI va mavzular 2 ustun), jadvallar kartaga aylanadi (har qator = karta, ustun nomi yorliq), kalendar telefonda standart "Hafta" = kunlar ro'yxati, "Oy" = ixcham rangli chiziqlar; Pipeline ustunlari gorizontal surish (snap); barcha modallar va Yarat chati to'liq ekran; 3D Mentor telefonda yuklanmaydi (batareya/trafik); bosish zonalari ≥44px, kiritish maydonlari 16px (iOS zoom bo'lmaydi), safe-area (iPhone pastki chizig'i). Sinov: 360/390/430px, gorizontal surish yo'q.
- D53 **PWA (telefonga o'rnatiladigan ilova)** — tavsiya: alohida native ilova EMAS, PWA. Next.js'da `manifest.webmanifest` (nom, ikonka 192/512, theme-color), service worker (offline sahifa + statik kesh; ma'lumot keshlanmaydi), "Bosh ekranga qo'shish" ko'rsatmasi. HTTPS server talab qiladi → M9 (serverga ko'chirish) da yoqiladi. Push-bildirishnomalar — integratsiya bosqichi.
- D51 **Agent modellarini Admin sozlaydi** (ega qarori 2026-12-07; D40 dagi "UI'da model tahriri yo'q" bandini almashtiradi, prompt tahriri UI'da baribir YO'Q): Sozlamalar → Tizim → Agent modellari — har agent uchun model faqat ruxsat etilgan ro'yxatdan (`ALLOWED_MODELS`: sonnet, opus, haiku; server tekshiradi, boshqa qiymat rad etiladi), standartdan farqi belgilanadi, "standartga qaytarish" (tasdiq bilan). Har o'zgarish jurnalga (`model_changes`: agent, eski, yangi, kim, qachon) yoziladi va keyingi ishdan kuchga kiradi (navbatdagi va ishlayotgan run o'z modelida qoladi). Saqlash: `config/agents.json` (yoki `system_settings.models` — runner shu qiymatni `--model` ga beradi). Rahbar bu bo'limni ko'rmaydi va API'ga kira olmaydi. Opus tanlansa — UI ogohlantiradi: limit ~5× tez, AI ulushi og'irligi 5× (R19).
- D56 **Video montaj — namuna uslubida (v2.0, ega va uning mijozi talabi 2026-12-09)**: Content Lab'da yangi bo'lim "🎬 Video montaj", 2 tab: (1) **Uslubli montaj** — har qanday o'z videomiz namuna video uslubida montaj qilinadi; (2) **Ekspert video** — gapiruvchi ekspert (talking-head) videolari, alohida `expert-reel` skilli bilan. Namuna 1:1 nusxa EMAS — faqat uslub (ilhom): tezlik, kesimlar, subtitr ko'rinishi, ranglar, zoom, matn bloklari, hook tuzilishi, musiqa kayfiyati.
- D57 **Namuna manbai**: asosiy yo'l — MP4/MOV yuklash; havola qo'shimcha (kompyuterda `yt-dlp` bo'lsa yuklanadi, bo'lmasa "MP4 qilib yuklang" deyiladi — Instagram ko'pincha bloklaydi). Namuna → "Uslub kartasi" (style-analyst, Sonnet) → brendda saqlanadi va qayta ishlatiladi.
- D58 **Subtitr — kompyuterda Whisper** (ega tanlovi): lokal, bepul (`@huggingface/transformers`, model `WHISPER_MODEL`, standart `onnx-community/whisper-small`, birinchi ishda yuklanadi). O'zbekcha aniqligi o'rtacha — subtitr matni tasdiqlashdan oldin tahrirlanadi. Pullik STT (Scribe) yo'q.
- D59 **Avval reja, keyin render** (ega tanlovi; reels qoidasi bilan bir xil): montaj rejasi (uslub kartasi, saqlanadigan bo'laklar, subtitrlar, zoomlar, matn bloklari, rang) ko'rsatiladi → ega tasdiqlaydi yoki chatda o'zgartiradi → MP4 render (ffmpeg: kesish, 9:16, zoom, rang, ASS subtitr, ixtiyoriy musiqa + ducking) → kopirayter → QA (render kadrlarini ko'radi) → ichki tasdiq.
- D60 Montaj natijasi oddiy reels kontenti (format `reels`, production `montage` | `expert`): kalendar, Pipeline, mijoz havolasi, joylash paketi, versiyalar bir xil ishlaydi. Shriftlar faqat ruxsat etilgan ro'yxatdan (agents-pack/fonts, OFL).
- V1.1 (keyingi, integratsiya emas): syomka rejasi (kim/qachon/qayerda/rekvizit), mijozdan materiallar so'rovi, rad etilgan/maqtalgan kontent kutubxonasi (Do/Don't), stories shablon + tezkor to'ldirish, jamoa login'lari.

- D25 Har agentning natijasi qat'iy JSON sxemaga mos kelishi shart (`--json-schema`); sxemaga mos kelmasa — 1 qayta urinish, keyin `failed`.

## 6. Scope
**V1 da bor:**
1. Login (email + parol), 2 rol, parolni o'zgartirish.
2. Agentlik dashboardi: yuqorida "Bugun" (D36), pastda oy rejasi bajarilishi, tasdiq kutayotganlar, oylik foyda — raqamlar bir manbadan.
3. Brendlar: yaratish, tahrirlash, arxivlash.
4. Brend profili: ma'lumot fayllarini yuklash (.srt, .txt, .md, .pdf, .docx), instruksiya, Brand Kit (rang, font, logo, uslub), bilim bazasi (brand-analyst yaratadi, qo'lda tahrir).
5. Content Lab (D17): Studiya (g'oyalar qutisi, yaratuvchi agentlar, skillar), Haftalik ishlab chiqarish (D41), Kutubxona (D18); natija versiyalari, tahrirlash chati (D20), eski versiyaga qaytish.
6. Karusel (1080×1350) va stories (1080×1920) slaydlarini Brand Kit bo'yicha HTML'dan PNG ga render qilish, ZIP yuklab olish.
7. SMM bo'limi (D24): oylik reja (strategist) + auditoriya faolligi (D22), oylik hisobot (natijalar bilan, sahifa + PDF, D38), SMM jamoasi (D40). Kalendar va Pipeline (Kanban, mas'ul/muddat filtri) — asosiy menyuda.
8. QA tekshiruv (qa-reviewer) "Tasdiqqa yuborish" paytida avtomatik.
9. Tasdiqlash: ichki tasdiq (rahbar) → mijoz tasdiq havolasi (D33–D34) → tasdiqlandi; izoh bilan qaytarish. Yagona zanjir D32. Joylash paketi (D37). Natijalarni qo'lda kiritish (D38).
10. Moliya (Analitika → Moliya tabi, yagona ekran): brend bo'yicha daromad/xarajat yozuvlari, tranzit reklama budjeti, ichki brend, avtomatik shartnoma yozuvi va qarzdorlar (D39), xodim soatlari, AI xarajati ulushi, foyda/marja, umumiy moliya; har yozuv so'm yoki $ da, oylik kurs, ko'rinish almashtirgichi (D16).
11. Admin sozlamalari: foydalanuvchilar, Claude ulanishi (F44), navbat (parallel, kechki rejim), agentlar va modellari (faqat ko'rish), skillar (D23), moliya sozlamalari, zaxira nusxa (backup) yuklab olish.
12. Ko'chirish: serverga o'rnatish va mijoz Claude obunasiga ulash (oxirgi milestone).

**V1 da YO'Q (qurma):**
- Instagram, Telegram, Facebook, TikTok, YouTube ga avto joylash va ulardan statistika olish.
- OpenAI / boshqa rasm yoki video generatsiya API (Veo, HeyGen, ElevenLabs).
- Real kadrli AI video (Veo 3.1 Lite API) va ovoz (TTS) — motion-video V1 da bor (D29).
- Brendlar uchun login'li portal (V1 da faqat login'siz tasdiq havolasi bor, D34).
- Click/Payme, bank, hisob-faktura (invoice) yaratish.
- Unified inbox (komment/DM), avtomatik raqobatchi kuzatuvi, social listening (competitor-analyst faqat berilgan havolalar bilan ishlaydi).
- ChatGPT/Codex CLI yoki OpenAI orqali rasm generatsiyasi (D7 — integratsiya bosqichi), Instagram Insights'ni avtomatik olish (D22).
- Ko'p agentlik (SaaS), ro'yxatdan o'tish, obuna to'lovi.
- Alohida `AnthropicApiRunner` (SDK) va Hermes runnerlari (faqat interfeys; agentlik API kaliti V1 da CLI orqali ishlaydi, D30).
- Jamoa a'zolari (menejer, dizayner) uchun alohida login va rollar (V1 da `assignee` matn maydoni bor, D35).
- v1.4 da olib tashlanganlar (D40): Brend yordamchisi chati, Batch rejim, "Kim yaratsin: Claude/ChatGPT" tanlovi, Brand Kit "AI video/avatar kerak", agent prompt/model tahriri UI, smm-manager ichma-ich agent chaqiruvlari, internetdan trend/raqobatchi qidiruvi.
- V1.1: syomka rejasi, mijozdan materiallar so'rovi, Do/Don't kutubxonasi, stories shablonlari.

**Keyingi bosqichlar (ega qoidasi: integratsiyalar oxirida, topshirishdan keyin):**
- 2-bosqich (integratsiyalar, topshirishdan keyin): ChatGPT rasm (avval Codex CLI, keyin OpenAI API — D7), Instagram + Telegram kanal avto joylash (Meta App Review bilan), Instagram Insights avtomatik (faollik va statistika), Motion agent (kod asosidagi reels).
- 3-bosqich: Hermes orkestriga ulash (`HermesRunner`), statistika va eng yaxshi joylash vaqti, jamoa rollari.
- 4-bosqich: ko'p agentlik (SaaS) varianti.

## 7. Users and roles
| Rol | Kim | Qurilma | Ko'radi | Qila oladi | Qila olmaydi |
|-----|-----|---------|---------|-----------|--------------|
| `admin` | ega | kompyuter | hamma narsa, Sozlamalar bo'limi | client qila oladigan hamma narsa + foydalanuvchi yaratish/bloklash/parolni tiklash, agent promptlarini tahrirlash, runner/model tanlash, moliya sozlamalari, backup yuklab olish, brendni butunlay o'chirish | — |
| `client` | SMM agentlik rahbari | kompyuter (asosiy), planshet | barcha brendlar, Content Lab, SMM, Moliya, o'z profili | brend yaratish/tahrirlash/arxivlash, fayl yuklash, agent ishga tushirish, kontent tahrirlash, tasdiqlash, moliya yozuvlari, o'z parolini o'zgartirish | Sozlamalar bo'limi, foydalanuvchilar, agent promptlari, brendni butunlay o'chirish |

Mijoz (brend egasi) — login'siz: faqat muddatli tasdiq havolasi sahifasi (D34), o'sha havoladagi kontentlarni ko'radi, tasdiqlaydi yoki izoh qoldiradi.
Kirish: ochiq ro'yxatdan o'tish yo'q. Birinchi ishga tushirishda `admin` hisobi `.env` dagi `ADMIN_EMAIL` va `ADMIN_INITIAL_PASSWORD` dan yaratiladi (birinchi kirishda parolni o'zgartirish majburiy). `client` hisobini admin yaratadi va vaqtinchalik parol beradi; client birinchi kirishda parolni almashtiradi. Bitta nusxada bir nechta `client` bo'lishi mumkin (hammasi bir xil huquq).

## 8. Screens and flows (approved prototype)
Vizual manba: `spec/prototype.html` — v3 (2026-12-07), bitta HTML fayl, demo ma'lumotlar bilan; agent natijalari prototipda namunaviy. Dizayn tizimi, ranglar, kartalar, animatsiyalar shundan olinadi. Farq bo'lsa: funksiya — shu bo'lim, ko'rinish — prototip.
Funksional manba: shu bo'lim.

Umumiy layout (prototip bo'yicha, D14): chap sidebar guruhlari — REJALASH (Dashboard, Kalendar, Pipeline), YARATISH (Content Lab, SMM), O'LCHASH (Analitika), AGENTLIK (Brendlar), pastda "Sozlamalar" (faqat admin) va foydalanuvchi menyusi. Yuqori panel: sahifa nomi va izohi, "Saqlandi" belgisi, valyuta `so'm | $` (D16), til `UZ | RU`, brend tanlagich ("Barcha brendlar" yoki bitta brend; "+ Yangi brend…"), "G'oya" va "+ Kontent" tugmalari, yorug'/qorong'i rejim. Content Lab va SMM brend tanlanmagan bo'lsa brend tanlash kartalarini ko'rsatadi. Til va valyuta tanlovi foydalanuvchi profilida saqlanadi.

> **v1.4 ekran o'zgarishlari (ustun):** S1 yuqorisi = "Bugun" (F38), hero banner va "Faol brendlar"/"Agent ishlari" KPI yo'q. S4 Content Lab = 3 tab (Studiya, Haftalik ishlab chiqarish F45, Kutubxona); Brend yordamchisi yo'q; "Kim yaratsin" ustuni yo'q, o'rniga "Rasm prompti — nusxalash". S7 Pipeline — faqat Kanban (+ `Mijozda` ustuni, mas'ul/muddat filtri). S8 hisobot — natijalar bilan (F40). S9 Brend moliyasi — Moliya ekraniga havola + qisqa raqam. S11 kontent kartasi — mas'ul, muddat, `production` (reels), "Mijozga yuborish", "Joylash paketi", "Natijalar" (published). S13 — faol agentlar D40, model jadvali faqat ko'rish. Yangi: **S14 Mijoz tasdiq sahifasi** `/p/{token}` (F37), **S15 Joylash paketi oynasi** (F39), **S16 Natija kiritish oynasi** (F40).

### S0 Login — hamma
- Elementlar: Email, Parol, "Kirish" tugmasi, til almashtirgich.
- Holatlar: xato login → T1; bloklangan → T2; birinchi kirish (`must_change_password`) → S0b.
### S0b Parolni o'zgartirish — hamma
- Maydonlar: Joriy parol, Yangi parol, Yangi parol (takror). Qoida V3. Muvaffaqiyat → T3, Dashboardga o'tadi.

### S1 Agentlik dashboardi — admin, client
- Oy tanlagich (standart: joriy oy).
- KPI kartalari: "Faol brendlar" (R9), "Tasdiq kutmoqda" (status `in_review` soni, barcha brendlar), "Oy rejasi bajarilishi" (R7, barcha brendlar o'rtacha emas — yig'indi bo'yicha), "Oylik foyda" (R5, barcha brendlar).
- Brend kartalari jadvali: ustunlar — Brend, Reja bajarilishi % (R7), Tasdiq kutmoqda, Agent ishlari (oyda, `succeeded`), Daromad (R3), Foyda (R5), Marja (R6). Qatorni bosish → S4 shu brend.
- "So'nggi agent ishlari" ro'yxati (oxirgi 10: brend, agent, holat, vaqt).
- Bo'sh holat: T4 + "Brend qo'shish" tugmasi.

### S2 Brendlar ro'yxati — admin, client
- Jadval: Logo, Nomi, Kontent tili, Holat (Faol/Arxiv), Yaratilgan sana. Filtr: Faol / Arxiv / Hammasi.
- "Yangi brend" → modal: Nomi (V1), Qisqa tavsif (V2), Kontent tili (`uz` / `ru` / `uz+ru`), Shartnoma narxi so'm (V4, 0 bo'lishi mumkin). Saqlash → T5, S3 ochiladi; oylik paket standart (R10).
- Qator menyusi: "Arxivlash" (T6 tasdiq), "Arxivdan chiqarish", "O'chirish" (faqat admin, T7 tasdiq — brend nomini yozib tasdiqlash).

### S3 Brend profili — admin, client (4 tab)
**Tab 1 "Ma'lumot fayllari"**: yuklash zonasi (V5), jadval: Fayl nomi, Turi, Hajmi, Yuklangan sana, "O'chirish". Tugma "Bilim bazasini yaratish" (brand-analyst, F6). Bo'sh: T8.
**Tab 2 "Instruksiya"**: markdown matn maydoni (brend ovozi, taqiqlar, majburiy elementlar), "Saqlash" → T9. Yordamchi matn: T10.
**Tab 3 "Brand Kit"**: Ranglar (Asosiy, Ikkinchi, Urg'u, Fon, Matn — har biri HEX, V6), Sarlavha shrifti va Matn shrifti (ro'yxatdan, 15-bo'lim), Logo (PNG/SVG, V7), Karusel uslubi (`minimal` / `bold` / `editorial`), Rasm uslubi (matn, masalan "yorug', tabiiy, mahsulot yaqin plan"), Brend ovozi (matn), Taqiqlangan so'zlar (vergul bilan), "AI video kerak" (ha/yo'q), "AI avatar kerak" (ha/yo'q), Oylik paket: Post/karusel, Reels, Stories (butun son 0–60, V8). Jonli ko'rinish: tanlangan rang va shriftlar bilan namunaviy karusel slaydi. "Saqlash" → T9.
**Tab 4 "Bilim bazasi"**: markdown muharrir (brand-analyst natijasi yoki qo'lda yozilgan), "Saqlash" → T9, oxirgi yangilangan sana. Bo'sh: T11.

### S4 Content Lab — admin, client (4 tab, D17)
Yuqorida tablar: "Studiya", "G'oyalar sessiyasi", "Kutubxona", "Brend yordamchisi" va tanlangan brend.
**Tab 1 Studiya**: (a) G'oyalar qutisi — "G'oya" modal: G'oya matni (V9), Manba (`mijoz` / `agentlik`), Format (ixtiyoriy). Ro'yxat: g'oya, manba, holat, "Mukammallashtirish" (idea-refiner, F9), "Ochish". (b) Agentlar jamoasi — 6 yaratuvchi agent kartasi (nomi, vazifasi, joriy modeli; QA'da "avto" belgisi). Kartani bosish → modal: kontent birligi (agent formatiga mos), Qo'shimcha izoh (V10), "Kim yaratsin" (Claude / ChatGPT / Claude + ChatGPT, D7), "Ishga tushirish" → T13. Bilim bazasi bo'sh → T14. (c) Skillar — ro'yxat (checkbox yoqish/o'chirish, nechta agent ishlatadi), "Skill qo'shish" izohi (D23). (d) Agent ishlari — Agent, Kontent, Holat (Navbatda / Ishlayapti / Tayyor / Xato), vaqt; xatoda T15 va "Qayta urinish".
**Tab 2 G'oyalar sessiyasi** (F25): chapda sozlama — Davr (`Hafta` / `Oy`), Boshlanish sanasi, soni: Post/karusel, Reels, Stories (standart = paket ÷ 4 hafta uchun, to'liq paket oy uchun; 0–40), Yo'nalish (ixtiyoriy matn), Kim yaratsin, "G'oyalarni yaratish". O'ngda jadval: ☑, Format (tanlov), Mavzu (tahrirlanadi), Hook (tahrirlanadi), Ustun, o'chirish; "Yana 4 ta"; pastda "{n} ta tanlangan · vaqt: auditoriya faolligi bo'yicha | standart" va "Ishlab chiqarishga yuborish" → T42.
**Tab 3 Kutubxona** (F26): filtrlar — Hammasi, Tayyor (approved+published), Karusel/post, Reels, Stories, Rasmlar, Videolar; qidiruv; "Rasm" va "Video" yuklash (V11; manba belgisi: ChatGPT / Google Flow / boshqa). Kartalar: birinchi slayd ko'rinishi yoki format belgisi, sarlavha, format, holat; bosish → S11. Bo'sh: T20.
**Tab 4 Brend yordamchisi** (F28): chat oynasi (foydalanuvchi o'ngda, Claude chapda, vaqt), tezkor tugmalar (masalan "Yangi yil uchun 5 ta stories g'oyasi", "E'tirozga javob", "Rubrika balansi"), kiritish maydoni (Enter — yuborish, Shift+Enter — yangi qator).

### S5 SMM — Reja — admin, client
- Oy tanlagich. "Oylik reja yaratish" (strategist, F8). Reja bor bo'lsa tugma "Rejani qayta yaratish" → T16 tasdiq.
- Jadval: Sana, Format, Ustun (content pillar), Mavzu, Hook, Holat. Qatorni bosish → S11. Bo'sh: T17.
- Yuqorida: reja hajmi va paket (masalan "Post/karusel 8/8 · Reels 4/4 · Stories 12/12").
- SMM tablari: "Oylik reja", "Oylik hisobot", "SMM jamoasi" (S13).
- Pastda "Auditoriya faolligi" kartasi (F30, D22): 7 qator (Du…Yak) × 6 ustun (08:00, 10:00, 12:30, 15:00, 19:30, 21:30), katakni bosish darajani aylantiradi (0 past → 3 eng yuqori), izoh: "Instagram → Professional panel → Auditoriya → Eng faol vaqtlar. Oyiga 1 marta kiriting." Kiritilmagan bo'lsa "Jadvalni boshlash" va standart vaqtlar izohi.

### S6 SMM — Kalendar — admin, client
- Ko'rinish: Oy / Hafta. Har kun katagida kontent kartochkalari (format belgisi, sarlavha, holat rangi).
- Holat ranglari: `idea` kulrang, `draft` ko'k, `in_review` sariq, `changes_requested` to'q sariq, `approved` yashil, `published` binafsha.
- Drag-drop: kartochkani boshqa kunga ko'chirish → `planned_date` yangilanadi (T18).
- Filtr: format, holat.

### S7 Pipeline — admin, client
- Tablar: "Kanban" (ustunlar = holatlar R11, kartani sudrab holatni o'zgartirish, format filtri, qidiruv, "Yangi kontent") va "Batch rejim" (boshlanish sanasi, davomiylik haftada, joylash kunlari, formatlar → "Slotlarni yaratish" → jadvalga mavzu/hook yozish yoki Strateg bilan to'ldirish → kalendarga qo'shish).
- (Eski "Media kutubxona" ekrani yo'q — D18, S4 Tab 3.)

### S8 SMM — Oylik hisobot — admin, client
- Oy tanlagich. Bloklar: formatlar bo'yicha reja vs tasdiqlangan vs joylangan (R8), joylangan kontentlar ro'yxati (sana, format, sarlavha, havola), agent ishlari soni.
- "PDF yuklab olish" (brend logosi va ranglari bilan, moliya YO'Q — brendga ko'rsatsa bo'ladi). Fayl nomi: `{brand-slug}-hisobot-{YYYY-MM}.pdf`.

### S9 Brend moliyasi — admin, client
- Oy tanlagich. KPI: Daromad (R3), Olingan (R3b), Qarz (R3c), Xarajat (R4), Foyda (R5), Marja (R6).
- "Daromadlar" jadvali: Turi (Shartnoma / Qo'shimcha xizmat), Izoh, Summa, Holat (To'langan / To'lanmagan), To'langan sana, amallar (tahrirlash, o'chirish T19). Tugmalar: "Shartnoma to'lovini yozish" (F17; shu oyda `contract` yozuvi bor bo'lsa → T21), "Daromad qo'shish".
- "Xarajatlar" jadvali: Kategoriya (AI / Reklama / Boshqa), Izoh, Summa; birinchi qator doim avtomatik "AI obuna ulushi (avto)" (R2, tahrirlanmaydi). "Xarajat qo'shish".
- "Xodim vaqti" jadvali: Ism, Rol, Soat, Stavka (so'm/soat), Summa (R1). "Qo'shish".
- v1.1: S9 va S10 bitta ekran — Analitika → "Moliya" tabi (brend tanlangan bo'lsa S9 jadvallari ham chiqadi). Yuqorida "1 $ = [kurs] so'm" maydoni (joriy oy, F24). Har qo'shish formasida "Summa" yonida valyuta tanlovi (so'm / $); Shartnoma narxi ham valyuta bilan. Jadvallarda yozuv o'z valyutasida ko'rsatiladi ($ yozuv ostida "≈ … so'm"); KPI, grafik va yig'indilar tepadagi `so'm | $` bo'yicha.

### S10 Umumiy moliya — admin, client
- Oy tanlagich. KPI: jami Daromad, Xarajat, Foyda, Marja (barcha faol va shu oyda yozuvi bor arxiv brendlar).
- Jadval: Brend, Daromad, Xarajat, Foyda, Marja, Qarz. Foyda manfiy bo'lsa qizil. Saralash: Foyda bo'yicha kamayish.
- 6 oylik grafik: oylar bo'yicha Daromad va Xarajat ustunlari, Foyda chizig'i.

### S11 Kontent birligi — admin, client
- Sarlavha (tahrirlanadi), Format, Rejadagi sana, Holat, Ustun, Mavzu, Hook.
- Tablar natija turlari bo'yicha (faqat mavjudlari): "G'oya" (idea-refiner), "Ssenariy" (reels-writer), "Slaydlar" (carousel/stories), "Caption" (copywriter), "QA". Har tabda: joriy versiya, "Versiyalar" ro'yxati (sana, agent, izoh) va "Joriy qilish", matn maydonlarini qo'lda tahrirlash ("Saqlash" → yangi versiya `manual`).
- "Slaydlar" tabida: slaydlar PNG ko'rinishi, "Qayta render", "ZIP yuklab olish" (`{brand-slug}-{item-id}-slides.zip`).
- "Izoh bilan qayta yaratish": izoh (V10) → shu tabning agenti qayta ishga tushadi, izoh promptga qo'shiladi (T13).
- Holat tugmalari (holatga qarab, R11): "Tasdiqqa yuborish" (→ QA avtomatik, F13), "Tasdiqlash", "Qaytarish" (izoh majburiy, V10), "Tahrirga qaytarish" (approved → draft), "Joylandi deb belgilash" (havola ixtiyoriy, V12).
- Izohlar tarixi: kim, qachon, matn.
- "O'chirish" (T19 tasdiq).
- v1.1 (D20): o'ng panel tepasida "Tahrirlash chati" — xabarlar tarixi, kiritish maydoni; yuborilganda joriy tabning agenti (`idea`→idea-refiner, `script`→reels-writer, `slides`→carousel/stories-designer, `caption`/`qa`→copywriter) navbatning BOSHIGA qo'yiladi, javobi avtomatik yangi versiya + agent xabari T43. "Versiyalar" ro'yxatida eski versiyada "Qaytarish" → o'sha versiya nusxasi yangi versiya bo'ladi (T44). Sarlavha qatorida reja sanasi + soati va (agar Claude emas bo'lsa) "Kim yaratsin" belgisi.

### S13 SMM jamoasi — admin, client (agent modellari — faqat admin)
- Tepada "SMM menejerga vazifa berish" → modal: Maqsad (5–1000 belgi), izoh "Limit: 12 ta agent chaqiruvi" → F29.
- Ogohlantirish qatori: haqiqiy platformada har tugma `claude -p --agent <nom>` orqali obunada ishlaydi.
- 6 agent kartasi (SMM menejer "boshliq" belgisi bilan, model nomi), bosish → ishga tushirish (strateg → reja; boshqalari → brend bo'yicha).
- "So'nggi topilmalar": trend-scout, competitor-analyst, results-analyst, smm-manager xulosalari (agent, sana, matn).
- "SMM jamoasi ishlari" ro'yxati.
- "Agent modellari" (faqat admin): 14 agent qatori — nomi, bo'limi, fayli (`<agent>.md`), model tanlovi (Opus 5.5 / Sonnet 5.5 / Haiku 5.5) → T45.

### S12 Sozlamalar — faqat admin
- **Foydalanuvchilar**: jadval (Email, Rol, Holat, Oxirgi kirish), "Foydalanuvchi qo'shish" (email V13, rol, vaqtinchalik parol avtomatik yaratiladi va BIR MARTA ko'rsatiladi T22), "Bloklash/Faollashtirish", "Parolni tiklash" (yangi vaqtinchalik parol, T22).
- **Agentlar**: 14 agent ro'yxati (model tanlovi S13 bilan bir xil, D15); har biri uchun system prompt (markdown) va "Saqlash"/"Standartga qaytarish" (T23 tasdiq). Prompt versiyasi saqlanadi (`agent_prompt.version`).
- **Runner**: `AGENT_RUNNER` joriy qiymati (faqat ko'rsatiladi, o'zgartirish `.env` orqali), Model (ro'yxat: `opus`, `sonnet` — Claude Code alias), Taymaut (daqiqa, 1–30, standart 10), "Runnerni tekshirish" (F21) → T24 yoki T25.
- **Moliya**: `ai_subscription_monthly_cost` (so'm, V4), Valyuta belgisi (standart "so'm").
- **Zaxira nusxa**: "Backup yuklab olish" (F22).

### Global behaviours
- Sessiya yo'q yoki tugagan → S0, so'ng avvalgi sahifaga qaytadi. Sessiya muddati: 7 kun faolsizlik.
- Ruxsat yo'q (client admin sahifasini ochsa yoki admin API chaqirsa) → 403 sahifa T26.
- Topilmagan yozuv / o'chirilgan brend / eskirgan havola → 404 sahifa T27.
- Server xatosi → toast T28, ma'lumot o'zgarmaydi.
- Saqlanmagan o'zgarish bilan sahifadan chiqish → brauzer tasdiq dialogi T29.
- Bir vaqtda tahrir: oxirgi saqlagan yutadi (V1), `updated_at` ko'rsatiladi.
- Uzun ro'yxatlar: jadvallar 50 qatordan sahifalanadi; kalendar o'z oyi bilan cheklangan.
- Arxivlangan brend: S2 da "Arxiv" filtrida; Content Lab va agentlar o'chiq (T30), moliya va hisobot ko'rinadi.
- Agent ishlayotgan paytda sahifani yopish ishni to'xtatmaydi; holat 3 soniyada yangilanadi (polling).
- Barcha o'chirishlar tasdiq dialogi bilan; tiklash yo'q (backup bor).
- Ro'yxat tartibi: brendlar A–Z; kontent sanasi bo'yicha o'sish; moliya yozuvlari yaratilgan vaqt bo'yicha.

### Text inventory
`{brand}` = brand.name, `{agent}` = agentning UI nomi (14-bo'lim), `{n}` kontekstdagi son, `{min}` qolgan daqiqa, `{error}` = agent_run.error_message (qisqa, maxfiy ma'lumotsiz), `{password}` = tizim yaratgan 14 belgili tasodifiy parol, `{runner}` = `AGENT_RUNNER`, `{model}` = `agent_model` sozlamasi, `{types}` va `{size}` = 10-bo'lim V5/V7/V11 dagi ruxsat etilgan turlar va MB.

| ID | uz | ru |
|----|----|----|
| T1 | Email yoki parol noto'g'ri. | Неверный email или пароль. |
| T2 | Juda ko'p urinish. {min} daqiqadan keyin qayta urinib ko'ring. | Слишком много попыток. Повторите через {min} мин. |
| T3 | Parol yangilandi. | Пароль обновлён. |
| T4 | Hali brend yo'q. Birinchi brendni qo'shing. | Брендов пока нет. Добавьте первый бренд. |
| T5 | Brend yaratildi. Endi ma'lumot fayllarini yuklang. | Бренд создан. Теперь загрузите файлы с информацией. |
| T6 | "{brand}" arxivlansinmi? Agentlar to'xtaydi, ma'lumotlar saqlanadi. | Архивировать «{brand}»? Агенты отключатся, данные сохранятся. |
| T7 | "{brand}" butunlay o'chiriladi: fayllar, kontent, moliya. Tasdiqlash uchun brend nomini yozing. | «{brand}» будет удалён полностью: файлы, контент, финансы. Для подтверждения введите название бренда. |
| T8 | Brend haqida fayllarni yuklang: .srt, .txt, .md, .pdf, .docx. | Загрузите файлы о бренде: .srt, .txt, .md, .pdf, .docx. |
| T9 | Saqlandi. | Сохранено. |
| T10 | Brend ovozi, nimalar mumkin emas, har postda bo'lishi shart narsalar. | Голос бренда, что запрещено, что обязательно в каждом посте. |
| T11 | Bilim bazasi bo'sh. "Ma'lumot fayllari" tabida "Bilim bazasini yaratish" ni bosing yoki o'zingiz yozing. | База знаний пуста. Нажмите «Создать базу знаний» во вкладке «Файлы» или заполните вручную. |
| T12 | G'oya qo'shildi. | Идея добавлена. |
| T13 | {agent} ishga tushdi. Natija tayyor bo'lganda shu yerda ko'rinadi. | {agent} запущен. Результат появится здесь. |
| T14 | Avval brend bilim bazasini to'ldiring — agentlar brendni shundan biladi. | Сначала заполните базу знаний бренда — агенты берут информацию оттуда. |
| T15 | {agent} ishni bajara olmadi: {error}. Qayta urinib ko'ring. | {agent} не смог выполнить задачу: {error}. Попробуйте ещё раз. |
| T16 | Reja qayta yaratilsinmi? Faqat "G'oya" holatidagi bandlar almashtiriladi, qolganlari saqlanadi. | Пересоздать план? Заменятся только пункты в статусе «Идея», остальные сохранятся. |
| T17 | Bu oy uchun reja yo'q. "Oylik reja yaratish" ni bosing. | Плана на этот месяц нет. Нажмите «Создать план на месяц». |
| T18 | Sana o'zgartirildi. | Дата изменена. |
| T19 | O'chirilsinmi? Bu amalni qaytarib bo'lmaydi. | Удалить? Это действие нельзя отменить. |
| T20 | Media yo'q. Render qilingan slaydlar shu yerga avtomatik tushadi. | Медиа нет. Готовые слайды появятся здесь автоматически. |
| T21 | Bu oy uchun shartnoma to'lovi allaqachon yozilgan. | Оплата по договору за этот месяц уже записана. |
| T22 | Vaqtinchalik parol: {password}. Uni hozir nusxalang — qayta ko'rsatilmaydi. | Временный пароль: {password}. Скопируйте сейчас — он больше не будет показан. |
| T23 | Prompt standart holatga qaytarilsinmi? | Вернуть промпт к стандартному? |
| T24 | Runner ishlayapti ✅ ({runner}, {model}). | Раннер работает ✅ ({runner}, {model}). |
| T25 | Runner javob bermadi: {error}. Claude Code o'rnatilganini va tizimga kirilganini tekshiring. | Раннер не ответил: {error}. Проверьте, что Claude Code установлен и выполнен вход. |
| T26 | Bu bo'lim uchun ruxsatingiz yo'q. | У вас нет доступа к этому разделу. |
| T27 | Sahifa topilmadi yoki o'chirilgan. | Страница не найдена или удалена. |
| T28 | Xatolik yuz berdi. Qayta urinib ko'ring. | Произошла ошибка. Попробуйте ещё раз. |
| T29 | Saqlanmagan o'zgarishlar bor. Chiqilsinmi? | Есть несохранённые изменения. Выйти? |
| T30 | Brend arxivda. Agentlardan foydalanish uchun arxivdan chiqaring. | Бренд в архиве. Чтобы использовать агентов, восстановите его. |
| T31 | QA: muammo topilmadi ✅ | QA: проблем не найдено ✅ |
| T32 | QA: {n} ta eslatma bor. Ko'rib chiqing — baribir yuborish mumkin. | QA: {n} замечаний. Проверьте — отправить всё равно можно. |
| T33 | Tasdiqlandi. | Утверждено. |
| T34 | Qaytarildi, izoh saqlandi. | Возвращено, комментарий сохранён. |
| T35 | Joylandi deb belgilandi. | Отмечено как опубликовано. |
| T36 | Navbatda: {n} ta ish oldinda. | В очереди: впереди {n} задач. |
| T37 | Fayl turi yoki hajmi mos emas. Ruxsat: {types}, maksimal {size} MB. | Неподходящий тип или размер файла. Разрешено: {types}, максимум {size} МБ. |
| T38 | Bu maydon majburiy. | Обязательное поле. |
| T39 | Noto'g'ri format. | Неверный формат. |
| T40 | Fayllar yo'q — avval kamida bitta fayl yuklang. | Нет файлов — сначала загрузите хотя бы один файл. |
| T41 | Backup tayyorlanmoqda… | Готовится резервная копия… |
| T42 | {n} ta kontent kalendarga joylandi va navbatga qo'yildi | {n} материалов добавлено в календарь и поставлено в очередь |
| T43 | v{n} tayyor — "{note}" bo'yicha yangilandi. Yoqmasa, versiyalardan oldingisini qaytaring. | v{n} готова — обновлено по «{note}». Если не нравится, верните предыдущую версию. |
| T44 | v{n} qaytarildi (yangi versiya sifatida) | v{n} восстановлена (как новая версия) |
| T45 | {agent}: {model} | {agent}: {model} |
| T46 | Kurs saqlandi: 1 $ = {rate} so'm | Курс сохранён: 1 $ = {rate} сум |
| T47 | ChatGPT rasmlari integratsiya bosqichida ulanadi. Hozir rasm promptlari nusxalanadi va rasm qo'lda yuklanadi. | Изображения ChatGPT подключаются на этапе интеграций. Пока промпты копируются, а изображения загружаются вручную. |
| T48 | Hali g'oya yo'q. Chapda sozlab, "G'oyalarni yaratish"ni bosing. | Идей пока нет. Настройте слева и нажмите «Создать идеи». |
| T49 | Bu filtrda hech narsa yo'q. | По этому фильтру ничего нет. |
| T50 | Maqsadni yozing | Укажите цель |

## 9. Functional requirements

**F1 Login va sessiya** (M1, backend-engineer, frontend-engineer)
- Trigger: S0 da "Kirish". Action: email+parol tekshiriladi (argon2/bcrypt hash), httpOnly secure cookie sessiya yaratiladi. 5 ta ketma-ket xato → 15 daqiqa blok (T2). Result: Dashboard yoki S0b.
- Acceptance: GIVEN to'g'ri client hisobi WHEN to'g'ri parol THEN S1 ochiladi; GIVEN 5 xato urinish WHEN 6-urinish (to'g'ri parol bilan ham) THEN T2.

**F2 Birinchi admin va parol almashtirish** (M1, backend-engineer)
- Trigger: ilova ishga tushganda `users` bo'sh. Action: `ADMIN_EMAIL`, `ADMIN_INITIAL_PASSWORD` dan admin yaratiladi, `must_change_password=true`. Result: birinchi kirishda S0b.
- Acceptance: GIVEN bo'sh DB WHEN ilova ishga tushadi THEN 1 ta admin bor; GIVEN `must_change_password` WHEN har qanday sahifa THEN S0b ga yo'naltiriladi.

**F3 Rol nazorati** (M1, backend-engineer)
- Har API so'rovida server tomonda rol tekshiriladi; admin endpointlari (`/api/admin/*`) client uchun 403.
- Acceptance: GIVEN client sessiyasi WHEN `GET /api/admin/users` THEN 403 va UI da T26.

**F4 Til almashtirish** (M1, frontend-engineer)
- `UZ | RU` bosilganda barcha UI matnlari `locales/uz.json` / `locales/ru.json` dan almashadi, `user.ui_lang` saqlanadi.
- Acceptance: GIVEN UI uz WHEN RU bosiladi THEN sidebar "Бренды" ko'rsatadi va qayta kirishda ru qoladi.

**F5 Brend CRUD va arxiv** (M1, backend-engineer, frontend-engineer)
- S2 modal → brand yaratiladi, `slug` nomdan (lotin, kichik harf, defis; takror bo'lsa `-2`), paket R10 standartlari, `data/brands/{slug}/` papkasi yaratiladi.
- Arxiv: `status=archived`. O'chirish (admin): DB yozuvlari va papka o'chiriladi.
- Acceptance: GIVEN "Greenleaf" WHEN yaratiladi THEN slug `greenleaf`, paket 8/4/12; GIVEN client WHEN o'chirish THEN tugma ko'rinmaydi va API 403.

**F6 Ma'lumot fayllari va brand-analyst** (M2, backend-engineer)
- Yuklash: V5. Har fayldan matn ajratiladi (srt — vaqt kodlari olib tashlanadi; pdf, docx — matn) va `source_file.extracted_text` ga saqlanadi.
- "Bilim bazasini yaratish": fayl yo'q → T40. Aks holda `brand-analyst` run (F7) → natija `knowledge_base_md` S3 Tab 4 ga yoziladi (avvalgisi `knowledge_base_history` ga), `suggested` qiymatlar Brand Kit dagi BO'SH maydonlarga taklif sifatida to'ldiriladi (to'lgan maydonlar o'zgarmaydi).
- Acceptance: GIVEN Greenleaf ga `greenleaf-about.srt` yuklangan WHEN "Bilim bazasini yaratish" THEN run `succeeded` va Tab 4 da "Auditoriya", "Mahsulotlar", "USP", "Kontent ustunlari" bo'limlari bor.

**F7 Agent runner (umumiy)** (M3, backend-engineer)
- Trigger: istalgan agent ishga tushirilganda. Action: `agent_run` (`queued`) yaratiladi → navbat (bir vaqtda 1 ta ish, qolganlari T36) → runner `runs/{run_id}/` vaqtinchalik papkada kontekst fayllarini yozadi (R12) → `AgentRunner.run()` chaqiriladi → javobdan JSON ajratiladi va agent sxemasi (zod) bilan tekshiriladi → xato bo'lsa 1 marta "faqat to'g'ri JSON qaytar" izohi bilan qayta urinadi → muvaffaqiyat: `succeeded`, natija tegishli joyga saqlanadi; aks holda `failed` + `error_message` (T15). Taymaut: `agent_timeout_min` (standart 10).
- Ilova qayta ishga tushsa `running` qolgan ishlar `failed` ("Server qayta ishga tushdi") bo'ladi.
- Acceptance: GIVEN soxta runner (`AGENT_RUNNER=mock`) WHEN 3 ta ish ketma-ket THEN ular navbat bilan bajariladi; GIVEN mock noto'g'ri JSON qaytarsa WHEN 2 marta THEN `failed` va T15.

**F8 Oylik reja (strategist)** (M3, backend-engineer, frontend-engineer)
- S5 "Oylik reja yaratish" → strategist run (kirish: R12 + oy + paket + o'tgan oy mavzulari). Natija: paketdagi soniga teng `content_item`lar (`idea`, `plan_item=true`, `planned_date` oy ichida, format, pillar, topic, hook).
- Qayta yaratish (T16): faqat shu oyning `plan_item=true` va `idea` holatidagi bandlari o'chiriladi va yangilari qo'shiladi; boshqa holatdagi bandlar qoladi va yangi reja soni = paket − qolganlar (formati bo'yicha).
- Natijadagi bandlar soni yoki formatlar taqsimoti paketga mos kelmasa — sxema xatosi (F7 qayta urinish, so'ng `failed`).
- Acceptance: GIVEN paket 8/4/12 WHEN reja yaratiladi THEN 24 band: 8 post yoki karusel, 4 reels, 12 stories; hammasi tanlangan oy sanalarida. GIVEN 3 ta band `draft` WHEN qayta yaratiladi THEN ular saqlanadi va jami 24 qoladi.

**F9 G'oyalar qutisi va idea-refiner** (M4)
- S4 modal → `content_item` (`idea`, `source`=client/agency). "Mukammallashtirish" → idea-refiner run → `content_version` kind `idea` (title, hook, angle, format_suggestion, key_points, cta); item `draft` ga o'tadi; format bo'sh bo'lsa `format_suggestion` dan to'ldiriladi.
- Acceptance: GIVEN g'oya "yangi yil chegirmasi" WHEN mukammallashtiriladi THEN S11 "G'oya" tabida hook va 3+ key point bor, holat `draft`.

**F10 Reels ssenarist** (M4)
- Kirish: item + joriy `idea` versiyasi (bo'lsa) + R12. Natija kind `script`: hook_0_3s, script bloklari (sec_from, sec_to, visual, voiceover, on_screen_text), shot_list, video_prompts_en (inglizcha), music_mood, cta, duration_sec (15–90). Ovoz matni brend kontent tilida.
- Acceptance: GIVEN reels band WHEN ishga tushadi THEN birinchi blok `sec_from=0`, `sec_to≤3`, video_prompts_en inglizcha va bo'sh emas.

**F11 Karusel va stories dizayner + render** (M4, backend-engineer)
- Natija kind `slides`: `slides[]` (index, html). Agentga Brand Kit CSS o'zgaruvchilari (`--c-primary`, `--c-secondary`, `--c-accent`, `--c-bg`, `--c-text`, `--f-heading`, `--f-body`, `--logo-url`) beriladi va faqat ulardan foydalanish talab qilinadi.
- Render: har slayd HTML sanitizatsiya qilinadi (script, iframe, tashqi URL taqiqlanadi — faqat lokal shrift va media), Brand Kit CSS bilan o'raladi, headless Chromium (Playwright) bilan PNG: karusel 1080×1350, stories 1080×1920. PNG lar `media_asset` (type `render`) bo'ladi.
- Karusel 3–10 slayd (standart 5–8), stories 1–6 kadr (standart 3–5) (D44); boshqa son → sxema xatosi (F7 qayta urinish).
- Acceptance: GIVEN Greenleaf Brand Kit (#2E7D32) WHEN karusel yaratiladi THEN 3–10 PNG 1080×1350, ZIP yuklab olinadi; GIVEN slayd HTML da `<script>` WHEN render THEN script olib tashlanadi.

**F12 Copywriter** (M4)
- Natija kind `caption`: kontent tili `uz` → `caption_uz`; `ru` → `caption_ru`; `uz+ru` → ikkalasi. Plus hashtags (5–15), cta. Brand Kit "Taqiqlangan so'zlar" ishlatilmaydi.
- Acceptance: GIVEN Greenleaf (`uz+ru`) WHEN caption THEN ikkala til bor, hashtaglar 5–15.

**F13 Tasdiqqa yuborish va QA** (M5)
- "Tasdiqqa yuborish" (faqat `draft` yoki `changes_requested`, kamida 1 natija versiyasi bor) → holat `in_review` → qa-reviewer run avtomatik (kirish: barcha joriy versiyalar + Brand Kit + instruksiya). Natija kind `qa`: verdict `pass` / `pass_with_notes` / `fail` (D44), issues[] (severity, field, message, fix). T31 yoki T32. QA yuborishni bloklamaydi (`fail` — qizil ogohlantirish). v1.4: QA odatda D32 zanjirining oxirgi qadami sifatida avtomatik ishlaydi.
- Acceptance: GIVEN caption da taqiqlangan so'z WHEN yuboriladi THEN QA `pass_with_notes` yoki `fail` va shu so'z issues da.

**F14 Tasdiqlash oqimi** (M5)
- R11 bo'yicha: "Tasdiqlash" → `approved` (T33); "Qaytarish" + izoh → `changes_requested` (T34); "Joylandi deb belgilash" (faqat `approved`) → `published`, `published_at`=hozir, `published_url` ixtiyoriy (T35). Har o'tish `status_change` ga yoziladi (kim, qachon, izoh).
- Acceptance: GIVEN `draft` WHEN "Joylandi" tugmasi THEN ko'rinmaydi; GIVEN `in_review` WHEN qaytarish izohsiz THEN T38.

**F15 Kalendar** (M5, frontend-engineer)
- S6 oy/hafta, drag-drop `planned_date` ni yangilaydi (T18), filtrlar.
- Acceptance: GIVEN 5-dekabrdagi band WHEN 10-dekabrga sudraladi THEN S5 jadvalida sana 10.12.2026.

**F16 Media → Kutubxona** (M4, v1.1: S4 Tab 3, F26 ga birlashtirildi)
- Avtomatik renderlar + qo'lda yuklash (V11), biriktirish, yuklab olish, o'chirish.
- Acceptance: GIVEN 50 MB .mp4 WHEN yuklanadi THEN kutubxonada ko'rinadi; GIVEN 300 MB WHEN yuklanadi THEN T37.

**F17 Moliya yozuvlari** (M6, backend-engineer, frontend-engineer)
- Daromad, xarajat, xodim vaqti CRUD (V4, V14). "Shartnoma to'lovini yozish" → `income_entry` (type `contract`, amount = `brand.contract_fee`, status `unpaid`); shu oyda bor bo'lsa T21; `contract_fee=0` bo'lsa tugma o'chiq.
- Acceptance: GIVEN Greenleaf dekabr WHEN shartnoma to'lovi 2 marta bosiladi THEN bitta yozuv va T21.

**F18 Moliya hisoblari va dashboardlar** (M6)
- S9, S10, S1 dagi raqamlar R1–R9 bo'yicha server tomonda hisoblanadi.
- Acceptance: 12-bo'lim misollari (Greenleaf, Sevara, jami) aynan chiqadi.

**F19 Oylik hisobot va PDF** (M6)
- S8 R8 bo'yicha; PDF Playwright `page.pdf()` bilan, A4, brend logosi va asosiy rangi, til = foydalanuvchi UI tili.
- Acceptance: GIVEN dekabrda 2 ta `published` WHEN PDF THEN ikkalasi ro'yxatda, moliya raqamlari yo'q.

**F20 Admin: foydalanuvchilar va agent promptlari** (M7; v1.4: promptlar faqat ko'rish, tahrir — `.claude/agents/*.md` fayli orqali, `agent_prompt` jadvali o'rniga fayl versiyasi (git))
- S12: foydalanuvchi qo'shish/bloklash/parol tiklash (T22). Bloklangan foydalanuvchi sessiyalari darhol o'chadi. Agent promptlari DB da (`agent_prompt`), standartlari `agents/defaults/*.md` fayllarida; saqlash yangi versiya yaratadi; har `agent_run` qaysi prompt versiyasi ishlatilganini yozadi.
- Acceptance: GIVEN client bloklandi WHEN u sahifani yangilaydi THEN S0.

**F21 Runner tekshiruvi** (M7)
- "Runnerni tekshirish" → runner'ga `{"ping":true}` qaytarishni so'raydigan qisqa so'rov (taymaut 60 s) → T24 yoki T25.
- Acceptance: GIVEN `claude` CLI o'rnatilmagan WHEN tekshiriladi THEN T25.

**F22 Backup** (M7)
- "Backup yuklab olish" → T41 → ZIP: SQLite fayli (online backup API orqali izchil nusxa) + `data/brands/` papkasi. Fayl nomi `backup-{YYYY-MM-DD-HHmm}.zip`. Avtomatik kunlik backup — M9 da serverda (15-bo'lim).
- Acceptance: GIVEN 2 brend WHEN backup yuklanadi va toza nusxaga tiklanadi (README dagi buyruq) THEN ikkala brend va kontent bor.

**F23 Ko'chirish: server va mijoz obunasi** (M9, setup-helper, backend-engineer)
- Serverga o'rnatish, HTTPS, avtomatik qayta ishga tushish, kunlik backup (03:00, oxirgi 14 ta saqlanadi), mijoz Claude akkaunti bilan serverda `claude` login, `.env` yangilash. Kod o'zgarmaydi.
- Acceptance: GIVEN laptop o'chiq WHEN rahbar domen orqali kiradi va reels ssenariy yaratadi THEN run `succeeded`; ertasi kuni backup fayli bor.

**F24 Valyuta va kurs** (M6, D16)
- Har pul yozuvida `currency` (UZS/USD). `exchange_rate` (oy, 1 USD = N UZS) Moliya tabida kiritiladi; oy uchun kurs bo'lmasa oxirgi oldingi oy kursi. Hisoblar R14 bo'yicha so'mda; ko'rinish `user.display_currency` bo'yicha.
- Acceptance: GIVEN kurs 12 850 va Greenleaf dekabrga $150 qo'shimcha daromad WHEN Moliya ochiladi THEN daromad 5 927 500 so'm; `$` bosilganda KPI $ da, jadvalda yozuv "$150 ≈ 1 927 500 so'm".

**F25 G'oyalar sessiyasi** (M4, D19) — v1.4: F45 bilan almashtirildi; quyidagi idea-refiner `session` mexanikasi F45 ichida "AI bilan to'ldirish" sifatida ishlatiladi.
- "G'oyalarni yaratish" → idea-refiner run `params.mode=session` (period, start, counts, direction, exclude_titles) → `session_ideas` qatorlari `idea_session_row` ga. "Yana 4 ta" → `params.more=4`. "Ishlab chiqarishga yuborish" → tanlangan qatorlar → platforma kodi R15 bo'yicha sana-soat qo'yadi (v1.4, calendar-planner o'chiq) → `content_item` lar (`source=session`, `planned_date`, `planned_time`, `engine`) → har biri format agentiga navbat (reels→reels-writer, stories→stories-designer, post/karusel→carousel-designer) → T42.
- Acceptance: GIVEN hafta, 2/1/3 WHEN yaratiladi va yuboriladi THEN 6 band shu hafta sanalarida, har birida soat bor va 6 ta run navbatda.

**F26 Kutubxona** (M4, D18) — S4 Tab 3: barcha natijali kontent + yuklangan media, filtr, qidiruv, `media_asset.source`.
- Acceptance: GIVEN 1 karusel render va 1 yuklangan video WHEN "Videolar" filtri THEN faqat video.

**F27 Tahrirlash chati** (M4, D20)
- Xabar → `chat_message` (user) → shu kontent va tab uchun agent run navbat boshida; runner shu `content_item` + `kind` ning oldingi Claude sessiyasini davom ettiradi (`--resume {session_id}`, yo'q bo'lsa yangi) va `chat` + `previous_version` beradi → natija yangi `content_version` (avtomatik joriy) + agent xabari T43. "Qaytarish" → tanlangan versiya nusxasi yangi versiya (T44).
- Acceptance: GIVEN karusel v1 WHEN "3-slaydni qisqartir" THEN v2 joriy, chatda 2 xabar; "v1 Qaytarish" THEN v3 = v1 mazmuni.

**F28 Brend yordamchisi** (v1.4: QURILMAYDI, D40) — brend konteksti bilan chat (`brand_chat_message`), natija DB ga yozilmaydi (faqat suhbat). Model: idea-refiner modeli.
- Acceptance: GIVEN Greenleaf WHEN savol yuboriladi THEN javob brend tilida, boshqa brend ma'lumoti yo'q.

**F29 SMM jamoasi va SMM menejer** (M5, D24, v1.4: D40)
- SMM menejer oynasi (3D Mentor bilan, faqat ochilganda yuklanadi): rahbar maqsadni yozadi → smm-manager run (`tools: Read, Grep, Glob`, ichma-ich agent YO'Q) → natija `actions[]` (har biri: `type` = `monthly_plan` | `week_production` | `monthly_report` | `analyze_material`, `params`, `why`) → rahbarga ro'yxat ko'rsatiladi ("Bajarish" tugmasi) → platforma kodi har amalni mos F (F8, F45, F40, material tahlili) orqali bajaradi; har biri alohida `agent_run`.
- trend-scout, competitor-analyst: faqat "Material qo'shish" (matn, havola matni, skrinshot) bilan; materialsiz T52. results-analyst: F40 hisobot xulosasi. Natijalar `insight` ga.
- Acceptance: GIVEN maqsad "yanvar rejasi + 1-hafta ishlab chiqarish" WHEN smm-manager ishlaydi va "Bajarish" bosiladi THEN 2 amal: oylik reja va 1-hafta zanjirlari navbatda, ishlar ro'yxatida alohida ko'rinadi; GIVEN trend-scout materialsiz THEN T52, run yaratilmaydi.

**F30 Auditoriya faolligi** (M5, D22) — `audience_activity` (brand, 7×6 matritsa 0–3, updated_at); v1.4: joylash vaqtini platforma kodi R15 bo'yicha hisoblaydi (calendar-planner o'chiq), sababi `time_reason` matni bilan saqlanadi.
- Acceptance: GIVEN Juma 21:30 = 3, boshqa slotlar ≤ 2 WHEN Juma kungi reels joylanadi THEN vaqt 21:30 (yoki 15–30 daqiqa oldin, agent sababini `time_reason` da yozadi).

**F31 Skillar** (M7, D23) — `skill` jadvali `.claude/skills/` papkasidan sinxronlanadi; Studiya'da yoqilgani mos agentlar topshirig'ida `skills: [...]`.
- Acceptance: GIVEN "misol-hook-formulalari" yoqilgan WHEN reels-writer ishga tushadi THEN topshiriq JSON da skill nomi bor.

**F36 Reels motion-video** (M4, D29) — reels kontentida "Video" tabi. reels-writer ssenariysi tayyor bo'lgach `motion-designer` avtomatik navbatga tushadi (izohli qayta yaratishda emas); "Video yaratish" tugmasi ham bor (ssenariy yo'q bo'lsa: "Avval ssenariy kerak" + "Ssenariy yaratish"). Ish ikki bosqichli, bitta `agent_run` da: (1) agent `runs/{run_id}/video.html` yozadi (F34 foizi 0–60%), (2) render `scripts/render-video.mjs` — kadrlar soniga qarab 60–99% ("Video render qilinmoqda · {p}%"), tugagach 100%. Natija: `content_version` (kind=`video`, data: html_path, mp4_path, duration_s, scenes) + Kutubxonada `media_file` (type=video). Tab ichida: 9:16 pleyer (MP4), "Qayta ko'rish", "MP4 yuklab olish", tahrirlash chati (F27) — chat javobi yangi video versiya. Render qoidalari: 1080×1920, 30 fps, H.264 yuv420p, faststart; davomiylik 5–90 s; render paytida tarmoq bloklangan; render limiti 10 daqiqa, oshsa `failed` + T15.
- Acceptance: GIVEN Greenleaf reels ssenariysi bor WHEN motion-designer ishladi THEN Kutubxonada 1080×1920, 30 fps MP4 bor, davomiyligi ssenariy bilan ±0.5 s, birinchi 3 s ichida matn harakatlanadi, ranglar brand-kit dan.
- Acceptance: GIVEN `video.html` da `setTimeout` yoki tashqi URL bor THEN render rad etadi va QA eslatma beradi.

**F33 Tasdiqda avto-yaratish** (M5, D27; v1.4: "asosiy natija" o'rniga D32 "tayyor kontent" ta'rifi — yetishmagan qadamlar (format/caption/QA) zanjir bo'yicha navbatga qo'yiladi) — "Tasdiqqa yuborish" yoki "Tasdiqlash" bosilganda kontent formatining asosiy natijasi tekshiriladi: stories, karusel, post → `slides`; reels → `script`. Yo'q bo'lsa: holat `draft` ga o'tadi (agar `idea` bo'lsa), `content_item.auto_review = true`, generator agent (stories-designer / carousel-designer / reels-writer) navbatga qo'yiladi, toast: "Avval {format} yaratilyapti — tayyor bo'lgach o'zi tasdiqqa yuboriladi." Agent `succeeded` bo'lganda va `auto_review = true` bo'lsa → holat `in_review`, QA agent ishga tushadi, `auto_review = false`. Kontent kartasida natija yo'q va ish ham yo'q bo'lsa — "Hozir yaratish" tugmasi. G'oyalar sessiyasidan yuborilgan kontentlar ham shu navbat bilan yaratiladi.
- Acceptance: GIVEN `idea` holatidagi stories, slaydlari yo'q WHEN "Tasdiqqa yuborish" THEN stories-designer `queued` yoki `running`, kontent `draft`, `auto_review = true`; agent tugagach kontent `in_review`, QA run yaratilgan.
- Acceptance: GIVEN `approved` holatidagi istalgan stories/karusel/reels THEN unda asosiy natija bor (bo'sh tasdiqlangan kontent bo'lmaydi; seed ma'lumotlar ham shu qoidaga bo'ysunadi).

**F34 Yaratish jarayoni foizda** (M3, M4) — `agent_run.progress` (0–100) va `agent_run.stage`. Bosqichlar va foiz: navbatda — 0% "Navbatda kutyapti"; kontekst yig'ildi — 10% "Brend ma'lumotlari yuklanmoqda"; agent ishlayapti — 15–80% "Agent yozmoqda"; sxema tekshiruvi — 85% "Natija tekshirilmoqda"; render/saqlash — 95% "Saqlanmoqda"; tugadi — 100%. "Agent yozmoqda" ichidagi foiz `claude -p --output-format stream-json` hodisalaridan (tool chaqiruvlari va matn bo'laklari soni) va shu agentning oxirgi 10 ta ishining o'rtacha davomiyligidan hisoblanadi; hech qachon 80% dan oshmaydi, toki natija kelmaguncha (100% faqat haqiqiy tugashda). UI `GET /api/runs/{id}` ni har 1 soniyada so'raydi (yoki SSE). Ko'rinadigan joylar: kontent kartasi (Pipeline, Kalendar) "⏳ 45%", kontent oynasi tepasida chiziq + bosqich + foiz, agent ishlari ro'yxatida kichik chiziq.
- Acceptance: GIVEN ishlayotgan run WHEN kontent oynasi ochiq THEN foiz kamida har 2 soniyada yangilanadi, kamaymaydi, natija kelmaguncha 100% ga yetmaydi.

**F35 Bildirishnomalar markazi** (M5, D28) — yuqori panelda qo'ng'iroqcha, o'qilmaganlar soni qizil belgida (10+ → "9+"), yangi xabarda qo'ng'iroqcha bir marta silkinadi. Bosilganda ro'yxat (oxirgi 60 ta, yangisi tepada): ikonka, matn, brend, sana va vaqt (Asia/Tashkent), "Hammasini o'qildi". Xabar bosilsa → o'qilgan bo'ladi va tegishli kontent oynasi (yoki bo'lim) ochiladi. Xabar turlari va matnlari 13-bo'limda. `notification` jadvali: har foydalanuvchiga alohida o'qilganlik holati.
- Acceptance: GIVEN agent ishi tugadi WHEN foydalanuvchi sahifada THEN 2 soniya ichida qo'ng'iroqchada son +1 va toast; xabar bosilganda kontent oynasi ochiladi va son −1.

**F32 Agent modellari** (M7, D15; v1.4: UI'da faqat ko'rish) — manba `config/agents.json` (agent, model, enabled, mode); runner `--model` ni shundan oladi; `agent_setting` jadvali yo'q.
- Acceptance: GIVEN strategist = sonnet (admin o'zgartirdi) WHEN run THEN `agent_run.model` = sonnet.

**F37 Mijoz tasdiq havolasi** (M5, D33–D34) — Pipeline/Kalendar/kontent kartasidan bitta yoki bir nechta kontent tanlanadi → "Mijozga yuborish" → `client_link` (token, brand, item_ids, expires_at = +7 kun, created_by) → havola nusxalanadi (T55), kontentlar `client_review`. S14 sahifa: brend nomi va ranglari, agentlik nomi, har kontent: media (slaydlar karuseli / video pleyer), caption, sana-soat; "Tasdiqlayman" → `approved` (`status_change.source=client_link`, ism); "Izoh qoldirish" (ism + matn majburiy) → `changes_requested` (source `client`) + `comment` (author = mijoz ismi) + bildirishnoma. Muddat tugagan yoki bekor qilingan → T53c. Rate limit: 30 so'rov/daqiqa/token.
- Acceptance: GIVEN 3 kontent havolada WHEN mijoz 2 tasini tasdiqlab, 1 tasiga izoh yozadi THEN 2 tasi `approved`, 1 tasi `changes_requested` (client), rahbarga 3 bildirishnoma; GIVEN muddati o'tgan token THEN T53c, hech narsa o'zgarmaydi; sahifada moliya va ichki izohlar yo'q.

**F48 Dashboard v1.6** (M5 dizayn M1 da, D47) — Hero (foyda + ↑↓ + ishonchlilik R21 + prognoz, "sizni kutyapti" qatori, Yarat qatori, kichik Mentor), 4 KPI sparkline bilan, Brendlar kartalari; "sizni kutyapti" soni, Vazifalar tugmasi soni va Vazifalar ekrani bloklari BITTA funksiyadan (waitOf) hisoblanadi.

**F49 Sozlamalar** (M7, D48) — 5 tab; `user_prefs` (user_id, theme, mode, font, size, density, contrast, motion, mentor, remember, last_view, name, role, avatar_url, night_from, night_to, notif_review/ok/bad, quiet_on/from/to) va `system_settings` (run_limit, ai_cost, pkg_default) jadvallari; Tizim tabi va uning API'lari faqat `admin` roli; login/parol API (`PUT /api/admin/users/{id}/credentials`) — faqat `admin`, rate limit, audit log (kim, kimga, qachon; parol logga yozilmaydi), Rahbar uchun o'z parolini o'zgartirish endpointi yo'q (D50); zaxira/tiklash — faqat admin, tiklashdan oldin tasdiq va avtomatik oldingi nusxa; shablon JSON sxemasi `kind: ai-smm-settings-template, v: 1`.

**F51 Mobil interfeys** (M7, D52) — tab-bar, jadval→karta, kalendar hafta-ro'yxat, to'liq ekran modal/chat, Mentor telefonda o'chiq. Qabul: 360/390/430px da har ekran gorizontal surishsiz, Playwright mobil skrinshot testi o'tadi.
**F52 Mahsulot banki** (M5, D54) — har brend profilida "Mahsulotlar" bo'limi. Ega faqat mahsulot rasmini (istalgan fon, bir nechtasini birdan) yuklashi yetarli; nom/turkum/tavsif/sahifa havolasi ixtiyoriy. Nom berilmasa `product-curator` rasmdagi yorliqni o'qib nomni o'zi aniqlaydi (`name_source: label`, `label_text`), o'qib bo'lmasa `needs_info` + bitta savol. `product-curator` agenti: tavsif berilmagan bo'lsa brendning rasmiy saytlaridan (`products.json.sites`, masalan green-leaf.uz va asosiy global sayt) tavsif, ishlatish usuli va faktlarni oladi — har fakt manba havolasi bilan; tibbiy va'da va to'qilgan raqam taqiqlangan; topilmasa `needs_info` + egaga bitta savol. Rasm: bir xil fon (qizil/oq/kulrang) → rang kaliti, murakkab fon → AI kesish (rembg), so'ng Brand Kit foni + aksent doira + soya, 1:1 va 4:5 (`scripts/product-bg.py`). Kartada "Reklama karusel" / "Reklama reels" → `item.product_id` bilan zanjir: format agenti → copywriter → QA; agentlar faktlarni faqat kartadan oladi, muqova/hero kadr = tozalangan rasm. Qabul: nomsiz, faqat rasm yuklansa karta "AI nomni aniqlayapti…" holatidan yorliqdagi nom bilan to'ladi; qizil fonli rasm yuklansa 1:1 va 4:5 Brand Kit versiyasi chiqadi; tavsifsiz mahsulotda manba havolali tavsif yoki aniq savol chiqadi; reklama karuseli muqovasida mahsulot rasmi turadi.

**F53 Uslub kartasi** (M10, D56–D57) — `style_refs` (brend, nom, manba fayl/havola, holat processing|ready|failed|needs_upload, statistikalar: davomiylik, kesimlar soni, o'rtacha kadr uzunligi, kadrlar, transkript, karta JSON). Jarayon: ffprobe → sahna kesimlari (ffmpeg scene) → 12 kadr + kontakt varaq → transkript → style-analyst. Karta: pace, cuts_per_10s, caption (shrift, o'lcham, rang, ajratish rangi, kontur, joy, harf, animatsiya pop|karaoke|fade|none, so'z soni), zoom, rang (preset, yorqinlik/kontrast/to'yinganlik/iliqlik), matn bloklari, o'tishlar, hook naqshi, musiqa kayfiyati, "nima qilmaslik". Qabul: MP4 yuklanib 3 daqiqada karta ko'rinadi; havola yuklanmasa aniq xabar.

**F54 Montaj rejasi** (M10, D59) — yangi montaj: brend, sarlavha, o'z videomiz (MP4/MOV ≤ 500 MB), uslub (namuna kartasi; Ekspert'da ixtiyoriy), ko'rsatma, ixtiyoriy musiqa. Zanjir: transcriber (lokal) → montage-editor | expert-editor (Opus) → tasdiq kutadi. Reja: segments [start,end,reason], captions [start,end,text,emphasis], zooms, overlays, grade, caption_style, music, hook_text, cta_text. Ekranda: kesilgan joylar va yakuniy davomiylik, subtitr matnini qo'lda tahrirlash, "✓ Rejani tasdiqlash va render", chat orqali o'zgartirish (yangi versiya).

**F55 Montaj render** (M10, D59–D60) — ffmpeg: bo'laklarni kesib ulash, 1080×1920 30fps, zoom (zoompan), rang (eq + colorbalance), ASS subtitr (shrift fonts papkasidan; pop/karaoke/fade), matn bloklari, loudnorm, musiqa bo'lsa sidechain ducking; poster. Natija `video` versiyasi (mp4, poster, duration_s); QA uchun 6 kadr. Qabul: 60 s xom video ≤ 3 daqiqada render (oddiy noutbuk).

**F56 Ekspert video skilli** (M10, D56) — `.claude/skills/expert-reel/SKILL.md`: hook 0–3 s (eng kuchli jumla boshiga), pauza/parazit so'zlarni kesish (o'zbekcha: "eee", "mmm", "xullas", "anaqa", "endi" takrorlari), har 3–5 s zoom urg'u, 2–4 so'zli subtitr, kalit so'z ajratish rangi, raqam/fakt matn bloki, CTA oxirida, 15–60 s.

**F50 Tezkor qidiruv** (M7, D49) — Ctrl/⌘+K palitra, server qidiruvi (kontent sarlavhasi, brend nomi) + mahalliy bo'lim/amallar, natija 12 ta, klaviatura bilan boshqariladi.

**F38 Vazifalar** (oldin "Bugun"; M5 dizayn M1 da, D36 → D47: endi alohida ekran, tepadagi "Vazifalar" tugmasi orqali) —  6 blok (bugun joylanadiganlar, kechikayotganlar, mijozda > 48 soat, ichki tasdiq kutayotganlar, kerakli materiallar, qarzdorlar), har birida son va ro'yxat (5 ta, "Hammasi"), har qator kontent kartasini yoki Joylash paketini ochadi. KPI qatori: oy rejasi bajarilishi (R7), tasdiqlangan/reja (R8), mijozlardan foyda (R5, `client` brendlar), qarz (R3c).
- Acceptance: GIVEN Greenleaf R7 = 25.0% THEN Dashboard'dagi barcha joylarda 25.0% (yaxlitlash bir xil), donut/halqa jami = paket jami.

**F39 Joylash paketi** (M5, D37) — S15 oyna: media (karusel/stories PNG lar ZIP, reels MP4 yoki yuklangan video), "Caption nusxalash" (joriy tilda; `uz+ru` da ikkalasi), "Hashtaglar nusxalash" (alohida, T54), sana-soat, "Joylandi" + `published_url` (V12) → `published`. Faqat `approved` uchun faol.
- Acceptance: GIVEN `approved` karusel WHEN "Joylandi" + havola THEN `published`, `published_at`=hozir, Kutubxonada "Joylangan".

**F40 Natijalar va oylik hisobot** (M6, D38; F19 o'rniga) — S16: `published` kontentga metrikalar (butun son ≥ 0), brend-oy statistikasi. Hisobot (S8 + PDF): R8 sanoqlari; natijalar jami (reach, views, saves, shares, dms, obunachi o'sishi) va o'tgan oyga nisbatan ±% (o'tgan oy 0 bo'lsa "—"); top-3 kontent (R16 ER, teng bo'lsa reach); results-analyst xulosasi (≤ 120 so'z) va keyingi oyga 3 tavsiya (rahbar tahrirlaydi). Moliya raqamlari hisobotda yo'q.
- Acceptance: GIVEN 2 joylangan kontent (ER 5.2% va 3.1%) WHEN hisobot THEN top-1 = 5.2%, o'tgan oy solishtirmasi ko'rinadi, PDF yuklanadi.

**F41 Moliya v1.4** (M6, D39) — `ad_transit` xarajat va `ad_commission` daromad turlari; brend turi `client|internal`; har oy 1-sanasida (server ishga tushganda yoki birinchi ochilishda, idempotent) har `client` brend uchun `contract` `unpaid` yozuvi (`due_date` = shu oy `payment_day`), shu oyda bor bo'lsa yaratilmaydi; "Qarzdorlar" = `unpaid` va `due_date` < bugun; AI ulushi R2 (og'irlik R19). Moliya bitta ekran, brend filtri.
- Acceptance: R2–R6 yangi misollari (12-bo'lim) aynan chiqadi; GIVEN `ad_transit` 800 000 THEN R4 ga kirmaydi, "Tranzit" qatorida 800 000; GIVEN 1-yanvar WHEN ilova ochiladi THEN Greenleaf uchun bitta `unpaid` 4 000 000 yozuv (ikkinchi ochilishda ham bitta).

**F42 Mas'ul va muddat** (M5, D35) — kontent kartasida `assignee` (brend jamoa ro'yxati + erkin), `due_date`; Pipeline/Kalendar kartasida ism bosh harflari va muddat; filtr "Mas'ul" va "Kechikmoqda".
- Acceptance: GIVEN `due_date` kecha, holat `draft` THEN Bugun "Kechikayotganlar"da va Pipeline kartasida qizil.

**F43 Navbat va quvvat** (M3, D31) — `max_parallel_runs` (1–3, standart 2), "Kechasi bajarish" (run `scheduled_for` = bugun 22:00), limit xatosi → `queued` + `retry_after` + T51 banner; zanjir (D32) navbat ichida tartibni saqlaydi. Sozlamalarda: shu oy runlari soni (model bo'yicha) va taxminiy limit holati.
- Acceptance: GIVEN mock 3 ta ish, parallel 2 THEN bir vaqtda ≤ 2 `running`; GIVEN mock "usage limit" xatosi THEN ish `queued`, `retry_after` bor, T51 ko'rinadi, keyin avtomatik davom etadi.

**F44 Claude ulanishi** (M1 tekshiruv, M3 to'liq, D30) — Sozlamalar → "Claude ulanishi": rejim (`subscription` | `api_key`; API kaliti `.env` da, UI'da faqat "bor/yo'q"), "Tekshirish" (`claude -p` ping), oxirgi tekshiruv vaqti, ogohlantirish matni: "Real ish faqat agentlikning o'z Claude obunasi yoki API kaliti bilan." Platforma Claude login/token so'ramaydi va saqlamaydi.
- Acceptance: GIVEN `ANTHROPIC_API_KEY` bo'sh va CLI login yo'q THEN "Tekshirish" qizil + yo'riqnoma; kalit qiymati hech qayerda ko'rinmaydi.

**F45 Haftalik ishlab chiqarish** (M4, D41; F25 o'rniga) — S4 Tab 2: hafta tanlash → ro'yxat: shu haftaning `plan_item` bandlari (idea holatida) + G'oyalar qutisidan tanlanganlar; har qator: format, sarlavha, hook, sana-soat (R15 kod), mas'ul, reels uchun `production`; "AI bilan to'ldirish" (reja bo'sh bo'lsa, idea-refiner session); "Rasm prompti — nusxalash"; "Ishlab chiqarishga yuborish" (hozir / kechasi) → har band D32 zanjiri.
- Acceptance: GIVEN hafta rejada 2 post, 1 reels, 3 stories WHEN yuboriladi THEN 6 band, har birida sana-soat; post/reels uchun 3–4 run, stories uchun 2 run navbatda; tugagach har biri `in_review` va caption bor (stories'dan tashqari).

**F46 Reels production** (M4, D42) — `production=motion` → zanjirda motion-designer (F36); `filmed` → motion o'tkazib yuboriladi, kartada "Syomka uchun" bloki (shot-list, rekvizit, joy) va "Video yuklash" (Kutubxonadan biriktirish); `filmed` reels "tayyor" bo'lishi uchun video biriktirilgan bo'lishi shart emas (ssenariy + caption + QA), lekin Joylash paketi video talab qiladi.

**F47 "Yarat" chati — darhol ishga tushirish va jonli jarayon** (M4, v1.5, ega talabi 2026-12-07) — har sahifada o'ng pastda doimiy "✨ Yarat" tugmasi (ishlayotganda agent nomi + % ko'rsatadi) va Content Lab tepasida "Nima yaratamiz?" qatori. Foydalanuvchi oddiy so'z bilan yozadi ("reels yarat — qishda soch parvarishi", "3 ta karusel", "yanvar rejasini tuz va keyingi haftani tayyorla").
- Yaratish buyrug'i: format so'zdan aniqlanadi (reels/karusel/stories/post; aytilmasa karusel va bu chatda aytiladi), mavzu matndan olinadi (yo'q bo'lsa g'oyalar bankidan), "N ta" → N ta birlik (maks 5). Kontent birligi darhol yaratiladi (sana = ertaga, vaqt R15) va D32 zanjiri **tasdiqsiz darhol** boshlanadi (kechki oyna emas).
- Reja/hisobot buyrug'i: smm-manager rejasi endi "Bajarish" kutmaydi — amallar darhol navbatga tushadi; "keyingi hafta" — strateg tugagach o'sha haftaning bandlari zanjirga yuboriladi.
- Chatda jonli karta: brend ranglarida animatsiya + qisman natija (ssenariy hook'i, keyin video/slaydlar), umumiy %, joriy agent va bosqich, qadamlar (✓ / ishlayapti / ○), navbatda bo'lsa sababi. Tugagach — natija kartasi: video/slayd ko'rinishi, caption, QA verdikti, tugmalar: Tasdiqlash (yoki mijoz tasdig'i yoqilgan bo'lsa Mijozga yuborish), Boshqa variant (asosiy agent qayta → QA qayta), Ochish.
- Mentor robot holatlari chat jarayoniga bog'langan (ishlayotganda "o'ylash", tugaganda "tayyor"). Brend tanlanmagan bo'lsa — matndan aniqlanadi yoki brend tugmalari so'raladi.
- Real tizimda: chat → POST /api/runs (zanjir) → progress SSE/polling (runs.status, current_agent, %); simulyatsiya yo'q.
- Acceptance: GIVEN `filmed` reels WHEN zanjir THEN motion-designer runi yo'q; Joylash paketida "Avval videoni yuklang".

## 10. Data model
SQLite (Prisma) lokal; serverda ham SQLite (bitta agentlik uchun yetarli, TAXMIN) — architect PostgreSQL ga o'tishni faqat yozma sabab bilan tanlaydi. Pul: butun son, so'm. Sana: `YYYY-MM-DD`, vaqt: UTC saqlanadi, Asia/Tashkent da ko'rsatiladi.

| Entity | Field | Type | Required | Notes |
|--------|-------|------|----------|-------|
| user | id | integer | yes | PK |
| user | email | text | yes | unique, kichik harf |
| user | password_hash | text | yes | argon2id yoki bcrypt |
| user | role | enum(admin, client) | yes | |
| user | status | enum(active, blocked) | yes | standart active |
| user | must_change_password | boolean | yes | |
| user | ui_lang | enum(uz, ru) | yes | standart uz |
| user | failed_logins | integer | yes | 0 |
| user | locked_until | datetime | no | |
| user | last_login_at | datetime | no | |
| session | id, user_id, expires_at | text, int, datetime | yes | |
| brand | id | integer | yes | PK |
| brand | name | text | yes | V1 |
| brand | slug | text | yes | unique |
| brand | description | text | no | V2 |
| brand | content_lang | enum(uz, ru, uz+ru) | yes | |
| brand | status | enum(active, archived) | yes | |
| brand | contract_fee | integer | yes | so'm, 0 mumkin |
| brand | instruction_md | text | no | S3 Tab 2 |
| brand | knowledge_base_md | text | no | S3 Tab 4 |
| brand | kb_updated_at | datetime | no | |
| brand | pkg_posts, pkg_reels, pkg_stories | integer | yes | R10 |
| brand | created_at, updated_at | datetime | yes | |
| brand_kit | brand_id | integer | yes | 1—1 |
| brand_kit | color_primary, color_secondary, color_accent, color_bg, color_text | text | no | HEX `#RRGGBB`; bo'sh bo'lsa render standarti R13 |
| brand_kit | font_heading, font_body | text | no | 15-bo'lim ro'yxatidan; standart Montserrat / Inter |
| brand_kit | logo_asset_id | integer | no | media_asset |
| brand_kit | carousel_style | enum(minimal, bold, editorial) | yes | standart minimal |
| brand_kit | image_style, voice, banned_words | text | no | banned_words vergul bilan |
| brand_kit | needs_ai_video, needs_ai_avatar | boolean | yes | standart false |
| knowledge_base_history | id, brand_id, content_md, created_at | | yes | oxirgi 20 tasi saqlanadi |
| source_file | id, brand_id, filename, mime, size_bytes, path, extracted_text, uploaded_at | | yes (extracted_text no) | |
| content_item | id | integer | yes | PK |
| content_item | brand_id | integer | yes | |
| content_item | format | enum(post, carousel, reels, stories) | no | g'oyada bo'sh bo'lishi mumkin; `draft` ga o'tishda majburiy |
| content_item | title | text | yes | g'oyada = g'oya matnining birinchi 80 belgisi |
| content_item | idea_text | text | no | |
| content_item | source | enum(client, agency, plan) | yes | |
| content_item | plan_item | boolean | yes | strategist yaratgan |
| content_item | plan_month | text | no | `YYYY-MM` |
| content_item | pillar, topic, hook | text | no | |
| content_item | planned_date | date | no | |
| content_item | status | enum(idea, draft, in_review, changes_requested, approved, published) | yes | R11 |
| content_item | published_at | datetime | no | |
| content_item | published_url | text | no | V12 |
| content_item | created_at, updated_at | datetime | yes | |
| content_version | id, item_id, kind (idea, script, slides, caption, qa), payload_json, is_current, created_by (agent nomi yoki `manual`), run_id (no), note (no), created_at | | | har (item, kind) da bitta `is_current=true` |
| comment | id, item_id, user_id, text, created_at | | yes | qaytarish izohlari ham shu yerda |
| status_change | id, item_id, from_status, to_status, user_id, comment_id (no), created_at | | | |
| media_asset | id, brand_id, item_id (no), type (render, image, video, logo), filename, path, mime, size_bytes, width (no), height (no), created_at | | | |
| agent_run | id, brand_id, item_id (no), agent, status (queued, running, succeeded, failed), progress (0–100, default 0), stage (no), prompt_version, model, user_note (no), error_message (no), started_at (no), finished_at (no), created_at | | | |
| agent_prompt | id, agent, version, content_md, is_active, created_at | | yes | har agentda bitta active |
| income_entry | id, brand_id, month (`YYYY-MM`), type (contract, extra), note (no), amount, status (paid, unpaid), paid_date (no), created_at | | | |
| expense_entry | id, brand_id, month, category (ai, ads, other), note (no), amount, created_at | | | qo'lda; avto AI ulushi saqlanmaydi, R2 bilan hisoblanadi |
| staff_entry | id, brand_id, month, person_name, role (no), hours (decimal, 0.5 qadam), rate (integer so'm/soat), created_at | | | |
| setting | key, value | text | yes | `ai_subscription_monthly_cost`, `currency_label`, `agent_model`, `agent_timeout_min` |

| v1.1 qo'shimchalar | | | | |
| income_entry, expense_entry, staff_entry | currency | enum(UZS, USD) | yes | standart UZS (staff: stavka valyutasi) |
| brand | contract_currency | enum(UZS, USD) | yes | standart UZS |
| exchange_rate | month (`YYYY-MM`), usd_to_uzs (integer) | | yes | unique month |
| user | display_currency | enum(UZS, USD) | yes | standart UZS |
| content_item | planned_time | text `HH:MM` | no | platforma kodi (R15) |
| content_item | engine | enum(claude, chatgpt, both) | yes | standart claude |
| content_item | auto_review | boolean | yes | standart false; F33 |
| content_item | source | +`session` | | |
| content_version | (yangi versiya chat yoki "Qaytarish"dan) `created_by` = agent / `manual` / `revert` | | | |
| idea_session | id, brand_id, period (week, month), start_date, counts_json, direction, engine, created_at | | | brendda oxirgisi ochiq |
| idea_session_row | id, session_id, format, pillar, title, hook, purpose, brief, selected (bool) | | | |
| chat_message | id, item_id, kind, role (user, agent), agent (no), text, run_id (no), created_at | | | F27 |
| agent_session | item_id, kind, claude_session_id | | | `--resume` uchun |
| brand_chat_message | id, brand_id, role, text, created_at | | | F28 |
| audience_activity | brand_id, matrix_json (7×6, 0–3), updated_at | | | F30 |
| insight | id, brand_id, agent, text, run_id, created_at | | | S13 |
| skill | name, title, agents_json, brands_json, enabled | | | F31 |
| agent_setting | agent, model, enabled | | | F32, D15 |
| notification | id, user_id, brand_id (no), item_id (no), run_id (no), kind (ok, review, bad), text, link (no), read_at (no), created_at | user_id, created_at | user_id+read_at | F35 |
| media_asset | source | enum(agent, chatgpt, flow, upload) | no | Kutubxona belgisi |

| v1.4 qo'shimchalar (D30–D46) | | | | |
| content_item | status | +`client_review` | | R11 (v1.4) |
| content_item | assignee | text ≤ 60 | no | D35 |
| content_item | due_date | date | no | standart planned_date − 2 kun |
| content_item | production | enum(motion, filmed) | no | faqat reels; standart brend sozlamasi |
| content_item | planned_time_reason | text | no | R15 |
| content_item | engine | (olib tashlandi, D40) | | |
| status_change | source | enum(user, client_link, system) | yes | standart user; `actor_name` (mijoz ismi) |
| changes_requested | (status_change.reason_source) | enum(internal, client) | | D33 |
| client_link | id, token (unique, ≥32), brand_id, item_ids_json, expires_at, revoked_at (no), created_by, created_at | token | | F37 |
| content_metric | item_id (unique), reach, views, likes, comments, saves, shares, profile_visits, follows, dms, updated_at | | | butun ≥ 0; F40 |
| brand_month_stat | brand_id, month, followers_start, followers_end, dms_total, notes (no) | brand_id+month | | F40 |
| brand | type | enum(client, internal) | yes | standart client; D39 |
| brand | payment_day | integer 1–28 | no | D39 |
| brand | client_approval | boolean | yes | standart true; D33 |
| brand | reels_default_production | enum(motion, filmed) | yes | standart motion |
| brand | team_json | json [{name, role}] | no | D35 ro'yxat |
| income_entry | type | +`ad_commission` | | D39 |
| income_entry | due_date | date | no | D39 |
| expense_entry | category | +`ad_transit` | | R3/R4 ga kirmaydi |
| agent_run | chain_id, chain_step, scheduled_for (no), retry_after (no), model_weight | | | D31, D32, R19 |
| insight | material_json | json | no | trend/raqobatchi materiali |
| idea_session → week_production | id, brand_id, week_start, rows_json, created_at | | | F45 (idea_session_row o'rniga) |
| (olib tashlandi) | brand_chat_message, agent_setting, agent_prompt | | | D40, F32, F20 |

Relations: brand 1—1 brand_kit; brand 1—N source_file, content_item, media_asset, agent_run, income_entry, expense_entry, staff_entry; content_item 1—N content_version, comment, status_change, media_asset.
Lifecycle:
- `content_item.status`: R11. Yaratilganda `idea`; birinchi agent natijasi (yoki qo'lda versiya) → `draft`; qolgani S11 tugmalari.
- `agent_run.status`: queued → running → succeeded | failed (F7).
- `brand.status`: active ↔ archived (S2).
- `user.status`: admin o'zgartiradi (S12).
Fayl joylashuvi: `data/brands/{slug}/sources/`, `data/brands/{slug}/media/`, `data/brands/{slug}/renders/{item_id}/`, `data/app.db`. `data/` .gitignore da.
Source data: hozir tizimli ma'lumot yo'q — brendlar va fayllar platformada qo'lda kiritiladi. Import yo'q.

Validation:
| Maydon | Qoida | Xato |
|--------|-------|------|
| V1 brand.name | 2–60 belgi, majburiy | T38 / T39 |
| V2 brand.description | ≤ 300 belgi | T39 |
| V3 parol | ≥ 10 belgi, kamida 1 harf va 1 raqam; takror mos | T39 |
| V4 pul maydonlari | butun son 0–10 000 000 000 | T39 |
| V5 source_file | .srt .txt .md .pdf .docx, ≤ 20 MB, bir vaqtda ≤ 10 fayl | T37 |
| V6 rang | `#RRGGBB` | T39 |
| V7 logo | .png .svg, ≤ 5 MB; SVG sanitizatsiya | T37 |
| V8 paket | butun son 0–60 | T39 |
| V9 g'oya matni | 3–2000 belgi | T38 / T39 |
| V10 izoh | 1–1000 belgi (qaytarishda majburiy) | T38 |
| V11 media | .png .jpg .jpeg .webp .mp4 .mov, ≤ 200 MB | T37 |
| V12 published_url | bo'sh yoki `https://` bilan boshlanadi | T39 |
| V13 email | to'g'ri email, unique | T39 |
| V14 hours | 0.5–744, 0.5 qadam; rate 0–10 000 000 | T39 |

Sample data (seed, `npm run seed`, faqat dev):
- Users: admin `admin@example.local` / `ChangeMe12345` (must_change_password), client `sevara@example.local` / `ChangeMe12345`.
- Brend 1 "Sevara Shuhratbekovna" (slug `sevara-shuhratbekovna`): tavsif "SMM agentlik rahbarining shaxsiy brendi — Instagram profilini rivojlantirish, agentlik xizmatlariga mijoz jalb qilish"; content_lang `uz`; contract_fee 0; auditoriya (bilim bazasida): Toshkentdagi 25–40 yoshli tadbirkorlar va ayol tadbirkorlar; ustunlar: SMM maslahatlar, agentlik keyslari, shaxsiy hayot va qadriyatlar, AI va marketing trendlari; ovoz: ishonchli, samimiy, ekspert; Brand Kit: #1F2A44, #E8C9A0, #C9A227, #FFFFFF, #1F2A44, Playfair Display / Montserrat, editorial; needs_ai_avatar false, needs_ai_video true.
- Brend 2 "Greenleaf" (slug `greenleaf`): tavsif "Greenleaf mahsulotlari (kosmetika, parvarish, maishiy kimyo) sotuvi — Toshkent, onlayn buyurtma"; content_lang `uz+ru`; contract_fee 4 000 000; auditoriya: 25–45 yoshli ayollar, oila va uy parvarishi; ustunlar: mahsulot foydasi, foydalanish usuli, mijoz fikrlari, aksiyalar; ovoz: iliq, foydali, sotuvchi emas maslahatchi; taqiqlangan so'zlar: "davolaydi", "kafolat", "eng arzon"; Brand Kit: #2E7D32, #A5D6A7, #F9A825, #FFFFFF, #1B1B1B, Montserrat / Inter, minimal.
- Dekabr 2026 moliya: Greenleaf (`client`, payment_day 5) — income contract 4 000 000 `paid` (05.12.2026); expense `ad_transit` 800 000 ("Instagram target — mijoz puli"); staff "Dilnoza", "mobilograf", 20 soat × 50 000. Sevara (`internal`) — yozuv yo'q.
- Agent runs dekabr: Greenleaf 10 Opus + 20 Sonnet `succeeded` (og'irlik 70), Sevara 4 Opus + 16 Sonnet `succeeded` (og'irlik 36), Greenleaf 2 `failed` (hisobga kirmaydi). Setting `ai_subscription_monthly_cost` = 1 000 000.
- Greenleaf dekabr kontent: 24 reja bandi; 4 `approved`, 2 `published`, 3 `in_review`, 5 `draft`, 10 `idea`.
- Namuna fayl `seed/greenleaf-about.srt` (soxta 10 qatorli tavsif).
Known limitations (V1): bir vaqtda 1–3 agent ishi (D31); tahrirda oxirgi saqlagan yutadi; avtomatik joylash va statistika yo'q (natijalar qo'lda, D38); reels video — motion (real kadrsiz) yoki yuklangan syomka.

## 11. Integrations and secrets
| Service | Purpose | Secret / setting | .env name | How to get it |
|---------|---------|------------------|-----------|---------------|
| Claude Code CLI | agentlarni ishga tushirish (V1) | Claude obunasiga `claude` login (fayl/kalit emas, CLI o'zi saqlaydi) | — | Setup Guide: claude-code-start; M9 da serverda mijoz akkaunti bilan login |
| Sessiya | cookie imzolash | tasodifiy 32+ bayt | `SESSION_SECRET` | `openssl rand -hex 32` (setup-helper ko'rsatadi) |
| Birinchi admin | F2 | email, boshlang'ich parol | `ADMIN_EMAIL`, `ADMIN_INITIAL_PASSWORD` | ega o'zi tanlaydi |
| Runner tanlovi | F7 | `claude-cli` / `mock` (keyin `anthropic-api`, `hermes`) | `AGENT_RUNNER` | standart `claude-cli`; testlarda `mock` |
| Anthropic API (2-bosqich, V1 da YO'Q) | `anthropic-api` runner | API key | `ANTHROPIC_API_KEY` | Setup Guide: api-keys |
| ChatGPT rasm (2-bosqich, V1 da YO'Q, D7) | rasm generatsiya | avval Codex CLI (ChatGPT obunasi bilan `codex` login, kalitsiz); rasm chiqmasa OpenAI API key | `OPENAI_API_KEY` (faqat API varianti) | Setup Guide: api-keys |
| Instagram Insights (2-bosqich, V1 da YO'Q, D22) | faollik va statistika avtomatik | Meta token | — | Setup Guide: meta-instagram-api |
| Meta / Telegram (2-bosqich, V1 da YO'Q) | avto joylash | tokenlar | — | Setup Guide: meta-instagram-api, telegram-bot |
Secret qiymatlari hech qachon spec, kod yoki logda yozilmaydi — faqat `.env`.

Settings (sir emas):
| name | example | format | used in |
|------|---------|--------|---------|
| `APP_BASE_URL` | http://localhost:3000 | URL | cookie, PDF havolalari |
| `DATA_DIR` | ./data | yo'l | fayllar, DB |
| `TZ_DISPLAY` | Asia/Tashkent | IANA | barcha sanalar |
| `ai_subscription_monthly_cost` (DB setting) | 1000000 | butun son so'm | R2 |
| `agent_setting.model` (DB, har agent) | opus | `opus` / `sonnet` / `haiku` | F7, F32 |
| `agent_timeout_min` (DB setting) | 10 | 1–30 | F7 |

## 12. Business rules and calculations
Pul yozuvlari o'z valyutasida (UZS yoki USD, butun son), hisoblar so'mda (R14); ko'rsatish: bo'sh joy bilan guruhlash, "4 000 000 so'm". Foiz 1 xona kasr bilan ("40.0%"). "Oy" = `YYYY-MM` (Asia/Tashkent).
- **R1 Xodim summasi** = hours × rate, yaxlitlash eng yaqin so'mga. Misol: 20 × 50 000 = 1 000 000.
- **R2 AI obuna ulushi (avto, v1.4)** = `ai_subscription_monthly_cost` × (brendning oydagi `succeeded` runlari og'irliklari yig'indisi, R19) ÷ (barcha brendlar og'irliklari yig'indisi), yaxlitlash eng yaqin so'mga. Jami 0 bo'lsa 0. `failed` hisobga kirmaydi. Misol: Greenleaf 10×5 + 20×1 = 70; Sevara 4×5 + 16×1 = 36; jami 106 → Greenleaf 1 000 000 × 70 ÷ 106 = 660 377; Sevara 339 623.
- **R3 Daromad** = oydagi barcha `income_entry.amount` (paid + unpaid). **R3b Olingan** = faqat `paid`. **R3c Qarz** = faqat `unpaid`. Misol Greenleaf: 4 000 000 / 4 000 000 / 0.
- **R4 Xarajat** = qo'lda `expense_entry` yig'indisi (`ad_transit` DAN TASHQARI) + R1 yig'indisi + R2. Misol Greenleaf: 0 + 1 000 000 + 660 377 = 1 660 377 (800 000 `ad_transit` alohida "Tranzit" qatorida). Sevara: 0 + 0 + 339 623 = 339 623.
- **R5 Foyda** = R3 − R4. Greenleaf: 4 000 000 − 1 660 377 = 2 339 623. Sevara (`internal`): foyda ko'rsatilmaydi, xarajati "Agentlik marketingi" = 339 623. "Mijozlardan foyda" (faqat `client`) = 2 339 623. Agentlik jami: 4 000 000 − (1 660 377 + 339 623) = 2 000 000.
- **R6 Marja** = R5 ÷ R3 × 100 (bir xona), R3 = 0 bo'lsa "—". Greenleaf: 58.5%. Sevara: "—" (internal). Agentlik jami: 2 000 000 ÷ 4 000 000 = 50.0%.
- **R7 Reja bajarilishi** = (oyda `planned_date` shu oyga tushadigan va holati `approved` yoki `published` bandlar) ÷ (pkg_posts + pkg_reels + pkg_stories) × 100, 0 dan kichik emas, 100% dan oshishi mumkin. Paket 0 bo'lsa "—". Misol Greenleaf: (4 + 2) ÷ 24 = 25.0%. S1 KPI "Oy rejasi bajarilishi" = barcha faol brendlar sanoqlari yig'indisi ÷ paketlar yig'indisi (Sevarada reja bo'lmasa: 6 ÷ (24+24) = 12.5%).
- **R8 Hisobot sanoqlari** (format bo'yicha): Reja = paketdagi son; Tasdiqlangan = `approved` + `published`; Joylangan = `published` (published_at shu oyda). Misol Greenleaf: jami Reja 24, Tasdiqlangan 6, Joylangan 2.
- **R9 Faol brendlar** = `status=active` soni.
- **R10 Standart paket** (yangi brend): posts 8, reels 4, stories 12. "Post/karusel" soni `post` va `carousel` formatlarini birga qamraydi; strategist ularni o'zi taqsimlaydi.
- **R11 Holat o'tishlari (v1.4)**: idea→draft (agent natijasi yoki qo'lda versiya); draft→in_review (D32 "tayyor kontent" sharti bilan; zanjir oxirida avtomatik); changes_requested→in_review; in_review→client_review ("Mijozga yuborish", `client_approval`=ha); in_review→approved (`client_approval`=yo'q yoki "Mijozsiz tasdiqlash"); in_review→changes_requested (`internal`, izoh majburiy); client_review→approved (havola orqali yoki rahbar "Mijoz tasdiqladi" deb belgilaydi); client_review→changes_requested (`client`, izoh majburiy); approved→published (Joylash paketi); approved→draft ("Tahrirga qaytarish"). Boshqa o'tishlar yo'q. Versiya qo'lda tahrirlansa `in_review`, `client_review` yoki `approved` → `draft`.
- **R12 Agent konteksti** (v1.4: D43 ustun — ish papkasi loyihadan tashqarida, agents-pack + DB'dan `brands/{slug}/`; quyidagi fayl nomlari D43 dagi agents-pack nomlariga moslanadi) (har runda `runs/{run_id}/` ga yoziladi): `instruction.md`, `brand_kit.json`, `knowledge_base.md`, `item.json` (bo'lsa: format, topic, hook, idea_text, joriy versiyalar), `task.md` (agent vazifasi + kontent tili + foydalanuvchi izohi + chiqish JSON sxemasi). Agent tizim prompti = `agent_prompt` active versiya. Faqat `item.json` dagi format uchun mos agent ishlaydi: reels-writer → reels; carousel-designer → post/carousel; stories-designer → stories; copywriter, idea-refiner → istalgan.
- **R13 Bo'sh Brand Kit standartlari** (render): primary #111111, secondary #555555, accent #FF6B00, bg #FFFFFF, text #111111, Montserrat / Inter.
- **R14 Valyuta**: so'mdagi qiymat = USD summa × shu oy kursi (yaxlitlash eng yaqin so'mga); R1–R6 shu so'm qiymatlarda. $ ko'rinishi = so'm ÷ shu oy kursi, butun $ ga yaxlitlab, "$1 234". Misol: $150 × 12 850 = 1 927 500 so'm. Kurs yo'q oy → oxirgi oldingi oy kursi; umuman yo'q → kiritish so'raladi (USD yozuv saqlanmaydi).
- **R15 Joylash vaqti** (v1.4: platforma kodi hisoblaydi, calendar-planner o'chiq; natija `planned_time` + `planned_time_reason`): har feed kontentni o'sha kunning eng yuqori faollik slotiga (reels — kechki eng yuqori), stories'ni 2–3 faol slotga; faollik yo'q → standart: hafta ichi 08:00, 12:30, 19:30–21:30; dam olish 11:00–13:00, 20:00–22:00. Haqiqiy natija (history) faollikdan ustun.

- **R16 ER** = (likes + comments + saves + shares) ÷ reach × 100, bir xona; reach = 0 → "—". Misol: (420 + 35 + 160 + 45) ÷ 12 600 = 5.2%.
- **R17 Tranzit**: `ad_transit` yozuvlari R3, R4, R5, R6 ga kirmaydi; Moliya'da "Tranzit (mijoz reklama puli)" alohida yig'indi. Komissiya `ad_commission` — R3 ga kiradi.
- **R18 Avto shartnoma yozuvi**: har `client` brend, `contract_fee` > 0, oy boshida bitta `contract` `unpaid` (`due_date` = YYYY-MM-`payment_day`, yo'q bo'lsa 5); takrorlanmaydi (unique brand+month+type=contract).
- **R19 Run og'irligi** = model koeffitsienti: opus 5, sonnet 1, haiku 0.25 (`agent_run.model_weight` ga yoziladi; Sozlamalarda o'zgartiriladi).
- **R20 Tayyor kontent** (D32): post/karusel = slides + caption + qa; reels = script + caption + qa (+ video agar `production=motion`); stories = slides + qa.

- R21 **Ma'lumot kiritilganligi (Dashboard ishonchliligi, D47)**: tanlangan brendlar bo'yicha joriy oy uchun tekshiruvlar: har `client` brend — (a) daromad yozuvi bor, (b) xodim soatlari kiritilgan, (c) kamida bitta xarajat yozuvi; `internal` brend — xodim yoki xarajat yozuvi. N% = bajarilgan / jami. Prognoz = oldingi 3 oy foydasining o'rtachasi (faqat oyning 1–14 kunlari va N < 100 bo'lsa ko'rsatiladi).

## 13. Notifications and schedules
| Event / time | Recipient | Channel | Message text (exact) |
|--------------|-----------|---------|----------------------|
| Agent ishi tugadi | barcha foydalanuvchilar (o'z brendlari) | qo'ng'iroqcha (F35) + toast | uz: "{agent}: natija tayyor — {item_title}" / ru: "{agent}: результат готов — {item_title}" |
| Kontent tasdiqqa tayyor (QA tugadi) | barcha foydalanuvchilar | qo'ng'iroqcha + toast | uz: "Tasdiqingiz kutilmoqda: {item_title}" / ru: "Ждёт вашего одобрения: {item_title}" |
| G'oyalar sessiyasi tayyor | sessiyani boshlagan foydalanuvchi | qo'ng'iroqcha + toast | uz: "G'oyalar sessiyasi tayyor — ko'rib chiqing" / ru: "Сессия идей готова — посмотрите" |
| Agent xatosi | ishga tushirgan foydalanuvchi | qo'ng'iroqcha (kind=bad) + toast | T15 |
| Mijoz tasdiqladi (havola) | barcha foydalanuvchilar | qo'ng'iroqcha + toast | uz: "Mijoz tasdiqladi: {item_title} ({name})" / ru: "Клиент одобрил: {item_title} ({name})" |
| Mijoz izoh qoldirdi | barcha foydalanuvchilar | qo'ng'iroqcha (kind=bad) | uz: "Mijoz izohi: {item_title} — {name}" / ru: "Комментарий клиента: {item_title} — {name}" |
| Qarz muddati o'tdi (har kuni 09:00 yoki birinchi ochilishda) | barcha foydalanuvchilar | qo'ng'iroqcha + Bugun | uz: "To'lov muddati o'tdi: {brand} — {amount}" / ru: "Просрочен платёж: {brand} — {amount}" |
| Claude limiti | barcha foydalanuvchilar | banner T51 | T51 |
| Agent ishi tugadi / xato (eski qator, F35 bilan almashtirildi) | ishga tushirgan foydalanuvchi | UI toast (sahifa ochiq bo'lsa) | uz: "{agent}: natija tayyor — {item_title}" / ru: "{agent}: результат готов — {item_title}"; xatoda T15 |
| Kontent `in_review` ga o'tdi | barcha foydalanuvchilar | S1 "Tasdiq kutmoqda" hisobi va sidebar badge | matn yo'q, son |
| Kunlik backup 03:00 (Asia/Tashkent) | — | serverda cron (faqat M9 dan keyin) | xabar yo'q; xato bo'lsa server logiga |
`{item_title}` = content_item.title, yo'q bo'lsa brend nomi. Email, Telegram yoki push bildirishnoma V1 da YO'Q (D28) — integratsiya bosqichida.

## 14. Languages and texts
v1.4 yangi matnlar: T51 uz "Claude limiti tugadi — ishlar {time} da avtomatik davom etadi." / ru "Лимит Claude исчерпан — задачи продолжатся автоматически в {time}."; T52 uz "Avval tahlil uchun material bering (havola matni, skrinshot yoki izoh)." / ru "Сначала добавьте материал для анализа (текст ссылки, скриншот или заметку)."; T53a uz "Tasdiqlayman" / ru "Одобряю"; T53b uz "Rahmat! Javobingiz agentlikka yuborildi." / ru "Спасибо! Ваш ответ отправлен агентству."; T53c uz "Havola muddati tugagan. Agentlikdan yangisini so'rang." / ru "Срок ссылки истёк. Запросите новую у агентства."; T54 uz "Caption nusxalandi" / "Hashtaglar nusxalandi"; ru "Подпись скопирована" / "Хэштеги скопированы"; T55 uz "Mijozga havola tayyor — nusxalandi (7 kun amal qiladi)" / ru "Ссылка для клиента готова — скопирована (действует 7 дней)".
UI tili: uz-Latn va ru; barcha matnlar `locales/uz.json` va `locales/ru.json` da, kodda qattiq yozilgan matn yo'q. 8-bo'limdagi T1–T41 aynan shu matnlar. Ekran sarlavhalari, tugma va ustun nomlari 8-bo'limdagi uz nomlar; ru tarjimasini frontend-engineer tayyorlaydi va M1 oxirida egaga ko'rsatadi (TAXMIN, ega tuzatadi).
Agentlarning UI nomlari (uz / ru): brand-analyst "Brend tahlilchi" / "Аналитик бренда"; strategist "Strateg" / "Стратег"; idea-refiner "G'oya mukammallashtiruvchi" / "Доработчик идей"; reels-writer "Reels ssenarist" / "Сценарист Reels"; motion-designer "Motion dizayner" / "Моушн-дизайнер"; carousel-designer "Karusel dizayner" / "Дизайнер каруселей"; stories-designer "Stories dizayner" / "Дизайнер Stories"; copywriter "Copywriter" / "Копирайтер"; qa-reviewer "QA tekshiruvchi" / "QA-проверка".
SMM jamoasi UI nomlari (uz / ru): smm-manager "SMM menejer" / "SMM-менеджер"; calendar-planner "Kalendar rejachi" / "Планировщик календаря"; results-analyst "Natija tahlilchi" / "Аналитик результатов"; competitor-analyst "Raqobatchi tahlilchi" / "Аналитик конкурентов"; trend-scout "Trend skaut" / "Трендвотчер".
Kontent tili: `brand.content_lang` bo'yicha (agentlar natijasi); video promptlar (`video_prompts_en`) doim inglizcha.
Format: pul "4 000 000 so'm" (ru: "4 000 000 сум"); sana uz "07.12.2026", oy nomi uz "Dekabr 2026" / ru "Декабрь 2026"; vaqt 24 soat.

## 15. Tech stack and hosting
Stack: Next.js (App Router) + TypeScript, Prisma + SQLite, zod (agent javob sxemalari), Playwright Chromium (slayd PNG, PDF va video kadrlar render), ffmpeg (`ffmpeg-static`, MP4 yig'ish), Recharts (S10 grafik), i18n kutubxonasini architect tanlaydi. Shriftlar lokal (`@fontsource`), Kirill qo'llab-quvvatlaydiganlar: Montserrat, Inter, Roboto, Open Sans, Raleway, Nunito, Manrope, Rubik, Playfair Display, Lora, Merriweather, PT Serif. Node.js 24 LTS.

Agent qatlami (Hermes'ga tayyor):
- `AgentRunner` interfeysi: `run({ agent, systemPrompt, workDir, taskPrompt, model, timeoutMs }) → { rawText }`. Implementatsiyalar: `ClaudeCliRunner` (V1: `claude -p` headless, `workDir` = D43 papkasi (loyihadan tashqarida); tool ruxsatlari D43 bo'yicha: Read, Grep, Glob, Skill + faqat dizayner/motion agentlarga `output/{run_id}/` ga Write; Bash, Web, MCP taqiqlangan — aniq flaglarni (`--allowedTools`, `--disallowedTools`, `--permission-mode`) architect `claude --help` va rasmiy hujjatdan tekshiradi; autentifikatsiya D30: agentlik obunasi yoki `ANTHROPIC_API_KEY`), `MockRunner` (testlar uchun, `fixtures/agents/*.json` qaytaradi). `AnthropicApiRunner` va `HermesRunner` — faqat interfeys bilan bo'sh fayl va TODO, V1 da qurilmaydi.
- Agent ta'riflari TAYYOR: `agents-pack/` (CLAUDE.md konstitutsiya, `.claude/agents/{agent}.md`, `schemas/{agent}.json`, `config/agents.json`, `config/skills.json`, `brands/_shablon/`). Loyiha ildiziga ko'chiriladi; zod sxemalar JSON sxemalardan generatsiya qilinadi. Ishga tushirish: `claude -p --agent {agent} --model {model} --output-format json --json-schema "$(cat schemas/{agent}.json)" "{topshiriq JSON}"`; natija `structured_output` dan. Chat (F27): `--resume {session_id}`. Hermes keyin xuddi shu fayllarni ishlatadi.
- Ichki API: `POST /api/runs` (brand_id, agent, item_id?, note?), `GET /api/runs/{id}` — UI ham shuni ishlatadi; keyin tashqi orkestr ham.

Always-on: V1 qurish va sinov davrida KERAK EMAS — rejali yuborish yo'q, agentlar so'rov bilan ishlaydi, egasining kompyuterida (`npm run dev`, keyin `npm run build && npm start`). M9 (topshirish) dan keyin KERAK — agentlik rahbari eganing laptopi o'chiq paytda ham ishlashi kerak: VPS (Ubuntu, ≥2 vCPU, ≥4 GB RAM — Chromium uchun), HTTPS (Caddy), avtomatik qayta ishga tushish (systemd), domen.
Oylik xarajat (TAXMIN): V1 lokal — Claude obunasi (egasida bor); serverdan keyin VPS $10–20 + domen ~$1 + mijozning Claude obunasi (Max yoki Team, mijoz to'laydi).
Muhim (v1.4, D30 — HAL QILINGAN): Anthropic qoidasi bo'yicha real ish faqat agentlikning o'z obunasi (o'zgartirilmagan Claude Code'ga o'zi kirgan) yoki agentlikning API kaliti bilan. ishlab chiquvchi obunasi faqat ishlab chiqish/sinov. M8 dan oldin agentlik hisobiga o'tiladi.
Architect stack'ni faqat yozma sabab bilan o'zgartirishi mumkin. Kutubxona versiyalarini spec belgilamaydi.

## 16. Security and privacy
- Access control server tomonda; har so'rovda sessiya va rol tekshiriladi; ID ni o'zgartirib boshqa yozuvga kirish 404/403.
- Parollar argon2id (yoki bcrypt cost ≥ 12); login blok F1; sessiya cookie `httpOnly`, `secure` (M9 dan), `sameSite=lax`; CSRF himoyasi state o'zgartiruvchi so'rovlarda.
- Input validation (10-bo'lim, zod); Prisma parametrli so'rovlar.
- Fayl yuklash: tur va hajm tekshiruvi, fayl nomi xavfsiz nomga almashtiriladi, `DATA_DIR` dan tashqariga yozish yo'q; SVG va agent HTML sanitizatsiya (F11); render paytida Chromium tarmoqqa chiqmaydi (barcha so'rovlar bloklanadi, faqat lokal fayllar).
- Agent runner: har run alohida `runs/{run_id}/` papkada, ishdan keyin 7 kun saqlanadi va o'chiriladi; agentga faqat shu brend konteksti beriladi (boshqa brend ma'lumoti hech qachon aralashmaydi).
- Secrets faqat `.env` da; `.env` va `data/` `.gitignore` da; loglarda parol, cookie, token yo'q.
- Shaxsiy ma'lumot: platforma brendlarning biznes ma'lumotlari va agentlik xodimlari ismlari (moliya) bilan ishlaydi. Brend fayllarida mijozlarning ism/telefoni bo'lmasligi kerak — S3 Tab 1 da eslatma: "Fayllarda mijozlarning shaxsiy ma'lumotlarini (telefon, pasport) qoldirmang." Agent ishlari matnni Anthropic serverlariga (xorijga) yuboradi — agentlik rahbari buni bilishi va brendlar bilan shartnomada ko'rsatishi tavsiya etiladi. Bu yuridik maslahat emas — advokat bilan tekshiring.
- Backup: V1 qo'lda (F22); M9 dan keyin kunlik avtomatik, 14 kun saqlanadi; oyiga 1 marta tiklash sinovi (setup-helper yo'riqnomasi).

## 17. Build plan
| Milestone | Deliverable | Agents | Verify (done when…) |
|-----------|-------------|--------|---------------------|
| M0 Setup | papka, `.env.example`, Node 24, Claude Code login tekshiruvi, Playwright Chromium o'rnatilgan | setup-helper, architect | `npm run dev` ochiladi; `claude -p "ping"` javob beradi |
| M1 Skeleton | DB sxema (v1.4 jadvallari bilan), F1–F5, layout (Bugun dizayni F38), uz/ru, seed (v1.4 misollari), F44 tekshiruv sahifasi | architect, backend-engineer, frontend-engineer | F1–F5 acceptance; seed bilan 2 brend ko'rinadi; ru tarjimalar egaga ko'rsatildi |
| M2 Brend profili | F6 (fayllar, matn ajratish), Instruksiya, Brand Kit + jonli namunasi, Bilim bazasi muharriri (analyst hali mock) | backend-engineer, frontend-engineer | .srt/.pdf/.docx dan matn ajraladi; Brand Kit saqlanadi |
| M3 Agent runner + strateg | F7, F6 (brand-analyst), F8; F34 jarayon foizi (stream-json); F43 navbat (parallel 2, kechki rejim, limit); D43 ish papkasi; D32 zanjir dvigateli; MockRunner va ClaudeCliRunner; `agents-pack` ni ulash (14 agent, sxemalar, `--agent`/`--json-schema`) | backend-engineer, architect | mock bilan F7 testlari yashil; real Claude bilan Greenleaf bilim bazasi va dekabr rejasi (24 band) yaratildi |
| M4 Content Lab | F9–F12, render, ZIP, S11 versiyalar; F36 motion-video (MP4 render, ffmpeg-static); F45 haftalik ishlab chiqarish; F46 reels production; F47 "Yarat" chati (darhol ishga tushirish + jonli progress); F25 G'oyalar sessiyasi, F26 Kutubxona, F27 Tahrirlash chati, F28 Brend yordamchisi | backend-engineer, frontend-engineer | Greenleaf karusel PNG lar 1080×1350, Brand Kit ranglarida; reels ssenariy va uz+ru caption |
| M5 SMM | F13–F15, kalendar, Pipeline; F29 SMM jamoasi (D40), F30 + R15 kod; F33, F35; F37 mijoz havolasi; F38 Bugun; F39 joylash paketi; F42 mas'ul/muddat; F52 mahsulot banki | frontend-engineer, backend-engineer | R11 o'tishlar testlari; QA taqiqlangan so'zni topadi; drag-drop ishlaydi |
| M6 Moliya + hisobot | F17–F18, F24 valyuta, F40 natijalar va hisobot, F41 moliya v1.4 (R2, R16–R19), S1 KPI | backend-engineer, frontend-engineer | R1–R9 unit testlar 12-bo'lim misollarida yashil; PDF yuklanadi |
| M7 Admin + mustahkamlash | F20–F22, F31 skillar, F32 agent modellari, F49 Sozlamalar, F50 Ctrl+K, F51 mobil, xavfsizlik ro'yxati (16-bo'lim) | backend-engineer, qa-tester | client admin sahifasiga kira olmaydi; backup → tiklash sinovi o'tdi |
| M8 Sinov va qabul (lokal; oldin agentlik Claude hisobiga o'tish, D30) | to'liq E2E (Playwright) ikki sinov brendi bilan, ega yo'riqnomasi `docs/qollanma-uz.md` | qa-tester, setup-helper | 19-bo'limning M9 dan boshqa bandlari ✔ |
| M10 Video montaj | F53 uslub kartasi, F54 montaj rejasi + tasdiq, F55 ffmpeg render, F56 expert-reel skill; lokal Whisper | backend-engineer, frontend-engineer | Namuna → karta; o'z video → reja → tasdiq → MP4 1080×1920; e2e + noutbukda haqiqiy Whisper/Claude |
| M9 Topshirish: server + mijoz obunasi | F23: VPS, HTTPS, domen, systemd, kunlik backup, mijoz akkaunti bilan `claude` login, client foydalanuvchi yaratish | setup-helper, backend-engineer | laptop o'chiq holda rahbar domen orqali kirib reels ssenariy yaratdi; ertasi backup bor |
2-bosqich (integratsiyalar: ChatGPT rasm — avval Codex CLI keyin OpenAI API, avto joylash, Instagram Insights, Veo 3.1 Lite AI video va ovoz (TTS); vaqti kelganda egaga ESLATILADI) va 3-bosqich (Hermes) — alohida spec bilan, M9 dan keyin.

## 18. Build team and skills
| Milestone / task | Agent | Skills to use | When |
|------------------|-------|---------------|------|
| Reja, arxitektura, `AgentRunner` interfeysi, review | architect | karpathy-guidelines | boshida va har milestone oxirida |
| DB, auth, fayl ajratish, runner, render, moliya hisoblari, backup | backend-engineer | karpathy-guidelines | M1–M7, M9 |
| Barcha ekranlar (S0–S12), i18n, kalendar, grafik | frontend-engineer | frontend-design, karpathy-guidelines | M1–M7 |
| Acceptance testlar, R1–R13 regression, brauzer E2E | qa-tester | webapp-testing, karpathy-guidelines | har milestone oxiri, M8 |
| `.env`, Claude Code login, server, domen, backup | setup-helper | — | M0, M8, M9 |
(Agent ishlari Claude Code CLI orqali bo'lgani uchun `claude-api` skill V1 da kerak emas; 2-bosqichda `anthropic-api` runner uchun ishlatiladi. Telegram bot yo'q — bot-engineer kerak emas.)

## 19. Owner acceptance checklist
- [ ] Admin va client parollari bilan kiraman; client "Sozlamalar" ni ko'rmaydi
- [ ] UZ/RU tugmasi butun interfeysni almashtiradi
- [ ] Yangi brend yarataman, u alohida bo'limlarga ega (Profil, Content Lab, SMM, Moliya)
- [ ] .srt fayl yuklab, "Bilim bazasini yaratish" bossam, brend haqida tushunarli bilim bazasi chiqadi
- [ ] Brand Kit'da rang va shriftni tanlasam, namunaviy slayd darhol o'zgaradi
- [ ] "Oylik reja yaratish" 8 post/karusel, 4 reels, 12 stories reja beradi
- [ ] G'oya kiritaman, agent uni brendga moslab mukammallashtiradi
- [ ] Reels uchun 0–3 soniya hook, ssenariy va inglizcha video promptlar chiqadi
- [ ] Karusel slaydlari brend ranglari va shriftida PNG bo'lib chiqadi, ZIP yuklab olaman
- [ ] Greenleaf caption'i o'zbek va rus tilida chiqadi, taqiqlangan so'z yo'q
- [ ] Tasdiqqa yuborsam QA tekshiradi; tasdiqlayman yoki izoh bilan qaytaraman
- [ ] Kalendarda kontentni boshqa kunga sudrab o'tkazaman
- [ ] Media kutubxonaga rasm/video yuklayman va kontentga biriktiraman
- [ ] Oylik hisobot PDF da moliya raqamlari yo'q
- [ ] Greenleaf dekabr: foyda 1 600 000 so'm, marja 40.0% (namuna ma'lumot bilan)
- [ ] Umumiy moliyada qaysi brend zarar ekanini ko'raman
- [ ] Daromadni $ da kiritaman, kursni yozaman; tepada `$` bossam hamma raqamlar dollarda
- [ ] G'oyalar sessiyasida bir hafta g'oyalarini tuzib, "Ishlab chiqarishga yuborish" bossam, ular kalendarga soati bilan tushadi
- [ ] Kontent kartasidagi chatga "3-slaydni qisqartir" yozsam, yangi versiya chiqadi; eskisini qaytara olaman
- [ ] Kutubxonada barcha tayyor karusel, reels, rasm va videolarni filtr bilan topaman
- [ ] Brend yordamchisiga savol bersam, brendga mos javob oladi
- [ ] SMM menejerga maqsad yozsam, jamoa rejani va kontentlarni tayyorlaydi
- [ ] Auditoriya faolligi jadvalini to'ldiraman, joylash vaqtlari shunga qarab o'zgaradi
- [ ] Admin sifatida har agent modelini alohida tanlayman
- [ ] Backup yuklab olaman
- [ ] (M9) Laptopim o'chiq bo'lsa ham rahbar platformaga kirib ishlay oladi

## 20. Assumptions and open questions
TAXMIN:
- Vaqt tejash raqamlari (2–4 kun → 1 kun) taxmin; 1 oydan keyin real o'lchanadi.
- Bir vaqtda 1 agent ishi yetarli (1 foydalanuvchi). Navbat sekin bo'lsa 2-bosqichda parallellik.
- SQLite bitta agentlik uchun yetarli.
- `ai_subscription_monthly_cost` production standarti 0 (seed da 1 000 000); ega haqiqiy obuna narxini so'mda kiritadi.
- ru UI tarjimalari frontend-engineer tomonidan, ega M1 da tuzatadi.
- Agent promptlari tayyor (`agents-pack/`); ega S12 da o'zgartiradi, o'zgarish versiyalanadi.
- Karusel uchun asosiy format 4:5 (1080×1350); 1:1 kerak bo'lsa 2-bosqich.
Ochiq savollar (bloklamaydigan, defaultlari bilan):
- Brend bo'yicha AI cheklovi (oylik run limiti) kerakmi? Default: yo'q, faqat hisob (R2).
- Jamoa a'zolari (dizayner, mobilograf) uchun alohida login? Default: yo'q, 3-bosqich.
- Valyuta: hal qilindi (D16 — so'm va $).
- Prototip v3 tayyor (`spec/prototype.html`).
Bloklovchi ochiq savollar: YO'Q (prototip tasdiqlangach build boshlanadi).

v1.4 taxminlari: mijoz havolasi muddati 7 kun; ichki brend = Sevara; run og'irligi opus 5 / sonnet 1 / haiku 0.25; parallel 2; kechki oyna 22:00–07:00; `due_date` = planned_date − 2 kun; payment_day standart 5. Ochiq (bloklamaydi): VPS joylashuvi va shaxsiy ma'lumotlar qonuni (D46) — M9 da yurist bilan.

## 21. Instructions for Claude Code
- v1.7.2: D51 — agent models editable by Admin only (allowed list + audit log); supersedes D40's "no model editing in UI" (prompt editing stays out of UI).
- v1.7.1: D50 — login/parol faqat Admin'da.
- v1.7: D48–D49, F49–F50 (Sozlamalar, Ctrl+K). D31 night window is now configurable (default 22–07).
- v1.6: D47/F48 (Dashboard) override D36's placement of "Bugun" on the Dashboard and the old KPI rows; the 6 Today blocks now live on the Vazifalar screen (F38).
- v1.5: F47 overrides any older "plan → confirm → run" flow for create commands (D40 smm-manager plan-only now executes immediately on chat command).
- v1.4: if an older line conflicts with D30–D46, F37–F46 or R11/R16–R20, the v1.4 item wins. Log any remaining conflict in `docs/DECISIONS.md`.
- Read this whole file, `spec/prototype.html`, `agents-pack/README.md` + `agents-pack/CLAUDE.md` and CLAUDE.md before doing anything. The 14 agent files in `agents-pack/.claude/agents/` are approved content — wire them in, do not rewrite them without the owner's OK.
- Start with the `architect` agent: produce the build plan for M0–M9, show it to the owner in Uzbek (Latin) in plain words, and wait for "ha" before writing code.
- Build one milestone at a time; at the end of each, run its Verify step and the acceptance checks for the requirements it covers, then report to the owner in plain Uzbek.
- Stay inside Scope. Anything in "V1 da YO'Q" is not built, even if it seems easy. External integrations (auto-posting, image/video APIs, Hermes) are always the LAST phase, after handover — owner's standing rule.
- Never invent data, prices or message texts — use the ones in this spec; if something is truly missing, use the default from section 20 and say so.
- Use `AGENT_RUNNER=mock` for all automated tests; real Claude runs only when the owner checks a milestone.
- Ask the owner before anything that costs money, publishes something, or deletes data.
- Secrets only in .env; never print them.

### Start prompt (owner pastes this into Claude Code)
`spec/SPEC.md ni o'qi va CLAUDE.md bo'yicha qurishni boshla. Avval rejani menga oddiy tilda ko'rsat.`
- v1.8: D52–D53, F51 — mobile-first UI (tab bar, tables→cards, week list calendar, full-screen modals, no 3D on phone); PWA planned for M9 (needs HTTPS).
- v1.9.1: F52 — nom majburiy emas, AI nomni rasm yorlig'idan aniqlaydi, ko'p rasmni birdan yuklash.
- v1.9.2: D55 — "Hech qachon oddiy va bir xil emas": karusel muqova kompozitsiyasi + rang ritmi oxirgi 3 karuseldan, video motion g'oyasi + rang mavzusi oxirgi 2 videodan farq qiladi; QA 11-band videoga ham (takror = major). Prototip: 6 muqova × 4 rang × 3 maket × 3 CTA; video 3 motion g'oya, har birida o'z ochilishi va CTA sahnasi.
- v2.0: D56–D60, F53–F56 — Video montaj (namuna uslubida montaj + Ekspert video, lokal Whisper subtitr, avval reja keyin render).
- v2.1.1: D10.1 — interfeys tili o'zbek kirill (UZ · ЎЗ · RU), lotin matndan avtomatik o'giriladi.
- v2.1: D61–D66, F57 Profil auditi, F58 Reklama strategiyasi, F60 Maqsad va KPI, R22–R24, M11 — Sevara talablari, mavjud platformaga qo'shimcha (eski qismlar o'zgarmaydi). F59 Hamkorlar voronkasi keyingi bosqich.
- v1.9: D54, F52 — Mahsulot banki (product-curator agenti, rasmiy saytdan manbali tavsif, fonni olib tashlash va Brand Kit'ga moslash, mahsulot reklamasi zanjiri). Brend skillari: sevara-/greenleaf-panorama-carousel, *-motion-style; karusel konsepsiya oilalari va QA zerikarlilik tekshiruvi.


---

# SPEC v2.1 qo'shimchasi — Sevara talablari (Profil auditi, Reklama strategiyasi, Maqsad va KPI)

| | |
|---|---|
| Versiya | 2.1 qoralama (SPEC v2.0 ustiga, D56–D60/F53–F56/M10 dan keyin) |
| Sana | 2026-12-09 |
| Holat | Ega tasdiqladi 2026-12-09 ("oldingi platformaga qo'shimcha qilib qur"). SPEC.md oxiriga qo'shildi. M11 platforma threadida |
| Manba | `sevara-talablar/TAHLIL-v2.1.md`, Sevara "Men haqimda" (`agents-pack/brands/sevara-shuhratbekovna/files/men-haqimda-hamidova-sevara.md`) |
| Prototip | `sevara-talablar/prototip-v2.1.html` |

Eski bandlar bilan zid kelsa, **v2.1 qarorlari (D61–D66) ustun**.

## Ega qarorlari (2026-12-09)
- Sevaraning loyihalari: shaxsiy brend, Greenleaf jamoasi, SMM agentlik (4-loyiha hali noma'lum).
- V2.1 ga kiradi: F57 Profil auditi, F58 Reklama strategiyasi (Green Leaf), F60 Maqsad va KPI. **F59 Hamkorlar voronkasi — keyingi bosqich** (raqam band qilingan).
- Reklama budjeti noma'lum: maydon bo'sh turadi, Sevara o'zi kiritadi.
- Brend nomi "Sevara Shuhratbekovna" o'zgarmaydi (slug ham).
- Vizual (Instagram manzili, ranglar, logo, rasmlar) keyin Sevaradan olinadi. Hozir vaqtinchalik Brand Kit; materiallar kelganda Brand Kit va audit yangilanadi.

## Qarorlar
- **D61 Rubrikalar.** `Brand.rubricsJson` = `[{key, name, share, offer:boolean, desc}]`. Sevara standarti: `story` Hikoya va motivatsiya 30%, `results` Green Leaf natijalari 25%, `learn` AI va SMM o'rganish 15%, `life` Ona va lider kundaligi 15% (offer=false); `offer` Mahsulot va taklif 15% (offer=true). Yig'indi 100 bo'lishi shart (V20). Strateg oylik rejada har bandga `rubric` qo'yadi.
- **D62 70/30 qoidasi (R22).** Oylik rejada `offer=true` rubrikali bandlar soni ÷ jami bandlar ≤ 30%. Oshsa strateg rejasi qayta tuziladi (1 marta), yana oshsa reja saqlanadi va sariq ogohlantirish T61 chiqadi. Rahbar qo'lda oshirsa ham T61 (bloklamaydi).
- **D63 Ochiq tanqid.** `profile-auditor` va `ad-strategist` javobida majburiy `risks[]` (har biri: muammo, nega xavfli, nima qilish). Bo'sh bo'lsa ham "Xavf topilmadi" deb aniq yoziladi. Maqtov so'zlari ("ajoyib", "zo'r") audit matnida taqiqlanadi (QA minor).
- **D64 Reklama siyosati (R23).** Reklama (`placement=ad`) va barcha copywriter matnlarida taqiqlanadi: aniq daromad summasi yoki va'dasi ("oyiga X so'm", "1 oyda daromad"), "oson pul", "ishni tashlang", "kafolat", kasallikni davolash/oldini olish da'vosi, oldin/keyin tana suratlari, "biznes imkoniyati" reklamasi. QA: `placement=ad` da topilsa **major** (bloklaydi), organikda daromad va'dasi ham major. Reklama maqsadi faqat `sales` | `messages` | `awareness`; hamkor jalb qilish reklama orqali qilinmaydi (organik, F59 keyin).
- **D65 Vizual hali yo'q.** Brand Kit vaqtinchalik: Sevara uchun mavjud kitJson saqlanadi; brend kartasida kulrang yorliq "Vizual: Sevaradan kutilmoqda" (Brand Kit'da `kitStatus = temporary`). Audit "Pozitsiya" rejimida ishlaydi (F57). Hech qanday soxta rasm/placeholder kontentga qo'yilmaydi (eski qonun).
- **D66 Maqsadlar.** Har brend va oy uchun 0–6 ta maqsad. Standart metrikalar: `followers` (obunachi o'sishi), `leads` (lid/Direct), `partners` (yangi hamkor), `sales` (sotuv soni), `custom`. Faktlar: `followers` = `BrandMonthStat.followersEnd − followersStart` (avto), `leads` = oy kontentlari `ContentMetric.dms` yig'indisi + qo'lda qo'shimcha, qolganlari qo'lda.

## Funksional talablar

**F57 Profil auditi** (M11, D61, D63, D65)
- Joy: Brend profili → yangi tab "Profil auditi" (Ma'lumot | Instruksiya | Brand Kit | Bilim bazasi | **Profil auditi**).
- Kirish: Instagram manzili (ixtiyoriy, `Brand.igHandle`), profil skrinshotlari 0–6 ta (MediaAsset, kind=`profile_shot`), brand.md, knowledge.md, rubrikalar.
- Rejim: skrinshot ≥1 bo'lsa **To'liq audit**; bo'lmasa **Pozitsiya** (baholash bloki ko'rsatilmaydi, tepada T62).
- Agent `profile-auditor` (Opus, `tools: Read`, rasmlarni o'qiydi). Sxema `schemas/profile-auditor.json`:
  - `positioning`: bir jumla (≤160 belgi), `story`: 3 qadamli hikoya (o'tmish → burilish → hozir), `mission` (≤200).
  - `scores` (faqat to'liq auditda): bio, avatar, highlights, pinned, grid, funnel — har biri 0–10 va `why`.
  - `bio_variants[3]`: har biri ≤150 belgi, 1 CTA, emoji ≤3.
  - `highlights[5..7]`: nom (≤15 belgi), ichida nima, muqova g'oyasi.
  - `starter_posts[9]`: rubric, format (carousel|reels|post), hook (≤90 belgi), nega.
  - `rubrics`: D61 tuzilmasida taklif (yig'indi 100).
  - `risks[]` (D63).
- Natija saqlanadi `ProfileAudit` (versiyali, oxirgisi ko'rinadi). Tugmalar: "Bio'ni nusxalash" (har variant), "Rubrikalarni qo'llash" → `Brand.rubricsJson` (tasdiq oynasi bilan), "9 postni g'oyalarga qo'shish" → 9 ta `ContentItem` (status `idea`, rubric bilan, Content Lab g'oyalar qutisiga).
- Acceptance: GIVEN Sevara, skrinshot yo'q WHEN "Auditni boshlash" THEN Pozitsiya rejimi, T62 ko'rinadi, 3 bio ≤150 belgi, 9 post, rubrikalar yig'indisi 100, `risks` ≥1. GIVEN 2 skrinshot THEN 6 ta ball chiqadi. GIVEN "9 postni g'oyalarga qo'shish" THEN Content Lab'da 9 yangi g'oya, har birida rubric. GIVEN audit matnida "ajoyib" THEN QA minor.

**F58 Reklama strategiyasi** (M11, D64)
- Joy: SMM → yangi tab "Reklama" (Oylik reja | Oylik hisobot | SMM jamoasi | **Reklama**). Faqat `Brand.adsEnabled = true` brendlarda (Greenleaf standart true, Sevara false).
- Forma: Oy, Maqsad (`sales` Sotuv | `messages` Direct'ga yozish | `awareness` Tanishuv), Mahsulotlar (Mahsulot bankidan 1–3 ta, F52), Oylik budjet (ixtiyoriy, so'm yoki $, bo'sh qolishi mumkin), Izoh.
- Agent `ad-strategist` (Sonnet). Sxema `schemas/ad-strategist.json`:
  - `audiences[2..3]`: nomi, yosh oralig'i, jins, geo (shahar/viloyat), qiziqishlar (Ads Manager'ga qo'lda kiritish uchun matn), nega.
  - `creatives[3]`: format (carousel|reels|stories), hook (≤90), vizual g'oya, mahsulot, qaysi auditoriya.
  - `copies`: har kreativga 2 variant — primary (≤125 belgi), headline (≤40), CTA (Meta ro'yxatidan: Shop now | Send message | Learn more).
  - `budget_plan`: budjet bo'lsa — kunlik = oylik ÷ 30, 1-hafta sinov (har auditoriyaga teng), 2-haftadan eng yaxshisiga 70%; budjet bo'sh bo'lsa `null` va UI T63.
  - `kpis`: kuzatiladigan 3–4 ko'rsatkich (CTR, CPC, Direct xabar narxi, sotuv) va "qachon to'xtatish" qoidasi.
  - `policy_check[]`: D64 bo'yicha tekshiruv natijasi, `risks[]`.
- Saqlash `AdPlan`. Tugmalar: "Kreativni yaratish" (har kreativ) → `ContentItem` (`placement=ad`, format, mahsulot, hook) va odatdagi zanjir (format agenti → copywriter → QA D64 → tasdiq). "Budjetni Moliyaga yozish" (budjet bo'lsa) → `ExpenseEntry` turi reklama budjeti (tranzit, D39) shu oyga.
- V2.1 da YO'Q: Meta Ads API, reklamani avto ishga tushirish, natijani avto olish (integratsiya — oxirgi bosqich).
- Acceptance: GIVEN Greenleaf, budjet bo'sh WHEN reja yaratiladi THEN 2–3 auditoriya, 3 kreativ, 6 matn, `budget_plan=null`, T63 ko'rinadi. GIVEN budjet 3 000 000 so'm THEN kunlik 100 000 so'm. GIVEN copy "oyiga 5 mln topasiz" THEN QA major, tasdiqqa o'tmaydi. GIVEN Sevara (`adsEnabled=false`) THEN "Reklama" tabi yo'q.

**F60 Maqsad va KPI** (M11, D66)
- Joy: Analitika → yangi tab "Maqsadlar" (Kontent natijalari | Moliya | **Maqsadlar**); Dashboard brend kartasida kichik halqa (asosiy maqsad); Oylik hisobotda "Maqsadlar bajarilishi" bloki; Brend profilida "Maqsad qo'shish".
- Forma: Brend, Oy, Metrika, Nomi (custom uchun majburiy, ≤40), Reja (butun son >0), Asosiy (bitta, halqada ko'rinadi). "O'tgan oydan ko'chirish" tugmasi.
- Fakt: avto metrikalarda raqam o'zi hisoblanadi (yonida "avto" belgisi), qo'lda metrikalarda "Fakt kiritish" (son, izoh). Avtoga qo'shimcha qo'lda qo'shish mumkin (`leads`).
- **R24** Bajarilish = fakt ÷ reja × 100 (1 kasr). Kutilgan sur'at = reja × (bugungi kun ÷ oy kunlari). Holat: fakt ≥ sur'at → yashil "Yo'lda"; fakt ≥ 80% sur'at → sariq "Biroz orqada"; aks holda qizil "Orqada". O'tgan oy: faqat bajarilish %. Misol: reja 300 obunachi, 15-dekabr (31 kun), fakt 120 → bajarilish 40.0%, sur'at 145.2, 120 ≥ 116.1 (80%) → sariq.
- Acceptance: GIVEN yuqoridagi misol THEN 40.0% va sariq. GIVEN `followersStart` 1000, `followersEnd` 1120 THEN followers fakti 120 avto. GIVEN Direct jami 35 + qo'lda 5 THEN leads 40. GIVEN reja bo'sh/0 THEN saqlanmaydi (V21).

## Ma'lumotlar modeli (Prisma qo'shimchalari)
```prisma
// Brand ga:
rubricsJson String  @default("[]")   // D61
igHandle    String?                  // F57, "@" siz saqlanadi
adsEnabled  Boolean @default(false)  // F58
kitStatus   String  @default("final") // final | temporary (D65)

// ContentItem ga:
rubric      String?                  // D61 key

model ProfileAudit {
  id         Int      @id @default(autoincrement())
  brandId    Int
  mode       String   // full | positioning
  resultJson String
  runId      Int?
  createdAt  DateTime @default(now())
}
model AdPlan {
  id          Int      @id @default(autoincrement())
  brandId     Int
  month       String   // YYYY-MM
  goal        String   // sales | messages | awareness
  productIds  String   @default("[]")
  budget      Int?     // null = kiritilmagan
  currency    String   @default("UZS")
  note        String   @default("")
  resultJson  String   @default("{}")
  runId       Int?
  createdAt   DateTime @default(now())
}
model BrandGoal {
  id        Int      @id @default(autoincrement())
  brandId   Int
  month     String
  metric    String   // followers | leads | partners | sales | custom
  label     String   @default("")
  target    Int
  manual    Int      @default(0) // qo'lda kiritilgan fakt (avtoga qo'shiladi)
  isMain    Boolean  @default(false)
  note      String   @default("")
  updatedAt DateTime @updatedAt
  @@unique([brandId, month, metric, label])
}
```
Migratsiya: `prisma migrate` (jonli bazaga to'g'ridan-to'g'ri emas — M10 qoidasi: avval nusxada sinov). Seed: Sevara rubrikalari (D61), `kitStatus=temporary`; Greenleaf `adsEnabled=true`; Sevara va Greenleaf uchun joriy oyga namuna maqsad yo'q (bo'sh holat ko'rinsin).

## Validatsiya va matnlar
| ID | Qoida / matn (uz) | ru |
|----|------|----|
| V20 | Rubrikalar ulushi yig'indisi 100 bo'lishi kerak | Сумма долей рубрик должна быть 100 |
| V21 | Reja 0 dan katta butun son bo'lsin | План — целое число больше 0 |
| T61 | Taklif postlari 30% dan oshdi — profil "sotuv sahifasi"ga aylanmasin | Продающих постов больше 30% — профиль не должен стать витриной |
| T62 | Skrinshot yo'q — pozitsiya rejimi. To'liq audit uchun profil skrinshotlarini yuklang | Нет скриншотов — режим позиционирования. Загрузите скриншоты профиля для полного аудита |
| T63 | Budjet kiritilmagan — faqat reja (auditoriya, kreativ, matn) | Бюджет не указан — только план (аудитория, креативы, тексты) |
| T64 | Vizual: Sevaradan kutilmoqda | Визуал: ожидается от клиента |

## Agentlar va skillar
- Yangi: `agents-pack/.claude/agents/profile-auditor.md`, `ad-strategist.md` + sxemalar. Ikkalasida umumiy CLAUDE.md qoidalari, D63, D64.
- `strategist.md`: rubrikalar va R22 ni hisobga olish; har reja bandiga `rubric`.
- `copywriter.md` va `qa-reviewer.md`: D64 ro'yxati (QA 12-band "reklama siyosati").
- `luxury-deck-designer` — F59 bilan keyin (hozir ulanmaydi).

## Build plan qo'shimchasi
| Milestone | Deliverable | Verify |
|-----------|-------------|--------|
| M11 Sevara v2.1 | Prisma qo'shimchalari + migratsiya; F57 tab + agent; F58 tab + agent + "Kreativni yaratish"; F60 tab + Dashboard halqa + hisobot bloki; R22–R24; V20–V21, T61–T64 uz/ru; mobil (≤760px) | e2e: F57/F58/F60 acceptance (stub), R24 unit (misol 40.0% sariq), QA D64 (5 taqiqlangan ibora major); haqiqiy Claude: Sevara pozitsiya auditi va Greenleaf reklama rejasi; tester ≥95% (qonun) |

## Keyingi bosqich (V2.1 dan tashqari)
- F59 Hamkorlar voronkasi (lid Kanbani, Direct skriptlari, taqdimot — luxury-deck-designer).
- F61 Jamoa akademiyasi (onboarding materiallari generatori).
- F62 Loyihalar ko'rinishi (4-loyiha aniqlangach).
- Meta Ads API, Instagram Insights avto (integratsiyalar — oxirida, topshirishdan keyin).
- Sevaraga AI o'rgatish — platformada emas, "AI Biznes Yordamchi" kursi orqali.

## Ochiq savollar (bloklamaydi)
- 4-loyiha nima? (F62 da)
- Sevaradan: Instagram manzili, ranglar, logo, 10–20 rasm → kelganda `kitStatus=final`, to'liq audit.


---

# SPEC v2.2 qo'shimchasi — TZ qolgan qismlari (Hamkorlar, Loyihalar, Jamoa akademiyasi)

| | |
|---|---|
| Versiya | 2.2 (v2.1 ustiga) |
| Sana | 2026-12-10 |
| Holat | Ega: "barchasini ketma-ket boshla, ruxsat hammasiga" (2026-12-10). Mavjud platforma O'ZGARMAYDI — faqat yangi bo'limlar qo'shiladi |
| Tartib | M12 F59 Hamkorlar → M13 F62 Loyihalar → M14 F61 Jamoa akademiyasi; har biri alohida branch, run-all ≥95% |

Eski bandlar bilan zid kelsa, **v2.2 qarorlari (D67–D70) ustun**. Integratsiyalar (Instagram Direct API, Telegram bot) bu bosqichda YO'Q.

## Qarorlar
- **D67 Hamkorlar voronkasi.** Yangi menyu "🤝 Hamkorlar" (`/hamkorlar`). `Brand.partnersEnabled` (seed: Sevara va Greenleaf = true). Lid bosqichlari: `interested` Qiziqdi → `talk` Suhbat → `presentation` Taqdimot → `joined` Hamkor bo'ldi | `rejected` Rad etdi. Shaxsiy ma'lumot minimal: ism (majburiy), aloqa (@handle yoki telefon, ixtiyoriy), pasport/karta YO'Q (T65). Hamkor jalb qilish faqat organik + Direct (D64 — reklama orqali emas).
- **D68 Hamkor to'plami.** Agent `partner-kit` (Sonnet) brend uchun: 3 ta taklif posti g'oyasi (rubric `offer`), Direct birinchi javobi, 5 ta e'tirozga javob (`time` vaqtim yo'q, `money` pulim yo'q, `mlm` bu piramida emasmi, `family` oilam qarshi, `confidence` uddalay olmayman), 3 ta follow-up (1-, 3-, 7-kun), 8 slaydli taqdimot rejasi, `risks[]`. Daromad summasi/va'dasi taqiqlanadi (D64 organik qoidasi; topilsa qayta yozdiriladi). Taqdimot "Karusel qilish" bilan Content Lab zanjiriga (carousel, 8 slayd) o'tadi.
- **D69 Loyihalar.** Yangi menyu "🎯 Loyihalar" (`/loyihalar`) — Sevaraning 3 loyihasi bitta ekranda: Shaxsiy brend (Sevara brendi), Greenleaf jamoasi (Greenleaf brendi + Hamkorlar + Akademiya), SMM agentlik (barcha `client` brendlar + moliya). Ko'pi bilan 4 loyiha (4-slot "+ Loyiha"). Har loyihada haftalik fokus (≤3 band, belgilash bilan) va soat rejasi/fakti.
- **D70 Jamoa akademiyasi.** Yangi menyu "🎓 Akademiya" (`/akademiya`). "7 kunlik start" dasturi: 7 dars (seed: 1-dars to'liq namuna `ready`, 2–7 tuzilma `draft`). Agent `academy-writer` (Sonnet) dars matnini brend bilim bazasi (Sevara + Greenleaf) asosida yozadi → `draft`; rahbar o'qib "Tayyor" qiladi. Jamoa a'zolari (login'siz, faqat ism) va har birining dars progressi. Daromad va'dasi va tibbiy da'vo taqiqlanadi (D64).

## Funksional talablar
**F59 Hamkorlar voronkasi** (M12, D67, D68)
- Ekran: brend chiplari (faqat `partnersEnabled`), KPI qatori (R25), Kanban 5 ustun (telefonda gorizontal surish), "+ Lid" modal: Ism (2–60, majburiy), Aloqa (≤60), Manba (`direct` Direct | `comment` Izoh | `story` Stories | `referral` Tavsiya | `telegram` Telegram | `other` Boshqa), Kontent (ixtiyoriy, shu brend kontenti), Keyingi qadam (≤120), Sana, Izoh (≤500). Kartada: ism, manba, keyingi qadam + sana (o'tgan bo'lsa qizil), "→" keyingi bosqich, bosqich tanlovi, "Rad etildi" (e'tiroz tanlovi bilan).
- Lid ochilganda: e'tiroz tanlansa — to'plamdagi javob matni va "Nusxa" tugmasi.
- "Hamkor to'plami" bo'limi: "To'plam yaratish" → `partner-kit`; natija: birinchi javob, e'tirozlar, follow-up'lar, taqdimot rejasi, taklif postlari — har matnda "Nusxa"; "Postlarni g'oyalarga qo'shish" (3 ta ContentItem, rubric `offer`); "Taqdimotni karusel qilish" (ContentItem carousel 8 slayd → zanjir).
- F60 bilan bog'liq: `partners` maqsad fakti avtomatik = shu oyda `joined` bo'lgan lidlar + qo'lda.
- Acceptance: GIVEN Sevara WHEN 3 lid qo'shilib biri `joined` THEN KPI "Hamkor bo'ldi 1", konversiya 33.3%; partners maqsadi fakti 1 (avto). GIVEN nextDate kecha THEN karta qizil va "Muddati o'tgan 1". GIVEN to'plam THEN 5 e'tiroz, 3 follow-up, 8 slayd, 3 post; matnda daromad va'dasi yo'q.

**F62 Loyihalar** (M13, D69)
- Ekran: hafta tanlagich (ISO hafta, Toshkent), loyiha kartalari. Har kartada: nomi, ikon, bog'langan brendlar, Fokus (≤3 band, ≤80 belgi, belgilash), Soat: reja/fakt, va loyiha turiga qarab ko'rsatkichlar:
  - `personal`: asosiy maqsad halqasi (F60), oy rejasi bajarilishi (R7), "kutyapti" soni.
  - `team`: hamkorlar — bu hafta yangi lid, muddati o'tgan follow-up, shu oy hamkor bo'ldi; akademiya — a'zolar soni, o'rtacha progress (R27).
  - `agency`: shu oy foyda va marja (R5/R6, mijoz brendlar), mijoz brendlar soni, qarz (R3c).
- Pastda "Vaqt taqsimoti" — loyihalar bo'yicha soat rejasi chizig'i; R26.
- Acceptance: GIVEN seed THEN 3 loyiha; fokusga 3 band qo'shib 1 tasi belgilansa "1/3"; 4-band qo'shilmaydi. GIVEN soat rejasi 20+15+10 THEN jami 45 va T66.

**F61 Jamoa akademiyasi** (M14, D70)
- Tablar: "Darslar" (7 kunlik start ro'yxati: kun, nomi, turi, holat `Tayyor`/`Qoralama`, daqiqa; ochilganda matn, "Nusxa" (Telegram'ga), "AI bilan yozish" → academy-writer, qo'lda tahrir, "Tayyor deb belgilash") va "Jamoa" (a'zo qo'shish: ism 2–60, boshlagan sana, bosqich `new` Yangi | `learning` O'qiyapti | `active` Faol | `leader` Lider; har a'zoda tayyor darslar bo'yicha belgilash va progress %).
- Acceptance: GIVEN seed THEN 7 dars, 1-dars `ready`, qolganlari `draft`. GIVEN 2-dars "AI bilan yozish" THEN matn ≥400 belgi, holat `draft`, daromad va'dasi yo'q. GIVEN a'zo 1-darsni o'tsa va tayyor darslar 2 ta THEN progress 50%.

## Hisob-kitoblar
- **R25** Hamkorlar KPI (tanlangan oy): Yangi lidlar = shu oyda yaratilgan; Hamkor bo'ldi = `stageAt` shu oyda va `joined`; Konversiya = shu oyda yaratilgan va hozir `joined` ÷ shu oyda yaratilgan × 100 (1 kasr; 0 bo'lsa "—"); Muddati o'tgan = `nextDate` < bugun va bosqich `joined`/`rejected` emas (oyga bog'liq emas).
- **R26** Vaqt taqsimoti: jami = loyihalar `hoursPlan` yig'indisi; jami > 40 bo'lsa T66 (bloklamaydi).
- **R27** Akademiya progressi = a'zo o'tgan `ready` darslar ÷ `ready` darslar soni × 100 (butun); `ready` dars 0 bo'lsa "—". O'rtacha = a'zolar progressi o'rtachasi.

## Ma'lumotlar modeli
`Brand.partnersEnabled Boolean @default(false)`; `PartnerLead {brandId, name, contact, source, itemId?, stage, objection?, nextStep, nextDate?, note, stageAt, createdAt, updatedAt}`; `PartnerKit {brandId, resultJson, runId?, createdAt}`; `Project {key unique, name, icon, kind, brandIds json, sort, archived}`; `ProjectWeek {projectId, week "YYYY-Www", focusJson, hoursPlan?, hoursFact?; unique(projectId, week)}`; `Lesson {sort, day, title, kind lesson|task|script, bodyMd, minutes, status draft|ready, runId?}`; `TeamMember {name, startDate, stage, note, doneJson}`.

## Matnlar
| ID | uz | ru |
|----|----|----|
| T65 | Faqat ism va aloqa yozing — pasport, karta, manzil kiritmang | Только имя и контакт — без паспорта, карты, адреса |
| T66 | Haftalik reja {n} soat — 40 soatdan oshdi, fokusni qisqartiring | План недели {n} ч — больше 40 ч, сократите фокус |
| T67 | Dars matni AI qoralamasi — o'qib, "Tayyor" qiling | Текст урока — черновик ИИ, проверьте и отметьте «Готово» |

## Build plan
| Milestone | Deliverable | Verify |
|-----------|-------------|--------|
| M12 Hamkorlar | migratsiya, /hamkorlar, partner-kit agent+sxema, F60 partners avto | e2e-f59 + unit R25; run-all ≥95% |
| M13 Loyihalar | migratsiya, /loyihalar, seed 3 loyiha, R26 | e2e-loyihalar + unit R26; run-all ≥95% |
| M14 Akademiya | migratsiya, /akademiya, academy-writer agent+sxema, seed 7 dars | e2e-akademiya + unit R27; run-all ≥95% |

---

# SPEC v2.3 qo'shimchasi — Dashboard v3 (2026-12-10)

Sabab: rahbariyat e'tirozi "dashboard mukammal emas". Ega talablari: moliya asosiy raqamlari, 3 rangli holat, har karta bosilsa to'liq ma'lumotga o'tsin.

- **D71 Dashboard v3.** Hero ichida bitta holat satri (🟢 Reja bo'yicha / 🟡 E'tibor kerak / 🔴 Muammo + eng muhim sabab, bosilsa o'sha bo'lim). Bloklar: "✅ Bugun nima qilish kerak" (≤3 muammo, havolali), "💰 Moliya" (foyda+marja+6 oy, tushum, qo'lga tushdi, muddati o'tgan to'lovlar, xarajat — o'tgan oy bilan), "📊 Asosiy ko'rsatkichlar" (oy rejasi, asosiy maqsad, hamkorlar, bu hafta, akademiya), brend kartalari rangli + sababi. Takror "foyda" kartasi va 3 oylik prognoz chipi dashboarddan olib tashlandi (prognoz chalkashtirardi). Agentlik foydasi ≠ mijoz foydasi bo'lsa izoh: "mijozlardan X − ichki brend xarajati Y".
- **R28 Holat qoidalari.** Oy rejasi: r7 ≥ bugungacha kutilgan → 🟢; ≤15 punkt orqada → 🟡; ko'proq → 🔴; reja yo'q → ⚪. Foyda: <0 → 🔴; o'tgan oydan >10% kam → 🟡; aks holda 🟢. Muddati o'tgan to'lov: yo'q → 🟢; hammasi ≤30 kun → 🟡; >30 kun → 🔴. Xarajat: o'tgan oydan >20% ko'p → 🟡. Maqsad: R24 holati (Yo'lda 🟢 / Biroz orqada 🟡 / Orqada 🔴). Hamkorlar: kechikkan follow-up 0 → 🟢, 1–2 → 🟡, ≥3 → 🔴. Bu hafta: post yo'q yoki tasdiqlanmagan bor → 🟡. Umumiy holat = eng yomoni. Chegaralar ega xohlasa o'zgartiriladi.

# SPEC v2.4 qo'shimchasi — Kontent zavodi (2026-12-11)

Manba: ega topshirig'i (2026-12-11) + manba studiya `docs/sevara-kit` (faqat mantiq; manba seriya nomi brendi, rangi, ovozi olinmaydi). Audit: `ai-smm-agentlik/kontent-tizim/AUDIT-2026-12-11.md`.

## Qarorlar
- **D72 Qo'shimcha modul.** Kontent zavodi platforma ustiga qo'shiladi: mavjud dizayn, navigatsiya, oqimlar, jadvallar va stek o'zgarmaydi. Yangi jadvallar `Cf*` prefiksli, mavjud jadvallarga bog'lanmaydi. Mavjud kodga tegish: `chain.ts` dispetcherga 1 qator (purpose `cf-*`), `nav.tsx` ga 1 menyu bandi. Har brendda o'chirish mumkin (Sozlama → "yoqilgan"), serverda butunlay: `FACTORY_SCHEDULER=0`.
- **D73 Tasdiq.** Telegram bot yo'q. Hamma tasdiq platformaning o'zida (bildirishnoma + mavjud tasdiq oqimi). Tasdiqlovchi — Sevara. 3 nuqta: g'oya+hook tanlash (Zavod), ssenariy (mavjud ssenariy tasdig'i), tayyor kontent (mavjud ichki tasdiq).
- **D74 Ichki jadval.** Tashqi cron yo'q: server ichida daqiqalik tekshiruv (`src/instrumentation.ts`). Hozir noutbukda, serverga ko'chirishga tayyor. NO_LOGIN faqat noutbukda (o'zgarmagan qoida).
- **D75 Seriyalar.** manba seriya nomi kategoriyalari olinmaydi. Har brend o'z seriyalarini o'zi yaratadi (mavjud rubrikalarga tayanib).
- **D76 Profillar.** Hozir 2 profil (Sevara, Greenleaf), keyin mijoz keyslari — mavjud Brand modeli; Zavod sahifasida brend tanlanadi, ma'lumotlar alohida.
- **D77 UI.** Platformaning yashil interfeysi (#1DBD10, #f3f7f2, #0f1d0c, radius 18). Kontent chiqishi esa brend-kit bo'yicha (Sevara: navy/beige/oltin).
- **D78 Bo'sh maydonlar.** Sevara IG handle va Direct savollari keyin kiritiladi; hozir bo'sh, agentlar taxmin qilmaydi.

## Funksional talablar (modullar)
- **F70 Asos (0):** jadvallar, ish dispetcheri (`src/lib/factory/core.ts`), ichki jadval, `/zavod` sahifasi (brend tanlash, tablar, Sozlama, zavod jurnali).
- **F71 Miya (A):** manba agentlar zanjirining promptlari, ish uslubi, qoidalari, saboqlari brendsiz `cf-*` agentlarga va skill'larga ko'chiriladi; brend DNK fayli.
- **F72 Tahlilchi + g'oyalar banki (B):** `cf-analyst` → insights (har kuni 07:00); `cf-ideagen` → bank ≥ maqsad (standart 50); har g'oyada signal, 5 bandli reja, 5 hook (A provokatsiya, B shok raqam, C "siz" muammosi, D savol, E kinoya; ≤14 so'z), funnel bosqichi, CTA turi; ★, yoqdi/yoqmadi; seriyalar.
- **F73 Ishlab chiqarish (C):** g'oya + hook tanlanadi → ContentItem (ideaText `[zavod:g<id>]` bilan boshlanadi) → mavjud zanjir. Tanqidchi (`cf-critic`, 100 ball, ≥85 o'tadi) ssenariyni tekshiradi, o'tmasa ≤2 marta qayta yozdiradi; keyin eng yaxshi versiya izoh bilan. Haftalik avtopilot: yakshanba 10:00 — 7 g'oya (xilma-xil, uzunlik 3/2/2) → bitta "Haftani tasdiqlash".
- **F74 Natijadan o'rganish + trener (D):** ContentMetric (qo'lda/keyin API) → learn (rubrika/format/uzunlik/hook turi × mediana) → tahlilchi va g'oya beruvchiga; trener har kuni 08:00 — yangi usul/qoida (har agentga ≤25 faol).
- **F75 Yordamchi + ovoz + MCP (E):** matn yoki ovozli savol → `cf-assistant` (faqat o'qiydi) → javob + tasdiqli amal tugmalari; ovoz kompyuterda Whisper bilan; MCP: Claude ilovasidan zavodni boshqarish (imkon qadar).

## Ma'lumotlar modeli
Migratsiya `kontent_zavodi` (faqat CREATE TABLE): CfSetting, CfSeries, CfIdea, CfInsight, CfRule, CfWeek, CfMessage.

## Build plan
0 Asos → A Miya → B Bank → C Ishlab → D Learn → E Yordamchi. Oxirida to'liq regressiya (≥95%, avvalgi 578 bilan) va skrinshotlar.

## Qarorlar jurnali
- 2026-12-11 v2.4: Kontent zavodi qo'shildi (D72–D78, F70–F75), ega topshirig'i bo'yicha.
- 2026-12-14 v2.8: v2.7-port P7 «Umumiy studiya» — brendlar ustidagi studiya (Bosh, Yaratish, Kutubxona, Navbat, Sozlama), yangi vositalar PowerPoint, Post matni + muqova, Uslub olish, Formatlar; ega topshirig'i bo'yicha (docs/PORT-V27.md, DECISIONS P7).
