import Link from "next/link";
import { FORMAT } from "@/lib/labels";
import { monthRange } from "@/lib/stats";
import { monthName } from "@/lib/labels";
import { fmtInt } from "@/lib/fmt";
import { compareBars } from "@/lib/kuzatuv";
import { kzRunState, kzView, ownResults } from "@/lib/kuzatuv-data";
import KuzatuvUI from "./kuzatuv-ui";
import "./kuzatuv.css";

/** v2.7-port P5: Analitika → Kuzatuv. Tepada o'z natijalarimiz (ContentMetric), pastda kuzatuv akkauntlari (manba Analitika tab'i). */
export default async function Kuzatuv({ month, brand }: { month: string; brand: { id: number; slug: string; name: string } | null }) {
  if (!brand) {
    return <div className="card kz-empty" data-testid="kz-nobrand"><p>Kuzatuv akkauntlari har brendda alohida. Yuqoridan brendni tanlang.</p></div>;
  }
  const own = await ownResults(brand.id, monthRange(month));
  const v = await kzView(brand.id);
  const { runs, fails } = await kzRunState(brand.id);
  const pub = own.published;
  return (
    <div className="kz" data-testid="kz">
      <section className="kz-own" aria-labelledby="kz-own-h" data-testid="kz-own">
        <div className="kz-head">
          <h2 id="kz-own-h">Bizning natijalar</h2>
          <small className="muted">{monthName(month)} · joylangan {pub} ta, natija kiritilgan {own.measured} ta</small>
        </div>
        {own.measured === 0 ? (
          <p className="kz-note" data-testid="kz-own-empty">
            {pub ? "Bu oyda joylangan kontentga natija kiritilmagan." : "Bu oyda joylangan kontent yo'q."} Natijalar{" "}
            <Link href={`/analitika?tab=natijalar&brand=${brand.slug}&month=${month}`}>Kontent natijalari</Link> yorlig&apos;ida kiritiladi — shundan keyin qamrov, ER va eng yaxshi vaqt shu yerda chiqadi.
          </p>
        ) : (
          <div className="kz-kpis">
            <div className="kz-kpi" data-k="reach"><b>{fmtInt(own.reach)}</b><span>Qamrov</span></div>
            <div className="kz-kpi" data-k="views"><b>{fmtInt(own.views)}</b><span>Ko&apos;rish</span></div>
            <div className="kz-kpi" data-k="er"><b>{own.er === null ? "—" : `${own.er}%`}</b><span>O&apos;rtacha ER</span></div>
            <div className="kz-kpi" data-k="saves"><b>{fmtInt(own.saves)}</b><span>Saqlash</span></div>
            <div className="kz-kpi" data-k="format"><b>{own.bestFormat ? FORMAT[own.bestFormat.format] ?? own.bestFormat.format : "—"}</b><span>{own.bestFormat ? `Eng yaxshi format · ER ${own.bestFormat.er}%` : "Eng yaxshi format: kamida 2 ta natija kerak"}</span></div>
            <div className="kz-kpi" data-k="time"><b>{own.bestTime ? own.bestTime.label : "—"}</b><span>{own.bestTime ? `Eng yaxshi vaqt · o'rtacha qamrov ${fmtInt(own.bestTime.reach)}` : "Eng yaxshi vaqt: kamida 2 ta natija kerak"}</span></div>
          </div>
        )}
      </section>
      <KuzatuvUI
        brandId={brand.id}
        brandSlug={brand.slug}
        accs={v.accs}
        report={v.report}
        stats={v.stats}
        bars={compareBars(v.accs)}
        runs={runs}
        fails={fails}
      />
    </div>
  );
}
