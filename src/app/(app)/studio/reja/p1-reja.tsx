"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { approveWeekAction, swapWeekItemAction } from "@/app/zavod-ishlab-actions";
import { buildWeekRankedAction, makeFromWeekAction, moveDayAction } from "@/app/goyalar-actions";
import { LEN_UZ, type Len } from "@/lib/goyalar";
import { Ico } from "../icons";
import { SourcesSheet, Toast, useAct, useLive, type SrcState } from "../p1-ui";

/** v2.7-port P1 Reja: 10 mavzuli haftalik reja (⚡ reyting) va kalendarda sudrab ko'chirish */
export type WkItem = { id: number; topic: string; about: string; why: string; rubric: string | null; format: string; length: string | null; hook: string; status: string; itemId: number | null;
  day: string | null; idx: number; power: number; powerWhy: string[]; signal: string; rank: number };
export type Wk = { id: number; weekStart: string; end: string; status: string; items: WkItem[] } | null;
const OY = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const DN = ["Yak", "Du", "Se", "Chor", "Pay", "Ju", "Sha"];
const FMT: Record<string, string> = { reels: "Reels", carousel: "Karusel", post: "Post", stories: "Stories" };
const dd = (s: string) => { const d = new Date(s + "T12:00:00Z"); return `${d.getUTCDate()} ${OY[d.getUTCMonth()]}`; };

export function WeekPlan({ brandId, brandName, week, auto, src, rubrics }: { brandId: number | null; brandName: string | null; week: Wk; auto: boolean; src: SrcState | null; rubrics: Record<string, string> }) {
  const { busy, toast, act } = useAct();
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [srcOpen, setSrcOpen] = useState(false);
  useLive(!!src?.running);
  const items = week?.items ?? [];
  const draft = week?.status === "draft";
  const mix = (k: string) => items.filter((i) => i.format === "reels" && i.length === k).length;
  const toggle = (id: number) => { const n = new Set(open); if (n.has(id)) n.delete(id); else n.add(id); setOpen(n); };
  return (
    <div className="p1-wk st-panel" data-testid="st-week-card">
      <Toast text={toast} />
      <div className="p1-wk-h"><span className="ic"><Ico n="spark" /></span>
        <h3>Haftalik avtopilot<small>{week ? `${dd(week.weekStart)} – ${dd(week.end)}` : brandName ?? "Profilni tanlang"}</small></h3>
        {src?.running ? <span className="st-tag k-wait"><span className="p1-spin"><Ico n="undo" s="xs" /></span>Tuzilmoqda</span>
          : week ? <span className={`st-tag ${week.status === "approved" ? "k-ok" : "k-wait"}`}>{week.status === "approved" ? "Tasdiqlangan" : "Tasdiq kutyapti"}</span>
          : auto ? <span className="st-tag k-wait">Yakshanba 10:00</span> : <span className="st-tag">Avtopilot o&apos;chiq</span>}
      </div>
      {!brandId ? <p className="p1-hint">Haftalik reja profil bo&apos;yicha tuziladi — yuqoridan Sevara yoki Greenleafni tanlang.</p> : <>
        {items.length ? <>
          <div className="p1-mix" data-testid="p1-mix"><span><b>{items.length}</b>mavzu</span><span><b>{mix("short")}/{mix("medium")}/{mix("long")}</b>qisqa/o&apos;rta/uzun</span><span><b>{items.filter((i) => i.day).length}</b>kun rejada</span></div>
          <p className="p1-hint" style={{ margin: "8px 2px 2px" }}>Ko&apos;rilish ehtimoli bo&apos;yicha tartiblangan ⚡. Mavzuni bosing — nima haqida ekanini ko&apos;rasiz, so&apos;ng bitta tugma bilan video yoki karusel.</p>
          <div style={{ marginTop: 6 }}>
            {items.map((it) => {
              const made = it.status !== "bank";
              return (
                <div key={it.id} className="p1-it" data-testid="p1-topic" data-rank={it.rank}>
                  <div className={`p1-rk ${it.rank <= 3 ? "top" : ""}`} title={`${it.rank}-o'rin`} aria-label={`${it.rank}-o'rin`}>{it.rank}</div>
                  <div className="bd">
                    <button className="tp" onClick={() => toggle(it.id)} aria-expanded={open.has(it.id)} data-testid="p1-topic-open"><b>{it.topic}<span className="p1-bolt" title={`Ko'rilish ehtimoli ${it.power}/5`}>⚡{it.power}</span></b></button>
                    <div className="p1-tags">
                      <span className={it.day ? "" : "sp"}>{it.day ? `${DN[new Date(it.day + "T12:00:00Z").getUTCDay()]} ${Number(it.day.slice(8, 10))}` : "Zaxira"}</span>
                      {it.rubric && <span>{rubrics[it.rubric] ?? it.rubric}</span>}
                      <span>{FMT[it.format] ?? it.format}{it.format === "reels" && it.length && LEN_UZ[it.length as Len] ? ` · ${LEN_UZ[it.length as Len][0]}` : ""}</span>
                      {made && <span>Ishlab chiqarishda</span>}
                    </div>
                    {open.has(it.id) && (
                      <div className="p1-det" data-testid="p1-topic-det">
                        <p>{it.about || it.why || "Tavsif yo'q"}</p>
                        {it.hook && <p>«{it.hook}»</p>}
                        {(it.why || it.powerWhy.length > 0) && <p className="p1-hint" style={{ margin: 0 }}>{[it.why, ...it.powerWhy].filter(Boolean).join(" · ")}</p>}
                        <div className="p1-act">
                          <button className="st-btn sm dark" disabled={busy || made} onClick={() => act(() => makeFromWeekAction(it.id, "reels"))} data-testid="p1-make-video"><Ico n="play" s="xs" />Video</button>
                          <button className="st-btn sm dark" disabled={busy || made} onClick={() => act(() => makeFromWeekAction(it.id, "carousel"))} data-testid="p1-make-car"><Ico n="layers" s="xs" />Karusel</button>
                          {it.itemId ? <Link className="st-btn sm" href={`/studio/kontent?id=${it.itemId}`}>Kontentni ochish</Link> : <Link className="st-btn sm" href={`/studio/goyalar?id=${it.id}`}>G&apos;oyani ochish</Link>}
                        </div>
                      </div>
                    )}
                  </div>
                  {draft && it.day && !made && <button className="p1-sw" disabled={busy} onClick={() => act(() => swapWeekItemAction(week!.id, it.idx))} aria-label={`${it.rank}-o'rindagi mavzuni almashtirish`} title="Almashtirish" data-testid="p1-swap"><Ico n="undo" s="s" /></button>}
                </div>
              );
            })}
          </div>
        </> : <p className="p1-hint" style={{ margin: "12px 0 4px" }}>10 ta mavzu ⚡ reyting bilan o&apos;zi tayyorlanadi: bittasini bosib ko&apos;rasiz, yoqsa bitta tugma bilan video yoki karusel qilasiz.</p>}
        <div className="st-row" style={{ marginTop: 12 }}>
          {draft && items.length > 0 && <button className="st-btn dark" style={{ flex: 1 }} disabled={busy || !!src?.running} onClick={() => act(() => approveWeekAction(week!.id))} data-testid="p1-week-approve"><Ico n="check" s="s" />Haftani tasdiqlash</button>}
          <button className={`st-btn ${items.length ? "" : "dark"}`} style={items.length ? undefined : { flex: 1 }} disabled={busy || !!src?.running} onClick={() => act(() => buildWeekRankedAction(brandId))} data-testid="st-week-build">
            {items.length ? <><Ico n="undo" s="s" />{draft ? "Qayta tuzish" : "Keyingi haftani tuzish"}</> : <><Ico n="spark" s="s" />Hozir tuzish</>}</button>
          {src && <button className="st-btn" disabled={busy || src.running} onClick={() => setSrcOpen(true)} data-testid="p1-src-open"><Ico n="idea" s="s" />G&apos;oya manbasi</button>}
        </div>
      </>}
      {srcOpen && brandId && src && <SourcesSheet brandId={brandId} st={src} onClose={() => setSrcOpen(false)} />}
    </div>
  );
}

export function AutoInfo() {
  return (
    <details className="p1-info st-panel" data-testid="p1-info">
      <summary><Ico n="idea" s="s" /><span>Haftalik avtopilot nima?</span></summary>
      <p><b>Qisqasi:</b> hafta rejasini tizim o&apos;zi tuzadi, siz faqat bir marta tasdiqlaysiz.</p>
      <ol>
        <li>Har yakshanba 10:00 da 10 ta mavzu tanlanadi va ko&apos;rilish ehtimoli bo&apos;yicha 1, 2, 3-o&apos;rin… deb tartiblanadi. Eng yuqori 7 tasi kunlarga qo&apos;yiladi, qolgani zaxirada.</li>
        <li>Manbani o&apos;zingiz tanlaysiz: <b>Meniki</b> (oylik fikringiz), <b>Raqobatchi</b> (kuzatuv akkauntlari) yoki <b>Birlashtirish</b> — «G&apos;oya manbasi» tugmasi.</li>
        <li>Zaxiradagisini bosib «Video» yoki «Karusel» desangiz, o&apos;sha zahoti ishlab chiqarishga ketadi.</li>
        <li>Siz ko&apos;rib chiqasiz. Yoqmaganini almashtirasiz, keyin «Haftani tasdiqlash»ni bosasiz.</li>
        <li>Tasdiqdan so&apos;ng faqat 7 kundagi mavzular ishlab chiqarishga ketadi va kalendarga kuniga bittadan qo&apos;yiladi.</li>
      </ol>
    </details>
  );
}

export type CalDay = { d: string; n: number; cls: string; dots: string[]; movable: boolean; href: string };
/** oylik kalendar: kunni bosish — kun oynasi; bosib turib (sichqonchada surib) boshqa kunga — ko'chirish/almashtirish */
export function CalGrid({ days, off, brandId }: { days: CalDay[]; off: number; brandId: number | null }) {
  const { toast, act } = useAct();
  const [drag, setDrag] = useState<{ from: string; x: number; y: number; over: string | null } | null>(null);
  const st = useRef<{ d: string; x: number; y: number; t: ReturnType<typeof setTimeout> | null; on: boolean; pid: number } | null>(null);
  const suppress = useRef(false);
  const cellAt = (x: number, y: number) => (document.elementFromPoint(x, y)?.closest("[data-day]") as HTMLElement | null)?.dataset.day ?? null;
  const begin = (el: HTMLElement) => { const s = st.current; if (!s) return; s.on = true; try { el.setPointerCapture(s.pid); } catch { /* */ } setDrag({ from: s.d, x: s.x, y: s.y, over: null }); };
  const finish = async () => {
    const s = st.current; st.current = null; if (s?.t) clearTimeout(s.t);
    if (!s?.on || !drag) { setDrag(null); return; }
    suppress.current = true; setTimeout(() => (suppress.current = false), 400);
    const to = drag.over; setDrag(null);
    if (to && to !== s.d) await act(() => moveDayAction(s.d, to, brandId));
  };
  return (
    <>
      <Toast text={toast} />
      <div className="st-days p1-cal" onTouchMove={(e) => { if (st.current?.on) e.preventDefault(); }}>
        {Array.from({ length: off }, (_, k) => <span key={`e${k}`} />)}
        {days.map((x) => (
          <Link key={x.d} href={x.href} scroll={false} data-day={x.d} draggable={false}
            className={`dy ${x.cls} ${drag?.over === x.d ? "p1-drop" : ""} ${drag?.from === x.d ? "p1-src-d" : ""}`}
            onClick={(e) => { if (suppress.current) e.preventDefault(); }}
            onPointerDown={(e) => {
              if (!x.movable || e.button !== 0) return;
              const el = e.currentTarget;
              st.current = { d: x.d, x: e.clientX, y: e.clientY, t: null, on: false, pid: e.pointerId };
              if (e.pointerType !== "mouse") st.current.t = setTimeout(() => begin(el), 320);
            }}
            onPointerMove={(e) => {
              const s = st.current; if (!s) return;
              const far = Math.hypot(e.clientX - s.x, e.clientY - s.y) > 6;
              if (!s.on) { if (far && e.pointerType === "mouse") begin(e.currentTarget); else if (far && s.t) { clearTimeout(s.t); st.current = null; } return; }
              const o = cellAt(e.clientX, e.clientY);
              setDrag((g) => g && { ...g, x: e.clientX, y: e.clientY, over: o && o !== s.d ? o : null });
            }}
            onPointerUp={finish} onPointerCancel={() => { if (st.current?.t) clearTimeout(st.current.t); st.current = null; setDrag(null); }}>
            <span className="n">{x.n}</span><span className="st-dots">{x.dots.map((k, j) => <i key={j} className={`k-${k}`} />)}</span>
          </Link>
        ))}
      </div>
      {drag && <div className="p1-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden>{Number(drag.from.slice(8, 10))}</div>}
      <p className="p1-hint" style={{ margin: "10px 2px 0" }}>Kontent bor kunni bosib turing va boshqa kunga sudrang — ko&apos;chadi (band kun bo&apos;lsa almashadi).</p>
    </>
  );
}
