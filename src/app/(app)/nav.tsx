"use client";
import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { saveLastView } from "@/app/settings-actions";
import { Ico } from "./studio/icons";

const LINKS: { href: string; label: string; also?: string[] }[] = [
  { href: "/dashboard", label: "🏠 Dashboard" },
  { href: "/loyihalar", label: "🎯 Loyihalar" },
  { href: "/yarat", label: "🧪 Content Lab", also: ["/montaj", "/kutubxona"] },
  { href: "/zavod", label: "🏭 Kontent zavodi" },
  { href: "/smm", label: "📋 SMM reja" },
  { href: "/kalendar", label: "🗓 Kalendar" },
  { href: "/pipeline", label: "🧭 Pipeline" },
  { href: "/brendlar", label: "🏷 Brendlar" },
  { href: "/hamkorlar", label: "🤝 Hamkorlar" },
  { href: "/akademiya", label: "🎓 Akademiya" },
];
/** v2.5 Studiya rejimi: asosiy 4 ekran (yon panel = "Menyu") */
const STUDIO: L[] = [
  { href: "/studio", label: "Bosh", ic: "home", also: ["/dashboard", "/vazifalar", "/hisobot"] },
  { href: "/studio/goyalar", label: "G'oyalar", ic: "idea", also: ["/zavod"] },
  { href: "/studio/kontent", label: "Kontent", ic: "play", also: ["/yarat", "/montaj", "/kutubxona", "/kontent", "/pipeline", "/studio/videomontaj", "/studio/uslub"] },
  { href: "/studio/umumiy", label: "Umumiy studiya", ic: "spark" }, // v2.7-port P7: brendlar ustidagi studiya
  { href: "/studio/reja", label: "Reja", ic: "cal", also: ["/smm", "/kalendar", "/loyihalar"] },
  { href: "/studio/jamoa", label: "Jamoa", ic: "user" },
  { href: "/brendlar", label: "Brendlar", ic: "star" },
];
const AGENCY: L[] = [
  { href: "/analitika", label: "📊 Analitika", ic: "chart" },
  { href: "/sozlamalar", label: "⚙️ Sozlamalar", ic: "sliders" },
];
type L = { href: string; label: string; also?: string[]; ic?: string };

export default function Nav({ remember, hidden = [], studio = false }: { remember: boolean; hidden?: string[]; studio?: boolean }) {
  const p = usePathname();
  const sp = useSearchParams();
  const qs = sp.toString();
  useEffect(() => {
    if (!remember) return;
    const t = setTimeout(() => void saveLastView(qs ? `${p}?${qs}` : p), 600);
    return () => clearTimeout(t);
  }, [p, qs, remember]);
  const a = (l: L) => (
    <Link key={l.href} href={l.href} className={(l.href === "/studio" ? p === "/studio" || (l.also ?? []).some((h) => p.startsWith(h)) : [l.href, ...(l.also ?? [])].some((h) => p.startsWith(h))) ? "on" : ""}>
      {studio && l.ic ? <><Ico n={l.ic} s="s" />{l.label.replace(/^\S+\s/, (m) => (/[a-z]/i.test(m) ? m : ""))}</> : l.label}
    </Link>
  );
  return (
    <nav className="nav">
      {/* studiya rejimida har vazifaga bitta bo'lim; eski bo'limlar shu sahifalar ichidagi yorliqlarda */}
      {studio ? STUDIO.map(a) : LINKS.filter((l) => !hidden.includes(l.href)).map(a)}
      <div className="navgrp">Agentlik</div>
      {AGENCY.map(a)}
    </nav>
  );
}
