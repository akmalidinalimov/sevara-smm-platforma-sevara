"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { setHiddenSections, setStudioMode } from "@/app/ui-actions";

/** Sozlamalar → Ko'rinish: Studiya rejimi (yangi) / Eski ko'rinish va menyudan yashiriladigan bo'limlar */
export default function UiSettings({ studio, hidden, all }: { studio: boolean; hidden: string[]; all: { href: string; label: string }[] }) {
  const [h, setH] = useState(hidden);
  const [busy, setBusy] = useState(false);
  const r = useRouter();
  const run = async (f: () => Promise<unknown>) => { setBusy(true); await f(); setBusy(false); r.refresh(); };
  return (
    <div className="card" data-testid="ui-settings" style={{ marginBottom: 16 }}>
      <h3 style={{ marginTop: 0 }}>Interfeys</h3>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <button className={`btn ${studio ? "" : "ghost"}`} disabled={busy || studio} onClick={() => run(() => setStudioMode(true))} data-testid="ui-studio-on">Studiya rejimi (yangi)</button>
        <button className={`btn ${studio ? "ghost" : ""}`} disabled={busy || !studio} onClick={() => run(() => setStudioMode(false))} data-testid="ui-studio-off">Eski ko&apos;rinish</button>
      </div>
      <p className="muted small">Studiya rejimi: pastda 5 bo&apos;limli menyu (Bosh, G&apos;oyalar, Kontent, Reja, Analitika), qolgan bo&apos;limlar &quot;Menyu&quot; tugmasida. Ma&apos;lumotlar ikkala rejimda bir xil.</p>
      <h4 style={{ margin: "14px 0 6px" }}>Menyuda ko&apos;rsatilmaydigan bo&apos;limlar</h4>
      {all.map((x) => (
        <label key={x.href} className="row small" style={{ gap: 8, margin: "6px 0" }}>
          <input type="checkbox" checked={h.includes(x.href)} disabled={busy} data-testid={`ui-hide-${x.href.slice(1)}`}
            onChange={(e) => { const n = e.target.checked ? [...h, x.href] : h.filter((y) => y !== x.href); setH(n); void run(() => setHiddenSections(n)); }} /> {x.label} — yashirish
        </label>
      ))}
      <p className="muted small" style={{ margin: "6px 0 0" }}>Yashirilgan bo&apos;lim o&apos;chmaydi: ma&apos;lumotlari saqlanadi, manzil orqali ochiladi va istalgan payt qaytariladi.</p>
    </div>
  );
}
