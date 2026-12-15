import Link from "next/link";
import { db } from "@/lib/db";
import { FORMAT, FORMAT_IC, STATUS, STATUS_COLOR } from "@/lib/labels";
import { er, monthRange } from "@/lib/stats";
import { fmtInt } from "@/lib/fmt";
import { reportData, delta } from "@/lib/report";
import MonthStatForm from "./month-stat";

const FCOL: Record<string, string> = { carousel: "#2bb51f", post: "#3b7be0", reels: "#e8731c", stories: "#7c4dcc" };

/** Analitika → Kontent natijalari: formatlar donuti, holatlar, joylangan kontent metrikalari (S16/F40) */
export default async function Results({ month, brand }: { month: string; brand: { id: number; slug: string; name: string } | null }) {
  const bw = brand ? { brandId: brand.id } : { brand: { status: "active" } };
  const { from, to } = monthRange(month);
  const [planned, published] = await Promise.all([
    db.contentItem.findMany({ where: { ...bw, plannedDate: { startsWith: month } }, select: { format: true, status: true } }),
    db.contentItem.findMany({ where: { ...bw, status: "published", publishedAt: { gte: from, lt: to } }, include: { metric: true, brand: { select: { name: true } } }, orderBy: { publishedAt: "asc" } }),
  ]);
  const byF = ["carousel", "post", "reels", "stories"].map((f) => ({ f, n: planned.filter((i) => i.format === f).length }));
  const byS = Object.keys(STATUS).map((s) => ({ s, n: planned.filter((i) => i.status === s).length }));
  const total = planned.length;
  const sum = (k: "reach" | "views" | "saves" | "shares" | "dms") => published.reduce((a, i) => a + (i.metric?.[k] ?? 0), 0);
  const rep = brand ? await reportData(brand.id, month) : null;
  const missing = published.filter((i) => !i.metric || i.metric.reach === 0).length;

  // donut
  const R = 54, C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 16 }}>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Formatlar <small className="muted">(shu oy rejasi)</small></h2>
          {total === 0 ? <p className="muted">Bu oyga kontent rejalashtirilmagan.</p> : (
            <div className="row" style={{ gap: 18, flexWrap: "nowrap" }}>
              <svg width={140} height={140} viewBox="0 0 140 140" role="img" aria-label="Formatlar ulushi" data-testid="donut">
                <circle cx={70} cy={70} r={R} fill="none" stroke="#eef2ec" strokeWidth={18} />
                {byF.filter((x) => x.n).map((x) => {
                  const len = (x.n / total) * C;
                  const el = <circle key={x.f} cx={70} cy={70} r={R} fill="none" stroke={FCOL[x.f]} strokeWidth={18} strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc} transform="rotate(-90 70 70)"><title>{`${FORMAT[x.f]}: ${x.n}`}</title></circle>;
                  acc += len;
                  return el;
                })}
                <text x={70} y={66} textAnchor="middle" fontSize={22} fontWeight={800} fill="#0f1d0c">{total}</text>
                <text x={70} y={86} textAnchor="middle" fontSize={11} fill="#6b7a69">kontent</text>
              </svg>
              <div className="grid" style={{ gap: 6 }}>
                {byF.map((x) => <span key={x.f} className="small"><i style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, background: FCOL[x.f] }} /> {FORMAT[x.f]} — <b>{x.n}</b></span>)}
              </div>
            </div>
          )}
        </div>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Holatlar</h2>
          {total === 0 ? <p className="muted">—</p> : (
            <div className="grid" style={{ gap: 6 }} data-testid="statuses">
              {byS.map((x) => (
                <div key={x.s} className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
                  <span className="small" style={{ width: 110, flex: "none" }}>{STATUS[x.s]}</span>
                  <div style={{ flex: 1, height: 12, background: "var(--surface2)", borderRadius: 99, overflow: "hidden" }}>
                    <div style={{ width: `${(x.n / total) * 100}%`, height: "100%", background: STATUS_COLOR[x.s] }} />
                  </div>
                  <b className="small" style={{ width: 24, textAlign: "right" }}>{x.n}</b>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="kpis" data-testid="rkpis">
        {([["reach", "Qamrov"], ["views", "Ko'rishlar"], ["saves", "Saqlashlar"], ["shares", "Ulashishlar"], ["dms", "Direct"]] as const).map(([k, l]) => {
          const d = rep ? delta(rep.totals[k], rep.prevTotals[k]) : null;
          return (
            <div key={k}><small className="muted">{l}</small><br /><b data-k={k}>{fmtInt(rep ? rep.totals[k] : sum(k))}</b>
              {rep && <small style={{ marginLeft: 6, color: d === null ? undefined : d >= 0 ? "#1f8a17" : "var(--bad)", fontWeight: 700 }}>{rep.hasPrev && d !== null ? `${d > 0 ? "+" : ""}${d.toFixed(1)}%` : "—"}</small>}
            </div>
          );
        })}
        {rep && <div><small className="muted">Obunachi o&apos;sishi</small><br /><b>{rep.totals.followers === null ? "—" : fmtInt(rep.totals.followers)}</b></div>}
      </div>

      <div className="card" style={{ overflowX: "auto" }}>
        <div className="row" style={{ justifyContent: "space-between", marginBottom: 6 }}>
          <h2 style={{ margin: 0 }}>Joylangan kontent</h2>
          {missing > 0 && <span className="pill" style={{ background: "#fff4d6", color: "#8a6100" }}>{missing} tasiga natija kiritilmagan</span>}
        </div>
        {published.length === 0 ? <p className="muted">Bu oyda joylangan kontent yo&apos;q.</p> : (
          <table className="tbl cards" data-testid="published">
            <thead><tr><th>Kontent</th><th>Brend</th><th className="num">Qamrov</th><th className="num">Saqlash</th><th className="num">ER</th><th /></tr></thead>
            <tbody>
              {published.map((i) => {
                const e = er(i.metric);
                return (
                  <tr key={i.id} data-id={i.id}>
                    <td>{FORMAT_IC[i.format]} <b>{i.title}</b></td>
                    <td data-label="Brend">{i.brand.name}</td>
                    <td className="num" data-label="Qamrov">{i.metric?.reach ? fmtInt(i.metric.reach) : "—"}</td>
                    <td className="num" data-label="Saqlash">{i.metric ? fmtInt(i.metric.saves) : "—"}</td>
                    <td className="num" data-label="ER" data-k="er"><b>{e === null ? "—" : `${e.toFixed(1)}%`}</b></td>
                    <td className="num"><Link className="btn ghost sm" href={`/kontent/${i.id}#metrics`}>{i.metric?.reach ? "Tahrirlash" : "Natija kiritish"}</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {brand ? (
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 16 }}>
          <MonthStatForm brandId={brand.id} month={month} stat={rep?.stat ?? null} />
          <div className="card grid" style={{ alignContent: "start", gap: 10 }}>
            <h2 style={{ margin: 0 }}>Oylik hisobot</h2>
            <p className="muted small" style={{ margin: 0 }}>Reja bajarilishi, natijalar, top-3 kontent, xulosa va tavsiyalar. PDF — brend logosi va ranglari bilan, moliyasiz (mijozga yuborsa bo&apos;ladi).</p>
            <Link href={`/hisobot?brand=${brand.slug}&month=${month}`} className="btn" style={{ justifySelf: "start" }}>📄 Hisobotni ochish</Link>
          </div>
        </div>
      ) : (
        <p className="muted small">Obunachilar soni va oylik hisobot uchun yuqorida brendni tanlang.</p>
      )}
    </div>
  );
}
