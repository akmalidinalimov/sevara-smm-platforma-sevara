"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** F51: jadval → karta. Har td ga ustun nomini data-label qilib yozadi (telefonda yorliq bo'lib chiqadi). */
export default function LabelTables() {
  const p = usePathname();
  useEffect(() => {
    const run = () => {
      document.querySelectorAll<HTMLTableElement>("table.tbl").forEach((t) => {
        const heads = [...t.querySelectorAll("thead th")].map((th) => (th.textContent ?? "").trim());
        if (!heads.length) return;
        t.querySelectorAll("tbody tr").forEach((tr) => {
          [...tr.children].forEach((td, i) => {
            const h = heads[i] ?? "";
            if (td.getAttribute("data-label") !== h) td.setAttribute("data-label", h);
          });
        });
      });
    };
    run();
    const mo = new MutationObserver(() => run());
    mo.observe(document.body, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [p]);
  return null;
}
