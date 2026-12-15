"use client";
import "@/components/kit-fonts";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Kit } from "@/lib/brands";
import { saveKit } from "@/app/brand-actions";

const FONTS = ["Montserrat", "Inter", "Roboto", "Open Sans", "Raleway", "Nunito", "Manrope", "Rubik", "Work Sans", "Playfair Display", "Lora", "Merriweather", "PT Serif"];
const COLS = [["primary", "Asosiy"], ["secondary", "Ikkinchi"], ["accent", "Urg'u"], ["bg", "Fon"], ["text", "Matn"]] as const;
const HEX = /^#[0-9A-Fa-f]{6}$/;

/** Jonli ko'rinish: tanlangan rang, shrift va uslub bilan namunaviy karusel slaydi (S3 Tab 3) */
function Slide({ k, n, logo, name, title, body }: { k: Kit; n: number; logo: string | null; name: string; title: string; body: string }) {
  const c = k.colors;
  const st = k.carousel_style;
  const bg = st === "bold" ? (n === 1 ? c.primary : c.bg) : c.bg;
  const fg = st === "bold" && n === 1 ? c.bg : c.text;
  const hf = `"${k.fonts.heading}", serif`;
  const bf = `"${k.fonts.body}", sans-serif`;
  return (
    <div className="slide" style={{ background: bg, color: fg, fontFamily: bf }}>
      {st === "editorial" && <div style={{ position: "absolute", inset: 14, border: `1.5px solid ${c.secondary}`, borderRadius: 10, pointerEvents: "none" }} />}
      {st === "minimal" && <div style={{ position: "absolute", right: -40, top: -40, width: 160, height: 160, borderRadius: "50%", background: c.secondary, opacity: 0.55 }} />}
      {st === "bold" && n !== 1 && <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 12, background: c.accent }} />}
      <div className="row" style={{ justifyContent: "space-between", position: "relative" }}>
        <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase", color: st === "bold" && n === 1 ? c.accent : c.primary }}>{name}</span>
        {logo ? <img src={logo} alt="" style={{ height: 28, maxWidth: 90, objectFit: "contain" }} /> : <span style={{ fontWeight: 800, fontSize: 13, color: c.accent }}>{k.monogram}</span>}
      </div>
      <div style={{ position: "relative", display: "grid", gap: 12 }}>
        {st === "editorial" && <span style={{ fontFamily: hf, fontStyle: "italic", color: c.accent, fontSize: 15 }}>— {String(n).padStart(2, "0")}</span>}
        <h3 style={{ fontFamily: hf, fontSize: st === "bold" ? 34 : 30, textTransform: st === "bold" ? "uppercase" : "none", fontWeight: st === "editorial" ? 700 : 800 }}>
          {title.split(" ").map((w, i, a) => (i === a.length - 1 ? <span key={i} style={{ color: st === "bold" && n === 1 ? c.accent : c.primary }}>{w}</span> : w + " "))}
        </h3>
        <p style={{ opacity: 0.85 }}>{body}</p>
      </div>
      <div className="row" style={{ justifyContent: "space-between", position: "relative", fontSize: 12 }}>
        <span style={{ background: c.accent, color: c.text, padding: "6px 12px", borderRadius: 99, fontWeight: 700 }}>{n === 1 ? "Varaqlang →" : "Saqlab qo'ying"}</span>
        <span style={{ opacity: 0.6 }}>{n}/5</span>
      </div>
    </div>
  );
}

export default function KitTab({ brandId, name, initial, logo: logo0, pkg: pkg0 }: { brandId: number; name: string; initial: Kit; logo: string | null; pkg: { posts: number; reels: number; stories: number } }) {
  const [k, setK] = useState<Kit>(initial);
  const [raw, setRaw] = useState<Record<string, string>>({ ...initial.colors });
  const [banned, setBanned] = useState(initial.banned_words.join(", "));
  const [pkg, setPkg] = useState(pkg0);
  const [logo, setLogo] = useState(logo0);
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const setColor = (key: string, v: string) => {
    setRaw((r) => ({ ...r, [key]: v }));
    if (HEX.test(v)) setK((p) => ({ ...p, colors: { ...p.colors, [key]: v.toUpperCase() } }));
  };

  return (
    <div className="card kit">
      <div className="grid" style={{ gap: 14, alignContent: "start" }}>
        <div className="g5">
          {COLS.map(([key, l]) => (
            <div className="field" key={key}>
              <label>{l}</label>
              <div className="colrow">
                <input type="color" value={k.colors[key]} onChange={(e) => setColor(key, e.target.value)} aria-label={l} />
                <input className="input" value={raw[key]} maxLength={7} onChange={(e) => setColor(key, e.target.value.trim())} style={{ borderColor: HEX.test(raw[key]) ? undefined : "var(--bad)", fontFamily: "monospace" }} />
              </div>
            </div>
          ))}
        </div>
        <div className="g3" style={{ gridTemplateColumns: "1fr 1fr" }}>
          {(["heading", "body"] as const).map((f) => (
            <div className="field" key={f}>
              <label>{f === "heading" ? "Sarlavha shrifti" : "Matn shrifti"}</label>
              <select className="input" value={k.fonts[f]} onChange={(e) => setK({ ...k, fonts: { ...k.fonts, [f]: e.target.value } })} style={{ fontFamily: `"${k.fonts[f]}"` }}>
                {FONTS.map((x) => <option key={x} value={x} style={{ fontFamily: `"${x}"` }}>{x}</option>)}
              </select>
            </div>
          ))}
        </div>
        <div className="field">
          <label>Karusel uslubi</label>
          <div className="seg">
            {["minimal", "bold", "editorial"].map((s) => (
              <button key={s} type="button" className={k.carousel_style === s ? "on" : ""} onClick={() => setK({ ...k, carousel_style: s })}>{s}</button>
            ))}
          </div>
        </div>
        <div className="field">
          <label htmlFor="kis">Rasm uslubi</label>
          <input id="kis" className="input" value={k.image_style} onChange={(e) => setK({ ...k, image_style: e.target.value })} placeholder="yorug', tabiiy, mahsulot yaqin plan" />
        </div>
        <div className="field">
          <label htmlFor="kv">Brend ovozi</label>
          <input id="kv" className="input" value={k.voice} onChange={(e) => setK({ ...k, voice: e.target.value })} placeholder="samimiy, ekspert, qisqa gaplar" />
        </div>
        <div className="field">
          <label htmlFor="kb">Taqiqlangan so&apos;zlar (vergul bilan)</label>
          <input id="kb" className="input" value={banned} onChange={(e) => setBanned(e.target.value)} />
        </div>
        <div className="row" style={{ gap: 20 }}>
          <label className="check"><input type="checkbox" checked={k.needs_ai_video} onChange={(e) => setK({ ...k, needs_ai_video: e.target.checked })} /> AI video kerak</label>
          <label className="check"><input type="checkbox" checked={k.needs_ai_avatar} onChange={(e) => setK({ ...k, needs_ai_avatar: e.target.checked })} /> AI avatar kerak</label>
        </div>
        <div>
          <b style={{ display: "block", margin: "6px 0 8px" }}>Oylik paket</b>
          <div className="g3">
            {([["posts", "Post / karusel"], ["reels", "Reels"], ["stories", "Stories"]] as const).map(([key, l]) => (
              <div className="field" key={key}>
                <label>{l}</label>
                <input className="input" type="number" min={0} max={60} value={pkg[key]} onChange={(e) => setPkg({ ...pkg, [key]: Math.round(Number(e.target.value)) })} />
              </div>
            ))}
          </div>
        </div>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          {msg && <span className={msg.bad ? "err" : "badge ok"}>{msg.t}</span>}
          <button className="btn" disabled={busy} onClick={async () => {
            const bad = COLS.find(([key]) => !HEX.test(raw[key]));
            if (bad) return setMsg({ t: `Rang noto'g'ri: ${bad[1]} — #RRGGBB ko'rinishida yozing`, bad: true });
            setBusy(true);
            const r = await saveKit(brandId, { ...k, banned_words: banned }, pkg);
            setBusy(false);
            setMsg(r.error ? { t: r.error, bad: true } : { t: "Saqlandi." });
            if (!r.error) router.refresh();
          }}>Saqlash</button>
        </div>
      </div>

      <div className="grid" style={{ gap: 12, alignContent: "start" }}>
        <b>Jonli ko&apos;rinish</b>
        <div className="prev">
          <Slide k={k} n={1} logo={logo} name={name} title="Sarlavha namunasi shu yerda" body="Matn shu shriftda va ranglarda chiqadi." />
          <Slide k={k} n={2} logo={logo} name={name} title="3 ta foydali maslahat" body={`Karusel uslubi: ${k.carousel_style}. Sarlavha — ${k.fonts.heading}, matn — ${k.fonts.body}.`} />
        </div>
        <div className="field">
          <label>Logo (PNG yoki SVG, 5 MB gacha)</label>
          <div className="row">
            <span className="logo" style={{ width: 56, height: 56, borderRadius: 14, border: "1px solid var(--line)", display: "grid", placeItems: "center", overflow: "hidden", background: logo ? "#fff" : k.colors.primary, color: "#fff", fontWeight: 800 }}>
              {logo ? <img src={logo} alt="logo" style={{ width: "100%", height: "100%", objectFit: "contain" }} /> : k.monogram}
            </span>
            <label className="btn ghost sm" style={{ cursor: "pointer" }}>
              ⬆ Logo yuklash
              <input type="file" hidden accept=".png,.svg,image/png,image/svg+xml" onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const fd = new FormData();
                fd.append("logo", f);
                const r = await fetch(`/api/brands/${brandId}/logo`, { method: "POST", body: fd });
                const j = await r.json().catch(() => ({ error: "Yuklashda xato" }));
                e.target.value = "";
                if (!r.ok || j.error) return setMsg({ t: j.error ?? "Yuklashda xato", bad: true });
                setLogo(j.logo);
                setMsg({ t: "Logo yuklandi." });
                router.refresh();
              }} />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
