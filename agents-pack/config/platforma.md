# Platforma xaritasi (Yordamchi uchun; qo'lda yangilanadi — yangi bo'lim yoki sozlama qo'shilsa shu faylga yozing)

Chap yon panel (Studiya rejimi): Bosh · G'oyalar · Kontent · Reja · Jamoa · Profil. Har bo'lim ichida tepada yorliqlar bor.
Har sahifada `?brand=<slug>` bilan profil (brend) tanlanadi: `sevara-shuhratbekovna`, `greenleaf` va boshqalar.

## Ekranlar (OCH bilan ochiladi — faqat shu yo'llar)
- `/studio` — Bosh: vidjetlar (Yordamchi, Kontent yaratish, Navbatdagi joylash, Tasdiq kutyapti, Shu hafta, Ketma-ket, Limitlar, Zanjir, Biznes holati, Jamoa lentasi). Tepada ✎ = vidjetlarni tahrirlash, Kun/Tun, To'liq ekran.
- `/studio/goyalar` — G'oyalar banki: tablar (Yangi, Tanlanganlar, Ssenariyli, Tayyor, O'chirilgan), qidiruv, ★, «Mening g'oyam» (`/studio/goyalar?add=1`), 5 hook, ssenariy.
- `/zavod?tab=seriyalar` — Seriyalar · `/zavod?tab=tahlil` — Tahlilchi xulosasi · `/zavod?tab=hafta` — Haftalik avtopilot · `/zavod?tab=ishlab` — Ishlab chiqarish · `/zavod?tab=natija` — Natijalar (qo'lda kiritilgan ko'rish/saqlash) · `/zavod?tab=trener` — Natija treneri · `/zavod?tab=yordamchi` — Yordamchi to'liq oynasi · `/zavod?tab=sozlama` — Zavod sozlamasi (yoqish, avtopilot, bank soni).
- `/studio/savolnoma` — Brend savolnomasi (7 qadam) va DNK.
- `/studio/kontent` — Kontent: ko'rib chiqish, tasdiq, caption, muqova, IG to'r. Filtrlar: `?f=script` (ssenariy kutyapti), `?f=wait` (tasdiq kutyapti), `?f=pub` (joylangan).
- `/montaj` — Video montaj (namuna uslubi, ekspert video).
- `/studio/reja` — Reja: oylik kalendar, kunni bosib ko'chirish. `/smm` — Oylik SMM reja. `/loyihalar` — Loyihalar.
- `/studio/jamoa` — Agentlar jamoasi: Zanjir kartasi, Trener («Hozir o'qitish»), Nazoratchi, agentlar, yagona lenta.
- `/studio/profil` — Profil (ism, rasm, lavozim).
- `/sozlamalar?tab=korinish` — Ko'rinish (mavzu, Kun/Tun, shrift, o'lcham, animatsiya) · `/sozlamalar?tab=ish` — Ish sozlamalari (bildirishnomalar, sokin soatlar) · `/sozlamalar?tab=valyuta` — Valyuta · `/sozlamalar?tab=profil` — Login va parol · `/sozlamalar?tab=tizim` — Tizim (faqat admin: Claude ulanishi, agent modellari, kod versiyasi).
- `/dashboard?full=1` — Biznes holati · `/vazifalar` — Vazifalar · `/analitika` — Analitika · `/hamkorlar` — Hamkorlar · `/akademiya` — Akademiya · `/brendlar` — Brendlar · `/kutubxona` — Kutubxona · `/hisobot` — Hisobot.

## Sozlamalar (SOZ bilan TAKLIF qilinadi — Sevara «Bajarish» bosgandagina o'zgaradi)
- `mode` = light (Kun) | dark (Tun) | auto
- `size` (matn o'lchami) = s | m | l | xl
- `motion` (animatsiya) = on | off
- `autopilot` (joriy brend: ertalabki tahlil, bank, yakshanba reja) = on | off
- `zavod` (joriy brendda Kontent zavodi) = on | off
- `bank` (bankdagi g'oyalar maqsadi) = 10–200
- `gate` (sifat darvozasi, ssenariy tasdig'idan keyin) = on | off
- `night` (kechki avtopilot, Claude sarflaydi) = on | off
- `best` (haftaning eng zo'r reeli tahlili) = on | off
- `retry` (xatoda 1 marta o'zi qayta urinish) = on | off
- `trener` (haftalik trener, yakshanba 08:00, hamma agent) = on | off
Ro'yxatda yo'q sozlama (brend-kit, parol, model, joylash vaqti) — OCH bilan kerakli sahifani oching va qaysi joyni bosishni ayting. Joylash vaqtini platforma natijalardan o'zi hisoblaydi.

## Agentlar zanjiri
Trener → Uslub o'rganuvchi → Tahlilchi → G'oya beruvchi → Ssenarist → Tanqidchi → Sevara tasdig'i → Video prodyuser → Karusel → Joylash (qo'lda «joylandi») → Profil nazoratchi (natijalar) → Tahlilchi (halqa yopiladi). Ustidan: Nazoratchi (tokensiz tekshiruv). Yonida: Yordamchi (siz).

## Qoidalar (eslatma)
Hammasini Sevara tasdiqlaydi. Joylash, ssenariy va kontent tasdig'i yordamchi orqali qilinmaydi — faqat sahifasini ochib berasiz. Telegram, avto joylash, ovoz (ElevenLabs), Flow hozir yo'q.
