"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { pickHook, toggleStar, regenHooks } from "@/app/zavod-bank-actions";
import { produceIdeaAction } from "@/app/zavod-ishlab-actions";
import { addOwnIdea, editIdeaText, editScript, rejectWithReason, saveOwnHook, scriptMany, setLength, undoReject, writeScript } from "@/app/goyalar-actions";
import { ITABS, ITAB_EMPTY, LEN_UZ, REASONS, SEASONS, itabOf, type ITab, type IdeaScript, type Len, type SeriesPart } from "@/lib/goyalar";
import { Ico } from "../icons";
import { SourcesSheet, Toast, useAct, useLive, type SrcState } from "../p1-ui";

export type IdeaV = {
  id: number; brandId: number; brand: string; topic: string; about: string; why: string; signal: string; format: string; length: string | null; lengthManual: boolean; funnel: string;
  hooks: { key: string; type: string; text: string }[]; hookKey: string | null; hookText: string; star: boolean; status: string; itemId: number | null; seriesId: number | null; series: string | null;
  plan: { t: string; text: string }[]; rubric: string | null; rubricName: string | null; season: string; seasonNow: boolean; power: number; powerWhy: string[]; mine: boolean;
  scripts: IdeaScript[]; sstate: "" | "busy" | "error"; part: SeriesPart | null; rejectReason: string; date: string; datePlanned: boolean;
};
export type SeriesV = { id: number; name: string; brand: string; active: boolean };
const FMT: Record<string, string> = { reels: "Reels", carousel: "Karusel", post: "Post", stories: "Stories" };
const FUN: Record<string, string> = { attention: "E'tibor", trust: "Ishonch", sale: "Sotuv" };
const ST: Record<string, [string, string]> = { bank: ["Bankda", ""], production: ["Ishlab chiqarishda", "k-wait"], done: ["Tayyor", "k-ok"], rejected: ["Rad etilgan", "k-err"] };
const dmy = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;
const short = (t: string, n: number) => { const w = String(t || "").split(/\s+/); return w.length > n ? w.slice(0, n).join(" ") + "…" : t; };
const hookOf = (i: IdeaV) => i.hookText || (i.hookKey ? i.hooks.find((h) => h.key === i.hookKey)?.text : "") || i.hooks[0]?.text || "";

export default function IdeasView({ ideas, series, brands, brandId, tab0, add, openId, src, live }: {
  ideas: IdeaV[]; series: SeriesV[]; brands: { id: number; name: string; slug: string }[]; brandId: number | null; tab0: ITab | "series"; add: boolean; openId: number | null; src: SrcState | null; live: boolean;
}) {
  const [tab, setTab] = useState<ITab | "series">(add ? "new" : tab0);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [open, setOpen] = useState<number | null>(openId);
  const [msel, setMsel] = useState<Set<number> | null>(null);
  const [hidden, setHidden] = useState<Set<number>>(new Set());
  const [undo, setUndo] = useState<{ id: number; topic: string } | null>(null);
  const [srcOpen, setSrcOpen] = useState(false);
  const [mine, setMine] = useState({ topic: "", brand: brandId ?? brands[0]?.id ?? 0 });
  const undoT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mineRef = useRef<HTMLTextAreaElement>(null);
  const { busy, toast, act, say } = useAct();
  useLive(live);
  useEffect(() => { if (add) mineRef.current?.focus(); }, [add]);
  const go = (t: ITab | "series") => {
    setTab(t); setCat("all"); setMsel(null);
    const u = new URL(window.location.href); u.searchParams.set("f", t); u.searchParams.delete("add"); window.history.replaceState(null, "", u);
  };
  const vis = ideas.filter((i) => !hidden.has(i.id));
  const tabOf = (i: IdeaV) => itabOf({ status: i.status, star: i.star, scripts: i.scripts.length });
  const cnt = (k: ITab) => vis.filter((i) => tabOf(i) === k).length;
  const tabList = tab === "series" ? [] : vis.filter((i) => tabOf(i) === tab);
  const cats = [...new Map(tabList.filter((i) => i.rubric).map((i) => [i.rubric!, i.rubricName ?? i.rubric!])).entries()];
  const ql = q.trim().toLowerCase();
  const list = tabList.filter((i) => (cat === "all" || i.rubric === cat) && (!ql || `${i.topic} ${i.about} ${i.why}`.toLowerCase().includes(ql)))
    .sort((a, b) => tab === "sel" ? Number(b.status === "production") - Number(a.status === "production") || b.power - a.power
      : Number(b.mine) - Number(a.mine) || Number(b.seasonNow) - Number(a.seasonNow) || b.power - a.power || b.id - a.id);
  const cur = ideas.find((i) => i.id === open) ?? null;

  const del = async (i: IdeaV) => {
    setHidden((h) => new Set(h).add(i.id));
    const r = await rejectWithReason(i.id);
    if (r.error) { setHidden((h) => { const n = new Set(h); n.delete(i.id); return n; }); say(r.error); return; }
    if (undoT.current) clearTimeout(undoT.current);
    setUndo({ id: i.id, topic: i.topic });
    undoT.current = setTimeout(() => setUndo(null), 5000);
  };
  const doUndo = async () => {
    if (!undo) return;
    const id = undo.id; setUndo(null); if (undoT.current) clearTimeout(undoT.current);
    await act(() => undoReject(id));
    setHidden((h) => { const n = new Set(h); n.delete(id); return n; });
  };
  const canSel = tab === "new" || tab === "scr" || tab === "sel";
  const showSrc = brandId && src && tab === "new";

  return (
    <>
      <Toast text={toast} />
      {undo && <div className="st-toast p1-undo" data-testid="p1-undo-toast" role="status"><span>O&apos;chirildi</span><button onClick={doUndo} data-testid="p1-undo">Qaytarish</button></div>}
      <div className="p1-chips" role="tablist" aria-label="G'oyalar bo'limlari">
        {ITABS.map(([k, t]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => go(k)} data-testid="p1-tab" data-k={k}>{t}<em>{cnt(k)}</em></button>)}
        <button role="tab" aria-selected={tab === "series"} className={tab === "series" ? "on" : ""} onClick={() => go("series")} data-testid="p1-tab" data-k="series">Seriyalar<em>{series.length}</em></button>
      </div>
      {tab !== "series" && <>
        <div className="p1-sr">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Qidirish: mavzu yoki so'z" aria-label="G'oyalarni qidirish" data-testid="p1-search" />
          {canSel && <button className={`st-btn sm ${msel ? "dark" : ""}`} onClick={() => setMsel(msel ? null : new Set())} data-testid="p1-msel">{msel ? "Bekor" : "Belgilash"}</button>}
        </div>
        {cats.length > 1 && <div className="p1-chips sm" aria-label="Rubrikalar">
          <button className={cat === "all" ? "on" : ""} onClick={() => setCat("all")}>Hammasi</button>
          {cats.map(([k, n]) => <button key={k} className={cat === k ? "on" : ""} onClick={() => setCat(k)} data-testid="p1-cat">{n}<em>{tabList.filter((i) => i.rubric === k).length}</em></button>)}
        </div>}
        {msel && <p className="p1-hint" style={{ margin: "0 0 8px" }}>G&apos;oyalarni bosib belgilang (15 tagacha) — hammasiga navbat bilan hook va ssenariy yoziladi.</p>}
        {showSrc && (
          <div className="p1-src st-glass st-panel" style={{ marginTop: 0 }}>
            <span className="ic"><Ico n="idea" /></span>
            <div><b>G&apos;oya manbasi</b><span>{src.running ? "Hozir reja tuzilmoqda…" : "Meniki · Raqobatchi · Birlashtirish → 10 mavzu"}</span></div>
            <button className="st-btn dark sm" onClick={() => setSrcOpen(true)} data-testid="p1-src-open" disabled={src.running}>{src.running ? <span className="p1-spin"><Ico n="undo" s="xs" /></span> : <Ico n="spark" s="xs" />}Tuzish</button>
          </div>
        )}
        {tab === "new" && (
          <div className="p1-mine st-panel" style={{ marginTop: 0 }} data-testid="st-add-form">
            <h3><Ico n="plus" s="s" />Mening g&apos;oyam</h3>
            {!brandId && <select className="input" value={mine.brand} onChange={(e) => setMine({ ...mine, brand: Number(e.target.value) })} style={{ marginBottom: 8 }} aria-label="Brend">{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>}
            <textarea ref={mineRef} value={mine.topic} onChange={(e) => setMine({ ...mine, topic: e.target.value })} aria-label="Mening g'oyam" data-testid="st-add-topic"
              placeholder="Mavzu yoki g'oya: masalan, «4 farzand bilan ertalabki tartib»" />
            <div className="st-row"><button className="st-btn pri" style={{ flex: 1 }} disabled={busy || mine.topic.trim().length < 3} data-testid="st-add-save"
              onClick={() => act(() => addOwnIdea(mine.brand, mine.topic.trim())).then((r) => { if (!r.error) setMine({ ...mine, topic: "" }); })}><Ico n="plus" s="s" />Qo&apos;shish</button></div>
          </div>
        )}
        {list.length === 0 ? <div className="st-empty" data-testid="p1-empty">{ql || cat !== "all" ? "Hech narsa topilmadi" : ITAB_EMPTY[tab]}</div> : (
          <div className="st-list">
            {list.map((i) => (
              <Swipe key={i.id} disabled={!!msel || i.status !== "bank"} onDelete={() => del(i)}>
                <Card i={i} brandId={brandId} msel={msel} onOpen={() => {
                  if (msel) { const n = new Set(msel); if (n.has(i.id)) n.delete(i.id); else if (n.size < 15) n.add(i.id); setMsel(n); } else setOpen(i.id);
                }} onStar={() => act(() => toggleStar(i.id))} />
              </Swipe>
            ))}
          </div>
        )}
        {msel && <><div className="p1-mbar"><button className="st-btn dark" disabled={!msel.size || busy} data-testid="p1-mrun"
          onClick={() => act(() => scriptMany([...msel])).then((r) => { if (!r.error) setMsel(null); })}><Ico n="spark" s="s" />{msel.size ? `${msel.size} ta g'oyaga ssenariy yozish` : "G'oyalarni belgilang"}</button></div><div style={{ height: 80 }} /></>}
      </>}
      {tab === "series" && <SeriesTab series={series} ideas={vis} onOpen={setOpen} />}
      {cur && <IdeaSheet key={cur.id} i={cur} onClose={() => setOpen(null)} onDeleted={() => setOpen(null)} />}
      {srcOpen && brandId && src && <SourcesSheet brandId={brandId} st={src} onClose={() => setSrcOpen(false)} />}
    </>
  );
}

function Card({ i, brandId, msel, onOpen, onStar }: { i: IdeaV; brandId: number | null; msel: Set<number> | null; onOpen: () => void; onStar: () => void }) {
  const h = hookOf(i);
  const on = msel?.has(i.id);
  return (
    <div className={`st-idea p1-card ${msel ? "ms" : ""} ${on ? "sel" : ""}`} data-testid="st-idea" data-id={i.id}>
      {msel && <span className="p1-cb" aria-hidden>{on && <Ico n="check" s="xs" />}</span>}
      {i.status !== "rejected" && !msel && <button className={`p1-pin ${i.star ? "on" : ""}`} onClick={onStar} aria-label={i.star ? "Tanlovdan olish" : "Tanlash ★"} aria-pressed={i.star} data-testid="p1-star"><Ico n="star" s="s" /></button>}
      <button className="main" onClick={onOpen} aria-pressed={msel ? !!on : undefined}>
        <h3>{i.mine && <span className="st-tag p1-mine-t" style={{ marginRight: 6 }}>Sizniki</span>}{i.topic}</h3>
        {h && <div className="hk">«{short(h, 8)}»</div>}
        <div className="st-row" style={{ marginTop: 6 }}>
          {i.status !== "done" && i.status !== "rejected" && <span className={`st-tag p1-pw p${i.power}`} title="Kutilayotgan kuch" data-testid="p1-power">⚡{i.power}</span>}
          {i.part && <span className="st-tag p1-part" data-testid="p1-part">{i.part.part}/{i.part.total}</span>}
          {i.season && <span className="st-tag p1-ssn">{SEASONS[i.season] ?? i.season}{i.seasonNow ? " · hozir" : ""}</span>}
          {i.status !== "bank" && ST[i.status] && <span className={`st-tag ${ST[i.status][1]}`}>{ST[i.status][0]}</span>}
          {i.status === "bank" && (i.hookKey ? <span className="st-tag k-ok"><Ico n="check" s="xs" />Hook {i.hookKey}</span> : i.hooks.length ? <span className="st-tag k-wait">Hook tanlang</span> : null)}
          {i.sstate === "busy" ? <span className="st-tag k-wait">Yozilmoqda…</span> : i.scripts.length > 0 && <span className="st-tag"><Ico n="text" s="xs" />Ssenariy</span>}
          <span className="st-tag">{FMT[i.format] ?? i.format}{i.format === "reels" && i.length && LEN_UZ[i.length as Len] ? ` · ${LEN_UZ[i.length as Len][0]}` : ""}</span>
          {i.rubricName && <span className="st-tag">{i.rubricName}</span>}
          {i.series && <span className="st-tag">{i.series}</span>}
          {!brandId && <span className="st-tag">{i.brand}</span>}
        </div>
        {i.status === "rejected" && i.rejectReason && <div className="why" style={{ marginTop: 6 }}>Sabab: {i.rejectReason}</div>}
      </button>
    </div>
  );
}

/** iOS uslubida chapga surib o'chirish (sichqoncha va barmoq): 90 px dan oshsa — o'chiriladi */
function Swipe({ children, disabled, onDelete }: { children: React.ReactNode; disabled: boolean; onDelete: () => void }) {
  const [dx, setDx] = useState(0);
  const [drag, setDrag] = useState(false);
  const s = useRef<{ x: number; y: number; id: number; lock: "" | "h" | "v"; moved: boolean } | null>(null);
  const block = useRef(false);
  if (disabled) return <>{children}</>;
  return (
    <div className={`p1-swr ${drag ? "drag" : ""}`}
      onPointerDown={(e) => { if (e.button !== 0) return; s.current = { x: e.clientX, y: e.clientY, id: e.pointerId, lock: "", moved: false }; }}
      onPointerMove={(e) => {
        const c = s.current; if (!c || c.id !== e.pointerId) return;
        const mx = e.clientX - c.x, my = e.clientY - c.y;
        if (!c.lock) { if (Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(my)) { c.lock = "h"; setDrag(true); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } else if (Math.abs(my) > 10) c.lock = "v"; }
        if (c.lock === "h") { c.moved = true; setDx(Math.max(-160, Math.min(0, mx))); }
      }}
      onPointerUp={() => {
        const c = s.current; s.current = null; setDrag(false);
        if (c?.lock === "h") { block.current = true; setTimeout(() => (block.current = false), 50); if (dx < -90) { setDx(-600); setTimeout(onDelete, 180); } else setDx(0); }
      }}
      onPointerCancel={() => { s.current = null; setDrag(false); setDx(0); }}
      onClickCapture={(e) => { if (block.current) { e.stopPropagation(); e.preventDefault(); } }}
      data-testid="p1-swipe">
      {dx < 0 && <div className="del" aria-hidden><Ico n="x" s="s" />O&apos;chirish</div>}
      <div className="mv" style={{ transform: `translateX(${dx}px)` }}>{children}</div>
    </div>
  );
}

function SeriesTab({ series, ideas, onOpen }: { series: SeriesV[]; ideas: IdeaV[]; onOpen: (id: number) => void }) {
  if (!series.length) return <div className="st-empty" data-testid="p1-empty">Seriya hali yo&apos;q. Seriyalar <Link href="/zavod?tab=seriyalar">Kontent zavodi</Link>da ochiladi.</div>;
  return (
    <div data-testid="p1-series">
      {series.map((s) => {
        const parts = ideas.filter((i) => i.seriesId === s.id && i.status !== "rejected").sort((a, b) => (a.part?.part ?? 0) - (b.part?.part ?? 0));
        return (
          <div key={s.id} className="p1-ser st-panel" style={{ marginTop: 0 }}>
            <h3><Ico n="layers" s="s" />{s.name}<span className="st-tag" style={{ marginLeft: "auto" }}>{parts.length} qism</span>{!s.active && <span className="st-tag">Pauzada</span>}</h3>
            {!parts.length && <p className="p1-hint" style={{ margin: 0 }}>Bu seriyada hali g&apos;oya yo&apos;q.</p>}
            {parts.map((i) => (
              <button key={i.id} className="p1-part-row" onClick={() => onOpen(i.id)} data-testid="p1-series-part">
                <span className="n">{i.part ? `${i.part.part}/${i.part.total}` : "—"}</span><b>{i.topic}</b>
                <span className={`st-tag ${ST[i.status]?.[1] ?? ""}`}>{ST[i.status]?.[0] ?? i.status}</span><small>{dmy(i.date)}</small>
              </button>
            ))}
          </div>
        );
      })}
    </div>
  );
}

function IdeaSheet({ i, onClose, onDeleted }: { i: IdeaV; onClose: () => void; onDeleted: () => void }) {
  const { busy, toast, act } = useAct();
  const [edit, setEdit] = useState(false);
  const [et, setEt] = useState({ topic: i.topic, about: i.about });
  const [scEdit, setScEdit] = useState(false);
  const sc = i.scripts[i.scripts.length - 1] ?? null;
  const [voices, setVoices] = useState<string[]>(sc?.blocks.map((b) => b.voice) ?? []);
  const [note, setNote] = useState("");
  const [own, setOwn] = useState(i.hookText && !i.hooks.some((h) => h.text === i.hookText) ? i.hookText : "");
  const [delAsk, setDelAsk] = useState(false);
  const [rsn, setRsn] = useState<string[]>([]);
  const [why, setWhy] = useState("");
  const bank = i.status === "bank";
  const wbusy = i.sstate === "busy";
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [onClose]);
  const writeBtn = (label: string, testid: string, fresh = false) => (
    <button className={`st-btn ${wbusy ? "" : "dark"}`} style={{ width: "100%", marginTop: 12, padding: 15 }} disabled={busy || wbusy || !bank} data-testid={testid}
      onClick={() => act(() => writeScript(i.id, fresh ? "" : note, fresh)).then((r) => { if (!r.error) setNote(""); })}>
      {wbusy ? <><span className="p1-spin"><Ico n="undo" s="s" /></span>Yozilmoqda… (1–3 daqiqa)</> : <><Ico n="spark" s="s" />{label}</>}</button>
  );
  const LK = i.lengthManual ? i.length ?? "" : "";
  return (
    <div className="st-sheet p1-sheet" data-testid="st-idea-sheet" role="dialog" aria-modal="true" aria-label={i.topic}>
      <Toast text={toast} />
      <div className="in">
        <button className="st-back" onClick={onClose}><Ico n="left" s="s" />G&apos;oyalar</button>
        <div className="st-row" style={{ marginTop: 14 }}>
          {ST[i.status] && <span className={`st-tag ${ST[i.status][1]}`}>{ST[i.status][0]}</span>}
          <span className="st-tag">{i.brand}</span><span className="st-tag">{FMT[i.format] ?? i.format}</span><span className="st-tag">{FUN[i.funnel] ?? i.funnel}</span>
          {i.rubricName && <span className="st-tag">{i.rubricName}</span>}{i.series && <span className="st-tag">{i.series}{i.part ? ` · ${i.part.part}/${i.part.total}` : ""}</span>}
          {i.mine && <span className="st-tag p1-mine-t">Sizning g&apos;oyangiz</span>}
          {i.status !== "rejected" && <button className={`p1-pin ${i.star ? "on" : ""}`} style={{ position: "static", marginLeft: "auto" }} disabled={busy} onClick={() => act(() => toggleStar(i.id))} aria-label={i.star ? "Tanlovdan olish" : "Tanlash ★"} aria-pressed={i.star}><Ico n="star" s="s" /></button>}
        </div>
        {edit ? (
          <div className="st-panel" data-testid="p1-edit">
            <h3><Ico n="edit" s="s" />Tahrirlash</h3>
            <input type="text" className="input" value={et.topic} onChange={(e) => setEt({ ...et, topic: e.target.value })} aria-label="Mavzu" data-testid="p1-edit-topic" />
            <textarea className="p1-ta" style={{ marginTop: 8, minHeight: 110 }} value={et.about} onChange={(e) => setEt({ ...et, about: e.target.value })} aria-label="Video nima haqida" data-testid="p1-edit-about" />
            <div className="st-row"><button className="st-btn" onClick={() => setEdit(false)}>Bekor</button>
              <button className="st-btn pri" disabled={busy} data-testid="p1-edit-save" onClick={() => act(() => editIdeaText(i.id, et.topic, et.about)).then((r) => { if (!r.error) setEdit(false); })}><Ico n="check" s="s" />Saqlash</button></div>
          </div>
        ) : <>
          <h2 style={{ fontSize: 26, margin: "14px 0 6px", letterSpacing: "-.02em" }}>{i.topic}</h2>
          <div className="st-panel"><h3><Ico n="text" s="s" />Video nima haqida
            {bank && <button className="p1-x" style={{ width: 34, height: 34, marginLeft: "auto" }} onClick={() => setEdit(true)} aria-label="Tahrirlash" data-testid="p1-edit-open"><Ico n="edit" s="xs" /></button>}</h3>
            <p style={{ margin: 0, lineHeight: 1.5 }}>{i.about || "Tavsif yo'q — qalamchani bosib yozing."}</p></div>
        </>}
        {(i.why || i.signal || i.power) && !i.mine ? (
          <div className="st-panel" data-testid="p1-why"><h3><Ico n="chart" s="s" />Nega ishlaydi</h3>
            {i.why && <p style={{ margin: 0, lineHeight: 1.5 }}>{i.why}</p>}
            {i.signal && <p className="p1-sig"><b>Tahlil dalili:</b> {i.signal}</p>}
            <p className="p1-sig" style={{ marginBottom: 0 }}><b>Kutilayotgan kuch</b></p>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}><span className="p1-big">{i.power}<small style={{ fontSize: 16, color: "var(--muted)" }}>/5</small></span>
              <div className="p1-pwbar" style={{ flex: 1 }} aria-hidden>{[1, 2, 3, 4, 5].map((k) => <i key={k} className={k <= i.power ? "on" : ""} />)}</div></div>
            {i.powerWhy.length > 0 && <p className="p1-hint" style={{ margin: 0 }}>{i.powerWhy.join(" · ")}</p>}
            {i.season && <p className="p1-sig"><b>Mavsum:</b> {SEASONS[i.season] ?? i.season}{i.seasonNow ? " — hozir aynan vaqti" : ""}</p>}
          </div>
        ) : null}
        {i.plan.length > 0 && !sc && <div className="st-panel"><h3><Ico n="text" s="s" />Ssenariy rejasi</h3>{i.plan.map((p, k) => <div key={k} className="p1-blk"><small>{p.t}</small><p>{p.text}</p></div>)}</div>}
        {i.format === "reels" && (
          <div className="st-panel" data-testid="p1-len"><h3><Ico n="clock" s="s" />Davomiylik</h3>
            <div className="p1-len">{([["", "Avto", i.length && LEN_UZ[i.length as Len] ? LEN_UZ[i.length as Len][1] : "maqsadga qarab"], ...(["short", "medium", "long"] as Len[]).map((k) => [k, LEN_UZ[k][0], LEN_UZ[k][1]])] as [string, string, string][]).map(([k, n, s]) => (
              <button key={k || "auto"} className={LK === k ? "on" : ""} aria-pressed={LK === k} disabled={!bank || busy} onClick={() => act(() => setLength(i.id, k))} data-testid="p1-len-btn" data-k={k || "auto"}>{n}<small>{s}</small></button>))}</div>
            <p className="p1-hint">Avto: g&apos;oya maqsadiga qarab tanlanadi (har 7 videoda 3 qisqa · 3 o&apos;rta · 1 uzun).</p>
          </div>
        )}
        <div className="st-panel"><h3><Ico n="spark" s="s" />5 ta hook — bittasini tanlang</h3>
          {i.hooks.length === 0 && <p className="muted" style={{ margin: 0 }}>Hooklar hali yo&apos;q. Pastdagi tugma 5 ta hookni ham yozadi.</p>}
          {i.hooks.map((h) => (
            <button key={h.key} className={`hookopt ${i.hookKey === h.key ? "on" : ""}`} disabled={busy || !bank} data-testid="st-hook" data-k={h.key}
              onClick={() => act(() => pickHook(i.id, h.key))}><b>{h.key} · {h.type}</b><p>{i.hookKey === h.key && i.hookText ? i.hookText : h.text}</p>{i.hookKey === h.key && <small>Tanlangan</small>}</button>
          ))}
          {bank && i.hooks.length > 0 && <>
            <textarea className="p1-ta sm" style={{ marginTop: 8 }} value={own} onChange={(e) => setOwn(e.target.value)} placeholder="O'z hook variantingiz (ixtiyoriy)" aria-label="O'z hook variantingiz" data-testid="p1-own-hook" />
            <div className="st-row">
              {own.trim().length >= 3 && <button className="st-btn sm pri" disabled={busy} onClick={() => act(() => saveOwnHook(i.id, own.trim()))} data-testid="p1-own-hook-save"><Ico n="check" s="xs" />Saqlash</button>}
              <button className="st-btn sm" disabled={busy} onClick={() => act(() => regenHooks(i.id))}><Ico n="undo" s="xs" />Yangi hooklar</button>
            </div></>}
        </div>
        <div className="st-panel" data-testid="p1-script"><h3><Ico n="text" s="s" />Ssenariy{sc && sc.v > 1 && <span className="st-tag">v{sc.v}</span>}
          {sc && !scEdit && !wbusy && i.status !== "done" && <button className="p1-x" style={{ width: 34, height: 34, marginLeft: "auto" }} onClick={() => { setVoices(sc.blocks.map((b) => b.voice)); setScEdit(true); }} aria-label="Ssenariyni tahrirlash" data-testid="p1-sc-edit"><Ico n="edit" s="xs" /></button>}</h3>
          {!sc ? <p className="muted" style={{ margin: "0 0 4px" }}>{i.hooks.length ? "Hali yozilmagan." : "Hali yozilmagan. Tugmani bossangiz ssenarist 5 ta hook va to'liq ssenariy yozadi."}</p>
            : scEdit ? <>
              {sc.blocks.map((b, k) => <div key={k}><small className="muted" style={{ fontWeight: 700 }}>{b.t} · {b.name}</small>
                <textarea className="p1-ta" value={voices[k] ?? ""} onChange={(e) => { const v = [...voices]; v[k] = e.target.value; setVoices(v); }} aria-label={`${k + 1}-blok matni`} data-testid="p1-sc-voice" /></div>)}
              <div className="st-row"><button className="st-btn" onClick={() => setScEdit(false)}>Bekor</button>
                <button className="st-btn pri" disabled={busy} data-testid="p1-sc-save" onClick={() => act(() => editScript(i.id, voices)).then((r) => { if (!r.error) setScEdit(false); })}><Ico n="check" s="s" />Saqlash</button></div>
            </> : <>
              <p className="p1-hint" style={{ margin: "0 0 8px" }}>{sc.approach} · {sc.words} so&apos;z{sc.angle ? ` · ${sc.angle}` : ""}</p>
              {sc.blocks.map((b, k) => <div key={k} className="p1-blk" data-testid="p1-sc-block"><small>{b.t} · {b.name}</small><p>{b.voice}</p>{b.screen && <em>Ekranda: {b.screen}</em>}</div>)}
              {sc.facts.length > 0 && <details style={{ marginTop: 8 }}><summary className="p1-hint">Faktlar ({sc.facts.length})</summary><ul className="p1-hint">{sc.facts.map((f, k) => <li key={k}>{f}</li>)}</ul></details>}
            </>}
          {i.sstate === "error" && <p className="p1-err">Oxirgi urinish o&apos;xshamadi — qayta bosing.</p>}
          {!scEdit && bank && (!sc ? writeBtn(i.hooks.length >= 5 ? "Ssenariy yozish" : "Hook va ssenariy yozish", "p1-write") : <>
            <label className="p1-lbl" htmlFor="p1-note" style={{ marginTop: 14 }}>Nimani o&apos;zgartirish kerak?</label>
            <textarea id="p1-note" className="p1-ta" value={note} onChange={(e) => setNote(e.target.value)} data-testid="p1-note"
              placeholder="Masalan: «hook kuchsiz», «2-blokka aniq raqam qo'shing», «oxiri qisqaroq bo'lsin». Bo'sh qoldirsangiz ham bo'ladi." />
            {writeBtn("Ssenariyni mukammallashtirish", "p1-improve")}
            {!wbusy && <><p className="p1-hint" style={{ textAlign: "center" }}>Izoh yozsangiz — aynan shuni tuzatadi. Yozmasangiz — zaif joylarni o&apos;zi topib yaxshilaydi.</p>
              <div style={{ textAlign: "center" }}><button className="p1-link" disabled={busy} onClick={() => act(() => writeScript(i.id, "", true))} data-testid="p1-fresh">Butunlay yangi variant yozish</button></div></>}
          </>)}
        </div>
        <div className="st-two" style={{ marginTop: 14 }}>
          {bank && <button className="st-btn pri" disabled={busy || !i.hookKey} data-testid="st-produce" onClick={() => act(() => produceIdeaAction(i.id, i.hookKey)).then((r) => { if (!r.error) onClose(); })}><Ico n="play" s="s" />Yaratish</button>}
          {i.itemId && <Link className="st-btn dark" href={`/kontent/${i.itemId}`}><Ico n="right" s="s" />Kontentni ochish</Link>}
          {i.status === "rejected" && <button className="st-btn" disabled={busy} onClick={() => act(() => undoReject(i.id)).then((r) => { if (!r.error) onClose(); })} data-testid="p1-restore"><Ico n="undo" s="s" />Bankka qaytarish</button>}
        </div>
        {bank && !i.hookKey && i.hooks.length > 0 && <p className="muted small" style={{ textAlign: "center" }}>Yaratish uchun avval hook tanlang.</p>}
        {bank && (!delAsk ? <button className="st-btn p1-ghost-red" onClick={() => setDelAsk(true)} data-testid="st-reject"><Ico n="x" s="s" />Yoqmadi — o&apos;chirish</button> : (
          <div className="st-panel" data-testid="p1-reasons"><h3><Ico n="x" s="s" />Nega yoqmadi?</h3>
            <p className="p1-hint" style={{ margin: 0 }}>Sababni g&apos;oya beruvchi o&apos;qiydi va shunga o&apos;xshashini boshqa bermaydi.</p>
            <div className="p1-rsn">{REASONS.map((r) => <button key={r} className={rsn.includes(r) ? "on" : ""} aria-pressed={rsn.includes(r)} onClick={() => setRsn(rsn.includes(r) ? rsn.filter((x) => x !== r) : [...rsn, r])} data-testid="p1-rsn">{r}</button>)}</div>
            <textarea className="p1-ta sm" value={why} onChange={(e) => setWhy(e.target.value)} placeholder="O'z so'zingiz bilan (ixtiyoriy)" aria-label="Sabab" />
            <div className="st-row"><button className="st-btn" onClick={() => setDelAsk(false)}>Bekor</button>
              <button className="st-btn p1-red" disabled={busy} data-testid="p1-del" onClick={() => act(() => rejectWithReason(i.id, rsn, why)).then((r) => { if (!r.error) onDeleted(); })}><Ico n="x" s="s" />O&apos;chirish</button></div>
          </div>
        ))}
      </div>
    </div>
  );
}
