import type { ZavodTab } from "./types";
import { pollChat } from "@/app/zavod-yordamchi-actions";
import YordamchiChat from "./yordamchi-chat";

/** Modul E — Yordamchi: matn va ovoz bilan zavodni boshqarish (har profil alohida suhbat). */
export const tabs: ZavodTab[] = [
  {
    key: "yordamchi", label: "🤖 Yordamchi", order: 70,
    render: async ({ brand }) => {
      const st = await pollChat(brand.id);
      return <YordamchiChat key={brand.id} brandId={brand.id} brandName={brand.name} initial={st} />;
    },
  },
];
