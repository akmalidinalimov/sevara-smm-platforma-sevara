"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { runSources } from "@/app/goyalar-actions";
import { SRC_MODES, type SrcMode } from "@/lib/goyalar";
import { Ico } from "./icons";

/** v2.7-port P1 umumiy: amal + toast, jonli yangilash, G'oya manbasi oynasi */
export type Res = { ok?: boolean; error?: string; msg?: string; slug?: string; n?: number };
export function useAct() {
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const r = useRouter();
  const say = (t: string) => { setToast(t); setTimeout(() => setToast(null), 2600); };
  const act = async (f: () => Promise<Res>) => {
    setBusy(true);
    let res: Res;
    try { res = await f(); } catch (e) { res = { error: e instanceof Error ? e.message : String(e) }; }
    setBusy(false); say(res.error ?? res.msg ?? "Saqlandi."); r.refresh(); return res;
  };
  return { busy, toast, act, say };
}
export function Toast({ text }: { text: string | null }) {
  return text ? <div className="st-toast" data-testid="st-toast" role="status"><Ico n="check" s="s" />{text}</div> : null;
}
/** agent yozayotgan bo'lsa har 5 s yangilaymiz (yozib turgan maydon bo'lsa — kutamiz) */
export function useLive(on: boolean) {
  const r = useRouter();
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => { const a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return; r.refresh(); }, 5000);
    return () => clearInterval(t);
  }, [on, r]);
}

export type SrcState = { mode: SrcMode; note: string; rivals: string[]; all: string[]; running: boolean };
/** manba sources.js «G'oya manbasi»: Meniki / Raqobatchi / Birlashtirish + oylik izoh → 10 mavzu */
export function SourcesSheet({ brandId, st, onClose }: { brandId: number; st: SrcState; onClose: () => void }) {
  const [mode, setMode] = useState<SrcMode>(st.mode);
  const [note, setNote] = useState(st.note);
  const [sel, setSel] = useState<Set<string>>(new Set(st.rivals.length ? st.rivals : st.all));
  const { busy, toast, act } = useAct();
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [onClose]);
  return (
    <div className="p1-ov" onClick={(e) => e.target === e.currentTarget && onClose()} data-testid="p1-src-sheet">
      <Toast text={toast} />
      <div className="p1-pn" role="dialog" aria-modal="true" aria-labelledby="p1-src-h">
        <div className="hd"><Ico n="idea" /><h3 id="p1-src-h">G&apos;oya manbasi</h3><button className="p1-x" onClick={onClose} aria-label="Yopish"><Ico n="x" s="s" /></button></div>
        <p className="p1-hint">10 ta mavzu tuziladi va ko&apos;rilish ehtimoli bo&apos;yicha 1, 2, 3-o&apos;rin… deb tartiblanadi. G&apos;oyalar qayerdan olinsin?</p>
        <div className="p1-md">{(Object.entries(SRC_MODES) as [SrcMode, [string, string]][]).map(([k, [t, d]]) => (
          <button key={k} className={mode === k ? "on" : ""} aria-pressed={mode === k} onClick={() => setMode(k)} data-testid="p1-src-mode" data-k={k}><b>{t}</b><span>{d}</span></button>))}</div>
        {mode !== "rival" && <><label className="p1-lbl" htmlFor="p1-src-note">Shu oy qanday kontent qilmoqchisiz?</label>
          <textarea id="p1-src-note" className="p1-ta" value={note} onChange={(e) => setNote(e.target.value)} data-testid="p1-src-note"
            placeholder="Masalan: shu oy ota-onalarga foydali maslahatlar va bolalar xavfsizligi haqida; ikkita video moliyaviy savodxonlik haqida…" /></>}
        {mode !== "mine" && <><span className="p1-lbl">Qaysi raqobatchilar tahlil qilinsin</span>
          {st.all.length ? <div className="p1-rsn">{st.all.map((h) => (
            <button key={h} className={sel.has(h) ? "on" : ""} style={sel.has(h) ? { background: "var(--accent)", borderColor: "var(--accent)", color: "var(--accent-ink)" } : undefined} aria-pressed={sel.has(h)}
              onClick={() => { const n = new Set(sel); if (n.has(h)) n.delete(h); else n.add(h); setSel(n); }}>@{h.replace(/^@/, "")}</button>))}</div>
            : <p className="p1-hint">Avval kuzatuv akkaunti qo&apos;shing — <a href="/zavod?tab=tahlil">Zavod → Tahlil</a>.</p>}</>}
        <button className="st-btn dark" style={{ width: "100%", marginTop: 14, padding: 15 }} disabled={busy || st.running} data-testid="p1-src-go"
          onClick={() => act(() => runSources(brandId, mode, note, [...sel])).then((r) => { if (!r.error) onClose(); })}>
          {st.running ? <><span className="p1-spin"><Ico n="undo" s="s" /></span>Hozir reja tuzilmoqda</> : <><Ico n="spark" s="s" />10 mavzuli reja tuzish</>}</button>
        <p className="p1-hint">Claude manbani o&apos;rganadi, 10 mavzu yozadi (2–5 daqiqa). Natija: Reja → Haftalik avtopilot.</p>
      </div>
    </div>
  );
}
