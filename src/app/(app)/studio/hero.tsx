"use client";
/** v2.7-port P4: studiya sahifalari tepasidagi interaktiv sarlavha foni.
 *  - kristall qirralar (canvas): kursor / telefon egilishi yaqinidagi qirralar yashil yorug'likni sindiradi;
 *  - har bo'limga o'z 3D shisha obyekti (kursor yoki giroskop bo'yicha egiladi);
 *  - bo'lim almashganda sarlavha blur-slide, obyekt aylanib kiradi.
 *  Arzon: faqat ko'rinib turganda va harakat bo'lganda chiziladi (30 fps), sahifa yashirilsa to'xtaydi,
 *  prefers-reduced-motion — bitta statik kadr. Hammasi absolute: joylashuv siljimaydi. */
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

type Obj = "bars" | "bulb" | "film" | "cal" | "gear" | "nodes";
const SECTION: [string, Obj][] = [["/studio/goyalar", "bulb"], ["/studio/kontent", "film"], ["/studio/reja", "cal"], ["/studio/jamoa", "nodes"], ["/studio/profil", "gear"], ["/studio", "bars"]];
const objOf = (p: string): Obj | null => SECTION.find(([h]) => p === h || p.startsWith(h + "/"))?.[1] ?? null;

type F = { p: number[][]; cx: number; cy: number; base: number };
function mesh(W: number, H: number): F[] {
  const g = 72, v: number[][][] = [];
  let r = 0;
  for (let y = -g; y < H + g; y += g * 0.8, r++) {
    const row: number[][] = [];
    for (let x = -g; x < W + g * 2; x += g) row.push([x + (r % 2 ? g / 2 : 0) + (Math.random() - 0.5) * g * 0.5, y + (Math.random() - 0.5) * g * 0.4, Math.random()]);
    v.push(row);
  }
  const out: F[] = [];
  v.forEach((row, j) => {
    const dn = v[j + 1]; if (!dn) return;
    row.forEach((p, i) => {
      const o = j % 2 ? 0 : -1, a = dn[i + o], b = dn[i + o + 1], q = row[i + 1];
      for (const t of [a && b ? [p, a, b] : null, b && q ? [p, b, q] : null]) if (t) out.push({ p: t, cx: (t[0][0] + t[1][0] + t[2][0]) / 3, cy: (t[0][1] + t[1][1] + t[2][1]) / 3, base: 0.5 + (t[0][2] + t[1][2] + t[2][2] - 1.5) * 0.25 });
    });
  });
  return out;
}

export default function StudioHero() {
  const path = usePathname();
  const obj = objOf(path);
  const band = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const o3 = useRef<HTMLDivElement>(null);
  const [prev, setPrev] = useState(path);
  const [enter, setEnter] = useState(0);
  if (path !== prev) { setPrev(path); setEnter((n) => n + 1); }
  const on = path === "/studio" || path.startsWith("/studio/");

  // bo'lim almashganda sarlavha animatsiyasi (main.page ga klass)
  useEffect(() => {
    if (!enter) return;
    const m = band.current?.closest("main"); if (!m) return;
    m.classList.add("bh-enter");
    const t = setTimeout(() => m.classList.remove("bh-enter"), 900);
    return () => { clearTimeout(t); m.classList.remove("bh-enter"); };
  }, [enter]);

  useEffect(() => {
    const b = band.current, c = cv.current; if (!on || !b || !c) return;
    const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ctx = c.getContext("2d"); if (!ctx) return;
    let facets: F[] | null = null, W = 0, H = 0, raf = 0, lastT = 0, vis = true;
    const st = { px: 0.5, py: 0.4, mx: -9999, my: -9999, on: 0.5, last: -1e9, src: "idle" as "idle" | "mouse" | "gyro" };
    const t0 = performance.now();
    const size = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      W = b.clientWidth; H = b.clientHeight;
      if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); facets = null; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const dark = () => document.documentElement.getAttribute("data-mode") === "dark" || (document.documentElement.getAttribute("data-mode") === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
    const draw = (now: number) => {
      if (!W || !H) return;
      if (!facets) facets = mesh(W, H);
      const t = (now - t0) / 1000, br = b.getBoundingClientRect();
      const act = now - st.last < 2500;
      const tx = act ? st.px * innerWidth - br.left : W * (0.62 + 0.25 * Math.cos(t * 0.35));
      const ty = act ? st.py * innerHeight - br.top : H * (0.32 + 0.18 * Math.sin(t * 0.5));
      if (st.mx < -999) { st.mx = tx; st.my = ty; } else { st.mx += (tx - st.mx) * 0.16; st.my += (ty - st.my) * 0.16; }
      st.on += ((act ? 1 : 0.55) - st.on) * 0.05;
      const D = dark();
      ctx.clearRect(0, 0, W, H);
      for (const f of facets) {
        const [p, a, q] = f.p, dist = Math.hypot(st.mx - f.cx, st.my - f.cy);
        const lit = Math.max(0, 1 - dist / 270) * (0.6 + ((p[2] - 0.5) * (st.mx - f.cx) / 300 + (a[2] - 0.5) * (st.my - f.cy) / 300) * 2) * st.on;
        ctx.fillStyle = lit > 0.02
          ? (D ? `rgba(29,189,16,${(0.05 + lit * 0.22).toFixed(3)})` : `rgba(${Math.round(255 - lit * 120)},255,${Math.round(250 - lit * 150)},${(0.14 + lit * 0.5).toFixed(3)})`)
          : (D ? `rgba(255,255,255,${(f.base * 0.025).toFixed(3)})` : `rgba(255,255,255,${(f.base * 0.16).toFixed(3)})`);
        ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(a[0], a[1]); ctx.lineTo(q[0], q[1]); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = lit > 0.05 ? (D ? `rgba(120,240,110,${(0.12 + lit * 0.4).toFixed(3)})` : `rgba(255,255,255,${(0.3 + lit * 0.6).toFixed(3)})`) : (D ? "rgba(255,255,255,.04)" : "rgba(14,138,10,.055)");
        ctx.lineWidth = lit > 0.05 ? 1.2 : 1; ctx.stroke();
        if (lit > 0.35) { ctx.strokeStyle = `rgba(29,189,16,${(lit * 0.45).toFixed(3)})`; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(f.cx, f.cy); ctx.stroke(); }
      }
      // 3D obyekt egilishi
      const el = o3.current;
      if (el && !RM) {
        let x = st.px, y = st.py;
        if (st.src === "idle") { x = 0.5 + Math.sin(t * 0.6) * 0.28; y = 0.45 + Math.cos(t * 0.45) * 0.2; }
        el.style.setProperty("--ry", `${((x - 0.5) * 44).toFixed(1)}deg`);
        el.style.setProperty("--rx", `${((0.5 - y) * 30).toFixed(1)}deg`);
      }
    };
    const loop = (now: number) => {
      raf = 0;
      if (!vis || document.hidden) return;
      if (now - lastT >= 33) { lastT = now; draw(now); }
      raf = requestAnimationFrame(loop);
    };
    const kick = () => { if (!raf && !RM && vis && !document.hidden) raf = requestAnimationFrame(loop); };
    size();
    if (RM) draw(t0 + 5000); else kick();
    let idle: ReturnType<typeof setTimeout> | undefined;
    const active = (s: "mouse" | "gyro") => { st.src = s; st.last = performance.now(); clearTimeout(idle); idle = setTimeout(() => { st.src = "idle"; }, 4000); if (RM) draw(performance.now()); else kick(); };
    const pm = (e: PointerEvent) => { st.px = e.clientX / innerWidth; st.py = e.clientY / innerHeight; active("mouse"); };
    const go = (e: DeviceOrientationEvent) => { if (e.gamma == null || e.beta == null) return; st.px = Math.min(1, Math.max(0, 0.5 + e.gamma / 60)); st.py = Math.min(1, Math.max(0, 0.5 + (e.beta - 40) / 70)); active("gyro"); };
    const vc = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else kick(); };
    const io = new IntersectionObserver(([en]) => { vis = en.isIntersecting; if (vis) kick(); });
    io.observe(b);
    const ro = new ResizeObserver(() => { size(); if (RM) draw(performance.now()); });
    ro.observe(b);
    addEventListener("pointermove", pm, { passive: true });
    if (!RM) addEventListener("deviceorientation", go, { passive: true });
    document.addEventListener("visibilitychange", vc);
    return () => {
      cancelAnimationFrame(raf); clearTimeout(idle); io.disconnect(); ro.disconnect();
      removeEventListener("pointermove", pm); removeEventListener("deviceorientation", go); document.removeEventListener("visibilitychange", vc);
    };
  }, [on]);

  if (!on) return null;
  return (
    <>
      <div className="bh-band" ref={band} aria-hidden="true" data-testid="st-hero"><canvas ref={cv} /></div>
      {obj && <div className={`bh-obj bh-${obj}`} aria-hidden="true" data-testid="st-hero-obj"><div className="bh-in3" ref={o3}><div className="bh-fl" key={`${obj}-${enter}`}><Glass k={obj} /></div></div></div>}
    </>
  );
}

/* ---- 3D shisha obyektlar (Sevara yashili) ---- */
const G = {
  hi: "#ffffff", g1: "#E9FBE4", g2: "#8EE07F", g3: "#1DBD10", g4: "#0E8A0A", ink: "#0f1d0c",
};
function Defs() {
  return (
    <defs>
      <linearGradient id="bhpd" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#E3F1DE" /><stop offset="1" stopColor="#B9D8AF" /></linearGradient>
      <radialGradient id="bhpt" cx=".4" cy=".3" r=".8"><stop offset="0" stopColor="#FBFFF9" /><stop offset="1" stopColor="#DDEED6" /></radialGradient>
      <linearGradient id="bhhi" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".9" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
      <radialGradient id="bhgl" cx=".38" cy=".32" r=".75"><stop offset="0" stopColor="#F6FFF3" stopOpacity=".95" /><stop offset=".55" stopColor={G.g2} stopOpacity=".5" /><stop offset="1" stopColor={G.g4} stopOpacity=".7" /></radialGradient>
      <linearGradient id="bhdk" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#2f6b27" /><stop offset=".5" stopColor="#163d12" /><stop offset="1" stopColor={G.ink} /></linearGradient>
      <linearGradient id="bhac" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#5BE04B" /><stop offset="1" stopColor={G.g4} /></linearGradient>
    </defs>
  );
}
const Pod = () => <><ellipse cx="100" cy="182" rx="62" ry="9" fill={G.ink} opacity=".14" /><ellipse cx="100" cy="172" rx="64" ry="14" fill="url(#bhpd)" /><ellipse cx="100" cy="168" rx="64" ry="12" fill="url(#bhpt)" /><ellipse cx="86" cy="165" rx="30" ry="3" fill="#fff" opacity=".6" /></>;
function Glass({ k }: { k: Obj }) {
  return (
    <svg viewBox="0 0 200 200">
      <Defs /><Pod />
      {k === "bulb" && <>
        <circle cx="100" cy="76" r="46" fill={G.g3} opacity=".18" className="bh-pulse" />
        <path d="M100 18c-28 0-50 21-50 48 0 17 9 29 18 38 6 6 9 12 9 19v8h46v-8c0-7 3-13 9-19 9-9 18-21 18-38 0-27-22-48-50-48z" fill="url(#bhgl)" stroke="#fff" strokeOpacity=".75" strokeWidth="1.5" />
        <path d="M86 112c0-16 4-30 8-38m20 38c0-16-4-30-8-38M90 74c3-6 7-6 10 0s7 6 10 0" fill="none" stroke={G.g4} strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="80" cy="46" rx="14" ry="22" transform="rotate(-28 80 46)" fill="url(#bhhi)" />
        <rect x="76" y="129" width="48" height="10" rx="5" fill="url(#bhdk)" /><rect x="78" y="139" width="44" height="9" rx="4.5" fill="url(#bhdk)" /><rect x="81" y="148" width="38" height="8" rx="4" fill="url(#bhdk)" /><path d="M90 156h20l-4 7h-12z" fill={G.ink} />
      </>}
      {k === "film" && <g transform="rotate(-8 100 96)">
        <rect x="66" y="22" width="68" height="136" rx="16" fill="url(#bhdk)" /><rect x="71" y="27" width="58" height="126" rx="12" fill="#F4FFF1" /><rect x="90" y="31" width="20" height="5" rx="2.5" fill={G.ink} />
        <circle cx="100" cy="90" r="20" fill="url(#bhac)" stroke="#fff" strokeOpacity=".85" strokeWidth="1.5" /><path d="M95 80l14 10-14 10z" fill="#fff" />
        <rect x="80" y="124" width="40" height="4" rx="2" fill={G.ink} opacity=".2" /><rect x="80" y="124" width="22" height="4" rx="2" fill={G.g3} />
        <path d="M72 30h30L80 150h-8z" fill="url(#bhhi)" opacity=".5" />
      </g>}
      {k === "cal" && <g transform="rotate(-6 100 100)">
        <rect x="46" y="50" width="108" height="112" rx="16" fill="#C8DFC0" /><rect x="44" y="44" width="112" height="112" rx="16" fill="#FBFFF9" stroke="#fff" strokeWidth="1.5" />
        <path d="M44 60a16 16 0 0116-16h80a16 16 0 0116 16v14H44z" fill="url(#bhac)" />
        {[64, 88, 112, 136].map((x) => <rect key={x} x={x - 4} y="32" width="8" height="24" rx="4" fill="url(#bhdk)" />)}
        {[0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4].map((c) => <rect key={`${r}${c}`} x={56 + c * 18} y={86 + r * 16} width="12" height="10" rx="3" fill={r === 1 && c === 3 ? G.g3 : "#E1EEDC"} />))}
        <path d="M50 48h40L60 150h-6z" fill="url(#bhhi)" opacity=".35" />
      </g>}
      {k === "bars" && <>
        {([[46, 128, "#F4FFF1"], [74, 104, "#BDEFB2"], [102, 80, "#5BE04B"], [130, 52, G.g4]] as const).map(([x, y, f]) => <g key={x}><rect x={x} y={y} width="24" height={166 - y} rx="8" fill={f} stroke="#fff" strokeOpacity=".7" /><rect x={x + 4} y={y + 4} width="5" height={166 - y - 12} rx="2.5" fill="#fff" opacity=".5" /></g>)}
        <path d="M40 112C70 100 96 78 150 30" fill="none" stroke={G.ink} strokeWidth="5" strokeLinecap="round" className="bh-dash" />
        <path d="M136 28l18-2-4 18" fill="none" stroke={G.ink} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      </>}
      {k === "gear" && <g className="bh-spin" style={{ transformOrigin: "100px 92px" }}>
        <path fill="url(#bhdk)" d={gearPath()} />
        <circle cx="100" cy="92" r="30" fill="url(#bhgl)" stroke="#fff" strokeOpacity=".85" strokeWidth="1.5" /><circle cx="100" cy="92" r="11" fill={G.ink} />
      </g>}
      {k === "nodes" && <>
        <path d="M58 70L100 46L142 70M58 70L100 112L142 70M100 112V146" fill="none" stroke={G.g4} strokeWidth="4" strokeLinecap="round" opacity=".55" />
        {([[100, 46, 18], [58, 70, 16], [142, 70, 16], [100, 112, 20], [100, 146, 13]] as const).map(([x, y, r]) => <g key={`${x}${y}`}><circle cx={x} cy={y} r={r} fill="url(#bhgl)" stroke="#fff" strokeOpacity=".85" strokeWidth="1.5" /><circle cx={x - r * 0.35} cy={y - r * 0.35} r={r * 0.3} fill="#fff" opacity=".7" /></g>)}
        <circle cx="100" cy="112" r="7" fill={G.g3} className="bh-pulse" />
      </>}
    </svg>
  );
}
function gearPath() {
  let d = "";
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, p = (r: number, o: number) => `${(100 + r * Math.cos(a + o)).toFixed(1)} ${(92 + r * Math.sin(a + o)).toFixed(1)}`;
    d += `${i ? "L" : "M"}${p(52, -0.2)}L${p(66, -0.13)}L${p(66, 0.13)}L${p(52, 0.2)}`;
  }
  return d + "Z";
}
