"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { approveAllAction } from "@/app/studio-actions";
import { Ico } from "./icons";

export default function ApproveAll({ brandId, n }: { brandId: number | null; n: number }) {
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const r = useRouter();
  const go = async () => {
    setBusy(true); const res = await approveAllAction(brandId); setBusy(false); setAsk(false);
    setMsg(res.error ?? res.msg ?? null); setTimeout(() => setMsg(null), 2200); r.refresh();
  };
  return (
    <>
      {msg && <div className="st-toast"><Ico n="check" s="s" />{msg}</div>}
      {ask
        ? <button className="st-btn pri" onClick={go} disabled={busy} data-testid="st-approve-yes"><Ico n="check" s="s" />{busy ? "Tasdiqlanmoqda…" : `Ha, ${n} tasini tasdiqlash`}</button>
        : <button className="st-btn" onClick={() => setAsk(true)} disabled={n === 0} data-testid="st-approve-all"><Ico n="check" s="s" />Hammasini tasdiqlash</button>}
    </>
  );
}
