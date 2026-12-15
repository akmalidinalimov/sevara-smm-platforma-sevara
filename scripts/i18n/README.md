# Interfeys tarjimasi (uz → ru, D10)
- Sahifalar o'zbekcha yoziladi. `src/app/translator.tsx` ru tanlanganda ko'rinadigan matnni `src/lib/i18n-ru.ts` lug'ati bo'yicha almashtiradi (hydration'dan keyin, MutationObserver bilan).
- Yangi matn qo'shilsa: `node scripts/i18n/extract.cjs` (strings.json) → keep.json'dagi raqam bo'yicha ru*.txt ga `raqam|tarjima` yoki extra.txt ga `uz|ru` → `node scripts/i18n/gen.cjs`.
- `{}` — o'zgaruvchi joy (shablon). Foydalanuvchi/agent kontenti `data-notr`, `.caption`, `.md`, textarea ichida tarjima qilinmaydi.
- Qamrov tekshiruvi: `TEST_PW=… node tests/ru-scan.mjs` — tarjimasiz qolgan matnlar ro'yxati.
