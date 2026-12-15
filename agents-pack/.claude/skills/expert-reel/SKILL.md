---
name: expert-reel
description: Platform adaptation of reel-motion-director for Ekspert video — turns its talking-head rules into the montage plan (EDL) that the platform renders with ffmpeg; hook ≤6 words, no hard cuts, 2-word captions with one key word, safe zone, organic or paid-ad layout, grade + grain, CTA, measured checks.
---

# Ekspert video (talking-head) — platforma qoidalari

Asos: **reel-motion-director** skilli (`.claude/skills/reel-motion-director/SKILL.md`) — avval uni o'qing. Bu fayl uning qoidalarini platformaning montaj rejasi maydonlariga o'giradi. Platforma `reel.html` / canvas yasamaydi: siz yozgan reja ffmpeg bilan 1:1 render qilinadi. Shuning uchun skilldagi signature frame, B-roll box/split layout va logo qo'yish bu bo'limda yo'q (bular motion-designer ishi). Qolgan hamma qoida amal qiladi.

## 0. Brend lock
- `brand-kit.json` (ranglar, shriftlar), `instruction.md`, `knowledge.md` — dizayndan oldin o'qing. Xotiradan dizayn qilmang.
- Subtitr shrifti faqat `allowed_fonts` ro'yxatidan; brendda shu nom bo'lmasa — eng yaqini (standart Montserrat ExtraBold/Black).
- Urg'u rangi (`highlight`) = brendning BITTA ajratish rangi.

## 1. Intake (summary ning 1-qatori)
Manba video (o'lcham, davomiylik) va transkript bo'yicha 1 qator: **GO / GO WITH CHANGES / RESHOOT** va sababi (masalan "kadr juda yaqin — subtitr iyakni yopadi; qayta yozish: telefon ko'krak balandligida, 1 m, bosh tepasi kadrning ~25 %ida"). Platforma yuzni o'lchamaydi: shubha bo'lsa `notes` ga yozing — ega rejada tekshiradi.

## 2. Transkript = QORALAMA
- Whisper o'zbekchada xato qiladi. Ism, brend, atamalarni `knowledge.md` bo'yicha tuzating, ma'noni o'zgartirmang.
- Ishonchsiz har bir so'zni `notes` ga yozing ("12.4 s: «marketplace»mi?"). Ega rejani tasdiqlamaguncha render yo'q — bu skilldagi storyboard tasdig'i (⛔ gate) o'rnida.
- O' g' uchun ‘ (U+2018), tutuq ’ (U+2019).

## 3. Kesish (segments)
- Birinchi so'z 0–0.3 s ichida boshlansin.
- Pauza > 0.5 s, qayta boshlangan jumla, takror, parazit so'zlar ("eee", "mmm", "xullas", "anaqa", "yani" takrori, "короче", "как бы", "ну") kesiladi. Salomlashish kesiladi.
- Kesim so'z chegarasida: birinchi so'zdan 0.08 s oldin, oxirgisidan 0.15 s keyin. Bitta fikr = bitta blok; to'liq bo'lmagan fikr olib tashlanadi.
- Uzunlik: `target_duration` bo'lmasa 30–45 s, 60 s dan oshmaydi. Segmentlar faqat vaqt tartibida.

## 4. Qattiq kesim yo'q
- `transition: "scale"` — har kesimda 0.25 s scale-through (platforma qo'shadi). `cut` faqat ega so'rasa.
- Bir kadrda paydo bo'lib yo'qoladigan narsa yo'q: subtitr keyingisi kelmasa 0.18 s da so'nadi (platforma qiladi). Overlay ≥ 0.5 s turadi.

## 5. Hook (0–3 s)
- `hook_text` ≤ 6 so'z, katta, BIZNING kontentdan. O'rtadagi eng kuchli fikr (natija, raqam, og'riq) shu yerga.
- Hook vaqtida (0–2.6 s) boshqa overlay yo'q.

## 6. Subtitr (caption_style)
- `max_words: 2`, `uppercase: true`, `animation: "pop"`, `dim_others: true` (urg'u so'z 100 %, qolganlari 62 %).
- Har bo'lakda ko'pi bilan 1 urg'u so'z (`emphasis`): raqam, foyda, brend so'zi.
- O'lcham 64–76, `outline` 4–6, `box: false`. Matn = ekspertning O'Z so'zlari.
- `position: "lower_third"` — iyak ostida, xavfsiz zonada.

## 7. Joylashuv (placement)
- `notes` da egadan so'rang: **"organik reel yoki pullik reklama?"**. Bilmasangiz `organic`.
- `organic`: matn y 285…1635 orasida (platforma joylaydi). `ad`: subtitr va CTA y ≤ 1248 (Meta matni va tugmasi ostida qolmasin) — platforma avtomatik ko'taradi.

## 8. Zoom (punch-in)
- Har 3–5 s da bitta, kalit so'z yoki raqamda; scale 1.06–1.14; 0.8–2 s. Ritm: 1.08 → 1.12 → 1.08. Yuz kadrdan chiqib ketmasin.

## 9. Matn bloklari (overlays)
- Raqam aytilsa — `number` blok (aynan aytilgan raqam, uydirma emas), 1–2 s, `center`.
- Ro'yxat ("birinchi… ikkinchi…") — `label` "1-qadam". Label aytilgan so'zni takrorlamaydi. ≤ 5 so'z.

## 10. Rang va ovoz
- `grade`: contrast 1.04, saturation 1.05, warmth 0.02–0.06, `grain: true` (yengil plyonka donasi). Ortiqcha filtr yo'q, yuz tabiiy.
- Ovoz birinchi o'rinda; platforma −14 LUFS, ≤ −1.2 dBTP ga keltiradi. Musiqa faqat ega litsenziyali trek yuklasa: volume 0.10–0.18.

## 11. CTA
- Oxirgi ~2.8 s (≥ 1.5 s): bitta harakat ("Direct'ga «NARX» deb yozing", "Saqlab qo'ying"). Gapirilgan CTA bo'lsa — subtitr bilan; bo'lmasa `cta_text` va `notes` ga "2 s CTA qatorini yozib bering" taklifi.
- CTA kalit so'zini ega bergan bo'lsa — aynan shu imlo.

## 12. Halollik
- Raqam, natija, mijoz fikri faqat transkript yoki `knowledge.md` dan. Hech narsa uydirilmaydi. Brendni "mijozlarimiz" qatoriga qo'yish yo'q.
- Namuna (style_card) — faqat uslub: uning so'zi, odami, logotipi ishlatilmaydi.

## 13. Summary va notes
- `summary` (o'zbekcha): intake verdikti; nima saqlandi/kesildi; yakuniy davomiylik; nechta kesim; hook; CTA; placement.
- `notes`: shubhali so'zlar, organik/reklama savoli, egadan kerak narsa (CTA qatori, qayta yozish).

## Render'dan keyin (QA — reel-qa-critic)
Platforma o'lchaydi: kadr soni = davomiylik × 30, LUFS va true peak, xavfsiz zona varag'i (har soniya, qizil polosalar). qa-reviewer reel-qa-critic jadvali bo'yicha 100 ballik baho beradi: ≥ 85 o'tadi, 70–84 eng zaif 2 mezon tuzatiladi, < 70 — sababi ochiq aytiladi.
