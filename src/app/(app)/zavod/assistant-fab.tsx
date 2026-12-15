"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ico } from "../studio/icons";

/** Kontent zavodi: har sahifada Yordamchiga tez kirish (matn yoki ovoz). Zavod sahifasida ko'rinmaydi (u yerda tab bor). */
export default function AssistantFab() {
  const p = usePathname();
  if (p.startsWith("/zavod")) return null;
  return (
    <>
    {/* v2.7-port P6: Bosh'da Yordamchi chizig'i bo'lsa — suzuvchi tugma takrorlanmasin */}
    <style>{"body:has([data-testid=st-assist]) [data-testid=assistant-fab]{display:none!important}"}</style>
    <Link
      href="/zavod?tab=yordamchi"
      aria-label="Yordamchi"
      title="Yordamchi (matn yoki ovoz)"
      data-testid="assistant-fab"
      style={{
        position: "fixed", right: 18, bottom: "calc(84px + env(safe-area-inset-bottom))", zIndex: 45,
        width: 52, height: 52, borderRadius: 18, display: "grid", placeItems: "center", fontSize: 24,
        background: "var(--ink)", color: "var(--ink-fg)", boxShadow: "0 8px 24px rgba(15,29,12,.28)", textDecoration: "none",
      }}
    ><span className="em-c">🤖</span><span className="ic-s"><Ico n="chat" /></span></Link>
    </>
  );
}
