# Sevara kompyuteriga o'rnatish (Windows)

Maqsad: platforma Sevara kompyuterida ishlasin, "miyasi" esa **Sevaraning o'z Claude akkaunti** bo'lsin
(SPEC D30: real ish agentlikning o'z obunasida).
Taxminiy vaqt: 40–60 daqiqa. Kim bajaradi: ishlab chiquvchi (Sevara yonida). Login va parollarni **Sevara o'zi** kiritadi.

## 0. Oldindan kerak
- Windows 10/11, kamida 8 GB RAM, 10 GB bo'sh joy, internet.
- Sevaraning **Claude obunasi** (Pro yoki Max). Ba'zi agentlar Opus ishlatadi, shuning uchun ko'p ishlatilsa Max tavsiya qilinadi.
- Kod: ishlab chiquvchining o'z repo'si (GitHub/GitLab) yoki zip. Yangilanishlar `yangilash.ps1` (git pull) bilan keladi —
  buning uchun Sevara kompyuterida repo'ga **faqat o'qish** huquqi kerak (masalan deploy key, 3-qadam).
- Baza: toza baza + faqat 2 brend profili (4-qadam).

## 1. Dasturlarni o'rnatish (bir marta)
1. **Node.js LTS** (22 yoki 24): nodejs.org → LTS → o'rnatish (hamma "Next" bosiladi).
2. **Git**: git-scm.com → Windows (A yo'l uchun).
3. **Google Chrome** (PDF hisobot va render uchun; odatda bor).
4. **Claude Code** (rasmiy o'rnatuvchi): PowerShell'da `irm https://claude.ai/install.ps1 | iex`. Muqobil: `npm install -g @anthropic-ai/claude-code`. Claude desktop ilovasi bor bo'lsa, undagi Claude Code ham bo'ladi.
5. PowerShell'ni yopib, qayta oching. Tekshirish: `node -v`, `git --version`, `claude --version`.

## 2. Claude'ga kirish (Sevara o'zi)
PowerShell'da `claude` buyrug'ini yozing, keyin `/login` → **Claude akkaunti (obuna)** tanlanadi. Brauzerda Sevara
o'z akkaunti bilan kiradi. Tayyor bo'lgach `/exit` bilan chiqing. API kalit kerak emas: `ANTHROPIC_API_KEY` bo'sh qoladi.

## 3. Kodni joylash
Papka nomida bo'shliq va kirill harflari bo'lmasin.

**A yo'l — git (tavsiya, yangilash oson).** Sevara kompyuterida faqat o'qish huquqli kalit (deploy key):
```powershell
mkdir $HOME\.ssh -Force
ssh-keygen -t ed25519 -f $HOME\.ssh\ai_smm_deploy -N '""' -C "sevara-pc-deploy"
Add-Content $HOME\.ssh\config "`nHost github-ai-smm`n  HostName github.com`n  User git`n  IdentityFile ~/.ssh/ai_smm_deploy`n  IdentitiesOnly yes`n"
Get-Content $HOME\.ssh\ai_smm_deploy.pub
```
Chiqqan `ssh-ed25519 AAAA...` qatori — **ochiq** kalit. Uni repo'ning **Settings → Deploy keys → Add deploy key** ga qo'shing,
**"Allow write access" belgilanmasin**. `ai_smm_deploy` (`.pub` siz) — maxfiy kalit, kompyuterdan chiqmaydi.
```powershell
mkdir C:\SEVARA -Force; cd C:\SEVARA
git clone git@github-ai-smm:<repo-egasi>/<repo-nomi>.git platforma
cd platforma
```
Birinchi marta "Are you sure you want to continue connecting?" — `yes`.

**B yo'l — zip.** Zipni `C:\SEVARA\platforma` ga oching. `yangilash.ps1` ishlamaydi (git yo'q) — yangi versiya yangi zip bilan,
avval `zaxira.ps1`.

## 4. Baza: Sevara ma'lumotlari
Zipda `malumot/` papkasi bo'lsa (ustoz paketi) — 5-qadamdagi `ornatish.ps1` uni o'zi tiklaydi: baza (g'oyalar,
kontent, reja, brendlar) va media (karusel, video, mahsulot rasmlari). Quyidagi eksport usuli faqat `malumot/` bo'lmasa kerak.

**Eksport usuli (malumot/ bo'lmasa):**
Repo'da brend fayllari bor (`agents-pack/brands/sevara-shuhratbekovna`, `greenleaf`: brand.md, dnk.md, brand-kit,
mahsulotlar). Bazadagi profil sozlamalari (savolnoma javoblari, seriyalar, mahsulot banki rasmlari, kuzatuv ro'yxati, logo)
`brendlar-eksport.json` faylida keladi (git'ga tushmaydi, alohida beriladi). Fayl bo'lmasa — brendlar toza holda
yaratiladi va Sevara ularni platformada to'ldiradi.

**O'tadi:** brend sozlamalari, DNK, seriyalar, zavod/oqim sozlamalari, mahsulot banki, kuzatuv akkauntlari, logo.
**O'tmaydi:** g'oyalar banki, kontent, agent ishlari, kutubxona, moliya, analitika. Avtopilot o'chiq holda yoziladi.

1. Fayl bo'lsa, `C:\SEVARA\platforma\` ga qo'ying (3-qadamdan keyin). O'rnatishdan keyin o'chirib qo'ying.
2. 5-qadamdagi `ornatish.ps1` uni o'zi topadi va yuklaydi
   (qo'lda: `node scripts\brend-import.mjs brendlar-eksport.json`; takror yuritish xavfsiz — dublikat qilmaydi).
3. Eksport faylini mavjud jonli bazadan olish: `node scripts\brend-eksport.mjs --db <yo'l>\app.db` (faqat o'qiydi).

## 5. O'rnatish skripti
`C:\SEVARA\platforma` da PowerShell:
```powershell
powershell -ExecutionPolicy Bypass -File scripts\windows\ornatish.ps1
```
Skript: dasturlarni tekshiradi → `.env` yaratadi (yangi maxfiy kalit, `AGENT_RUNNER=claude-cli`, **`NO_LOGIN=0` — login
yoqiq**, `FACTORY_SCHEDULER=0` — avtopilot o'chiq) → parol so'raydi (**Sevara o'zi yozadi**, ekranda ko'rinmaydi) →
paketlar → baza migratsiyasi → Chromium → build → `npm run doctor` (Claude'dan "pong").

Login haqida: o'rnatishda login yoqiq (`NO_LOGIN=0`). Kirish: `admin` (Sevara admin sifatida ishlaydi) yoki `sevara`, parol o'rnatishda kiritilgani.
Birinchi kirgandan keyin: Sozlamalar → Tizim → foydalanuvchilar — parollarni almashtiring, keyin `.env` dagi
`ADMIN_INITIAL_PASSWORD` qatorini o'chirib qo'ysa bo'ladi.

## 6. Yoqish
- `scripts\windows\yoqish.bat` → brauzerda http://localhost:3100 ochiladi. Oyna ochiq tursin.
- Kompyuter yonganda o'zi yoqilsin: `scripts\windows\avto-yoqish.bat` (bir marta).
- Ish stoliga `yoqish.bat` yorlig'ini qo'ying (o'ng tugma → Yorliq yaratish).

## 7. Tekshiruv ro'yxati (hammasi ✓ bo'lsin)
- [ ] `npm run doctor` — hammasi ✅, Claude "pong".
- [ ] http://localhost:3100 login sahifasi chiqadi, parol bilan kiriladi (parolsiz kirib bo'lmaydi).
- [ ] Brendlar: Sevara va Greenleaf bor, DNK, seriyalar, mahsulotlar joyida; g'oyalar banki bo'sh (to'g'ri).
- [ ] Studiya: Bosh, G'oyalar, Kontent, Reja, Jamoa, Brendlar, Analitika, Sozlamalar ochiladi, JS xatosi yo'q.
- [ ] Sozlamalar → Tizim → Claude ulanishi → "Tekshirish" ✓.
- [ ] Haqiqiy sinov: 1 g'oya → hook → ssenariy → **Sevara tasdig'i** → 1 karusel (PNG) va 1 reels (MP4) tayyor bo'ladi, QA o'tadi.
- [ ] Video montaj: kichik video yuklab, subtitr (Whisper modeli birinchi marta ~250 MB yuklanadi) va reja chiqadi.
- [ ] `scripts\windows\zaxira.ps1` ishlaydi, `data\zaxira` da fayl paydo bo'ladi.
- [ ] Avtopilot o'chiq ekani ko'rinadi (Reja sahifasida "Avtopilot o'chiq"). Yoqish — Sevara qarori (obunani sarflaydi).
- [ ] Kompyuterni qayta yoqib, platforma o'zi ishga tushishini tekshiring.

## 8. Keyin
- Yangilash: platforma oynasini yoping → `powershell -ExecutionPolicy Bypass -File scripts\windows\yangilash.ps1`
  (avval zaxira oladi) → `yoqish.bat`.
- Zaxira: haftada bir marta `zaxira.ps1` (yoki yangilashdan oldin avtomatik). `data\zaxira` ni vaqti-vaqti bilan fleshka/Drive'ga nusxalang.
- Platforma faqat shu kompyuterda ochiladi (localhost). Internetga/serverga chiqarish — alohida qaror (HTTPS, server).
- Integratsiyalar (avto-joylash, Telegram, Meta Ads) — topshirilgandan keyin, alohida bosqich.

## Muammo bo'lsa
| Belgi | Sabab va yechim |
|---|---|
| `Permission denied (publickey)` | Deploy key qo'shilmagan yoki boshqa kalit nusxalangan — 3-qadamdagi `.pub` qatorini qayta qo'shing |
| PowerShell'da qizil `npm warn` / `NativeCommandError` | Normal ogohlantirish, skript to'xtamasa davom etadi. Faqat `XATO:` bilan boshlangan qator muammo |
| `claude` topilmadi | PowerShell'ni qayta oching; bo'lmasa `irm https://claude.ai/install.ps1 \| iex` |
| doctor: Claude javob bermadi | `claude` → `/login` qaytadan (Sevara akkaunti) |
| 3100 band | Platforma allaqachon yoqiq — `yoqish.bat` brauzerni o'zi ochadi |
| Skript ishlamaydi ("running scripts is disabled") | Buyruqni yuqoridagidek `-ExecutionPolicy Bypass` bilan yozing |
| Agent ishi "kutilmoqda"da qoldi | Claude limiti tugagan bo'lishi mumkin — keyinroq urinib ko'ring yoki Sozlamalar → Tizim → oylik chegara |
