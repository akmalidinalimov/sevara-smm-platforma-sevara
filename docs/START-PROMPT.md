# Claude Code uchun boshlash promptlari (nusxalab qo'ying)

Platforma papkasini Claude Code'da oching (desktop: "Open folder", terminal: papkada `claude`), keyin kerakli promptni yuboring.

## 0. O'rnat — zipdan tayyor platformagacha (birinchi marta)
Zipni oching (masalan `C:\SEVARA\platforma`, yo'lda bo'shliq va kirill harfi bo'lmasin), shu papkani Claude Code'da oching:
```
Bu loyihani shu kompyuterga to'liq o'rnat. Avval CLAUDE.md, docs/USTOZGA.md, docs/MIJOZGA-ORNATISH.md ni o'qi.
Keyin qadamma-qadam: Node.js (22+), Git, Chrome bor-yo'qligini tekshir, yo'g'ini qanday o'rnatishni ayt.
So'ng PowerShell'da scripts\windows\ornatish.ps1 ni yurgiz (parolni men o'zim kiritaman, chatga yozmayman).
U malumot\ papkasidagi Sevara ma'lumotlarini (baza, media) o'zi tiklaydi, migratsiya, build qiladi.
Tugagach scripts\windows\yoqish.bat bilan yoq, http://localhost:3100 da login, Studiya, Sevara va Greenleaf
profillari, G'oyalar, Kontent, Umumiy studiya, mahsulot banki ochilishini tekshir va menga ro'yxat bilan ayt.
Har xato bo'lsa — sababini top, tuzat, davom et. Jonli ma'lumotni o'chirma.
Oxirida faqat ikkita ish qolsin: Claude'ni ulash va tashqi ilovalar — docs/ULASH-QOLLANMA.md bo'yicha
menga qaysilari kerakligini va har birini qanday ulashni qadamma-qadam ayt.
```

## 1. Yangi sessiya — loyihani tanishtirish (har safar birinchi)
```
CLAUDE.md, docs/HANDOFF.md va docs/PROGRESS.md ni o'qi. Menga o'zbek tilida 5-7 qatorda ayt:
platforma hozir qaysi holatda, oxirgi o'zgarish nima edi, ochiq ishlar qaysilar.
Hech narsani o'zgartirma, faqat o'qi va xulosa ber.
```

## 2. O'zgartirish yoki yangi funksiya qo'shish
```
Quyidagi o'zgarishni qilmoqchiman: <nima kerakligini oddiy so'zlar bilan yozing>.
CLAUDE.md dagi ish tartibi bo'yicha ishla: avval spec/SPEC.md ga qo'shimcha (versiya + qaror), keyin architect
bilan qisqa reja va menga 5-8 qatorda tushuntir, "ha" deganimdan keyin alohida branchda qur, test bazasida
sinab ko'r, run-all regressiya >=95% bo'lsin. Jonli bazaga va master'ga tegma — oxirida menga nimani qanday
sinab ko'rishimni ayt. CLAUDE.md dagi loyiha QONUNlarini buzma.
```

## 3. Mijoz (Sevara) kompyuteriga o'rnatish
```
docs/MIJOZGA-ORNATISH.md ni o'qi va meni qadamma-qadam olib bor: har safar bitta qadam, keyin
"ekranda nima ko'ryapsiz?" deb so'ra. Parol yoki kalitni chatga yozishimni so'rama.
Oxirida tekshiruv ro'yxatini birga o'tamiz.
```

## 4. Yangilanishni o'rnatish (GitHub'dagi yangi versiya)
```
Platformani yangi versiyaga yangilamoqchiman. Avval nima o'zgarganini (git log) oddiy tilda ayt,
yangi migratsiya bormi tekshir. Keyin scripts\windows\yangilash.ps1 ni qanday yuritishimni ayt
(zaxira avtomatik olinadi). Yangilangandan keyin sahifalar ochilishini tekshir.
```

## 5. Nimadir ishlamayapti
```
Platformada muammo: <nima bo'ldi, qaysi sahifada, xato matni>. Avval sababini top (loglar, npm run doctor),
menga 1-2 gapda tushuntir, keyin tuzatishni taklif qil. Bazadan hech narsa o'chirma.
```
