import { requireUser } from "@/lib/auth";
import { getPrefs } from "@/lib/settings";
import { uiFlags } from "@/lib/ui-flags";
import { CAPTION_PRESETS } from "@/lib/montaj/captions";
import { MUSIC_MOODS } from "@/lib/montaj/library";
import { BANK_NAMES } from "@/lib/montaj/fonts";
import { kbCounts } from "@/lib/montaj/view";
import { pickBrand } from "@/lib/umumiy/core";
import { readUsSettings } from "@/lib/umumiy/settings";
import { usAssets, usBrands, usJobs, usStyles, usTemplates } from "@/lib/umumiy/view";
import Umumiy from "./umumiy";
import "../videomontaj/mj.css";
import "./um.css";

export const dynamic = "force-dynamic";
const TABS = ["bosh", "yaratish", "kutubxona", "navbat", "sozlama"];

/** v2.7-port P7: Umumiy studiya — brend loyihalari ustidagi studiya (manba studio.html): Bosh, Yaratish, Kutubxona, Navbat, Sozlama */
export default async function UmumiyPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const tab = TABS.includes(sp.tab ?? "") ? sp.tab! : "bosh";
  const brands = await usBrands();
  const [settings, prefs] = await Promise.all([readUsSettings(), getPrefs(user.id)]);
  const [jobs, assets, styles, templates, kb] = await Promise.all([usJobs(brands), usAssets(brands), usStyles(brands), usTemplates(), kbCounts(null)]);
  const sel = pickBrand(brands, settings, sp.brand ?? null);
  return (
    <Umumiy
      key={tab}
      tab={tab} lt={sp.lt ?? "uslublar"} classic={!uiFlags().studio} mode={prefs.mode} first={user.name.split(" ")[0]}
      brands={brands} sel={sel?.id ?? null} jobs={jobs} assets={assets} styles={styles} templates={templates} settings={settings}
      captions={CAPTION_PRESETS.map((c) => [c.id, c.name] as [string, string])} moods={Object.entries(MUSIC_MOODS)} fonts={BANK_NAMES}
      kb={{ templates: kb.templates, samples: kb.samples }} initTool={sp.tool ?? null} initJob={Number(sp.job) || null}
    />
  );
}
