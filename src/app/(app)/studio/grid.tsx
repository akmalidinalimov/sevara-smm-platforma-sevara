"use client";
/** v2.7-port P4: sozlanadigan Bosh (iOS uslubidagi vidjetlar).
 *  Qalamcha → tahrir rejimi: qimirlash, olib tashlash (−), o'lcham (S/M/L), surib joyini almashtirish (yoki ‹ › tugmalari),
 *  "Qo'shish" galereyasi. Joylashuv serverda (StudioUi) saqlanadi. Qator-qadoqlash: qatordagi vidjetlar bir xil balandlikda. */
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { pack, plan, sizeOf, type Layout, type WSize, type WidgetMeta } from "@/lib/widgets";
import { resetWidgetLayout, saveWidgetLayout } from "@/app/studio-ui-actions";
import { Ico } from "./icons";

type Ctx = { edit: boolean; setEdit: (v: boolean) => void };
const EditCtx = createContext<Ctx>({ edit: false, setEdit: () => {} });

export function WidgetEditProvider({ children }: { children: React.ReactNode }) {
  const [edit, setEditS] = useState(false);
  const setEdit = useCallback((v: boolean) => {
    setEditS(v);
    try { navigator.vibrate?.(8); } catch { /* yo'q */ }
  }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setEditS(false); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  return <EditCtx.Provider value={{ edit, setEdit }}>{children}</EditCtx.Provider>;
}

export function EditPen() {
  const { edit, setEdit } = useContext(EditCtx);
  return edit
    ? <button type="button" className="st-pen on" onClick={() => setEdit(false)} aria-label="Tahrirni tugatish" title="Tayyor" data-testid="st-pen"><Ico n="check" s="s" /></button>
    : <button type="button" className="st-pen" onClick={() => setEdit(true)} aria-label="Vidjetlarni tahrirlash" title="Vidjetlarni tahrirlash" data-testid="st-pen"><Ico n="pen" s="s" /></button>;
}

const SZ: Record<WSize, string> = { s: "Kichik", m: "O'rta", l: "Katta" };

export function WidgetGrid({ metas, initial, slots }: { metas: WidgetMeta[]; initial: Layout; slots: Record<string, React.ReactNode> }) {
  const { edit, setEdit } = useContext(EditCtx);
  const [lay, setLay] = useState<Layout>(initial);
  const [gal, setGal] = useState(false);
  const [drag, setDrag] = useState<{ id: string; x: number; y: number; w: number; h: number; dx: number; dy: number } | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const first = useRef<Map<string, DOMRect> | null>(null);
  const press = useRef<{ id: string; x: number; y: number; t: ReturnType<typeof setTimeout> | null; drag: boolean; pid: number } | null>(null);
  const saveT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const byId = useMemo(() => new Map(metas.map((m) => [m.id, m])), [metas]);
  const { shown, rest } = useMemo(() => plan(lay, metas), [lay, metas]);

  // FLIP: o'zgarishdan oldingi joylar → keyin silliq ko'chish
  const snap = () => {
    const m = new Map<string, DOMRect>();
    grid.current?.querySelectorAll<HTMLElement>(":scope>.bw").forEach((el) => m.set(el.dataset.w!, el.getBoundingClientRect()));
    first.current = m;
  };
  useLayoutEffect(() => {
    const f = first.current; first.current = null;
    if (!f || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    grid.current?.querySelectorAll<HTMLElement>(":scope>.bw").forEach((el) => {
      const a = f.get(el.dataset.w!); if (!a || el.classList.contains("bw-ph")) return;
      const b = el.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      el.animate([{ translate: `${dx}px ${dy}px` }, { translate: "0 0" }], { duration: 380, easing: "cubic-bezier(.22,1.2,.36,1)" });
    });
  }, [lay]);

  const commit = (n: Layout) => {
    snap(); setLay(n);
    if (saveT.current) clearTimeout(saveT.current);
    saveT.current = setTimeout(() => { void saveWidgetLayout(n); }, 250);
  };
  const withOrder = (seq: string[]): Layout => ({ ...lay, order: [...seq, ...lay.order.filter((i) => !seq.includes(i)), ...rest.filter((i) => !seq.includes(i) && !lay.order.includes(i))] });
  const hide = (id: string) => commit({ ...withOrder(shown), hidden: [...new Set([...lay.hidden, id])] });
  const add = (id: string) => { commit({ ...withOrder([...shown.filter((x) => x !== id), id]), hidden: lay.hidden.filter((x) => x !== id) }); setGal(false); };
  const resize = (id: string) => { const d = byId.get(id)!; const cur = sizeOf(lay, d); commit({ ...lay, size: { ...lay.size, [id]: d.sizes[(d.sizes.indexOf(cur) + 1) % d.sizes.length] } }); };
  const move = (id: string, by: number) => {
    const s = [...shown], i = s.indexOf(id), j = Math.max(0, Math.min(s.length - 1, i + by));
    if (i === j) return; s.splice(i, 1); s.splice(j, 0, id); commit(withOrder(s));
  };
  const reset = async () => { snap(); setLay({ order: [], hidden: [], size: {} }); setGal(false); await resetWidgetLayout(); };

  // qadoqlash: telefon (2 ustun) va keng ekran (12 ustun) — ikkalasi CSS o'zgaruvchilarida, JS o'lchovisiz (siljish yo'q)
  const items = shown.map((id) => ({ id, sz: sizeOf(lay, byId.get(id)!), wide: byId.get(id)!.wide }));
  const pw = pack(items, true), pn = pack(items, false);

  /* ---- uzoq bosish (tahrirga kirish) va surish ---- */
  const onDown = (e: React.PointerEvent, id: string) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest(".bw-ctl")) return;
    press.current = { id, x: e.clientX, y: e.clientY, drag: false, pid: e.pointerId, t: edit ? null : setTimeout(() => { if (press.current && !press.current.drag) { setEdit(true); press.current = null; } }, 650) };
  };
  useEffect(() => {
    const mv = (e: PointerEvent) => {
      const p = press.current; if (!p) return;
      const dist = Math.hypot(e.clientX - p.x, e.clientY - p.y);
      if (!p.drag) {
        if (dist < 8) return;
        if (p.t) clearTimeout(p.t);
        if (!edit) { press.current = null; return; }
        const el = grid.current?.querySelector<HTMLElement>(`:scope>.bw[data-w="${p.id}"]`); if (!el) return;
        const r = el.getBoundingClientRect(); p.drag = true;
        setDrag({ id: p.id, x: e.clientX, y: e.clientY, w: Math.min(r.width, 420), h: Math.min(r.height, 160), dx: Math.min(e.clientX - r.left, 200), dy: Math.min(e.clientY - r.top, 70) });
      }
      e.preventDefault();
      setDrag((d) => (d ? { ...d, x: e.clientX, y: e.clientY } : d));
      const over = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>(".bw[data-w]");
      const oid = over?.dataset.w;
      if (oid && oid !== p.id) {
        const r = over!.getBoundingClientRect();
        const after = (e.clientY - r.top) / r.height > 0.5 && (e.clientX - r.left) / r.width > 0.35;
        setLay((l) => {
          const s = plan(l, metas).shown.filter((x) => x !== p.id);
          s.splice(s.indexOf(oid) + (after ? 1 : 0), 0, p.id);
          const cur = plan(l, metas).shown;
          if (s.join() === cur.join()) return l;
          snap();
          return { ...l, order: [...s, ...l.order.filter((i) => !s.includes(i))] };
        });
      }
      if (e.clientY < 80) scrollBy(0, -12); else if (e.clientY > innerHeight - 100) scrollBy(0, 12);
    };
    const up = () => {
      const p = press.current; press.current = null;
      if (p?.t) clearTimeout(p.t);
      if (p?.drag) { setDrag(null); setLay((l) => { if (saveT.current) clearTimeout(saveT.current); saveT.current = setTimeout(() => { void saveWidgetLayout(l); }, 150); return l; }); }
    };
    window.addEventListener("pointermove", mv, { passive: false });
    window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    return () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); };
  }, [edit, metas, setEdit]);

  return (
    <div className={`bwrap ${edit ? "bw-editing" : ""}`} data-testid="st-widgets">
      {edit && <div className="bw-bar" data-testid="st-wbar">
        <span className="bw-hint">Vidjetni surib joyini almashtiring</span>
        <button type="button" className="st-btn sm" onClick={() => setGal(true)} data-testid="st-wadd"><Ico n="plus" s="xs" />Qo&apos;shish</button>
        <button type="button" className="st-btn sm dark" onClick={() => setEdit(false)} data-testid="st-wdone">Tayyor</button>
      </div>}
      <div className="bw-grid" ref={grid}
        onClickCapture={(e) => { if (edit && !(e.target as HTMLElement).closest(".bw-ctl")) { e.preventDefault(); e.stopPropagation(); } }}>
        {shown.map((id, i) => {
          const d = byId.get(id)!, sz = sizeOf(lay, d);
          return (
            <section key={id} className={`bw bw-${sz} ${drag?.id === id ? "bw-ph" : ""}`} data-w={id} data-sz={sz} aria-label={d.name}
              style={{ "--sw": pw[id].span, "--ow": pw[id].order, "--sn": pn[id].span, "--on": pn[id].order, animationDelay: `${-(i % 3) * 0.13}s` } as React.CSSProperties}
              onPointerDown={(e) => onDown(e, id)} onContextMenu={(e) => edit && e.preventDefault()}>
              <div className="bw-in">{slots[id]}</div>
              {edit && <>
                <button type="button" className="bw-ctl bw-rm" onClick={() => hide(id)} aria-label={`Olib tashlash: ${d.name}`} title="Olib tashlash" data-testid={`st-wrm-${id}`}><Ico n="minus" s="xs" /></button>
                {d.sizes.length > 1 && <button type="button" className="bw-ctl bw-sz" onClick={() => resize(id)} aria-label={`O'lcham: ${SZ[sz]}`} title="O'lchamni o'zgartirish" data-testid={`st-wsz-${id}`}><Ico n="size" s="xs" />{sz.toUpperCase()}</button>}
                <span className="bw-ctl bw-mv">
                  <button type="button" onClick={() => move(id, -1)} disabled={i === 0} aria-label={`Oldinga: ${d.name}`} data-testid={`st-wup-${id}`}><Ico n="left" s="xs" /></button>
                  <button type="button" onClick={() => move(id, 1)} disabled={i === shown.length - 1} aria-label={`Orqaga: ${d.name}`} data-testid={`st-wdn-${id}`}><Ico n="right" s="xs" /></button>
                </span>
              </>}
            </section>
          );
        })}
      </div>
      {edit && !shown.length && <p className="bw-empty">Hamma vidjet olib tashlangan. «Qo&apos;shish» orqali qaytaring.</p>}
      {drag && <div className="bw-ghost" style={{ left: drag.x - drag.dx, top: drag.y - drag.dy, width: drag.w, height: drag.h }} aria-hidden="true">
        <span><Ico n={byId.get(drag.id)!.icon} s="s" /></span><b>{byId.get(drag.id)!.name}</b>
      </div>}
      {gal && <div className="bwg" role="dialog" aria-modal="true" aria-label="Vidjet qo'shish" data-testid="st-gallery">
        <div className="bwg-bg" onClick={() => setGal(false)} />
        <div className="bwg-sh">
          <div className="bwg-h"><h2>Vidjetlar</h2><button type="button" className="bwg-x" onClick={() => setGal(false)} aria-label="Yopish"><Ico n="x" s="s" /></button></div>
          {rest.length ? <div className="bwg-g">{rest.map((id) => { const d = byId.get(id)!; return (
            <div key={id} className="bwg-c">
              <div className="bwg-t"><span><Ico n={d.icon} s="s" /></span><div><b>{d.name}</b><small>{d.desc}</small></div></div>
              <button type="button" className="st-btn sm dark" onClick={() => add(id)} data-testid={`st-wpick-${id}`}><Ico n="plus" s="xs" />Qo&apos;shish</button>
            </div>); })}</div> : <p className="bw-empty">Hamma vidjet bosh sahifada.</p>}
          <button type="button" className="bwg-reset" onClick={reset} data-testid="st-wreset">Standart joylashuvga qaytarish</button>
        </div>
      </div>}
    </div>
  );
}
