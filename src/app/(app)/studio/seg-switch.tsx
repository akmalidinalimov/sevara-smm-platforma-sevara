"use client";
/** v2.7-port P7: tepadagi almashtirgich — «✦ Umumiy studiya | Brend: <nom> ▾» (manba .seg). Brend qismi mavjud brend sahifalarini ochadi. */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import "./seg.css";

export default function SegSwitch({ on, brands, brand }: { on: "umumiy" | "brand"; brands: { slug: string; name: string }[]; brand: { slug: string; name: string } | null }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const f = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", f);
    return () => document.removeEventListener("mousedown", f);
  }, [open]);
  return (
    <div className={`us-seg ${on}`} data-testid="us-seg" ref={ref}>
      <span className="knob" aria-hidden="true" />
      <Link href="/studio/umumiy" className={on === "umumiy" ? "on" : ""} aria-current={on === "umumiy" ? "page" : undefined} data-testid="us-seg-umumiy">✦ Umumiy studiya</Link>
      <button type="button" className={on === "brand" ? "on" : ""} aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(!open)} data-testid="us-seg-brand">
        <span className="lb">Brend:</span> <b>{brand?.name ?? "Hammasi"}</b> ▾
      </button>
      {open && (
        <div className="us-segm" role="menu" data-testid="us-seg-menu">
          <Link href="/studio" role="menuitem" onClick={() => setOpen(false)}>Hammasi</Link>
          {brands.map((b) => <Link key={b.slug} href={`/studio?brand=${b.slug}`} role="menuitem" className={brand?.slug === b.slug && on === "brand" ? "on" : ""} onClick={() => setOpen(false)} data-testid={`us-seg-b-${b.slug}`}>{b.name}</Link>)}
        </div>
      )}
    </div>
  );
}
