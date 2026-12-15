/** F60: kichik halqa (bajarilish %) */
export default function GoalRing({ pct, color, size = 64 }: { pct: number; color: string; size?: number }) {
  const r = 26, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, pct));
  return (
    <svg className="ring" viewBox="0 0 64 64" style={{ width: size, height: size }} aria-label={`${pct}%`}>
      <circle cx="32" cy="32" r={r} fill="none" stroke="var(--surface2)" strokeWidth="7" />
      <circle cx="32" cy="32" r={r} fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" strokeDasharray={`${(c * v) / 100} ${c}`} transform="rotate(-90 32 32)" />
      <text x="32" y="37" textAnchor="middle">{Math.round(pct)}%</text>
    </svg>
  );
}
