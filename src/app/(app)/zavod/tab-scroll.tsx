"use client";
import { useEffect } from "react";

// Telefonda tanlangan tab ko'rinadigan joyga suriladi (tablar bir qatorda suriladi)
export default function TabScroll({ k }: { k: string }) {
  useEffect(() => {
    const a = document.querySelector<HTMLElement>(".zv-tabs a.on");
    const nav = a?.parentElement;
    if (a && nav && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2 });
  }, [k]);
  return null;
}
