import { buffer } from "@/lib/kontent/flow";
import { Ico } from "../icons";
import { KfBtn } from "./kontent-btns";
import "./kontent.css";

/**
 * v2.7-port P2 — "Zaxira navbat" vidjeti (server komponent). Bosh sahifaga ulash (P4):
 *   import ZaxiraWidget from "./kontent/zaxira-widget";   …   <ZaxiraWidget brandId={brand.id} />
 */
export default async function ZaxiraWidget({ brandId }: { brandId: number }) {
  const b = await buffer(brandId);
  return (
    <div className="st-panel" data-testid="kf-zaxira">
      <h3><Ico n="layers" s="s" />Zaxira navbat</h3>
      <div className="kf-zx">
        <div><div className="d" data-testid="kf-zx-days">{b.days}</div><span className="muted small">kunlik tayyor reel</span></div>
        <div style={{ flex: 1, minWidth: 160 }}>
          <div className="kf-dots">{Array.from({ length: b.target }, (_, i) => <i key={i} className={i < b.days ? "on" : ""} />)}</div>
          <p className="small" style={{ margin: "6px 0 0" }}>{b.ok ? <span className="st-tag k-ok" data-testid="kf-zx-ok">Zaxira yetarli</span> : <span className="st-tag k-wait" data-testid="kf-zx-low">Zaxira kam — maqsad 3 kun</span>}</p>
          <p className="muted small" style={{ margin: "6px 0 0" }}>Tayyor: <b>{b.ready}</b> · tayyorlanmoqda: <b>{b.inProgress}</b> · tanlangan g&apos;oya: <b>{b.approved}</b></p>
        </div>
      </div>
      {!b.ok && <KfBtn act="fill" brandId={brandId} label="Navbatni to'ldirish" pri testid="kf-zx-fill" />}
    </div>
  );
}
