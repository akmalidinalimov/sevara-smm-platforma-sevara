/** v2.7-port P4: studiya ko'rinishi (sarlavha shrifti, vidjet joylashuvi) — o'qish */
import { db } from "@/lib/db";

/** faqat loyihada bor @fontsource shriftlari */
export const HEAD_FONTS = [
  { v: "manrope", l: "Manrope", css: '"Manrope"' },
  { v: "worksans", l: "Work Sans", css: '"Work Sans"' },
  { v: "inter", l: "Inter", css: '"Inter"' },
  { v: "montserrat", l: "Montserrat", css: '"Montserrat"' },
] as const;

export async function studioUi(userId: number) {
  const r = await db.studioUi.findUnique({ where: { userId } });
  return { layoutJson: r?.layoutJson ?? "{}", headFont: HEAD_FONTS.some((f) => f.v === r?.headFont) ? r!.headFont : "manrope" };
}
