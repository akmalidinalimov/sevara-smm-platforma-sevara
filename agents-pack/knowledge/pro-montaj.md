# Pro montajyor tamoyillari (neytral)

Nusxa emas — fikrlash tizimi. RANG doim shablon/namunadan yoki brend-kitdan; bu fayl ritm, qatlam va mantiqni beradi, palitrani emas.
Bo'limlar `## <rejim>` sarlavhasi bilan: `src/lib/montaj/hooks.ts` rejimga mosini agent konvertiga (`params.pro_principles`) qo'shadi. Har bo'lim qisqa.

## umumiy
- Har kadrda 3 savol: 1-soniyada qoladimi? har ~1 s da yangi narsa ko'radimi? oxirida harakat qiladimi?
- Hook = raqam + yo'qotish/ziddiyat. 0,0 s da jimlik yoki qora kadr yo'q; birinchi kadrda allaqachon harakat yoki matn.
- Ritm: hook ichida tez (0,4–0,6 s), tanada nafas (1–2,5 s). O'rtacha shot 1–1,6 s; kesim kam bo'lsa ham kadr ichida qatlam harakati davom etadi.
- Butun videoda bitta urg'u rangi (fon, matn, ramka bir oila). Yangi rang = yangi bo'lim.
- Kalit so'z = obyekt: aytilgan bo'g'inda katta, qolgan so'zlar kichik (masshtab kontrasti 1:4 dan katta).
- O'tishlar ma'noli: flash (keskin fikr), blur (tezlik), poster-kollaj (fakt).
- CTA: bitta harakat + kalit so'z, oxirgi 2 s, ekranda ham.
- Yuzni hech qachon matn yoki karta yopmaydi; subtitr iyakdan pastda.
- Zoom/punch-in STANDART YO'Q. Faqat shablon zoom'ni asosiy element deb belgilasa (zoom_core) — o'sha shablonda.

## expert
- Har 0,9–1,3 s da yangi qatlam: ulkan so'z, rasm kartasi (ramkali, biroz qiya), badge, raqam kartasi, ikonka.
- B-roll spikerni to'liq yopmaydi: kartalar yon tomondan kiradi; to'liq ekran B-roll faqat punchline uchun 1,5–2,5 s.
- Raqam/fakt = gazeta-poster kollaj (katta raqam, qog'oz karta) 1,5–3 s.
- Punchline = to'liq ekran tipografik karta (1–3 so'z, condensed) 0,6–1,2 s, keyin spikerga qaytish.
- Ikki xil shrift: condensed BOLD + bitta kursiv/script so'z.
- Hook 0–3 s: 3–7 kesim/qatlam; spiker 0,0 s dan to'liq kadrda, zoom yo'q — ritm kesim va matn bilan.
- Takroriy dubllar (bir gapni qayta aytish) olib tashlanadi — eng oxirgi, to'liq dubl qoladi.

## avtomontaj
- Gapli klip: eng kuchli jumla birinchi; dastlabki 3 s da 3–5 vizual hodisa. Tanada shot 1–2,5 s, 4 s dan uzun statik joy yo'q.
- Ko'p klip (gapsiz): 0–3 s ichida 5–7 ta qisqa (≈0,4 s) eng dinamik kadr, keyin 1,5–2,5 s nafas; oxirgi kadr eng chiroylisi.
- Ketma-ketlik: umumiy → o'rta → detal → natija; harakat yo'nalishi kesimdan kesimga davom etadi.
- Klip almashinuvida yumshoq crossfade (0,3–0,5 s), rang hamma klipda bir xil.

## backstage
- «Jarayon → natija» tuzilmasi: 3–4 s jarayon/uskuna, keyin tayyor natija; farq rang/yorug'lik bilan seziladi.
- Bitta uzluksiz kadr + bitta g'oya ko'p kesimdan kuchliroq, lekin kadr harakatda.
- Backstage'da caption, sarlavha, subtitr, diktor yo'q — faqat toza montaj, rang, musiqa.
- Kesimlarning ko'pi musiqa zarbasiga tushadi; eng kuchli kadr musiqa cho'qqisida.

## motion
- Sokin boshlanish → keskin ochilish (faqat motion-asar uchun, expert'da emas).
- Bitta rang = bitta dunyo; bo'lim almashganda fon rangi almashadi.
- Bitta qahramon obyekt + ulkan condensed sarlavha + kichik script imzo; bo'sh joy ko'p.
- Har 1 s da qatlam harakati; easeInOut/spring, chiziqli harakat yo'q.

## caption
- So'zma-so'z yoki 2–3 so'z bo'lak; kalit so'z 3–4× katta, rangli yoki yarim shaffof plashka bilan.
- Oddiy bo'lak pastda xavfsiz zonada; yuzni hech qachon yopmaydi.
- Ekranda tinish belgisi yo'q (nuqta, vergul, undov).
- Paydo bo'lish 80–120 ms; har so'zga SFX emas, faqat kalit so'zga.

## karusel
- Cover = katta raqam/da'vo + 1 obyekt; har slayd bitta fikr, ko'z yo'li yuqoridan pastga.
- Fakt slaydlari poster uslubida (katta raqam), isbot slaydlari UI-kartochka.
- Bo'lim almashganda fon almashadi, urg'u rangi bitta; condensed sarlavha + 1 kursiv so'z.
- Oxirgi slayd: bitta harakat + kalit so'z, cover bilan rang qofiyasi.
