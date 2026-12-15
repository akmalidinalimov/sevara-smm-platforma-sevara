---
name: "reel-qa-critic"
description: "Videoni topshirishdan oldin mustaqil sifat nazorati: viral, vizual, matn, ovoz va texnik mezonlar bo'yicha 100 ballik baho, kamchiliklarni tuzatib qayta render qilish."
---

# Reel QA critic

Har render tugagach, foydalanuvchiga yuborishdan **oldin** ishlat. Iloji bo'lsa, ishni ko'rmagan alohida agent bilan baholat (o'z ishini o'zi baholamasin).

## Tayyorlash
- 1 fps kontakt varaq (`ffmpeg -vf fps=1,scale=180:-1,tile=9x6`), t=0, 1, 3s kadrlari alohida, `ebur128` loudness.

## Baholash (100 ball)
| Mezon | Ball | Tekshiruv |
|---|---|---|
| Hook (0–3s) | 20 | Birinchi kadrda katta matn + harakat? Savol/og'riq aniqmi? Salomlashish yo'qmi? |
| Realizm va vizual sifat | 20 | Kadrlar real/premium ko'rinadimi? Kod bilan chizilgan oddiy shakllar yo'qmi? Personaj izchilmi? |
| Dinamika | 15 | Har 2–4s yangilanish bormi? Statik kadr 3s dan oshmayaptimi? |
| Tipografiya | 10 | Premium shrift, oʻ/gʻ to'g'ri, max 6 so'z, xavfsiz zona (y 180…1600, x 60…960)? |
| Ovoz sinxroni va sound design | 15 | Matn ovoz bilan bir vaqtdami? Har harakatda SFX? Ducking? −14 LUFS? |
| Hikoya va qiymat | 10 | Tomoshabin nimani oladi? Misollar aniqmi? |
| CTA | 10 | Bitta aniq harakat (saqlash + DM kalit so'zi), ekranda ≥ 2s? |

## Qaror
- **≥ 85**: yubor, 1–2 qatorda nima kuchli ekanini ayt.
- **70–84**: eng past 2 mezonni tuzat, qayta render, qayta baho.
- **< 70**: sababini ochiq ayt (masalan: realistik kadrlar yo'q → rasm generatsiyasi kerak), tuzatish rejasini ber.

## Foydalanuvchiga hisobot
Faqat: umumiy ball, 2 ta kuchli tomon, tuzatilgan narsalar, qolgan cheklov (bo'lsa). Uzun ro'yxat emas.