"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { moveStatus } from "@/app/workflow-actions";
import { moveItemDate, setItemTime } from "@/app/smm-actions";
import { Ico } from "../icons";
import FlowPanels from "./flow-panels"; // v2.7-port P2
import { stopMedia } from "./media-guard";
import { SwipeCard, useTrash } from "./swipe-card";

export type ItemV = { id: number; title: string; hook: string; format: string; fmt: string; brand: string; status: string; k: string; kl: string; running: boolean; script: boolean;
  date: string | null; time: string | null; cover: string | null; slides: string[]; mp4: string | null; caption: string; trashed?: boolean };
const NEXT: Record<string, [string, string, string][]> = {
  in_review: [["approved", "Tasdiqlash", "pri"], ["changes_requested", "Qayta ishlash", ""]],
  client_review: [["approved", "Tasdiqlash", "pri"], ["changes_requested", "Qayta ishlash", ""]],
  approved: [["published", "Joylandi", "pri"], ["draft", "Qoralamaga qaytarish", ""]],
  draft: [["in_review", "Tasdiqqa yuborish", "pri"]],
  changes_requested: [["in_review", "Tasdiqqa qayta yuborish", "pri"]],
};

export default function ContentView({ items, openId, showBrand, quick = false }: { items: ItemV[]; openId: number | null; showBrand: boolean; quick?: boolean }) {
  const [open, setOpen] = useState<number | null>(openId);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [why, setWhy] = useState("");
  const [ask, setAsk] = useState(false);
  const [slide, setSlide] = useState(0);
  const r = useRouter();
  const cur = items.find((i) => i.id === open) ?? (quick && open ? items[0] ?? null : null);
  const tr = useTrash();
  const close = () => { stopMedia(document, true); setOpen(null); };
  const qi = cur ? items.findIndex((i) => i.id === cur.id) : -1;
  const step = (d: number) => { const n = items[qi + d]; if (n) { stopMedia(document, true); setOpen(n.id); setSlide(0); } };
  const act = async (f: () => Promise<{ ok?: boolean; error?: string; msg?: string }>) => {
    setBusy(true); const res = await f(); setBusy(false);
    setToast(res.error ?? res.msg ?? "Saqlandi."); setTimeout(() => setToast(null), 2200); if (!res.error) { setAsk(false); setWhy(""); } r.refresh();
  };
  const go = (to: string) => to === "changes_requested" && !ask ? setAsk(true) : act(() => moveStatus(cur!.id, to, to === "changes_requested" ? why : undefined));
  return (
    <>
      {tr.toast}
      {toast && <div className="st-toast" data-testid="st-toast"><Ico n="check" s="s" />{toast}</div>}
      {items.length === 0 ? <div className="st-empty">Bu ro&apos;yxatda kontent yo&apos;q.</div> : (
        <div className="st-grid">
          {items.map((i) => (
            <SwipeCard key={i.id} id={i.id} onTrashed={i.trashed ? () => {} : tr.trash}>
            <button className="st-rc" onClick={() => { setOpen(i.id); setSlide(0); }} data-testid="st-item" style={{ textAlign: "left", font: "inherit", cursor: "pointer", padding: 0 }}>
              <div className={`im ${i.format === "reels" || i.format === "stories" ? "v" : ""}`} style={i.cover ? { backgroundImage: `url('/media/${i.cover}')` } : undefined}>
                {!i.cover && <Ico n={i.format === "reels" ? "play" : "layers"} />}
                <span className="num"><Ico n={i.format === "reels" ? "play" : "layers"} s="xs" />#{i.id}</span>
              </div>
              <div className="t">{i.running && "⏳ "}{i.title}</div>
              <div className="b"><span className={`st-tag k-${i.k}`}>{i.script ? "Ssenariy kutyapti" : i.kl}</span>{showBrand && <div className="muted small" style={{ marginTop: 6 }}>{i.brand}</div>}</div>
            </button>
            {i.trashed && <button className="st-btn sm" style={{ margin: "6px 0 0", width: "100%" }} onClick={() => tr.restore(i.id)} data-testid="kf-restore">Qaytarish</button>}
            </SwipeCard>
          ))}
        </div>
      )}
      {cur && (
        <div className="st-sheet" data-testid="st-item-sheet">
          <div className="in">
            <button className="st-back" onClick={close}><Ico n="left" s="s" />Kontent</button>
            {quick && <div className="st-row" data-testid="kf-quick-nav"><button className="st-btn sm" disabled={qi <= 0} onClick={() => step(-1)}><Ico n="left" s="xs" />Oldingi</button>
              <span className="muted small"><span>{qi + 1}</span> / <span>{items.length}</span></span>
              <button className="st-btn sm pri" disabled={qi >= items.length - 1} onClick={() => step(1)} data-testid="kf-quick-next">Keyingi<Ico n="right" s="xs" /></button></div>}
            <div style={{ margin: "14px 0", borderRadius: 26, overflow: "hidden", boxShadow: "var(--gsh)" }}>
              {cur.mp4 ? <video key={cur.mp4} data-kf-video src={`/media/${cur.mp4}`} controls playsInline style={{ width: "100%", maxHeight: "66vh", background: "#000", display: "block" }} />
                : cur.slides.length ? <div><img src={`/media/${cur.slides[slide] ?? cur.slides[0]}`} alt="" style={{ width: "100%", display: "block", aspectRatio: "4/5", objectFit: "cover" }} />
                  {cur.slides.length > 1 && <div className="st-row" style={{ justifyContent: "center", padding: 8 }}>{cur.slides.map((_, k) => <button key={k} onClick={() => setSlide(k)} aria-label={`${k + 1}-slayd`} style={{ width: k === slide ? 20 : 8, height: 8, borderRadius: 99, border: 0, background: k === slide ? "var(--text)" : "var(--line)", transition: "all .4s var(--spring)", cursor: "pointer" }} />)}</div>}</div>
                : <div className="st-empty" style={{ borderRadius: 0 }}>Hali vizual tayyor emas.</div>}
            </div>
            <span className="muted small">{cur.fmt} · #{cur.id} · {cur.brand}</span>
            <h2 style={{ fontSize: 24, margin: "4px 0 6px", letterSpacing: "-.02em" }}>{cur.title}</h2>
            {cur.hook && <p style={{ margin: "0 0 8px", fontWeight: 550 }}>«{cur.hook}»</p>}
            <span className={`st-tag k-${cur.k}`}>{cur.script ? "Ssenariy tasdig'ingizni kutyapti" : cur.kl}</span>
            {cur.script && <div className="st-panel"><h3><Ico n="text" s="s" />Ssenariy tasdig&apos;i</h3><p className="muted" style={{ margin: 0 }}>Ssenariyni o&apos;qib tasdiqlash uchun to&apos;liq sahifani oching.</p>
              <Link className="st-btn pri" style={{ marginTop: 10 }} href={`/kontent/${cur.id}`}>Ssenariyni ochish</Link></div>}
            <div className="st-panel"><h3><Ico n="check" s="s" />Holat</h3>
              <div className="st-two" style={{ marginTop: 0 }}>
                {(NEXT[cur.status] ?? []).map(([to, t, cls]) => <button key={to} className={`st-btn ${cls}`} disabled={busy || cur.running} onClick={() => go(to)} data-testid={`st-to-${to}`}>{t}</button>)}
              </div>
              {ask && <><textarea className="input" placeholder="Nimani tuzatish kerak?" value={why} onChange={(e) => setWhy(e.target.value)} style={{ marginTop: 10, minHeight: 76 }} data-testid="st-why" />
                <button className="st-btn" style={{ marginTop: 8, width: "100%" }} disabled={busy || !why.trim()} onClick={() => act(() => moveStatus(cur.id, "changes_requested", why))}>Qayta ishlashga yuborish</button></>}
              {!(NEXT[cur.status] ?? []).length && <p className="muted" style={{ margin: 0 }}>{cur.status === "published" ? "Joylangan." : "Kontent hali yaratilmoqda."}</p>}
            </div>
            {cur.status !== "published" && <div className="st-panel"><h3><Ico n="cal" s="s" />Joylash vaqti</h3>
              <div className="st-row" style={{ marginTop: 0 }}>
                <input type="date" className="input" defaultValue={cur.date ?? ""} style={{ width: "auto" }} onChange={(e) => e.target.value && act(() => moveItemDate(cur.id, e.target.value))} aria-label="Sana" />
                <input type="time" className="input" defaultValue={cur.time ?? ""} style={{ width: "auto" }} onBlur={(e) => e.target.value && e.target.value !== cur.time && act(() => setItemTime(cur.id, e.target.value))} aria-label="Vaqt" />
              </div></div>}
            <FlowPanels key={cur.id} itemId={cur.id} />
            <Link className="st-btn" style={{ marginTop: 12 }} href={`/kontent/${cur.id}`}><Ico n="edit" s="s" />To&apos;liq sahifa (tahrirlash, chat, versiyalar)</Link>
          </div>
        </div>
      )}
    </>
  );
}
