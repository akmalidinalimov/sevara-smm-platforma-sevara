"use client";
import { useEffect, useState } from "react";
import { hookScoreAction, hookScoresAction } from "@/app/kontent-actions";
import { mergeHookScores, type HookScores } from "@/lib/kontent/rules";
import "./kontent.css";

/** v2.7-port P2: ssenariydan OLDIN 5 hook baholanadi, eng kuchlisi belgilanadi (AI bo'lmasa — qoida bo'yicha) */
export default function HookScore({ ideaId, hooks, value, onPick }: { ideaId: number; hooks: { key: string; text: string }[]; value: string; onPick: (k: string) => void }) {
  const [s, setS] = useState<HookScores | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let on = true, t: ReturnType<typeof setTimeout> | null = null;
    const tick = async () => {
      const r = (await hookScoresAction([ideaId]))[ideaId];
      if (!on) return;
      if (r?.s) setS(r.s);
      setBusy(!!r?.busy);
      if (r?.busy) t = setTimeout(tick, 2000);
    };
    if (busy || !s) void tick();
    return () => { on = false; if (t) clearTimeout(t); };
  }, [ideaId, busy]); // eslint-disable-line react-hooks/exhaustive-deps
  if (hooks.length < 2) return null;
  const view = s ?? mergeHookScores(hooks, null, "");
  const sorted = hooks.map((h) => view.scores.find((x) => x.key === h.key)).filter((x): x is NonNullable<typeof x> => !!x);
  return (
    <span className="kf-hk" data-testid="kf-hooks">
      {sorted.map((x) => (
        <button key={x.key} type="button" className={`${x.key === view.best ? "best" : ""} ${x.key === value ? "on" : ""}`} title={x.why} onClick={() => onPick(x.key)} data-testid="kf-hook" data-best={x.key === view.best ? "1" : undefined}>
          <b>{x.key}</b><span>{x.score}</span>{x.key === view.best && <span>★ eng kuchli</span>}
        </button>
      ))}
      <span className="muted small" data-testid="kf-hooks-by">{view.by === "ai" ? "AI baho" : "qoida bo'yicha"}</span>
      {view.by !== "ai" && <button type="button" disabled={busy} onClick={async () => { setErr(null); const r = await hookScoreAction(ideaId); if (r.error) setErr(r.error); else setBusy(true); }} data-testid="kf-hooks-ai">{busy ? "Baholanmoqda…" : "AI bilan baholash"}</button>}
      {err && <span className="notice bad small">{err}</span>}
    </span>
  );
}
