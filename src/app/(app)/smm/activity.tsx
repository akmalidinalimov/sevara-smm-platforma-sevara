"use client";
import { useState } from "react";
import { DAY_ORDER, DEFAULT_SLOTS } from "@/lib/schedule";
import { saveActivity } from "@/app/smm-actions";

/** F30 / S5: 7 × 6 faollik jadvali, katak bosilsa 0→1→2→3→0 */
export default function Activity({ brandId, json }: { brandId: number; json: string }) {
  let init: { days?: Record<string, number[]>; updated?: string } = {};
  try { init = JSON.parse(json || "{}"); } catch { /* bo'sh */ }
  const empty = !init.days || !Object.values(init.days).some((r) => r?.some((v) => v > 0));
  const [days, setDays] = useState<Record<string, number[]>>(() => Object.fromEntries(DAY_ORDER.map((d) => [d, init.days?.[d]?.length === 6 ? [...init.days[d]] : [0, 0, 0, 0, 0, 0]])));
  const [started, setStarted] = useState(!empty);
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [dirty, setDirty] = useState(false);
  return (
    <div className="card grid" style={{ gap: 10 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div>
          <b>Auditoriya faolligi</b>
          <div className="muted small">Instagram → Professional panel → Auditoriya → Eng faol vaqtlar. Oyiga 1 marta kiriting.{init.updated ? ` Oxirgi: ${init.updated}` : ""}</div>
        </div>
        {started && (
          <div className="row">
            {msg && <span className={msg.bad ? "err" : "badge ok"}>{msg.t}</span>}
            <button className="btn sm" disabled={!dirty} onClick={async () => {
              const r = await saveActivity(brandId, days);
              setMsg(r.error ? { t: r.error, bad: true } : { t: r.msg ?? "Saqlandi." });
              if (!r.error) setDirty(false);
            }}>Saqlash</button>
          </div>
        )}
      </div>
      {!started ? (
        <div className="row">
          <span className="muted small">Jadval kiritilmagan — standart vaqtlar ishlatiladi: hafta ichi 08:00, 12:30, 19:30–21:30; dam olish 11:00–13:00, 20:00–22:00.</span>
          <button className="btn ghost sm" onClick={() => setStarted(true)}>Jadvalni boshlash</button>
        </div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table className="act">
            <thead><tr><th></th>{DEFAULT_SLOTS.map((s) => <th key={s}>{s}</th>)}</tr></thead>
            <tbody>
              {DAY_ORDER.map((d) => (
                <tr key={d}>
                  <th style={{ textAlign: "left" }}>{d}</th>
                  {days[d].map((v, i) => (
                    <td key={i}>
                      <button className={`lv${v}`} aria-label={`${d} ${DEFAULT_SLOTS[i]}: ${v}`} onClick={() => {
                        setDays({ ...days, [d]: days[d].map((x, j) => (j === i ? (x + 1) % 4 : x)) });
                        setDirty(true);
                        setMsg(null);
                      }}>{v}</button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="muted small">0 — past, 3 — eng yuqori.</div>
        </div>
      )}
    </div>
  );
}
