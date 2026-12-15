"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { autoLoad, autoSet, gridLoad, retimeAction, templateAction, templatesLoad, trackAction, tracksLoad, gridSwap } from "@/app/kontent-actions";
import { Ico } from "../icons";
import { stopMedia } from "./media-guard";
import "./kontent.css";

type Draft = { id: number; title: string; step: string };
type Modal = null | "tpl" | "music" | "grid" | "auto";
type Tpl = Awaited<ReturnType<typeof templatesLoad>>;
type Track = Awaited<ReturnType<typeof tracksLoad>>[number];
type Grid = Awaited<ReturnType<typeof gridLoad>>;
type Auto = Awaited<ReturnType<typeof autoLoad>>;
const MOODS: [string, string][] = [["calm", "Sokin"], ["corporate", "Korporativ"], ["energetic", "Energik"], ["dramatic", "Drama"], ["lofi", "Lo-fi"], ["luxury", "Lyuks"]];

/** v2.7-port P2: Kontent sahifasining ixcham qatori — Davom ettiring / Tez ko'rib chiqish / Shablonlar (+ Musiqa, IG to'ri, Avtomatika) */
export default function KontentBar({ brandId, brandName, drafts, quickHref, base, times }: {
  brandId: number; brandName: string; drafts: Draft[]; quickHref: string | null; base: string; times: { reel: string; reason: string } | null;
}) {
  const r = useRouter();
  const [open, setOpen] = useState(false);
  const [m, setM] = useState<Modal>(null);
  const [tpl, setTpl] = useState<Tpl | null>(null);
  const [tracks, setTracks] = useState<Track[] | null>(null);
  const [grid, setGrid] = useState<Grid | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [auto, setAuto] = useState<Auto | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const say = (x?: string) => { if (!x) return; setMsg(x); setTimeout(() => setMsg(null), 2600); };
  useEffect(() => {
    if (m === "tpl") void templatesLoad(brandId).then(setTpl);
    if (m === "music") void tracksLoad(brandId).then(setTracks);
    if (m === "grid") void gridLoad(brandId).then(setGrid);
    if (m === "auto") void autoLoad(brandId).then(setAuto);
  }, [m, brandId]);
  const close = () => { if (sheet.current) stopMedia(sheet.current, true); setM(null); setSel(null); };
  const upload = async (f: File) => {
    const fd = new FormData(); fd.set("brandId", String(brandId)); fd.set("file", f);
    setBusy(true); const res = await fetch("/api/kontent/music", { method: "POST", body: fd }).then((x) => x.json()).catch(() => ({ error: "Yuklab bo'lmadi" })); setBusy(false);
    say(res.error ?? "Trek qo'shildi."); setTracks(await tracksLoad(brandId));
  };
  const pickGrid = async (id: number, posted: boolean) => {
    if (posted) return say("Joylangan postni ko'chirib bo'lmaydi");
    if (sel == null) return setSel(id);
    if (sel === id) return setSel(null);
    setBusy(true); const res = await gridSwap(sel, id); setBusy(false); setSel(null); say(res.error ?? res.msg); setGrid(await gridLoad(brandId)); r.refresh();
  };
  return (
    <>
      <div className="kf-bar" data-testid="kf-bar">
        <button className={`st-btn sm ${open ? "on" : ""}`} onClick={() => setOpen(!open)} data-testid="kf-drafts-btn" aria-expanded={open}><Ico n="play" s="xs" />Davom ettiring <em style={{ fontStyle: "normal" }}>{drafts.length}</em> <span aria-hidden>{open ? "▴" : "▾"}</span></button>
        {quickHref ? <Link className="st-btn sm" href={quickHref} data-testid="kf-quick"><Ico n="check" s="xs" />Tez ko&apos;rib chiqish</Link>
          : <button className="st-btn sm" disabled data-testid="kf-quick">Tez ko&apos;rib chiqish</button>}
        <button className="st-btn sm" onClick={() => setM("tpl")} data-testid="kf-tpl-btn"><Ico n="layers" s="xs" />Shablonlar</button>
        <button className="st-btn sm" onClick={() => setM("music")} data-testid="kf-music-btn"><Ico n="mic" s="xs" />Musiqa</button>
        <button className="st-btn sm" onClick={() => setM("grid")} data-testid="kf-grid-btn"><Ico n="image" s="xs" />Instagram to&apos;ri</button>
        <button className="st-btn sm" onClick={() => setM("auto")} data-testid="kf-auto-btn"><Ico n="sliders" s="xs" />Avtomatika</button>
      </div>
      {open && (
        <div className="st-panel kf-drafts" data-testid="kf-drafts">
          {!drafts.length ? <p className="muted" style={{ margin: 10 }}>Davom ettiradigan qoralama yo&apos;q.</p>
            : drafts.map((d) => <Link key={d.id} href={`${base}${base.includes("?") ? "&" : "?"}id=${d.id}`} data-testid="kf-draft"><b data-notr>{d.title}</b><span className="st-tag k-wait">{d.step}</span></Link>)}
        </div>
      )}
      {msg && <div className="st-toast" data-testid="kf-bar-msg"><Ico n="check" s="s" />{msg}</div>}
      {m && (
        <div className="st-sheet" data-testid={`kf-modal-${m}`} ref={sheet}>
          <div className="in">
            <button className="st-back" onClick={close} data-testid="kf-modal-close"><Ico n="left" s="s" />Kontent</button>
            <span className="muted small" style={{ display: "block", marginTop: 12 }} data-notr>{brandName}</span>

            {m === "tpl" && <>
              <h2 style={{ margin: "4px 0 6px" }}>Shablonlar va sevimli uslublar</h2>
              <div className="st-panel"><h3><Ico n="star" s="s" />Video uslublari</h3>
                {!tpl ? <p className="muted">Yuklanmoqda…</p> : !tpl.styles.length ? <p className="muted" style={{ margin: 0 }}>Hali uslub yo&apos;q — Montaj bo&apos;limida namunadan uslub o&apos;rgating.</p>
                  : tpl.styles.map((s) => (
                    <div key={s.id} className="kf-ver" data-testid="kf-style">
                      <button className="st-btn sm" aria-label="Sevimli" onClick={async () => { const x = await templateAction(brandId, "fav", s.id); if ("data" in x && x.data) setTpl(x.data); }} data-testid="kf-style-fav">{s.fav ? "★" : "☆"}</button>
                      <b data-notr style={{ flex: 1 }}>{s.name}</b><span className="muted small"><span>{s.used}</span> marta</span>
                      <button className={`st-btn sm ${s.next ? "pri" : ""}`} onClick={async () => { const x = await templateAction(brandId, "next", s.id); if ("data" in x && x.data) setTpl(x.data); }} data-testid="kf-style-next">{s.next ? "Keyingi reelda" : "Keyingisiga"}</button>
                    </div>))}
                <p className="muted small" style={{ margin: "8px 0 0" }}>★ sevimli uslublar har reelda ilhom sifatida beriladi; «Keyingisiga» — faqat bitta keyingi reel uchun.</p>
              </div>
              <div className="st-panel"><h3><Ico n="text" s="s" />Caption uslubi (standart)</h3>
                <div className="st-row" style={{ marginTop: 0 }}>{tpl?.captions.map((c) => <button key={c.id} className={`st-btn sm ${c.on ? "pri" : ""}`} onClick={async () => { const x = await templateAction(brandId, "caption", c.id); if ("data" in x && x.data) setTpl(x.data); }} data-testid="kf-cap-default">{c.name}</button>)}</div>
                <p className="muted small" style={{ margin: "8px 0 0" }}>Caption tanlamasangiz, video tayyorlanayotganda shu variant avtomatik tanlanadi.</p>
              </div>
            </>}

            {m === "music" && <>
              <h2 style={{ margin: "4px 0 6px" }}>Musiqa kutubxonasi</h2>
              <div className="st-panel">
                <label className="st-btn pri sm" style={{ cursor: "pointer" }}><Ico n="upload" s="xs" />{busy ? "Yuklanmoqda…" : "Trek yuklash"}
                  <input type="file" accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg" hidden data-testid="kf-music-file" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} /></label>
                <p className="muted small" style={{ margin: "8px 0 10px" }}>mp3, wav, m4a — 30 MB gacha. Trekni montaj (video + ovoz) reelida tanlaysiz.</p>
                {!tracks ? <p className="muted">Yuklanmoqda…</p> : !tracks.length ? <p className="muted" style={{ margin: 0 }} data-testid="kf-music-empty">Hali trek yo&apos;q.</p>
                  : tracks.map((t) => (
                    <div key={t.id} className="kf-trk" data-testid="kf-track">
                      <button className="st-btn sm" aria-label="Sevimli" onClick={async () => { await trackAction(t.id, { fav: !t.fav }); setTracks(await tracksLoad(brandId)); }} data-testid="kf-track-fav">{t.fav ? "★" : "☆"}</button>
                      <b data-notr style={{ flex: 1, minWidth: 120 }}>{t.name}</b>
                      {t.durS ? <span className="muted small">{Math.floor(t.durS / 60)}:{String(Math.round(t.durS % 60)).padStart(2, "0")}</span> : null}
                      <audio controls preload="none" src={`/media/${t.path}`} data-testid="kf-track-audio" />
                      <select className="input" style={{ width: "auto" }} value={t.mood} onChange={async (e) => { await trackAction(t.id, { mood: e.target.value }); setTracks(await tracksLoad(brandId)); }} aria-label="Kayfiyat">
                        <option value="">Kayfiyat</option>{MOODS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                      <button className="st-btn sm" aria-label="O'chirish" onClick={async () => { if (!window.confirm("Trek o'chirilsinmi?")) return; await trackAction(t.id, { del: true }); setTracks(await tracksLoad(brandId)); }} data-testid="kf-track-del"><Ico n="x" s="xs" /></button>
                    </div>))}
              </div>
            </>}

            {m === "grid" && <>
              <h2 style={{ margin: "4px 0 6px" }}>Instagram to&apos;ri</h2>
              <p className="muted" style={{ margin: 0 }}>Rejadagi va joylangan postlar muqovasi — profil qanday ko&apos;rinishini oldindan ko&apos;ring. Ikki rejadagi postni ketma-ket bossangiz, kunlari almashadi.</p>
              {!grid ? <p className="muted">Yuklanmoqda…</p> : !grid.length ? <div className="st-empty" style={{ marginTop: 12 }}>Rejada yoki joylangan post yo&apos;q.</div> : (
                <div className="kf-ig" data-testid="kf-grid">{grid.map((g) => (
                  <button key={g.id} className={sel === g.id ? "sel" : ""} disabled={busy} style={g.cover ? { backgroundImage: `url('/media/${g.cover}')` } : undefined} onClick={() => pickGrid(g.id, g.posted)} data-testid="kf-grid-cell" data-id={g.id}>
                    {!g.cover && <span data-notr>{g.title.slice(0, 36)}</span>}<small>{g.posted ? "Joylandi" : g.date?.slice(5) ?? ""}</small></button>))}</div>)}
            </>}

            {m === "auto" && <>
              <h2 style={{ margin: "4px 0 6px" }}>Avtomatika</h2>
              {!auto ? <p className="muted">Yuklanmoqda…</p> : <div className="st-panel">
                {!auto.scheduler && <p className="notice small" style={{ marginTop: 0 }}>Ichki jadval o&apos;chiq — kechki va haftalik ishlar ishlamaydi.</p>}
                {([
                  ["gateOn", "Sifat darvozasi", "Ssenariy tasdiqlanganda: 3 soniya testi va fakt tekshiruvi (1 ta Claude chaqiruvi), keyin video."],
                  ["nightOn", "Kechki avtopilot", "00:00–06:00 da ★ va hook tanlangan g'oyalardan 3 tagacha ssenariy tayyorlaydi (Claude sarflaydi). Ssenariylar tasdig'ingizni kutadi."],
                  ["bestOn", "Haftaning eng zo'r reeli", "Yakshanba kechqurun eng yaxshi reel nega ishlaganini tahlil qiladi (1 ta qisqa Claude chaqiruvi)."],
                  ["autoRetry", "Xatoda avtomatik qayta urinish", "Vaqtinchalik xatoda 1 marta o'zi qayta uradi (Claude sarflaydi)."],
                ] as const).map(([k, t, d]) => (
                  <label key={k} className="kf-sw" data-testid={`kf-auto-${k}`}>
                    <input type="checkbox" checked={auto[k]} onChange={async (e) => { const on = e.target.checked; setAuto({ ...auto, [k]: on }); const res = await autoSet(brandId, k, on); say(res.error ?? res.msg); }} />
                    <span><b>{t}</b><small>{d}</small></span>
                  </label>))}
              </div>}
              <div className="st-panel"><h3><Ico n="clock" s="s" />Joylash vaqti</h3>
                {times ? <><p style={{ margin: 0 }}>Reel: <b data-testid="kf-time">{times.reel}</b></p><p className="muted small" style={{ margin: "4px 0 0" }} data-notr>{times.reason}</p></> : <p className="muted" style={{ margin: 0 }}>Hali hisoblanmagan.</p>}
                <button className="st-btn sm" style={{ marginTop: 10 }} disabled={busy} onClick={async () => { setBusy(true); const res = await retimeAction(brandId); setBusy(false); say(res.error ?? res.msg); r.refresh(); }} data-testid="kf-retime">Qayta hisoblash</button>
              </div>
            </>}
          </div>
        </div>
      )}
    </>
  );
}
