import { monthName } from "@/lib/labels";
import { show, type Cur } from "@/lib/finance-core";

/** S10: 6 oylik grafik — Daromad va Xarajat ustunlari, Foyda chizig'i (SVG, kutubxonasiz) */
export default function Chart({ data, cur, rate }: { data: { month: string; income: number; expense: number; profit: number }[]; cur: Cur; rate: number | null }) {
  const W = 560, H = 220, P = { l: 8, r: 8, t: 14, b: 34 };
  const vals = data.flatMap((d) => [d.income, d.expense, d.profit]);
  const max = Math.max(1, ...vals), min = Math.min(0, ...vals);
  const y = (v: number) => P.t + ((max - v) / (max - min)) * (H - P.t - P.b);
  const cw = (W - P.l - P.r) / data.length;
  const bw = Math.min(22, cw / 3.2);
  const cx = (i: number) => P.l + cw * i + cw / 2;
  const empty = data.every((d) => d.income === 0 && d.expense === 0);
  const line = data.map((d, i) => `${i ? "L" : "M"}${cx(i).toFixed(1)},${y(d.profit).toFixed(1)}`).join(" ");
  if (empty) return <p className="muted">Oxirgi 6 oyda moliya yozuvlari yo&apos;q — daromad yoki xarajat kiritilgach grafik chiqadi.</p>;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="6 oylik daromad, xarajat va foyda" data-testid="chart">
        <line x1={P.l} x2={W - P.r} y1={y(0)} y2={y(0)} stroke="#dfe5dc" />
        {data.map((d, i) => (
          <g key={d.month}>
            <rect x={cx(i) - bw - 2} y={y(Math.max(0, d.income))} width={bw} height={Math.abs(y(d.income) - y(0))} rx={4} fill="#2bb51f">
              <title>{`${monthName(d.month)} — daromad ${show(d.income, cur, rate)}`}</title>
            </rect>
            <rect x={cx(i) + 2} y={y(Math.max(0, d.expense))} width={bw} height={Math.abs(y(d.expense) - y(0))} rx={4} fill="#f2a65a">
              <title>{`${monthName(d.month)} — xarajat ${show(d.expense, cur, rate)}`}</title>
            </rect>
            <text x={cx(i)} y={H - 12} textAnchor="middle" fontSize="12" fill="#6b7a69">{monthName(d.month).split(" ")[0].slice(0, 3)}</text>
          </g>
        ))}
        <path d={line} fill="none" stroke="#0f1d0c" strokeWidth={2.5} strokeLinejoin="round" />
        {data.map((d, i) => (
          <circle key={d.month} cx={cx(i)} cy={y(d.profit)} r={4} fill={d.profit < 0 ? "#d6453d" : "#0f1d0c"}>
            <title>{`${monthName(d.month)} — foyda ${show(d.profit, cur, rate)}`}</title>
          </circle>
        ))}
      </svg>
      <div className="row muted small" style={{ gap: 14 }}>
        <span><i style={{ display: "inline-block", width: 10, height: 10, background: "#2bb51f", borderRadius: 3 }} /> Daromad</span>
        <span><i style={{ display: "inline-block", width: 10, height: 10, background: "#f2a65a", borderRadius: 3 }} /> Xarajat</span>
        <span><i style={{ display: "inline-block", width: 14, height: 3, background: "#0f1d0c", verticalAlign: "middle" }} /> Foyda</span>
      </div>
    </div>
  );
}
