"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { revertVersion } from "@/app/actions";
import {
  captionPick, captionsGen, coverLoad, coverPick, flowAction, gridLoad, itemMusic, noteAction, noteAdd, notesSend, qualityCheck, retentionSave, retryAction, trashAction,
} from "@/app/kontent-actions";
import type { FlowView } from "@/lib/kontent/flow";
import { Ico } from "../icons";
import "./kontent.css";

type Res = { ok?: boolean; error?: string; msg?: string };
type Grid = Awaited<ReturnType<typeof gridLoad>>;
const live = (r: { status: string } | null) => !!r && ["queued", "running"].includes(r.status);
const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const VERDICT: Record<string, string> = { ishladi: "Ishladi", "o'rtacha": "O'rtacha", sust: "Sust" };
const ZONE: Record<string, string> = { hook: "Hook (0–3 s)", boshi: "Boshi", "o'rtasi": "O'rtasi", oxiri: "Oxiri" };

/** v2.7-port P2: bitta kontentning oqim panellari (Kontent varag'i va to'liq sahifada) */
export default function FlowPanels({ itemId, onToast }: { itemId: number; onToast?: (m: string) => void }) {
  const r = useRouter();
  const [f, setF] = useState<FlowView | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [cover, setCover] = useState<{ frames: string[]; pick: number | null } | null>(null);
  const [grid, setGrid] = useState<Grid | null>(null);
  const [cmp, setCmp] = useState<number[]>([]);
  const [aw, setAw] = useState(""); const [ds, setDs] = useState("");
  const load = useCallback(async () => { const v = await flowAction(itemId); setF(v); return v; }, [itemId]);
  useEffect(() => { let on = true; flowAction(itemId).then((v) => { if (on) { setF(v); setAw(v?.avgWatch != null ? String(v.avgWatch) : ""); setDs(v?.dropS != null ? String(v.dropS) : ""); } }); return () => { on = false; }; }, [itemId]);
  const waiting = !!f && (live(f.capRun) || !!f.gate?.running || f.chainState === "running");
  useEffect(() => { if (!waiting) return; const t = setInterval(() => { void load().then((v) => { if (v && !(live(v.capRun) || v.gate?.running || v.chainState === "running")) r.refresh(); }); }, 2500); return () => clearInterval(t); }, [waiting, load, r]);
  const say = (m: string) => { setMsg(m); onToast?.(m); setTimeout(() => setMsg(null), 2600); };
  const act = async (fn: () => Promise<Res | void>, refresh = true) => {
    setBusy(true);
    const res = (await fn()) || { ok: true };
    setBusy(false);
    if (res.error || res.msg) say(res.error ?? res.msg!);
    await load();
    if (refresh && !res.error) r.refresh();
    return res;
  };
  if (!f) return <div className="st-panel muted" data-testid="kf-loading">Yuklanmoqda…</div>;
  const reels = f.format === "reels";
  const vid = () => document.querySelector<HTMLVideoElement>("[data-kf-video]");
  const openNotes = f.notes.filter((n) => n.status === "open");
  const showCover = async () => { setBusy(true); const c = await coverLoad(f.id); setBusy(false); if (c.error || !c.cover) return say(c.error ?? "Muqova variantlari tayyor emas"); setCover(c.cover); };
  const a = cmp.length === 2 ? f.scripts.find((s) => s.id === cmp[0]) : null, b = cmp.length === 2 ? f.scripts.find((s) => s.id === cmp[1]) : null;
  return (
    <div data-testid="kf-flow">
      {msg && <div className="notice small" data-testid="kf-msg" style={{ marginTop: 10 }}>{msg}</div>}

      {f.guard && f.chainState === "failed" && (
        <div className="st-panel" data-testid="kf-guard"><h3><Ico n="x" s="s" />Xato bo&apos;ldi</h3>
          <p style={{ margin: "0 0 4px", fontWeight: 650 }} data-testid="kf-guard-cause">{f.guard.cause}</p>
          <p className="muted" style={{ margin: 0 }}>{f.guard.fix}</p>
          {f.guard.retried && <p className="muted small" style={{ margin: "6px 0 0" }}>Bir marta avtomatik qayta urinildi.</p>}
          <details style={{ marginTop: 8 }}><summary className="muted small">Texnik tafsilot</summary><code className="small" data-notr style={{ whiteSpace: "pre-wrap" }}>{f.guard.error}</code></details>
          <button className="st-btn pri" style={{ marginTop: 10 }} disabled={busy} onClick={() => act(() => retryAction(f.id))} data-testid="kf-retry">Qayta urinish</button>
        </div>
      )}

      {f.series && (
        <div className="st-panel" data-testid="kf-series"><h3><Ico n="layers" s="s" />Seriya davomi</h3>
          <p style={{ margin: 0 }}><b data-notr>{f.series.name}</b> · <span>{f.series.part}</span>-qism</p>
          <p className="muted small" style={{ margin: "4px 0 0" }}>Oldingi qismlar ssenariy va caption yozuvchiga beriladi — takrorlanmaydi, davom ettiradi.</p>
        </div>
      )}

      {reels && f.hasScript && !f.montage && f.gateOn && (f.gate || f.chainState === "awaiting_script") && (
        <div className="st-panel" data-testid="kf-gate"><h3><Ico n="check" s="s" />Sifat darvozasi (3 soniya testi + fakt)</h3>
          {f.gate?.running ? <p className="muted" style={{ margin: 0 }} data-testid="kf-gate-run">Tekshirilmoqda… tugagach video yig&apos;iladi.</p>
            : !f.gate ? <p className="muted" style={{ margin: 0 }}>Ssenariyni tasdiqlaganingizda avval 3 soniya testi va fakt tekshiruvi o&apos;tadi, keyin video yig&apos;iladi.</p>
              : <>
                <div className="st-row" style={{ marginTop: 0 }}><span className={`st-tag ${f.gate.score >= 70 ? "k-ok" : "k-wait"}`} data-testid="kf-gate-score">3 s: {f.gate.score}/100</span>
                  {f.gate.new_score ? <span className="st-tag k-ok">Yangi ochilish: {f.gate.new_score}/100</span> : null}
                  {f.gate.err && <span className="st-tag k-err">Tekshiruv bo&apos;lmadi — ishlab chiqarish davom etdi</span>}</div>
                {f.gate.why && <p className="muted small" style={{ margin: "6px 0 0" }} data-notr>{f.gate.why}</p>}
                {f.gate.applied?.length > 0 && <p style={{ margin: "8px 0 0" }} data-testid="kf-gate-applied">Ssenariy yaxshilandi: <b data-notr>{f.gate.applied.join(", ")}</b> — tekshirib, qayta tasdiqlang.</p>}
                {f.gate.claims?.filter((c) => c.verdict !== "ok").map((c, i) => <p key={i} className="small" style={{ margin: "6px 0 0" }} data-notr>{c.verdict === "xato" ? "✗" : "?"} «{c.text}» → «{c.fix}» {c.source && <a href={c.source} target="_blank" rel="noreferrer">manba</a>}</p>)}
              </>}
        </div>
      )}

      {reels && f.hasScript && !f.montage && f.status !== "published" && (!f.hasVideo || f.captions.length > 0) && (
        <div className="st-panel" data-testid="kf-captions"><h3><Ico n="text" s="s" />Caption — 3 variant (videodan oldin tanlanadi)</h3>
          {live(f.capRun) ? <p className="muted" style={{ margin: 0 }} data-testid="kf-cap-run">Claude 3 xil variant yozmoqda…</p>
            : !f.captions.length ? <p className="muted" style={{ margin: 0 }}>Hali variant yo&apos;q.</p> : null}
          {f.captions.map((c) => (
            <div key={c.id} className={`kf-cap ${f.pick?.id === c.id ? "on" : ""}`} data-testid="kf-cap">
              <div className="st-row" style={{ marginTop: 0, justifyContent: "space-between" }}><b>{c.label}</b>
                {f.pick?.id === c.id ? <span className="st-tag k-ok" data-testid="kf-cap-picked">Tanlangan{f.pick.auto ? " (avto)" : ""}</span>
                  : <button className="st-btn sm" disabled={busy} onClick={() => act(() => captionPick(f.id, c.id))} data-testid="kf-cap-pick">Tanlash</button>}</div>
              <p data-notr>{c.text}</p>
              <div className="h" data-notr>{c.hashtags.join(" ")}</div>
              {c.first_comment && <div className="muted small" style={{ marginTop: 4 }}>1-izoh: <span data-notr>{c.first_comment}</span></div>}
            </div>
          ))}
          {!live(f.capRun) && <button className="st-btn sm" style={{ marginTop: 10 }} disabled={busy} onClick={() => act(() => captionsGen(f.id), false)} data-testid="kf-cap-gen">{f.captions.length ? "Qayta yozish" : "3 xil variant yozish"}</button>}
        </div>
      )}

      {f.hasVideo && (
        <div className="st-panel" data-testid="kf-cover"><h3><Ico n="image" s="s" />Muqova</h3>
          <div className="st-row" style={{ marginTop: 0 }}>
          {!cover && <button className="st-btn sm" disabled={busy} onClick={showCover} data-testid="kf-cover-load">3 variantni ko&apos;rish</button>}
          <button className="st-btn sm" disabled={busy} data-testid="kf-ig-btn" onClick={async () => setGrid(grid ? null : await gridLoad(f.brandId))}>{grid ? "To'rni yopish" : "Instagram to'rida ko'rish"}</button>
          </div>
          {cover && (
            <div className="kf-covers">{cover.frames.map((fr, i) => <button key={fr} className={cover.pick === i ? "on" : ""} style={{ backgroundImage: `url('/media/${fr}')` }} aria-label={`${i + 1}-variant`} data-testid="kf-cover-opt"
              onClick={async () => { const res = await act(() => coverPick(f.id, i)); if (!res.error) setCover({ ...cover, pick: i }); }} />)}</div>)}
          {grid && <div className="kf-ig" data-testid="kf-ig">{grid.slice(0, 12).map((g) => <div key={g.id} className={g.id === f.id ? "me" : ""} style={g.cover ? { backgroundImage: `url('/media/${g.cover}')` } : undefined}>{!g.cover && <span data-notr>{g.title.slice(0, 30)}</span>}<small>{g.posted ? "Joylandi" : g.date?.slice(5)}</small></div>)}
            {!grid.some((g) => g.id === f.id) && <p className="muted small" style={{ gridColumn: "1/-1", margin: 6 }}>Bu kontent hali rejada emas — sana qo&apos;ysangiz to&apos;rda ko&apos;rinadi.</p>}</div>}
        </div>
      )}

      {f.hasVideo && (
        <div className="st-panel" data-testid="kf-quality"><h3><Ico n="star" s="s" />Sifat balli</h3>
          {!f.quality ? <p className="muted" style={{ margin: 0 }}>Hali tekshirilmagan.</p> : (
            <div className="kf-q">
              <div className="kf-ring" style={{ ["--p" as string]: f.quality.total }}><b data-testid="kf-q-total">{f.quality.total}</b></div>
              <div className="kf-bars">{Object.entries(f.quality.parts).map(([k, p]) => <div key={k}><span>{p.name}</span><i>{p.score != null && <s style={{ width: `${(p.score / p.max) * 100}%` }} />}</i><span className="muted">{p.score == null ? "—" : `${p.score}/${p.max}`}</span></div>)}</div>
              <div style={{ width: "100%" }}><span className={`st-tag ${f.quality.verdict === "tuzatish kerak" ? "k-err" : "k-ok"}`}>{f.quality.verdict === "tayyor" ? "Tayyor" : f.quality.verdict === "yaxshi" ? "Yaxshi" : "Tuzatish kerak"}</span>
                {f.quality.tips.map((t, i) => <p key={i} className="small" style={{ margin: "6px 0 0" }} data-notr>• {t}</p>)}</div>
            </div>)}
          {f.vqa && !f.vqa.ok && <p className="small" style={{ color: "var(--red)", margin: "8px 0 0" }} data-testid="kf-vqa">Video tekshiruvi: <span data-notr>{f.vqa.probs.join("; ")}</span></p>}
          <button className="st-btn sm" style={{ marginTop: 10 }} disabled={busy} onClick={() => act(() => qualityCheck(f.id))} data-testid="kf-q-check">{f.quality ? "Qayta tekshirish" : "Tekshirish"}</button>
        </div>
      )}

      {f.hasVideo && f.status !== "published" && (
        <div className="st-panel" data-testid="kf-notes"><h3><Ico n="edit" s="s" />Kadr ustida izoh</h3>
          <p className="muted small" style={{ margin: "0 0 8px" }}>Videoni kerakli joyda to&apos;xtating, izoh yozing — keyingi tahrirga shu soniya bilan boradi.</p>
          <div className="st-row" style={{ marginTop: 0 }}>
            <input className="input" style={{ flex: 1, minWidth: 180 }} placeholder="Masalan: bu yerda matn kichik" value={note} onChange={(e) => setNote(e.target.value)} data-testid="kf-note-text" />
            <button className="st-btn sm pri" disabled={busy || !note.trim()} data-testid="kf-note-add" onClick={async () => { const t = vid()?.currentTime ?? 0; const res = await act(() => noteAdd(f.id, t, note), false); if (!res.error) setNote(""); }}>Izoh qo&apos;shish</button>
          </div>
          <div style={{ marginTop: 8 }}>{f.notes.map((n) => (
            <div key={n.id} className={`kf-note ${n.status === "done" ? "done" : ""}`} data-testid="kf-note">
              <button className="t" onClick={() => { const v = vid(); if (v) { v.currentTime = n.t; void v.play().catch(() => {}); } }}>{n.at}</button>
              <p data-notr>{n.text}</p>
              {n.status === "done" ? <span className="st-tag k-ok">{n.auto ? "Yangi videoda hal" : "Hal qilindi"}</span>
                : <button className="st-btn sm" onClick={() => act(() => noteAction(n.id, "done"), false)} data-testid="kf-note-done">Hal qilindi</button>}
              <button className="st-btn sm" aria-label="O'chirish" onClick={() => act(() => noteAction(n.id, "del"), false)}><Ico n="x" s="xs" /></button>
            </div>))}</div>
          {openNotes.length > 0 && <button className="st-btn pri" style={{ marginTop: 10, width: "100%" }} disabled={busy || f.chainState === "running"} onClick={() => act(() => notesSend(f.id))} data-testid="kf-notes-send">
            Izohlarni tahrirga yuborish (<span>{openNotes.length}</span>)</button>}
        </div>
      )}

      {f.montage && f.tracks && (
        <div className="st-panel" data-testid="kf-music"><h3><Ico n="mic" s="s" />Musiqa</h3>
          {!f.tracks.length ? <p className="muted" style={{ margin: 0 }}>Kutubxonada trek yo&apos;q — «Musiqa» tugmasidan yuklang.</p> : (
            <select className="input" value={f.tracks.find((t) => t.path === f.music)?.id ?? ""} onChange={(e) => act(() => itemMusic(f.id, e.target.value ? Number(e.target.value) : null), false)} data-testid="kf-music-pick">
              <option value="">— musiqasiz —</option>
              {f.tracks.map((t) => <option key={t.id} value={t.id}>{t.fav ? "★ " : ""}{t.name}</option>)}
            </select>)}
          <p className="muted small" style={{ margin: "6px 0 0" }}>Musiqa montaj renderida ovoz ostiga qo&apos;shiladi.</p>
        </div>
      )}

      {f.status === "published" && (
        <div className="st-panel" data-testid="kf-result"><h3><Ico n="chart" s="s" />Natija</h3>
          {f.card ? (<>
            <div className="st-row" style={{ marginTop: 0 }}><span className={`st-tag ${f.card.verdict === "ishladi" ? "k-ok" : f.card.verdict === "sust" ? "k-err" : "k-wait"}`} data-testid="kf-card-verdict">{VERDICT[f.card.verdict]}</span>
              <span className="muted small"><span>{f.card.views}</span> ko&apos;rish{f.card.ratio != null && <> · <span>{f.card.ratio.toFixed(1)}</span>× o&apos;rtacha</>}</span></div>
            {f.card.good.map((g, i) => <p key={"g" + i} className="small" style={{ margin: "6px 0 0" }} data-notr>+ {g}</p>)}
            {f.card.bad.map((g, i) => <p key={"b" + i} className="small" style={{ margin: "6px 0 0" }} data-notr>− {g}</p>)}
            <p style={{ margin: "8px 0 0", fontWeight: 600 }} data-notr>{f.card.next}</p>
          </>) : <p className="muted" style={{ margin: 0 }} data-testid="kf-card-wait">Natija kartasi joylangandan 48 soat o&apos;tib, natijalar kiritilgach chiqadi.</p>}
          <h3 style={{ marginTop: 16 }}><Ico n="clock" s="s" />Retention xaritasi</h3>
          <div className="st-row" style={{ marginTop: 0 }}>
            <label className="small">O&apos;rtacha ko&apos;rish (s) <input className="input" inputMode="decimal" style={{ width: 90 }} value={aw} onChange={(e) => setAw(e.target.value)} data-testid="kf-ret-avg" /></label>
            <label className="small">Ketish nuqtasi (s) <input className="input" inputMode="decimal" style={{ width: 90 }} value={ds} onChange={(e) => setDs(e.target.value)} data-testid="kf-ret-drop" /></label>
            <button className="st-btn sm" disabled={busy} onClick={() => act(() => retentionSave(f.id, aw, ds))} data-testid="kf-ret-save">Saqlash</button>
          </div>
          {f.retention ? (<div data-testid="kf-ret">
            <div className="kf-ret"><s style={{ width: `${f.retention.pct}%` }} /><i style={{ left: `${Math.min(100, (f.retention.dropAt / f.retention.duration) * 100)}%` }} /></div>
            <p style={{ margin: 0 }}><b><span>{f.retention.pct}</span>%</b> <span className="muted">ko&apos;rildi · ketish:</span> <b>{ZONE[f.retention.zone]}</b> <span className="muted">({mmss(f.retention.dropAt)})</span></p>
            {f.retention.drop && <p className="small" style={{ margin: "6px 0 0" }}>Shu gapda: «<span data-notr>{f.retention.drop.text}</span>»</p>}
            <p className="small" style={{ margin: "6px 0 0" }} data-testid="kf-ret-tip">{f.retention.tip}</p>
            <p className="muted small" style={{ margin: "6px 0 0" }}>Bu saboq keyingi ssenariy yozuvchiga beriladi.</p>
          </div>) : <p className="muted small" style={{ margin: "6px 0 0" }}>Instagram statistikasidan o&apos;rtacha ko&apos;rish soniyasini kiriting.</p>}
        </div>
      )}

      {f.scripts.length > 0 && (
        <div className="st-panel" data-testid="kf-versions"><h3><Ico n="undo" s="s" />Ssenariy versiyalari</h3>
          {f.scripts.slice().reverse().map((s) => (
            <div key={s.id} className="kf-ver" data-testid="kf-ver">
              <input type="checkbox" aria-label="Solishtirish" checked={cmp.includes(s.id)} onChange={(e) => setCmp(e.target.checked ? [...cmp.filter((x) => x !== s.id), s.id].slice(-2) : cmp.filter((x) => x !== s.id))} data-testid="kf-ver-cmp" />
              <b>v<span>{s.n}</span></b>{s.by === "kf-gate" ? <span className="muted small">sifat darvozasi</span> : <span className="muted small" data-notr>{s.by}</span>}<span className="muted small"><span>{s.words}</span> so&apos;z</span>
              {s.current ? <span className="st-tag k-ok">Joriy</span> : <button className="st-btn sm" disabled={busy || f.chainState === "running"} onClick={() => act(async () => { await revertVersion(s.id); return { ok: true, msg: "Tiklandi." }; })} data-testid="kf-ver-restore">Tiklash</button>}
            </div>))}
          {f.scripts.length > 1 && cmp.length < 2 && <p className="muted small" style={{ margin: "6px 0 0" }}>Solishtirish uchun ikkita versiyani belgilang.</p>}
          {a && b && <div className="kf-cmp" data-testid="kf-cmp">{[a, b].map((x, j) => { const o = j ? a : b; return (
            <div key={x.id}><b>v<span>{x.n}</span></b>{x.lines.map((l, i) => <p key={i} className={l !== (o.lines[i] ?? "") ? "ch" : ""} data-notr>{l || "—"}</p>)}</div>); })}</div>}
        </div>
      )}

      {!f.trashed && f.status !== "published" && <button className="st-btn sm" style={{ marginTop: 12 }} disabled={busy} onClick={() => act(() => trashAction(f.id))} data-testid="kf-trash"><Ico n="x" s="xs" />Savatga</button>}
    </div>
  );
}
