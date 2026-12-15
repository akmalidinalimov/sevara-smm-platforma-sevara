# Ulash qo'llanmasi — miya (Claude) va tashqi ilovalar

O'rnatishdan keyin (`docs/START-PROMPT.md` 0-prompt) platforma ishlaydi: brendlar, g'oyalar, kontent, reja, kutubxona,
video montaj (ffmpeg va Whisper kompyuterning o'zida), Umumiy studiya. Qolgan ikki ish shu faylda:
**1) miyani ulash** (Claude — agentlar shu orqali ishlaydi) va **2) tashqi ilovalarni ulash**.

Qoida: kalit, token, parol hech qachon chatga yozilmaydi va kodga qo'yilmaydi — faqat `.env` ga (git'ga tushmaydi).
`.env` o'zgargandan keyin platformani qayta yoqing (`yoqish.bat` oynasini yopib, qayta oching).

---

## 1. Miya — Claude (SHART, platforma agentlari usiz ishlamaydi)

**Nima uchun:** g'oya, hook, ssenariy, karusel, video rejasi, tahlil, tanqidchi, trener — 40 agentning hammasi Claude Code
(`claude` buyrug'i) orqali ishlaydi. Platforma o'zi `claude -p` ni chaqiradi.

**A yo'l — obuna (tavsiya, oddiy):**
1. Claude Code o'rnatilgan bo'lsin: PowerShell → `irm https://claude.ai/install.ps1 | iex`, PowerShell'ni qayta oching.
2. `claude` yozing → `/login` → "Claude account (subscription)" → brauzerda **Sevaraning** akkaunti bilan kiring → `/exit`.
   Pro yetadi, ko'p ishlatilsa Max (ba'zi agentlar Opus modelida).
3. `.env`: `AGENT_RUNNER="claude-cli"`, `ANTHROPIC_API_KEY=""` (bo'sh).

**B yo'l — API kalit (to'lov ishlatilganiga qarab):** console.anthropic.com → API Keys → Create key →
`.env` ga `ANTHROPIC_API_KEY="..."`.

**Tekshirish:** `npm run doctor` → "Claude: pong" ✅. Platformada: Sozlamalar → Tizim → Claude ulanishi → "Tekshirish".
Real ish Sevaraning o'z hisobida bo'lishi shart (SPEC D30).

---

## 2. Kompyuterdagi yordamchi dasturlar (avtomatik yoki ixtiyoriy)

| Dastur | Nima uchun | Holat |
|---|---|---|
| ffmpeg | video kesish, render, subtitr | `npm ci` o'zi o'rnatadi (ffmpeg-static) |
| Chromium / Chrome | karusel PNG, PDF hisobot, video render | `ornatish.ps1` o'rnatadi; bo'lmasa `.env` `CHROME_PATH` = Chrome yo'li |
| Whisper (nutqni matnga) | subtitr, montaj | birinchi ishda model o'zi yuklanadi (~250 MB), internet kerak |
| yt-dlp (ixtiyoriy) | "Namuna video"ni havoladan yuklash | github.com/yt-dlp/yt-dlp → `yt-dlp.exe`, `.env` `YTDLP_BIN` = to'liq yo'l. Bo'lmasa — faylni o'zi yuklaysiz |
| Python + rembg (ixtiyoriy) | mahsulot rasmidan fonni olib tashlash (`agents-pack/scripts/product-bg.py`) | `pip install rembg` |

---

## 3. Tashqi ilovalar (integratsiyalar)

**Muhim:** QONUN 3 bo'yicha integratsiyalar **hali kodga qurilmagan** — platformada ularning tugmasi ham yo'q. Ular
oxirgi bosqich: avval tizim Sevaraga topshiriladi, keyin ishlab chiquvchi bittadan quradi. Quyida har biri uchun: nima
uchun kerak, kalit qayerdan olinadi va `.env` da qaysi nom bilan saqlash tavsiya etiladi. Qurishda: `CLAUDE.md` →
"Ish tartibi" (avval SPEC, keyin branch, stub bilan sinov, ≥95%).

Tavsiya etilgan tartib: **Zernio → ElevenLabs → Veo (Flow o'rniga) → Telegram bot → Meta Ads**.

### 3.1 Zernio — Instagram/Telegram va boshqa tarmoqlarga avto-joylash
- **Nima uchun:** tasdiqlangan post/reels/karuselni belgilangan vaqtda o'zi joylaydi. Instagram API bilan to'g'ridan-to'g'ri
  ishlashdan ancha oson (Meta ilova tekshiruvi kerak emas — akkaunt Zernio ichida ulanadi).
- **Kalit:** zernio.com → ro'yxatdan o'tish → akkauntlarni ulash (Sevara o'zi, Instagram login) → Dashboard'da **API key**.
  Hujjat: https://docs.zernio.com/
- **.env:** `ZERNIO_API_KEY="..."`
- **Pullik:** tarif bo'yicha — oldin Sevaradan so'rang (QONUN 8).

### 3.2 Instagram (to'g'ridan-to'g'ri, Zernio'siz) — joylash va statistika
- **Nima uchun:** joylash va post statistikasi (Analitika uchun haqiqiy raqamlar).
- **Talab:** Instagram **professional** (Business/Creator) akkaunt; Meta developer ilovasi; "Instagram API with Instagram
  Login"; joylash uchun Meta App Review.
- **Kalit:** developers.facebook.com → My Apps → Create app → Instagram → access token.
  Hujjat: https://developers.facebook.com/docs/instagram-platform/content-publishing/
- **.env:** `IG_APP_ID`, `IG_APP_SECRET`, `IG_ACCESS_TOKEN`, `IG_USER_ID`
- Tavsiya: avto-joylash uchun Zernio (3.1), statistika uchun shu API.

### 3.3 ElevenLabs — ovoz (diktor), ovozli reels
- **Nima uchun:** ssenariydan ovoz yasash (Sevaraning o'z klon ovozi yoki tanlangan ovoz), SFX.
- **Kalit:** elevenlabs.io → kirish → chap pastda profil → **Developers / API Keys** → Create.
  Hujjat: https://elevenlabs.io/docs/developers/quickstart
- **.env:** `ELEVENLABS_API_KEY="..."`, `ELEVENLABS_VOICE_ID="..."` (Voices bo'limidan)
- **Pullik:** kredit bo'yicha. Ovoz klonlash — faqat Sevaraning o'z ovozi va roziligi bilan.

### 3.4 Google Flow / Veo — AI video kliplar
- **Muhim:** Google Flow (labs.google/flow) — brauzerdagi ilova, rasmiy ochiq API'si yo'q. Platformaga ulash uchun
  o'sha **Veo** modelini **Gemini API** orqali ishlating.
- **Kalit:** https://aistudio.google.com → Get API key (Google Cloud loyihasida billing yoqilgan bo'lsin).
  Hujjat: https://ai.google.dev/gemini-api/docs/video
- **.env:** `GEMINI_API_KEY="..."`, `VEO_MODEL="veo-3.1-..."` (hujjatdagi joriy nom)
- **Pullik:** har soniya video uchun. Qo'lda ishlatish: Flow'da yaratib, faylni platformaga yuklash ham bo'ladi (hozir ishlaydi).

### 3.5 Telegram bot — xabarnoma va tasdiq
- **Nima uchun:** "kontent tayyor", "tasdiq kutilmoqda" xabarlari; keyinchalik botdan tasdiqlash. (Hozir tasdiq platformada.)
- **Kalit:** Telegram'da **@BotFather** → `/newbot` → nom → token. Chat ID: botga yozib, `getUpdates` dan oling.
- **.env:** `TELEGRAM_BOT_TOKEN="..."`, `TELEGRAM_CHAT_ID="..."`
- Bepul. Bot doim ishlashi uchun kompyuter yoqiq yoki server kerak.

### 3.6 Meta Ads (Marketing API) — reklama natijalari
- **Nima uchun:** "Reklama" bo'limida haqiqiy sarf, natija, CPL (hozir qo'lda kiritiladi).
- **Kalit:** business.facebook.com → Business settings → System users → token (`ads_read`); Ad Account ID.
  Hujjat: https://developers.facebook.com/docs/marketing-apis
- **.env:** `META_ADS_TOKEN="..."`, `META_AD_ACCOUNT_ID="act_..."`

### 3.7 Ixtiyoriy
- **Telegram kanaliga joylash:** Zernio orqali yoki bot kanalga admin qilib (3.5 token).
- **Server (VPS)** — platformani internetdan ochish: alohida qaror, `NO_LOGIN=0`, HTTPS, zaxira (QONUN 12).

---

## 4. Ulangandan keyin tekshiruv
- [ ] `npm run doctor` — hammasi ✅, Claude "pong".
- [ ] 1 g'oya → hook → ssenariy → Sevara tasdig'i → karusel (PNG) va reels (MP4) — `tests/REAL-CLAUDE-TEST.md`.
- [ ] Har yangi integratsiya: avval soxta (stub) bilan sinov, keyin bitta haqiqiy test post/ovoz — Sevara roziligi bilan.
