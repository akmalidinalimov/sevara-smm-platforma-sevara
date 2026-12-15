import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { tashkentToday } from "@/lib/agent/chain";
import { getPrefs } from "@/lib/settings";
import { studioUi } from "@/lib/studio-ui";
import { parseLayout, type WidgetCtx } from "@/lib/widgets";
import { metaOf, widgets } from "./widgets";
import { WidgetEditProvider, EditPen, WidgetGrid } from "./grid";
import { FullBtn, ModeToggle } from "./controls";
import SegSwitch from "./seg-switch";

export const dynamic = "force-dynamic";

const tashkentHour = () => new Date(Date.now() + 5 * 3600e3).getUTCHours();
const OYLAR = ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avg", "sen", "okt", "noy", "dek"];

/** v2.7 Bosh (manba kompyuter "bento" Bosh): profil almashtirgich, katta sarlavha, Kun/Tun, qalamcha, to'liq ekran
 *  va sozlanadigan vidjetlar (src/lib/widgets.ts). Yon panel (Sevara) joyida qoladi. */
export default async function Studio({ searchParams }: { searchParams: Promise<{ brand?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const today = tashkentToday();
  const brands = await db.brand.findMany({ where: { status: "active" }, orderBy: { id: "asc" }, select: { id: true, slug: true, name: true } });
  const brand = brands.find((b) => b.slug === sp.brand) ?? null;
  const [prefs, ui] = await Promise.all([getPrefs(user.id), studioUi(user.id)]);
  const q = (s: string) => (brand ? `${s}${s.includes("?") ? "&" : "?"}brand=${brand.slug}` : s);
  const ctx: WidgetCtx = { userId: user.id, brand, brands, today, q };
  const defs = widgets(), metas = defs.map(metaOf);
  const layout = parseLayout(ui.layoutJson, metas);
  // hamma vidjet chiziladi (yashiringanlari galereyadan qaytarilganda darhol ko'rinadi)
  const nodes = await Promise.all(defs.map(async (d) => [d.id, await d.render(ctx)] as const));
  const slots = Object.fromEntries(nodes);
  const h = tashkentHour();
  const salom = h < 5 ? "Xayrli tun" : h < 11 ? "Xayrli tong" : h < 18 ? "Xayrli kun" : "Xayrli kech";
  const first = user.name.split(" ")[0];

  return (
    <WidgetEditProvider>
      <div className="st-home">
        <SegSwitch on="brand" brands={brands} brand={brand} />{/* v2.7-port P7 */}
        <nav className="st-seg st-pjx" data-testid="st-profile" aria-label="Loyiha">
          <Link href="/studio" className={!brand ? "on" : ""} aria-current={!brand ? "page" : undefined}>Hammasi</Link>
          {brands.map((b) => <Link key={b.id} href={`/studio?brand=${b.slug}`} className={brand?.id === b.id ? "on" : ""} aria-current={brand?.id === b.id ? "page" : undefined}>{b.name}</Link>)}
        </nav>
        <header className="st-head">
          <div className="l">
            <small className="hi">{salom}, {first} · {Number(today.slice(8))} {OYLAR[Number(today.slice(5, 7)) - 1]}</small>
            {brand && <span className="st-eyebrow" data-testid="st-loyiha"><i />Loyiha</span>}
            <h1 className="st-title">{brand?.name ?? "Studiya"}</h1>
            <Link href="/studio/profil" className="st-me" data-testid="st-me">
              <span className="av">{prefs.avatarPath ? <img src={`/media/${prefs.avatarPath}`} alt="" /> : first.slice(0, 1)}</span>
              <span><b>{user.name}</b><small>{prefs.title || (user.role === "admin" ? "Admin" : "Rahbar")}</small></span>
            </Link>
          </div>
          <div className="r">
            <EditPen />
            <ModeToggle mode={prefs.mode} />
            <FullBtn />
          </div>
        </header>
        <WidgetGrid metas={metas} initial={layout} slots={slots} />
      </div>
    </WidgetEditProvider>
  );
}
