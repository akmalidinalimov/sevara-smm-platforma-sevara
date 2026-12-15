"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { resetView, saveProfile, saveWork, setLang, setPref } from "@/app/settings-actions";
import { saveRate, setDisplayCurrency } from "@/app/finance-actions";
import { THEMES, FONTS_UI } from "@/lib/settings-ui";
import { monthName } from "@/lib/labels";
import { fmtInt } from "@/lib/fmt";

type Res = { ok?: boolean; error?: string; msg?: string };
function useMsg() {
  const [m, setM] = useState<{ t: string; bad?: boolean } | null>(null);
  return {
    say: (r: Res) => setM(r.error ? { t: r.error, bad: true } : r.msg ? { t: r.msg } : { t: "Saqlandi ✓" }),
    el: m ? <span role="status" className="small" style={{ color: m.bad ? "var(--bad)" : "var(--ok)", fontWeight: 600 }}>{m.t}</span> : null,
  };
}

function Seg<T extends string>({ value, opts, onPick, label }: { value: T; opts: { v: T; l: string }[]; onPick: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {opts.map((o) => <button type="button" key={o.v} className={value === o.v ? "on" : ""} onClick={() => onPick(o.v)}>{o.l}</button>)}
    </div>
  );
}
function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="check" style={{ justifyContent: "space-between", padding: "10px 0", borderTop: "1px solid var(--line)" }}>
      <span><b>{label}</b>{hint && <><br /><small className="muted">{hint}</small></>}</span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

// ── 1. Ko'rinish ──
type View = { theme: string; mode: string; font: string; size: string; density: string; contrast: boolean; motion: boolean; mentor: boolean };
export function ViewTab({ p }: { p: View }) {
  const r = useRouter();
  const [v, setV] = useState(p);
  const { say, el } = useMsg();
  const set = async (k: keyof View, val: string | boolean) => {
    setV({ ...v, [k]: val });
    // darhol ko'rinishga qo'llash (server javobini kutmasdan)
    const attr: Record<string, string> = { theme: "data-theme", mode: "data-mode", font: "data-font", size: "data-size", density: "data-density", contrast: "data-contrast", motion: "data-motion", mentor: "data-mentor" };
    document.documentElement.setAttribute(attr[k], typeof val === "boolean" ? (val ? "on" : "off") : val);
    say(await setPref(k, val));
    r.refresh();
  };
  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="card grid" style={{ gap: 12 }}>
        <h2 style={{ margin: 0 }}>Dizayn mavzusi</h2>
        <div className="themes">
          {THEMES.map((t) => (
            <button key={t.v} type="button" className={`theme ${v.theme === t.v ? "on" : ""}`} onClick={() => set("theme", t.v)} data-theme-pick={t.v}>
              <span className="sw">{t.c.map((c) => <i key={c} style={{ background: c }} />)}</span>
              <b>{t.l}</b>{t.v === "greenleaf" && <small className="muted"> · standart</small>}
            </button>
          ))}
        </div>
      </div>
      <div className="card grid" style={{ gap: 14 }}>
        <div className="row" style={{ justifyContent: "space-between" }}><b>Rejim</b>
          <Seg label="Rejim" value={v.mode} onPick={(x) => set("mode", x)} opts={[{ v: "light", l: "☀️ Yorug'" }, { v: "dark", l: "🌙 Qorong'i" }, { v: "auto", l: "🖥 Avto" }]} />
        </div>
        <div className="row" style={{ justifyContent: "space-between" }}><b>Shrift</b>
          <Seg label="Shrift" value={v.font} onPick={(x) => set("font", x)} opts={FONTS_UI.map((f) => ({ v: f.v, l: f.l }))} />
        </div>
        <div className="row" style={{ justifyContent: "space-between" }}><b>Matn o&apos;lchami</b>
          <Seg label="Matn o'lchami" value={v.size} onPick={(x) => set("size", x)} opts={[{ v: "s", l: "Kichik" }, { v: "m", l: "O'rta" }, { v: "l", l: "Katta" }, { v: "xl", l: "Juda katta" }]} />
        </div>
        <div className="row" style={{ justifyContent: "space-between" }}><b>Zichlik</b>
          <Seg label="Zichlik" value={v.density} onPick={(x) => set("density", x)} opts={[{ v: "comfort", l: "Keng" }, { v: "compact", l: "Ixcham" }]} />
        </div>
        <div>
          <Toggle label="Yuqori kontrast" hint="Matn va chiziqlar to'qroq" on={v.contrast} onChange={(x) => set("contrast", x)} />
          <Toggle label="Animatsiyalar" hint="O'chirilsa — harakat kamaytiriladi" on={v.motion} onChange={(x) => set("motion", x)} />
          <Toggle label="Mentor" hint="Dashboard'dagi kichik yordamchi" on={v.mentor} onChange={(x) => set("mentor", x)} />
        </div>
        <div className="row" style={{ justifyContent: "space-between" }}>
          {el}
          <button type="button" className="btn ghost sm" onClick={async () => { const x = await resetView(); say(x); setV({ theme: "greenleaf", mode: "light", font: "worksans", size: "m", density: "comfort", contrast: false, motion: true, mentor: true }); for (const [a, b] of [["data-theme", "greenleaf"], ["data-mode", "light"], ["data-font", "worksans"], ["data-size", "m"], ["data-density", "comfort"], ["data-contrast", "off"], ["data-motion", "on"], ["data-mentor", "on"]]) document.documentElement.setAttribute(a, b); r.refresh(); }}>↺ Standartga qaytarish</button>
        </div>
      </div>
    </div>
  );
}

// ── 2. Til va valyuta ──
export function MoneyTab({ cur, months, rates, lang }: { cur: "UZS" | "USD"; months: string[]; rates: { month: string; rate: number }[]; lang: string }) {
  const r = useRouter();
  const { say, el } = useMsg();
  const [amt, setAmt] = useState("100");
  const [dir, setDir] = useState<"usd" | "uzs">("usd");
  const last = [...rates].sort((a, b) => (a.month < b.month ? 1 : -1))[0]?.rate ?? null;
  const a = Number(amt.replace(/\s/g, "")) || 0;
  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="card grid" style={{ gap: 12 }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span><b>Ko&apos;rsatish valyutasi</b><br /><small className="muted">KPI, grafik va yig&apos;indilar shu valyutada (yozuvlar o&apos;z valyutasida qoladi)</small></span>
          <Seg label="Valyuta" value={cur} onPick={async (x) => { await setDisplayCurrency(x); r.refresh(); say({ ok: true }); }} opts={[{ v: "UZS", l: "so'm" }, { v: "USD", l: "$" }]} />
        </div>
        <div className="row" style={{ justifyContent: "space-between" }} data-testid="lang-row">
          <span><b>Interfeys tili</b><br /><small className="muted">Interfeys tili: o&apos;zbekcha yoki ruscha. Profilingiz uchun saqlanadi.</small></span>
          <span data-notr><Seg label="Til" value={lang === "ru" || lang === "uzc" ? lang : "uz"} onPick={async (x) => { await setLang(x); window.location.reload(); }} opts={[{ v: "uz", l: "O'zbekcha" }, { v: "uzc", l: "Ўзбекча" }, { v: "ru", l: "Русский" }]} /></span>
        </div>
        <p className="muted small" style={{ margin: 0 }}>Kontent tili har brendda alohida (Brend sozlamalari → Kontent tili) — interfeys tiliga bog&apos;liq emas.</p>
      </div>
      <div className="card grid" style={{ gap: 10 }}>
        <h2 style={{ margin: 0 }}>Oylik kurslar (1 $ = … so&apos;m)</h2>
        <p className="muted small" style={{ margin: 0 }}>Kurs kiritilmagan oyda oldingi oy kursi ishlatiladi. Avtomatik CBU kursi — integratsiya bosqichida.</p>
        <table className="tbl" data-testid="rates">
          <tbody>
            {months.map((m) => {
              const x = rates.find((y) => y.month === m);
              return (
                <tr key={m}>
                  <td>{monthName(m)}</td>
                  <td className="num">
                    <form className="row" style={{ gap: 6, justifyContent: "flex-end" }} action={async (fd) => { const y = await saveRate(m, String(fd.get("rate"))); say(y); if (y.ok) r.refresh(); }}>
                      <input name="rate" className="input" style={{ width: 120 }} inputMode="numeric" defaultValue={x?.rate ?? ""} placeholder="kiritilmagan" aria-label={`${monthName(m)} kursi`} />
                      <button className="btn sm ghost">Saqlash</button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {el}
      </div>
      <div className="card grid" style={{ gap: 10 }}>
        <h2 style={{ margin: 0 }}>Kalkulyator</h2>
        {last ? (
          <div className="row" style={{ gap: 8 }} data-testid="calc">
            <input className="input" style={{ width: 160 }} inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} aria-label="Summa" />
            <Seg label="Yo'nalish" value={dir} onPick={setDir} opts={[{ v: "usd", l: "$ → so'm" }, { v: "uzs", l: "so'm → $" }]} />
            <b data-testid="calc-out">= {dir === "usd" ? `${fmtInt(a * last)} so'm` : `$${fmtInt(a / last)}`}</b>
            <small className="muted">kurs {fmtInt(last)}</small>
          </div>
        ) : <p className="muted">Avval kamida bitta oy kursini kiriting.</p>}
      </div>
    </div>
  );
}

// ── 3. Profil ──
export function ProfileTab({ name, title, avatar, role, login }: { name: string; title: string; avatar: string | null; role: string; login: string }) {
  const r = useRouter();
  const { say, el } = useMsg();
  const [prev, setPrev] = useState<string | null>(null);
  return (
    <form className="card grid" style={{ gap: 14, maxWidth: 620 }} action={async (fd) => { const x = await saveProfile(fd); say(x); if (x.ok) r.refresh(); }}>
      <div className="row" style={{ gap: 16 }}>
        <span className="avatar">{prev || avatar ? <img src={prev ?? `/media/${avatar}`} alt="" /> : name.slice(0, 1)}</span>
        <label className="btn ghost sm" style={{ cursor: "pointer" }}>
          Rasm tanlash
          <input type="file" name="avatar" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) setPrev(URL.createObjectURL(f)); }} />
        </label>
        <small className="muted">Kvadratga kesiladi (160 px)</small>
      </div>
      <div className="g3" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <div className="field"><label htmlFor="pn">Ism</label><input id="pn" name="name" className="input" required minLength={2} maxLength={60} defaultValue={name} /></div>
        <div className="field"><label htmlFor="pt">Lavozim</label><input id="pt" name="title" className="input" maxLength={60} defaultValue={title} placeholder="Agentlik rahbari" /></div>
      </div>
      <div className="notice" data-testid="cred-note">🔒 Login: <b>{login}</b> · Rol: {role}. Login va parolni administrator o&apos;zgartiradi.</div>
      <div className="row" style={{ justifyContent: "flex-end", gap: 10 }}>{el}<button className="btn">Saqlash</button></div>
    </form>
  );
}

// ── 4. Ish tartibi ──
type Work = { notifReview: boolean; notifOk: boolean; notifBad: boolean; quietOn: boolean; quietFrom: string; quietTo: string; remember: boolean; cmdK: boolean };
export function WorkTab({ pkg, nightFrom, nightTo, p }: { pkg: { posts: number; reels: number; stories: number }; nightFrom: string; nightTo: string; p: Work }) {
  const r = useRouter();
  const [v, setV] = useState(p);
  const a = useMsg(), b = useMsg();
  const set = async (k: keyof Work, val: string | boolean) => { setV({ ...v, [k]: val }); b.say(await setPref(k, val)); r.refresh(); };
  return (
    <div className="grid" style={{ gap: 16 }}>
      <form className="card grid" style={{ gap: 12 }} action={async (fd) => { const x = await saveWork(fd); a.say(x); if (x.ok) r.refresh(); }}>
        <h2 style={{ margin: 0 }}>Standart paket va kechki navbat</h2>
        <div className="g3">
          <div className="field"><label htmlFor="wp">Post / karusel</label><input id="wp" name="posts" type="number" min={0} max={60} className="input" defaultValue={pkg.posts} /></div>
          <div className="field"><label htmlFor="wr">Reels</label><input id="wr" name="reels" type="number" min={0} max={60} className="input" defaultValue={pkg.reels} /></div>
          <div className="field"><label htmlFor="ws">Stories</label><input id="ws" name="stories" type="number" min={0} max={60} className="input" defaultValue={pkg.stories} /></div>
        </div>
        <small className="muted">Yangi brendga shu paket qo&apos;yiladi (mavjud brendlar o&apos;zgarmaydi).</small>
        <div className="g3" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <div className="field"><label htmlFor="nf">Kechki navbat boshlanishi</label><input id="nf" name="nightFrom" type="time" className="input" defaultValue={nightFrom} /></div>
          <div className="field"><label htmlFor="nt">Tugashi</label><input id="nt" name="nightTo" type="time" className="input" defaultValue={nightTo} /></div>
        </div>
        <small className="muted">SMM rejada &quot;🌙 Kechasi&quot; bosilsa, ishlar shu oynada o&apos;zi bajariladi — kunduzgi limit tejaladi.</small>
        <div className="row" style={{ justifyContent: "flex-end", gap: 10 }}>{a.el}<button className="btn">Saqlash</button></div>
      </form>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Bildirishnomalar</h2>
        <Toggle label="Tasdiq kerak" hint="Kontent ichki tasdiqqa keldi, mijoz javob berdi" on={v.notifReview} onChange={(x) => set("notifReview", x)} />
        <Toggle label="Agent natijasi tayyor" on={v.notifOk} onChange={(x) => set("notifOk", x)} />
        <Toggle label="Muammolar" hint="Agent xatosi, limit" on={v.notifBad} onChange={(x) => set("notifBad", x)} />
        <Toggle label="Jim rejim" hint="Belgilangan soatlarda qo'ng'iroqcha jiringlamaydi, xabarlar saqlanadi" on={v.quietOn} onChange={(x) => set("quietOn", x)} />
        {v.quietOn && (
          <div className="row" style={{ gap: 8, paddingBottom: 10 }}>
            <input type="time" className="input" style={{ width: 130 }} value={v.quietFrom} onChange={(e) => set("quietFrom", e.target.value)} aria-label="Jim rejim boshlanishi" />
            <span>—</span>
            <input type="time" className="input" style={{ width: 130 }} value={v.quietTo} onChange={(e) => set("quietTo", e.target.value)} aria-label="Jim rejim tugashi" />
          </div>
        )}
        <Toggle label="Oxirgi joyni eslab qolish" hint="Kirganda oxirgi ochilgan bo'limdan davom etadi" on={v.remember} onChange={(x) => set("remember", x)} />
        <Toggle label="Ctrl + K tezkor qidiruv" on={v.cmdK} onChange={(x) => set("cmdK", x)} />
        <div style={{ minHeight: 20 }}>{b.el}</div>
      </div>
    </div>
  );
}
