"use client";
import { useState } from "react";
import { saveMetrics } from "@/app/results-actions";

type M = { reach: number; views: number; likes: number; comments: number; saves: number; shares: number; profileVisits: number; follows: number; dms: number } | null;
const F: [keyof NonNullable<M>, string][] = [
  ["reach", "Qamrov (reach)"], ["views", "Ko'rishlar"], ["likes", "Layklar"], ["comments", "Izohlar"], ["saves", "Saqlashlar"],
  ["shares", "Ulashishlar"], ["profileVisits", "Profilga o'tish"], ["follows", "Obuna bo'lganlar"], ["dms", "Direct murojaat"],
];

/** S16: natija kiritish (R16 ER jonli hisoblanadi) */
export default function Metrics({ itemId, initial, onDone }: { itemId: number; initial: M; onDone: () => void }) {
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(F.map(([k]) => [k, initial ? String(initial[k]) : ""])));
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const num = (k: string) => Number(v[k] || 0);
  const er = num("reach") > 0 ? (((num("likes") + num("comments") + num("saves") + num("shares")) / num("reach")) * 100).toFixed(1) + "%" : "—";
  return (
    <form
      className="card grid"
      style={{ gap: 12, marginBottom: 16 }}
      data-testid="metrics"
      action={async (fd) => {
        setBusy(true);
        const r = await saveMetrics(itemId, fd);
        setBusy(false);
        setMsg(r.error ? { t: r.error, bad: true } : { t: r.msg ?? "Saqlandi." });
        if (!r.error) onDone();
      }}
    >
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2 style={{ margin: 0 }}>📈 Natijalar</h2>
        <span className="pill" data-testid="er">ER {er}</span>
      </div>
      <p className="muted small" style={{ margin: 0 }}>Instagram Insights&apos;dan qo&apos;lda kiriting (avtomatik olish — integratsiya bosqichida). ER = (layk + izoh + saqlash + ulashish) ÷ qamrov.</p>
      <div className="g3">
        {F.map(([k, l]) => (
          <div className="field" key={k}>
            <label htmlFor={`m-${k}`}>{l}</label>
            <input id={`m-${k}`} name={k} className="input" type="number" min={0} step={1} inputMode="numeric" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
          </div>
        ))}
      </div>
      <div className="row" style={{ justifyContent: "flex-end", gap: 10 }}>
        {msg && <span role="status" className="small" style={{ color: msg.bad ? "var(--bad)" : undefined }}>{msg.t}</span>}
        <button className="btn" disabled={busy}>Saqlash</button>
      </div>
    </form>
  );
}
