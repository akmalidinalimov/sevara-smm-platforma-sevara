import { weekly } from "@/lib/kontent/flow";
import { Ico } from "../icons";
import { KfBtn } from "./kontent-btns";

/** v2.7-port P2 — haftalik xulosa + haftaning eng zo'r reeli */
export default async function WeeklyCard({ brandId }: { brandId: number }) {
  const w = await weekly(brandId);
  return (
    <div className="st-panel" data-testid="kf-weekly">
      <h3><Ico n="chart" s="s" />Hafta xulosasi</h3>
      <div className="st-row" style={{ marginTop: 0 }}>
        <span className="st-tag">Joylandi: <b data-testid="kf-wk-posted">{w.posted}</b></span>
        <span className="st-tag">Ko&apos;rishlar: <b>{w.total}</b></span>
        <span className="st-tag">Kelasi 7 kunda: <b>{w.planned.length}</b></span>
      </div>
      {w.best && <p style={{ margin: "8px 0 0" }}>Eng yaxshi: «<b data-notr>{w.best.title}</b>» — <span>{w.best.views}</span> ko&apos;rish</p>}
      {w.worst && <p className="muted" style={{ margin: "4px 0 0" }}>Eng sust: «<span data-notr>{w.worst.title}</span>» — <span>{w.worst.views}</span></p>}
      {!w.posted && <p className="muted" style={{ margin: "8px 0 0" }}>Bu hafta natijasi kiritilgan post yo&apos;q.</p>}
      <h3 style={{ marginTop: 16 }}><Ico n="star" s="s" />Haftaning eng zo&apos;r reeli</h3>
      {w.bestRow ? (<div data-testid="kf-best">
        <p style={{ margin: 0 }}>«<b data-notr>{w.bestRow.title}</b>» — nega ishladi:</p>
        {w.bestRow.why.map((x, i) => <p key={i} className="small" style={{ margin: "4px 0 0" }} data-notr>• {x}</p>)}
        {w.bestRow.repeat.length > 0 && <p className="small" style={{ margin: "6px 0 0" }}>Takrorlang: <span data-notr>{w.bestRow.repeat.join("; ")}</span></p>}
        {w.bestRow.ideas.length > 0 && !w.bestRow.added && <KfBtn act="bank" brandId={brandId} week={w.bestRow.week} label="G'oyalarni bankka qo'shish" testid="kf-best-bank" />}
        {w.bestRow.added && <p className="muted small" style={{ margin: "6px 0 0" }}>G&apos;oyalar bankka qo&apos;shilgan.</p>}
      </div>) : <p className="muted" style={{ margin: 0 }}>{w.bestOn ? "Yakshanba kechqurun tahlil qilinadi." : "Avtomatik tahlil o'chiq (Avtomatika)."}</p>}
      <KfBtn act="best" brandId={brandId} label="Hozir tahlil qilish" testid="kf-best-now" />
    </div>
  );
}
