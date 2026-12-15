"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveMonthStat } from "@/app/results-actions";

export default function MonthStatForm({ brandId, month, stat }: { brandId: number; month: string; stat: { followersStart: number | null; followersEnd: number | null; dmsTotal: number | null } | null }) {
  const r = useRouter();
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  return (
    <form
      className="card grid"
      style={{ gap: 10, alignContent: "start" }}
      data-testid="month-stat"
      action={async (fd) => {
        const x = await saveMonthStat(brandId, month, fd);
        setMsg(x.error ? { t: x.error, bad: true } : { t: x.msg ?? "Saqlandi." });
        if (!x.error) r.refresh();
      }}
    >
      <h2 style={{ margin: 0 }}>Akkaunt (oy)</h2>
      <div className="g3">
        <div className="field"><label htmlFor="fs">Obunachi (oy boshi)</label><input id="fs" name="followersStart" className="input" type="number" min={0} defaultValue={stat?.followersStart ?? ""} /></div>
        <div className="field"><label htmlFor="fe">Obunachi (oy oxiri)</label><input id="fe" name="followersEnd" className="input" type="number" min={0} defaultValue={stat?.followersEnd ?? ""} /></div>
        <div className="field"><label htmlFor="dt">Direct jami</label><input id="dt" name="dmsTotal" className="input" type="number" min={0} defaultValue={stat?.dmsTotal ?? ""} /></div>
      </div>
      <div className="row" style={{ justifyContent: "flex-end", gap: 10 }}>
        {msg && <span role="status" className="small" style={{ color: msg.bad ? "var(--bad)" : undefined }}>{msg.t}</span>}
        <button className="btn sm">Saqlash</button>
      </div>
    </form>
  );
}
