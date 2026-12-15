import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getPrefs } from "@/lib/settings";
import { HEAD_FONTS, studioUi } from "@/lib/studio-ui";
import { parseLayout, plan } from "@/lib/widgets";
import { metaOf, widgets } from "../widgets";
import { ModeToggle } from "../controls";
import { Ico } from "../icons";
import { FontPick, ResetWidgets } from "./profil-ui";

export const dynamic = "force-dynamic";

/** v2.7-port P4: Profil (studiya ichida) — profil kartasi Sozlamalarga olib boradi, ko'rinish va Bosh vidjetlari */
export default async function Profil() {
  const user = await requireUser();
  const [prefs, ui] = await Promise.all([getPrefs(user.id), studioUi(user.id)]);
  const metas = widgets().map(metaOf);
  const { shown } = plan(parseLayout(ui.layoutJson, metas), metas);
  const role = user.role === "admin" ? "Admin" : "Rahbar";
  return (
    <div className="st-prof">
      <div className="st-top"><div><small>Profil va sozlamalar</small><h1>Profil</h1></div></div>
      <Link href="/sozlamalar?tab=profil" className="st-w st-pcard" data-testid="st-profile-card">
        <span className="av">{prefs.avatarPath ? <img src={`/media/${prefs.avatarPath}`} alt="" /> : user.name.slice(0, 1)}</span>
        <span className="tx"><b>{user.name}</b><small>{prefs.title || role} · {user.login}</small></span>
        <span className="st-btn sm">Profilni tahrirlash<Ico n="right" s="xs" /></span>
      </Link>
      <div className="st-pgrid">
        <section className="st-w">
          <span className="st-wh"><span className="c"><Ico n="sun" s="xs" /></span>Ko&apos;rinish</span>
          <ModeToggle mode={prefs.mode} />
          <span className="st-wh" style={{ marginTop: 6 }}>Sarlavha shrifti</span>
          <FontPick cur={ui.headFont} fonts={HEAD_FONTS.map((f) => ({ v: f.v, l: f.l, css: f.css }))} />
        </section>
        <section className="st-w">
          <span className="st-wh"><span className="c"><Ico n="layers" s="xs" /></span>Bosh vidjetlari</span>
          <p className="st-pn"><b>{shown.length}</b> / {metas.length} ta vidjet ko&apos;rinadi</p>
          <p className="muted small" style={{ margin: 0 }}>Bosh sahifada qalamchani bosing: vidjetni surib joyini almashtiring, o&apos;lchamini o&apos;zgartiring yoki olib tashlang.</p>
          <div className="st-row"><Link href="/studio" className="st-btn sm"><Ico n="home" s="xs" />Bosh</Link><ResetWidgets /></div>
        </section>
      </div>
      <Link href="/sozlamalar" className="st-w st-pall" data-testid="st-settings-link"><span className="st-wh"><span className="c"><Ico n="sliders" s="xs" /></span>Barcha sozlamalar</span><Ico n="right" s="s" /></Link>
    </div>
  );
}
