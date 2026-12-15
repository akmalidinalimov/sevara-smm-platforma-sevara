"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { moveItemDate, setItemTime } from "@/app/smm-actions";
import { buildWeekAction, approveWeekAction } from "@/app/zavod-ishlab-actions";
import { swapItemsAction } from "@/app/studio-actions";
import { K_LABEL, dmy, type K } from "@/lib/studio";
import { Ico } from "../icons";

export type DayIt = { id: number; title: string; hook: string; format: string; fmt: string; brand: string; k: K; status: string; date: string; time: string | null; cover: string | null };
type Res = { ok?: boolean; error?: string; msg?: string };
function useAct() {
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const r = useRouter();
  const act = async (f: () => Promise<Res>) => { setBusy(true); const res = await f(); setBusy(false); setToast(res.error ?? res.msg ?? "Saqlandi."); setTimeout(() => setToast(null), 2200); r.refresh(); return res; };
  return { busy, toast, act };
}

/** manba "Haftalik avtopilot" kartasi — zavodning haftalik rejasi (Modul C) */
export function WeekCard({ brandId, brandName, week, auto }: { auto: boolean; brandId: number | null; brandName: string | null; week: { id: number; start: string; end: string; status: string; n: number } | null }) {
  const { busy, toast, act } = useAct();
  return (
    <div className="st-panel" style={{ marginTop: 0 }} data-testid="st-week-card">
      {toast && <div className="st-toast"><Ico n="check" s="s" />{toast}</div>}
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        <span style={{ width: 46, height: 46, borderRadius: 14, display: "grid", placeItems: "center", background: "var(--soft)", flex: "none" }}><Ico n="spark" /></span>
        <div><b style={{ fontSize: 18 }}>Haftalik avtopilot</b><div className="muted small">{week ? `${dmy(week.start)} – ${dmy(week.end)}` : brandName ?? "Profilni tanlang"}</div></div>
      </div>
      <div className="st-row">{auto ? <span className="st-tag k-wait">Yakshanba 10:00</span> : <span className="st-tag">Avtopilot o&apos;chiq</span>}{week && <span className={`st-tag ${week.status === "approved" ? "k-ok" : ""}`}>{week.status === "approved" ? "Tasdiqlangan" : week.status === "rejected" ? "Rad etilgan" : "Tasdiq kutyapti"} · {week.n} ta</span>}</div>
      <p style={{ margin: "10px 0" }}>{auto ? <>7 ta g&apos;oya va ssenariy o&apos;zi tayyorlanadi, siz faqat tasdiqlaysiz.</> : <>Haftalik reja faqat «Hozir tuzish» bosilganda tuziladi. Avtomatik yakshanba rejasi o&apos;chiq.</>}</p>
      {brandId ? (
        <div className="st-two">
          <button className="st-btn dark" disabled={busy} onClick={() => act(() => buildWeekAction(brandId))} data-testid="st-week-build"><Ico n="spark" s="s" />Hozir tuzish</button>
          {week && week.status === "draft" ? <button className="st-btn pri" disabled={busy} onClick={() => act(() => approveWeekAction(week.id))}><Ico n="check" s="s" />Tasdiqlash</button>
            : <Link className="st-btn" href={`/zavod?tab=hafta`}>Batafsil</Link>}
        </div>
      ) : <p className="muted small" style={{ margin: 0 }}>Haftalik reja profil bo&apos;yicha tuziladi — yuqoridan Sevara yoki Greenleafni tanlang.</p>}
    </div>
  );
}

/** Kun oynasi (manba openDay): vaqt, boshqa kunga ko'chirish, almashtirish, shu kunga qo'yish */
export function DaySheet({ day, items, unsched, closeHref }: { day: string; items: DayIt[]; unsched: { id: number; title: string; format: string }[]; closeHref: string }) {
  const { busy, toast, act } = useAct();
  const [pick, setPick] = useState<null | { mode: "place" } | { mode: "swap"; it: DayIt }>(null);
  const r = useRouter();
  const sorted = [...items].sort((a, b) => (a.time ?? "").localeCompare(b.time ?? ""));
  const swap = async (a: DayIt, otherId: number) => { await act(() => swapItemsAction(a.id, otherId)); setPick(null); };
  const d = new Date(day + "T12:00:00Z");
  return (
    <div className="st-sheet" data-testid="st-day">
      {toast && <div className="st-toast"><Ico n="check" s="s" />{toast}</div>}
      <div className="in">
        <button className="st-back" onClick={() => r.push(closeHref, { scroll: false })}><Ico n="left" s="s" />Reja</button>
        <h2 style={{ fontSize: 28, margin: "14px 0 10px", letterSpacing: "-.02em" }}>{d.getUTCDate()}-{["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"][d.getUTCMonth()]}</h2>
        {pick && (
          <div className="st-panel" style={{ marginTop: 0, border: "1.5px solid var(--accent)" }}>
            <h3><Ico n={pick.mode === "swap" ? "undo" : "plus"} s="s" />{pick.mode === "swap" ? "Qaysi kontent bilan almashtiramiz?" : "Qaysi kontentni qo'yamiz?"}
              <button className="st-btn sm" style={{ marginLeft: "auto" }} onClick={() => setPick(null)} aria-label="Yopish"><Ico n="x" s="xs" /></button></h3>
            {unsched.length === 0 && <p className="muted">Sanasi yo&apos;q kontent yo&apos;q.</p>}
            {unsched.map((u) => <button key={u.id} className="st-btn" style={{ width: "100%", justifyContent: "flex-start", marginBottom: 8 }} disabled={busy} data-testid="st-pick"
              onClick={() => pick.mode === "swap" ? swap(pick.it, u.id) : act(() => moveItemDate(u.id, day)).then(() => setPick(null))}>#{u.id} {u.title}</button>)}
          </div>
        )}
        {sorted.map((x) => (
          <div key={x.id} className="st-di" data-testid="st-day-item">
            <div className="th" style={x.cover ? { backgroundImage: `url('/media/${x.cover}')` } : undefined}>{!x.cover && <Ico n={x.format === "reels" ? "play" : "layers"} />}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <span className="muted small" style={{ fontWeight: 700 }}>{x.fmt} #{x.id} · {x.brand}</span>
              <b>{x.title}</b>{x.hook && <div className="small" style={{ margin: "2px 0" }}>«{x.hook}»</div>}
              <div className="st-row" style={{ marginTop: 6 }}><span className={`st-tag k-${x.k}`}><i className={`k-${x.k}`} style={{ width: 8, height: 8, borderRadius: "50%", display: "inline-block" }} />{K_LABEL[x.k]}</span></div>
            </div>
            <Link className="st-btn sm" href={`/studio/kontent?id=${x.id}`} aria-label="Ochish"><Ico n="right" s="xs" /></Link>
            {x.k !== "pub" && (
              <div style={{ flexBasis: "100%", display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginTop: 6 }}>
                <input type="time" className="tm" defaultValue={x.time ?? ""} aria-label="Joylash vaqti" data-testid="st-time" onBlur={(e) => e.target.value && e.target.value !== x.time && act(() => setItemTime(x.id, e.target.value))} />
                <button className="st-btn sm" disabled={busy} data-testid="st-swap" onClick={() => setPick({ mode: "swap", it: x })}><Ico n="undo" s="xs" />Almashtirish</button>
                <label className="st-btn sm" style={{ position: "relative" }}><Ico n="cal" s="xs" />Ko&apos;chirish
                  <input type="date" aria-label="Boshqa kunga ko'chirish" data-testid="st-move" style={{ position: "absolute", inset: 0, opacity: 0 }} onChange={(e) => e.target.value && act(() => moveItemDate(x.id, e.target.value)).then(() => r.push(closeHref.replace(/m=[^&]*/, `m=${e.target.value.slice(0, 7)}`) + `&day=${e.target.value}`, { scroll: false }))} /></label>
              </div>
            )}
          </div>
        ))}
        {sorted.length === 0 && <p className="muted" style={{ margin: "4px 0 12px" }}>Bu kunga hali hech narsa qo&apos;yilmagan.</p>}
        {!pick && <button className="st-btn dark" style={{ width: "100%", marginTop: 6 }} onClick={() => setPick({ mode: "place" })} data-testid="st-place"><Ico n="plus" s="s" />Shu kunga kontent qo&apos;yish</button>}
      </div>
    </div>
  );
}
