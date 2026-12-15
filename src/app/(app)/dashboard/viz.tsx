/** Kichik SVG grafiklar (kutubxonasiz) — Dashboard KPI kartalari */
export function Spark({ data, color = "#0f1d0c" }: { data: number[]; color?: string }) {
  const W = 200, H = 40;
  if (data.every((x) => x === 0)) return <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} aria-hidden><line x1={0} x2={W} y1={H - 4} y2={H - 4} stroke="#dfe5dc" strokeDasharray="4 4" /></svg>;
  const max = Math.max(...data), min = Math.min(0, ...data);
  const x = (i: number) => (i / Math.max(1, data.length - 1)) * (W - 8) + 4;
  const y = (v: number) => 4 + ((max - v) / (max - min || 1)) * (H - 8);
  const d = data.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} aria-hidden>
      {min < 0 && <line x1={0} x2={W} y1={y(0)} y2={y(0)} stroke="#dfe5dc" />}
      <path d={`${d} L${x(data.length - 1)},${H} L${x(0)},${H} Z`} fill={color} opacity={0.07} />
      <path d={d} fill="none" stroke={color} strokeWidth={2.2} strokeLinejoin="round" />
      <circle cx={x(data.length - 1)} cy={y(data[data.length - 1])} r={3.5} fill={data[data.length - 1] < 0 ? "#d6453d" : color} />
    </svg>
  );
}

export function Bars({ data, color }: { data: number[]; color: string }) {
  const W = 200, H = 40, max = Math.max(1, ...data), bw = W / data.length;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} aria-hidden>
      {data.map((v, i) => {
        const h = v ? Math.max(3, (v / max) * (H - 4)) : 2;
        return <rect key={i} x={i * bw + bw * 0.18} y={H - h} width={bw * 0.64} height={h} rx={3} fill={v ? color : "#e3e9e1"} />;
      })}
    </svg>
  );
}

export function Ring({ pct, size = 46 }: { pct: number | null; size?: number }) {
  const r = size / 2 - 5, c = 2 * Math.PI * r, v = Math.min(100, pct ?? 0);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Reja ${pct === null ? "—" : pct.toFixed(1) + "%"}`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e8eee6" strokeWidth={6} />
      {v > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#2bb51f" strokeWidth={6} strokeLinecap="round" strokeDasharray={`${(v / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
      <text x="50%" y="54%" textAnchor="middle" dominantBaseline="middle" fontSize={11} fontWeight={800} fill="#0f1d0c">{pct === null ? "—" : `${Math.round(pct)}%`}</text>
    </svg>
  );
}

/** D47: kichik 2D Mentor (three.js yuklanmaydi) — faqat voqea bo'lsa ko'rinadi */
export function MentorFace({ busy }: { busy: boolean }) {
  return (
    <svg width={46} height={46} viewBox="0 0 46 46" aria-hidden style={{ flex: "none" }}>
      <rect x={6} y={10} width={34} height={28} rx={10} fill="#eaf6e7" />
      <rect x={21} y={3} width={4} height={8} rx={2} fill="#eaf6e7" />
      <circle cx={23} cy={3} r={3} fill={busy ? "#7fe06f" : "#eaf6e7"}>
        {busy && <animate attributeName="opacity" values="1;.3;1" dur="1.2s" repeatCount="indefinite" />}
      </circle>
      <circle cx={17} cy={23} r={3.2} fill="#0f1d0c" />
      <circle cx={29} cy={23} r={3.2} fill="#0f1d0c" />
      <path d={busy ? "M17 31 h12" : "M17 30 q6 5 12 0"} stroke="#0f1d0c" strokeWidth={2.2} fill="none" strokeLinecap="round" />
    </svg>
  );
}
