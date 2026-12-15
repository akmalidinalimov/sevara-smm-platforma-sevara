"use client";
import { useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { restoreAction, trashAction } from "@/app/kontent-actions";

/** v2.7-port P2: kartani chapga surib savatga olish; pastda «Qaytarish» (bir necha soniya) */
export function SwipeCard({ id, children, onTrashed }: { id: number; children: ReactNode; onTrashed: (id: number) => void }) {
  const [dx, setDx] = useState(0);
  const st = useRef<{ x: number; y: number; on: boolean; moved: boolean } | null>(null);
  const moved = useRef(false);
  const LIMIT = 90;
  return (
    <div className="kf-swipe" data-testid="kf-swipe" data-id={id}
      onPointerDown={(e) => { if (e.pointerType === "mouse" && e.button !== 0) return; st.current = { x: e.clientX, y: e.clientY, on: false, moved: false }; }}
      onPointerMove={(e) => {
        const s = st.current; if (!s) return;
        const ddx = e.clientX - s.x, ddy = e.clientY - s.y;
        if (!s.on && Math.abs(ddx) > 12 && Math.abs(ddx) > Math.abs(ddy)) { s.on = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }
        if (s.on) { s.moved = true; setDx(Math.max(-160, Math.min(0, ddx))); }
      }}
      onPointerUp={() => { const s = st.current; st.current = null; if (s?.on) { moved.current = true; setTimeout(() => { moved.current = false; }, 50); if (dx < -LIMIT) onTrashed(id); } setDx(0); }}
      onPointerCancel={() => { st.current = null; setDx(0); }}
      onClickCapture={(e) => { if (moved.current) { e.preventDefault(); e.stopPropagation(); } }}>
      {dx < -10 && <div className="kf-del" aria-hidden>{dx < -LIMIT ? "Qo'yib yuboring — savatga" : "Savatga"}</div>}
      <div style={{ transform: dx ? `translateX(${dx}px)` : undefined, transition: dx ? "none" : undefined }}>{children}</div>
    </div>
  );
}

/** Savatga olish + «Qaytarish» xabari */
export function useTrash() {
  const r = useRouter();
  const [undo, setUndo] = useState<{ id: number; msg: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const trash = async (id: number) => {
    const res = await trashAction(id);
    if (timer.current) clearTimeout(timer.current);
    setUndo({ id: res.error ? 0 : id, msg: res.error ?? "Savatga olindi." });
    timer.current = setTimeout(() => setUndo(null), 6000);
    r.refresh();
  };
  const restore = async (id: number) => { const res = await restoreAction(id); setUndo({ id: 0, msg: res.error ?? "Qaytarildi." }); setTimeout(() => setUndo(null), 2200); r.refresh(); };
  const toast = undo && (
    <div className="st-toast kf-toast" data-testid="kf-undo"><span>{undo.msg}</span>{undo.id > 0 && <button onClick={() => restore(undo.id)} data-testid="kf-undo-btn">Qaytarish</button>}</div>
  );
  return { trash, restore, toast };
}
