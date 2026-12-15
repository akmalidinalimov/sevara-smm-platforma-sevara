/** v2.7-port P3: 20 shriftli bank (OFL 1.1, agents-pack/fonts). Hammasida o‘ g‘ (U+2018) bor.
 *  name — UI va shablonlardagi nom; ass — libass topadigan to'liq nom (fayl ichidagi "full name");
 *  file — agents-pack/fonts dagi fayl (brauzer ko'rinishi /api/montaj/font/<file>). */
export type BankFont = { id: string; name: string; cat: "Sarlavha" | "Matn" | "Serif" | "Qo‘l yozuvi"; file: string; ass: string; desc: string; cyr: boolean };

export const FONT_BANK: BankFont[] = [
  { id: "barlow", name: "Barlow Condensed", cat: "Sarlavha", file: "BarlowCondensed-Black.ttf", ass: "Barlow Condensed Black", desc: "Qisqa, kuchli sarlavha — hook va poster", cyr: false },
  { id: "unbounded", name: "Unbounded", cat: "Sarlavha", file: "Unbounded-Black.ttf", ass: "Unbounded Black", desc: "Keng, zamonaviy, texnologik", cyr: true },
  { id: "bebas", name: "Bebas Neue", cat: "Sarlavha", file: "BebasNeue_400Regular.ttf", ass: "Bebas Neue", desc: "Klassik baland plakat shrifti", cyr: false },
  { id: "oswald", name: "Oswald", cat: "Sarlavha", file: "Oswald_700Bold.ttf", ass: "Oswald Bold", desc: "Ixcham, yangilik/hook uslubi", cyr: true },
  { id: "russo", name: "Russo One", cat: "Sarlavha", file: "RussoOne-Regular.ttf", ass: "Russo One", desc: "Qattiq, texnika mavzulari", cyr: true },
  { id: "montserrat", name: "Montserrat", cat: "Sarlavha", file: "Montserrat_800ExtraBold.ttf", ass: "Montserrat ExtraBold", desc: "Eng mashhur geometrik sarlavha", cyr: true },
  { id: "rubik", name: "Rubik", cat: "Sarlavha", file: "Rubik-Heavy.ttf", ass: "Rubik ExtraBold", desc: "Yumshoq burchakli, jonli", cyr: true },
  { id: "exo2", name: "Exo 2", cat: "Sarlavha", file: "Exo2-Heavy.ttf", ass: "Exo 2 ExtraBold", desc: "Futuristik, AI va texnologiya", cyr: true },
  { id: "manrope", name: "Manrope", cat: "Matn", file: "Manrope-ExtraBold.ttf", ass: "Manrope ExtraBold", desc: "Toza zamonaviy — asosiy matn", cyr: true },
  { id: "inter", name: "Inter", cat: "Matn", file: "Inter_800ExtraBold.ttf", ass: "Inter ExtraBold", desc: "Ekran uchun ideal o‘qilishi", cyr: true },
  { id: "onest", name: "Onest", cat: "Matn", file: "Onest-Heavy.ttf", ass: "Onest ExtraBold", desc: "Yangi, aniq, kirill va lotin", cyr: true },
  { id: "golos", name: "Golos Text", cat: "Matn", file: "GolosText-Heavy.ttf", ass: "Golos Text ExtraBold", desc: "Ochiq va ishonchli matn", cyr: true },
  { id: "jost", name: "Jost", cat: "Matn", file: "Jost-Heavy.ttf", ass: "Jost ExtraBold", desc: "Minimal, geometrik", cyr: true },
  { id: "raleway", name: "Raleway", cat: "Matn", file: "Raleway-Heavy.ttf", ass: "Raleway ExtraBold", desc: "Nafis, premium ko‘rinish", cyr: true },
  { id: "nunito", name: "Nunito", cat: "Matn", file: "Nunito-Heavy.ttf", ass: "Nunito ExtraBold", desc: "Yumaloq, do‘stona", cyr: true },
  { id: "montserrat-light", name: "Montserrat Light", cat: "Matn", file: "Montserrat-Light.ttf", ass: "Montserrat Light", desc: "Ingichka nafis qator", cyr: true },
  { id: "playfair", name: "Playfair Display", cat: "Serif", file: "Playfair-BlackItalic.ttf", ass: "Playfair Display Black Italic", desc: "Jurnal uslubidagi kursiv", cyr: true },
  { id: "lora", name: "Lora", cat: "Serif", file: "Lora-Heavy.ttf", ass: "Lora Bold", desc: "Iliq kitob serifi", cyr: true },
  { id: "caveat", name: "Caveat", cat: "Qo‘l yozuvi", file: "Caveat-Bold.ttf", ass: "Caveat Bold", desc: "Qo‘lda yozilgandek urg‘u", cyr: true },
  { id: "comfortaa", name: "Comfortaa", cat: "Qo‘l yozuvi", file: "Comfortaa-Heavy.ttf", ass: "Comfortaa Bold", desc: "Yumshoq, yumaloq harflar", cyr: true },
];
export const BANK_NAMES = FONT_BANK.map((f) => f.name);
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/** Nom, id yoki ASS nomi bo'yicha (manba shablonlarida "Montserrat SemiBold" kabi variantlar → eng yaqin oila) */
export function bankFont(name: string | null | undefined): BankFont | null {
  if (!name) return null;
  const n = norm(name);
  const hit = FONT_BANK.find((f) => norm(f.name) === n || f.id === n || norm(f.ass) === n);
  if (hit) return hit;
  const fam = FONT_BANK.filter((f) => n.startsWith(norm(f.name))).sort((a, b) => b.name.length - a.name.length)[0];
  return fam ?? null;
}
