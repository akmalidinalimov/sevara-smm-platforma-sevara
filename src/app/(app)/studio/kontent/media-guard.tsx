"use client";
import { useEffect } from "react";

/** Sahifadagi hamma audio/video to'xtaydi (oyna yopilganda — boshidan) */
export function stopMedia(root: ParentNode = document, reset = false) {
  for (const m of Array.from(root.querySelectorAll<HTMLMediaElement>("audio,video"))) {
    try { m.pause(); if (reset) m.currentTime = 0; } catch { /* */ }
  }
}

/**
 * v2.7-port P2 media qo'riqchisi: sahifa yashirilsa, orqaga bosilsa yoki sahifadan chiqilsa — ovoz/video to'xtaydi;
 * bir vaqtda faqat bitta media o'ynaydi.
 */
export default function MediaGuard() {
  useEffect(() => {
    const vis = () => { if (document.hidden) stopMedia(); };
    const away = () => stopMedia();
    const one = (e: Event) => {
      const t = e.target;
      if (!(t instanceof HTMLMediaElement)) return;
      for (const m of Array.from(document.querySelectorAll<HTMLMediaElement>("audio,video"))) if (m !== t && !m.paused) m.pause();
    };
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("pagehide", away);
    window.addEventListener("popstate", away);
    document.addEventListener("play", one, true);
    return () => {
      stopMedia();
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("pagehide", away);
      window.removeEventListener("popstate", away);
      document.removeEventListener("play", one, true);
    };
  }, []);
  return null;
}
