"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

/** Studiya rejimi: har bo'lim ichidagi yorliqlar — eski sahifalar shu yerda (menyuda takror bo'lim yo'q) */
type T = { label: string; href: string; on: (p: string, tab: string | null) => boolean };
const z = (tab: string, label: string): T => ({ label, href: `/zavod?tab=${tab}`, on: (p, t) => p === "/zavod" && (t ?? "bank") === tab });
const GROUPS: { match: string[]; tabs: T[] }[] = [
  { match: ["/studio/goyalar", "/zavod", "/studio/savolnoma"], tabs: [
    { label: "G'oyalar", href: "/studio/goyalar", on: (p) => p === "/studio/goyalar" },
    z("seriyalar", "Seriyalar"), z("tahlil", "Tahlil"), z("hafta", "Haftalik avtopilot"), z("ishlab", "Ishlab chiqarish"),
    z("natija", "Natija"), z("trener", "Trener"), z("yordamchi", "Yordamchi"), z("sozlama", "Sozlama"),
    { label: "Brend savolnomasi", href: "/studio/savolnoma", on: (p) => p === "/studio/savolnoma" }, // v2.7-port P1
  ] },
  { match: ["/studio/kontent", "/montaj", "/kontent/", "/studio/videomontaj", "/studio/uslub"], tabs: [
    { label: "Ko'rib chiqish", href: "/studio/kontent", on: (p) => p === "/studio/kontent" },
    { label: "Video montaj (namuna uslubi, ekspert video)", href: "/montaj", on: (p) => p.startsWith("/montaj") },
    { label: "Videomontaj markazi", href: "/studio/videomontaj", on: (p) => p === "/studio/videomontaj" }, // v2.7-port P3
    { label: "Uslub o'rgatish", href: "/studio/uslub", on: (p) => p === "/studio/uslub" }, // v2.7-port P3
  ] },
  { match: ["/studio/reja", "/smm", "/loyihalar"], tabs: [
    { label: "Kalendar", href: "/studio/reja", on: (p) => p === "/studio/reja" },
    { label: "Oylik SMM reja", href: "/smm", on: (p) => p.startsWith("/smm") },
    { label: "Loyihalar", href: "/loyihalar", on: (p) => p.startsWith("/loyihalar") },
  ] },
  { match: ["/studio/jamoa"], tabs: [] },
  { match: ["/studio/profil", "/sozlamalar"], tabs: [
    { label: "Profil", href: "/studio/profil", on: (p) => p === "/studio/profil" },
    { label: "Sozlamalar", href: "/sozlamalar", on: (p) => p.startsWith("/sozlamalar") },
  ] },
  // v2.7-port P7: Umumiy studiya (manba studio.html pastki menyusi)
  { match: ["/studio/umumiy"], tabs: (["bosh:Bosh", "yaratish:Yaratish", "kutubxona:Kutubxona", "navbat:Navbat", "sozlama:Sozlama"]).map((x) => {
    const [k, label] = x.split(":");
    return { label, href: k === "bosh" ? "/studio/umumiy" : `/studio/umumiy?tab=${k}`, on: (p: string, t: string | null) => p === "/studio/umumiy" && (t ?? "bosh") === k };
  }) },
  { match: ["/studio", "/dashboard", "/vazifalar", "/hisobot"], tabs: [
    { label: "Bosh", href: "/studio", on: (p) => p === "/studio" },
    { label: "Biznes holati", href: "/dashboard?full=1", on: (p) => p.startsWith("/dashboard") },
    { label: "Vazifalar", href: "/vazifalar", on: (p) => p.startsWith("/vazifalar") },
  ] },
];
export default function SubNav() {
  const p = usePathname();
  const sp = useSearchParams();
  const g = GROUPS.find((x) => x.match.some((m) => (m.endsWith("/") ? p.startsWith(m) : p === m || p.startsWith(m + "/"))));
  if (!g || g.tabs.length === 0) return null;
  const brand = sp.get("brand");
  const tab = sp.get("tab");
  const withBrand = (h: string) => (brand ? `${h}${h.includes("?") ? "&" : "?"}brand=${encodeURIComponent(brand)}` : h);
  return (
    <nav className="st-sub" aria-label="Bo'lim yorliqlari" data-testid="st-sub">
      {g.tabs.map((t) => <Link key={t.href} href={withBrand(t.href)} className={t.on(p, tab) ? "on" : ""}>{t.label}</Link>)}
    </nav>
  );
}
