"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { searchAll } from "@/app/search-actions";
import { setPref } from "@/app/settings-actions";
import { setDisplayCurrency } from "@/app/finance-actions";

type Hit = { id: string; label: string; hint: string; go: () => void | Promise<void> };

/** F50: Ctrl/⌘+K — server qidiruvi (kontent, brend) + bo'limlar va amallar, ↑↓ Enter Esc */
export default function CmdK({ enabled, isAdmin, mode, cur }: { enabled: boolean; isAdmin: boolean; mode: string; cur: string }) {
  const r = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [remote, setRemote] = useState<{ kind: string; label: string; hint: string; href: string }[]>([]);
  const [i, setI] = useState(0);
  const inp = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!enabled) return;
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); }
    };
    const o = () => setOpen(true);
    window.addEventListener("keydown", k);
    window.addEventListener("open-cmdk", o);
    return () => { window.removeEventListener("keydown", k); window.removeEventListener("open-cmdk", o); };
  }, [enabled]);
  useEffect(() => { if (open) setTimeout(() => inp.current?.focus(), 10); }, [open]);
  useEffect(() => {
    if (!open || q.trim().length < 2) return;
    const t = setTimeout(async () => setRemote(await searchAll(q)), 180);
    return () => clearTimeout(t);
  }, [q, open]);

  const close = () => { setOpen(false); setQ(""); setRemote([]); setI(0); };
  const local: Hit[] = useMemo(() => {
    const nav = (href: string) => () => r.push(href);
    const list: Hit[] = [
      { id: "a-yarat", label: "✨ Yarat — yangi kontent", hint: "amal", go: nav("/yarat") },
      { id: "a-tasks", label: "✅ Vazifalar", hint: "bo'lim", go: nav("/vazifalar") },
      { id: "s-dash", label: "🏠 Dashboard", hint: "bo'lim", go: nav("/dashboard") },
      { id: "s-smm", label: "📋 SMM reja", hint: "bo'lim", go: nav("/smm") },
      { id: "s-cal", label: "🗓 Kalendar", hint: "bo'lim", go: nav("/kalendar") },
      { id: "s-pipe", label: "🧭 Pipeline", hint: "bo'lim", go: nav("/pipeline") },
      { id: "s-lib", label: "🗂 Kutubxona", hint: "bo'lim", go: nav("/kutubxona") },
      { id: "s-brands", label: "🏷 Brendlar", hint: "bo'lim", go: nav("/brendlar") },
      { id: "s-fin", label: "💰 Moliya", hint: "Analitika", go: nav("/analitika") },
      { id: "s-res", label: "📈 Kontent natijalari", hint: "Analitika", go: nav("/analitika?tab=natijalar") },
      { id: "s-rep", label: "📄 Oylik hisobot", hint: "bo'lim", go: nav("/hisobot") },
      { id: "t-view", label: "🎨 Sozlamalar → Ko'rinish", hint: "sozlama", go: nav("/sozlamalar?tab=korinish") },
      { id: "t-money", label: "💱 Sozlamalar → Til va valyuta", hint: "sozlama", go: nav("/sozlamalar?tab=valyuta") },
      { id: "t-prof", label: "👤 Sozlamalar → Profil", hint: "sozlama", go: nav("/sozlamalar?tab=profil") },
      { id: "t-work", label: "🗓 Sozlamalar → Ish tartibi", hint: "sozlama", go: nav("/sozlamalar?tab=ish") },
      ...(isAdmin ? [{ id: "t-sys", label: "🛠 Sozlamalar → Tizim", hint: "sozlama", go: nav("/sozlamalar?tab=tizim") }] : []),
      {
        id: "x-mode", label: mode === "dark" ? "☀️ Yorug' rejimga o'tish" : "🌙 Qorong'i rejimga o'tish", hint: "amal",
        go: async () => { const m = mode === "dark" ? "light" : "dark"; document.documentElement.setAttribute("data-mode", m); await setPref("mode", m); r.refresh(); },
      },
      { id: "x-cur", label: cur === "USD" ? "Valyuta: so'mga o'tish" : "Valyuta: $ ga o'tish", hint: "amal", go: async () => { await setDisplayCurrency(cur === "USD" ? "UZS" : "USD"); r.refresh(); } },
    ];
    const s = q.trim().toLowerCase();
    return s ? list.filter((x) => x.label.toLowerCase().includes(s)) : list;
  }, [q, r, isAdmin, mode, cur]);
  const hits: Hit[] = [
    ...(q.trim().length >= 2 ? remote : []).map((x, n) => ({ id: `r${n}`, label: x.label, hint: x.hint, go: () => r.push(x.href) })),
    ...local,
  ].slice(0, 12);

  if (!open) return null;
  return (
    <div className="cmdk" onMouseDown={(e) => e.target === e.currentTarget && close()} data-testid="cmdk">
      <div role="dialog" aria-label="Tezkor qidiruv">
        <input
          ref={inp}
          value={q}
          placeholder="Qidirish: kontent, brend, bo'lim yoki amal…"
          onChange={(e) => { setQ(e.target.value); setI(0); }}
          onKeyDown={(e) => {
            if (e.key === "Escape") close();
            else if (e.key === "ArrowDown") { e.preventDefault(); setI((x) => Math.min(hits.length - 1, x + 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => Math.max(0, x - 1)); }
            else if (e.key === "Enter" && hits[i]) { e.preventDefault(); const h = hits[i]; close(); void h.go(); }
          }}
        />
        <ul>
          {hits.length === 0 && <li className="muted">Hech narsa topilmadi</li>}
          {hits.map((h, n) => (
            <li key={h.id} className={n === i ? "on" : ""} onMouseEnter={() => setI(n)} onClick={() => { close(); void h.go(); }}>
              {h.label}<small>{h.hint}</small>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
