"use client";
import { useState, useSyncExternalStore } from "react";
import { setPref } from "@/app/settings-actions";
import { Ico } from "./icons";

/** Kun / Tun (mavjud "mode" sozlamasi): darhol qo'llanadi, serverda saqlanadi */
export function ModeToggle({ mode }: { mode: string }) {
  const sysDark = useSyncExternalStore(
    (f) => { const m = matchMedia("(prefers-color-scheme: dark)"); m.addEventListener("change", f); return () => m.removeEventListener("change", f); },
    () => matchMedia("(prefers-color-scheme: dark)").matches, () => false);
  const [m, setM] = useState(mode);
  const dark = m === "dark" || (m === "auto" && sysDark);
  const go = (v: "light" | "dark") => {
    setM(v);
    document.documentElement.setAttribute("data-mode", v);
    void setPref("mode", v);
  };
  return (
    <div className="st-mode" role="group" aria-label="Kun yoki tun rejimi" data-testid="st-mode">
      <button type="button" className={!dark ? "on" : ""} aria-pressed={!dark} onClick={() => go("light")} data-testid="st-mode-light"><Ico n="sun" s="xs" />Kun</button>
      <button type="button" className={dark ? "on" : ""} aria-pressed={dark} onClick={() => go("dark")} data-testid="st-mode-dark"><Ico n="moon" s="xs" />Tun</button>
    </div>
  );
}

const fsSub = (f: () => void) => { document.addEventListener("fullscreenchange", f); return () => document.removeEventListener("fullscreenchange", f); };
/** To'liq ekran ↔ Oyna (brauzer Fullscreen API; qo'llamasa ko'rinmaydi) */
export function FullBtn() {
  const can = useSyncExternalStore(() => () => {}, () => !!document.fullscreenEnabled, () => false);
  const full = useSyncExternalStore(fsSub, () => !!document.fullscreenElement, () => false);
  if (!can) return null;
  const toggle = () => { if (full) void document.exitFullscreen?.(); else void document.documentElement.requestFullscreen?.().catch(() => {}); };
  return (
    <button type="button" className="st-full" onClick={toggle} data-testid="st-full" title={full ? "Oyna rejimi" : "To'liq ekran"}>
      <Ico n={full ? "win" : "full"} s="xs" /><span>{full ? "Oyna" : "To'liq ekran"}</span>
    </button>
  );
}
