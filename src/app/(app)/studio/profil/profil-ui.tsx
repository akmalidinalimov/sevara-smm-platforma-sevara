"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { resetWidgetLayout, setHeadFont } from "@/app/studio-ui-actions";
import { Ico } from "../icons";

export function FontPick({ cur, fonts }: { cur: string; fonts: { v: string; l: string; css: string }[] }) {
  const [v, setV] = useState(cur);
  const [, start] = useTransition();
  const r = useRouter();
  const pick = (f: { v: string; css: string }) => {
    setV(f.v);
    document.querySelector<HTMLElement>(".shell")?.style.setProperty("--st-hf", `${f.css},"Work Sans",system-ui,sans-serif`);
    start(async () => { await setHeadFont(f.v); r.refresh(); });
  };
  return (
    <div className="st-fonts" role="radiogroup" aria-label="Sarlavha shrifti" data-testid="st-fonts">
      {fonts.map((f) => (
        <button key={f.v} type="button" role="radio" aria-checked={v === f.v} className={v === f.v ? "on" : ""} onClick={() => pick(f)} data-testid={`st-font-${f.v}`}>
          <b style={{ fontFamily: f.css }}>Aa</b><small>{f.l}</small>
        </button>
      ))}
    </div>
  );
}

export function ResetWidgets() {
  const [done, setDone] = useState(false);
  const [busy, start] = useTransition();
  const r = useRouter();
  return (
    <button type="button" className="st-btn sm" disabled={busy} data-testid="st-wreset2"
      onClick={() => start(async () => { await resetWidgetLayout(); setDone(true); r.refresh(); })}>
      <Ico n={done ? "check" : "undo"} s="xs" />Standart joylashuvga qaytarish
    </button>
  );
}
