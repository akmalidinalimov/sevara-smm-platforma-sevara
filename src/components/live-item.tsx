"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { ItemView } from "@/lib/items";
import { retryContent } from "@/app/actions";

export function useLiveItem(initial: ItemView) {
  const [v, setV] = useState(initial);
  useEffect(() => {
    if (v.chainState !== "running") return;
    const t = setTimeout(async () => {
      const r = await fetch(`/api/items/${v.id}`, { cache: "no-store" });
      if (r.ok) setV(await r.json());
    }, 2000);
    return () => clearTimeout(t);
  }, [v]);
  return [v, setV] as const;
}

export function StatusBadge({ v }: { v: ItemView }) {
  if (v.chainState === "running") return <span className="badge run">Ishlayapti · {v.progress}%</span>;
  if (v.chainState === "failed") return <span className="badge bad">Xato</span>;
  if (v.chainState === "awaiting_script") return <span className="badge warn">{v.script?.kind === "edit" ? "Reja tasdig'i" : "Ssenariy tasdig'i"}</span>;
  return <span className="badge ok">{v.statusLabel}</span>;
}

export function QaBadge({ qa }: { qa: ItemView["qa"] }) {
  if (!qa) return null;
  const m: Record<string, [string, string]> = {
    pass: ["ok", "QA: o'tdi"],
    pass_with_notes: ["warn", "QA: izohlar bor"],
    fail: ["bad", "QA: jiddiy kamchilik"],
  };
  const [c, l] = m[qa.verdict] ?? ["", qa.verdict];
  return <span className={`badge ${c}`}>{l} · {qa.score}</span>;
}

export function Steps({ v }: { v: ItemView }) {
  return (
    <div className="steps">
      {v.runs.map((r) => (
        <div key={r.id} className={`step ${r.status}`}>
          <span className="ic">{r.status === "succeeded" ? "✓" : r.status === "failed" ? "!" : r.status === "running" ? "…" : "○"}</span>
          <span>
            <b>{r.label}</b>{" "}
            <span className="muted small">
              {r.status === "running" ? `— ${r.stage ?? ""}` : r.status === "failed" ? `— ${r.error ?? "xato"}` : r.status === "queued" ? "— navbatda" : r.durationMs ? `— ${Math.round(r.durationMs / 1000)} s` : ""}
            </span>
          </span>
          <span className="muted small">{r.model}</span>
        </div>
      ))}
    </div>
  );
}

export default function LiveItem({ initial }: { initial: ItemView }) {
  const [v, setV] = useLiveItem(initial);
  const cover = (v.slides?.slides?.[0]?.png ?? v.video?.poster) as string | undefined;
  const retry = async () => {
    await retryContent(v.id);
    setV({ ...v, chainState: "running" });
  };
  return (
    <div className="card" style={{ display: "grid", gridTemplateColumns: cover ? "84px 1fr" : "1fr", gap: 14 }}>
      {cover && (
        <Link href={`/kontent/${v.id}`}>
          <img src={`/media/${cover}`} alt="" style={{ width: 84, borderRadius: 10, border: "1px solid var(--line)" }} />
        </Link>
      )}
      <div>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span className="row small muted">
            <span className="chip" style={{ padding: "2px 8px", fontSize: 12 }}>
              <span className="dot" style={{ background: v.brand.colors.primary ?? "#1DBD10", width: 9, height: 9 }} />
              {v.brand.name}
            </span>
            {v.formatLabel}
          </span>
          <StatusBadge v={v} />
        </div>
        <Link href={`/kontent/${v.id}`}>
          <b style={{ display: "block", margin: "8px 0" }}>{v.slides?.title ?? (v.script?.kind === "edit" ? v.title : v.script?.title) ?? v.title}</b>
        </Link>
        {v.chainState === "running" && (
          <div className="bar">
            <i style={{ width: `${Math.max(3, v.progress)}%` }} />
          </div>
        )}
        {v.chainState === "awaiting_script" && (
          <Link href={`/kontent/${v.id}`} className="badge warn" style={{ display: "inline-block", marginBottom: 6 }}>{v.script?.kind === "edit" ? "Montaj rejasi tasdiqingizni kutmoqda →" : "Ssenariy tasdiqingizni kutmoqda →"}</Link>
        )}
        {v.chainState !== "done" && <Steps v={v} />}
        {v.chainState === "done" && <QaBadge qa={v.qa} />}
        {v.chainState === "failed" && (
          <button className="btn ghost" style={{ marginTop: 10 }} onClick={retry}>Xato — qayta urinish</button>
        )}
      </div>
    </div>
  );
}
