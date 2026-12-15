# AI SMM Studio — Sevara Shuhratbekovna SMM agentligi

Agentlik uchun AI kontent platformasi: brendlar, g'oyalar banki, ssenariy, karusel/reels/stories, video montaj,
reja-kalendar, tasdiq, moliya, analitika, kuzatuv akkauntlari. Platforma ichidagi "miya" — `claude` CLI orqali
ishlaydigan agentlar jamoasi (`agents-pack/`).

Avval o'qing: shu fayl → `docs/USTOZGA.md` (topshirish xati) → `docs/HANDOFF.md` (hozirgi holat, ochiq ishlar) → kerakli bo'lim uchun `spec/SPEC.md`.

## Kim bilan ishlaysiz
- **Ishlab chiquvchi** (Sevaraning ustozi — kodni o'zi yozadi va qo'llab-quvvatlaydi) va **Sevara** (buyurtmachi,
  foydalanuvchi, dasturchi emas). Loyihaning avvalgi muallifi bilan aloqa yo'q — barcha bilim shu repo hujjatlarida.
- Sevara uchun matn: oddiy so'zlar, texnik so'zni birinchi marta bir gapda tushuntiring.
- O'zbek (lotin) tilida, qisqa yozing.
- Hisobot: **Tayyor** (nima ishlaydi) · **Sinab ko'ring** (aniq qadamlar) · **Sizdan kerak** · **Keyingi**.
- Windows, PowerShell. Buyruqlarni qayerga yozishni aniq ayting.

## Loyiha QONUNlari (buyurtmachi bilan kelishilgan, buzilmaydi)
1. **Kontent hech qachon oddiy yoki bir xil bo'lmasin.** Har karusel va video o'z kompozitsiyasi, vizual g'oyasi,
   motion uslubi bilan farqli, premium.
2. **Soxta placeholder yo'q.** Bo'sh "video/rasm", yolg'on raqam ko'rsatilmaydi; ma'lumot yo'q bo'lsa halol bo'sh holat matni.
3. **Integratsiyalar oxirgi bosqich** (IG/Telegram avto-joylash, Meta Ads API, Telegram bot, ElevenLabs, Flow) —
   mijozga topshirilgandan keyin. Hozir quriladi ham, tugmasi ham ko'rsatilmaydi.
4. **Oxirida tester bilan to'liq sinov: natija ≥95% bo'lmaguncha** tuzatish + qayta sinash. Talab: ishlaydigan tizim.
5. **Jonli baza va jonli papkaga to'g'ridan-to'g'ri merge qilinmaydi.** Avval branch → test nusxa (`data/test.db`,
   port 3200) → sinov → zaxira → keyin jonli. Migratsiya faqat yangi jadval yoki default'li yangi ustun; ma'lumot o'chirilmaydi.
6. **Hammasini Sevara tasdiqlaydi** (tasdiq platformada). Reels/video: avval ssenariy tasdig'i, keyin ishlab chiqarish.
7. **Parol, kalit, token chatda so'ralmaydi va kodga yozilmaydi** — faqat `.env` (git'ga tushmaydi).
8. Pul sarflaydigan, internetga chiqaradigan, real mijozga xabar yuboradigan yoki ma'lumot o'chiradigan ishdan oldin Sevaradan (buyurtmachidan) so'rang.
9. Claude obunasini sarflaydigan avto ishlar (avtopilot, kechki navbat) standart O'CHIQ; `FACTORY_SCHEDULER=0` bo'lsa hech biri ishlamaydi.
10. UI rangi Sevara yashili (`--accent #1DBD10`, `--accent2 #0E8A0A`), chap qorong'i yon panel. Boshqa loyiha yoki
    shaxslarning nomi, logosi, ranglari, brendi, ovozi qo'shilmaydi.
11. Yangi matn — o'zbek lotin + RU tarjima (`src/lib/i18n-ru.ts` / `i18n-ru-zavod.ts`). Mijoz ko'radigan yangi matnni o'zingiz to'qimang — tasdiqlanganini ishlating yoki so'rang.
12. Serverga chiqarish (VPS) — alohida qaror: `NO_LOGIN=0`, HTTPS, zaxira jadvali shart.
13. **Platformada faqat Sevaraning 2 profili** (`sevara-shuhratbekovna`, `greenleaf`) va brendsiz **Umumiy studiya**
    (`/studio/umumiy`). Boshqa loyihalarning kontenti, brendi, bazasi, ovozi, fayllari qo'shilmaydi. Kodda "v2.7-port",
    "manba" — boshqa tizimdan olingan ish uslubiga ichki izoh (faqat zanjir, oqim, joylashuv, sifat qoidalari).

## Loyiha xaritasi
| Papka | Nima |
|---|---|
| `spec/SPEC.md` | Shartnoma (v1.0 → v2.7 qo'shimchalar oxirida; eski band zid kelsa yangisi ustun). `spec/prototype.html` — tasdiqlangan ko'rinish |
| `src/app/(app)/` | Sahifalar. Asosiy UI = **Studiya rejimi**: `/studio` (Bosh), `/studio/goyalar`, `/studio/kontent`, `/studio/reja`, `/studio/jamoa`, `/studio/umumiy` (Umumiy studiya: Bosh/Yaratish/Kutubxona/Navbat/Sozlama); `/zavod` (kontent zavodi tablari), `/montaj`, `/brendlar`, `/analitika`, `/sozlamalar`. Eski manzillar `studioGo()` orqali yo'naltiriladi (`?full=1` eskisini ochadi) |
| `src/lib/` | Biznes mantiq: `agent/claude-runner.ts` (agent chaqirish), `factory/*` (zavod), `media/*` (ffmpeg, montaj), `finance`, `health.ts` (R28), `i18n-ru*.ts`, `uz-cyrl.ts`, `ui-flags.ts`, `seed.ts`, `backup.ts` |
| `prisma/` | SQLite sxema + 26 migratsiya. Yangi modellar oxiriga, `// ===== <paket> =====` izohi bilan |
| `agents-pack/.claude/agents/` | **40 ta runtime agent** (pastda) |
| `agents-pack/.claude/skills/` | **21 ta runtime skill**; qaysi agent/brend ishlatishi — `agents-pack/config/skills.json` |
| `agents-pack/schemas/` | Har agent javobining JSON sxemasi (runner tekshiradi) |
| `agents-pack/config/agents.json` | Agent modellari, ruxsatlar |
| `agents-pack/brands/` | `sevara-shuhratbekovna`, `greenleaf`, `_shablon` (Umumiy studiya brendsiz, `src/lib/umumiy/`) — brand.md, dnk.md, brand-kit.json, instruction.md, knowledge.md, products/ |
| `agents-pack/scripts/` | render-video.mjs, transcribe.mjs (lokal Whisper), product-bg.py (fon olib tashlash) |
| `agents-pack/fonts/` | 14 OFL shrift (montaj) |
| `scripts/` | doctor.mjs (`npm run doctor`), zavod-mcp.mjs (Claude Desktop uchun MCP), `windows/` (o'rnatish, yoqish, zaxira) |
| `tests/` | ~58 sinov fayli; `run-all.mjs` — to'liq regressiya; `claude-stub.mjs` + `stubs/` — soxta Claude |
| `.claude/agents/` | **Builder** agentlar (kod yozish uchun): architect, backend-engineer, frontend-engineer, bot-engineer, qa-tester, setup-helper |
| `.claude/skills/` | karpathy-guidelines, frontend-design, webapp-testing |
| `docs/` | USTOZGA (topshirish), ULASH-QOLLANMA (Claude + tashqi ilovalar), HANDOFF (holat), PROGRESS (bosqichlar), DECISIONS, PLAN, ZAVOD, ZAVOD-MIYA, PORT-V27, START-PROMPT, MIJOZGA-ORNATISH |

### Runtime agentlar (40) — platforma ichidagi "miya"
- **SMM yadrosi (15):** smm-manager, strategist, calendar-planner, idea-refiner, trend-scout, competitor-analyst,
  brand-analyst, copywriter, reels-writer, carousel-designer, stories-designer, motion-designer, product-curator,
  qa-reviewer, results-analyst.
- **Video montaj (5):** style-analyst, montage-editor, expert-editor, montaj-director (avtomontaj), uslub-organuvchi (uslub o'rgatish).
- **Sevara qo'shimchalari M11–M14 (4):** profile-auditor, ad-strategist, partner-kit, academy-writer.
- **Kontent zavodi cf-* (7):** cf-analyst (tahlil), cf-ideagen (g'oya banki), cf-scripter (5 hook + ssenariy),
  cf-critic (tanqidchi), cf-trainer (trener), cf-assistant (yordamchi), cf-dnk (brend DNK savolnomasi).
- **Kontent oqimi kf-* (4):** kf-hooks (hook baho), kf-captions (3 caption), kf-gate (sifat darvozasi), kf-best (haftaning eng yaxshisi).
- **Kuzatuv (2):** rival-scan (skrinshotdan o'qish), rival-report (akkaunt tahlili/hisobot).
- **Umumiy studiya us-* (3):** us-deck (PowerPoint), us-post (post matni + muqovalar), us-style (uslub olish).

### Runtime skillar (21)
cf-jamoa, cf-karusel, cf-profil, cf-reel-standart, cf-ssenariy, cf-tanqid, cf-trend-tahlil, cf-trener, expert-reel,
hook-lab, ig-carousel-copy, premium-carousel-system, premium-motion-language, motion-studio, reel-motion-director,
reel-qa-critic, sevara-motion-style, sevara-panorama-carousel, greenleaf-motion-style, greenleaf-panorama-carousel,
misol-hook-formulalari (namuna, o'chiq). Brend skillari faqat o'z brendida ishlaydi.

## Ishga tushirish
```powershell
copy .env.example .env      # qiymatlarni .env ga yozing (pastga qarang)
npm ci
npx prisma migrate deploy   # HECH QACHON "migrate dev" emas — u bazani qayta yaratishi mumkin
npm run doctor              # Claude "pong" javobi bilan to'liq tekshiruv
npm run build; npx next start -p 3100     # ishchi rejim
# ishlab chiqishda: npx next dev -p 3100
```
`.env` asosiylari: `AGENT_RUNNER="claude-cli"`, `DATA_DIR` (loyihadan tashqarida), `SESSION_SECRET` (uzun tasodifiy),
`ADMIN_INITIAL_PASSWORD` (faqat birinchi ishga tushishda), `NO_LOGIN=0`, `FACTORY_SCHEDULER=0`, `APP_URL`, `TZ="Asia/Tashkent"`.
Claude: kompyuterdagi `claude` login (o'sha kompyuter egasining obunasi). Windows'da: `scripts\windows\ornatish.ps1`.

## Ish tartibi (o'zgartirish kiritish)
1. Avval `spec/SPEC.md` ni yangilang (versiya + qarorlar jurnali qatori), keyin `architect` bilan reja.
2. Branch: `cloud/<nom>` yoki `feat/<nom>`. Master'ga faqat sinovdan keyin.
3. Kerakli agent bilan quring (frontend/backend-engineer). `karpathy-guidelines`: eng oddiy ishlaydigan yechim, faqat kerakli joyga tegish.
4. Sinov muhiti (`docs/PORT-V27.md` "Sinov muhiti"): `DATABASE_URL="file:./data/test.db"`, `CLAUDE_BIN=<to'liq yo'l>/tests/claude-stub.mjs`,
   `TRANSCRIBE_STUB=1`, `FACTORY_SCHEDULER=0`, `NO_LOGIN=0`, `TEST_PW`. Har sinov oldidan `node tests/reset.mjs`.
   Yangi agent → `tests/stubs/<paket>.mjs` ga stub. `CLAUDE_BIN` doim mutlaq yo'l.
5. `qa-tester` → `node tests/run-all.mjs` (30+ daqiqa — qismlarga bo'lib yuriting). Natija ≥95%, eski sinovlar yashil.
6. `docs/PROGRESS.md`, `docs/HANDOFF.md` yangilanadi; commit: `<paket>: <nima ishlaydi>`.
7. Jonliga o'rnatish: zaxira (`scripts\windows\zaxira.ps1`) → `scripts\windows\yangilash.ps1`.

## Spec qoidalari
- Spec zid kelsa yoki yetishmasa — taxmin qilmang: `docs/DECISIONS.md` ga yozing (MINOR → xavfsiz standart, davom;
  BLOCKER → egadan so'rang). SPEC 12-bo'lim hisob-kitoblari testlar bilan qulflangan — ular yashil qolsin.
- "V1 da YO'Q" ro'yxatidagi narsalar qurilmaydi.

## Next.js
Next.js 16 + React 19. Kod yozishdan oldin `AGENTS.md` ni o'qing (yangi versiya qoidalari).
