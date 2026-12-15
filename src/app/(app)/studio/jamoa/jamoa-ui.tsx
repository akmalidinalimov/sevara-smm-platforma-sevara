"use client";
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { editDecide, editRevert, hrCheck, hrFix, lessonsRevert, trainNow, trainerLoad, trainerWeeklySet } from "@/app/jamoa-actions";
import type { TrainerView } from "@/lib/jamoa/service";
import type { HrIssue } from "@/lib/jamoa/rules";
import { lineDiff } from "@/lib/jamoa/rules";
import { Ico } from "../icons";

type Res = { ok?: boolean; error?: string; msg?: string };
function useAct() {
  const r = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const run = (fn: () => Promise<Res>, after?: () => void | Promise<void>) => start(async () => {
    const x = await fn();
    setMsg(x.error ? { t: x.error, bad: true } : { t: x.msg ?? "Saqlandi" });
    if (!x.error) { await after?.(); r.refresh(); }
  });
  return { pending, msg, run };
}
const Msg = ({ m }: { m: { t: string; bad?: boolean } | null }) => m ? <div className={`notice ${m.bad ? "bad" : "ok"}`} role="status" data-testid="jm-msg" style={{ marginTop: 10 }}>{m.t}</div> : null;
const dt = (iso: string) => { const d = new Date(new Date(iso).getTime() + 5 * 3600e3).toISOString(); return `${d.slice(8, 10)}.${d.slice(5, 7)} ${d.slice(11, 16)}`; };
const ES: Record<string, string> = { proposed: "Tasdiq kutyapti", applied: "Qo'llangan", rejected: "Rad etilgan", reverted: "Qaytarilgan", failed: "Qo'llanmadi" };

/* ---------- Trener (manba trainerCard) ---------- */
export function TrainerCard({ initial, brandId }: { initial: TrainerView; brandId: number | null }) {
  const [v, setV] = useState(initial);
  const [note, setNote] = useState("");
  const { pending, msg, run: run0 } = useAct();
  const run = (fn: () => Promise<Res>, after?: () => void) => run0(fn, async () => { after?.(); setV(await trainerLoad()); });
  useEffect(() => {
    if (!v.busy) return;
    const t = setInterval(async () => setV(await trainerLoad()), 2500);
    return () => clearInterval(t);
  }, [v.busy]);
  const last = v.runs[0];
  const pend = v.edits.filter((e) => e.status === "proposed");
  const hist = v.edits.filter((e) => e.status !== "proposed").slice(0, 8);
  const activeLessons = last?.lessons.filter((l) => !l.archived) ?? [];
  return (
    <div className="st-panel jm-card" data-testid="jm-trainer">
      <h3><Ico n="idea" s="s" />Trener <small>hamma agentni o&apos;qitadi, prompt&apos;larni yangilashni taklif qiladi</small></h3>
      <label className="jm-tgl">
        <input type="checkbox" checked={v.weekly} disabled={pending} onChange={(e) => { const on = e.target.checked; setV({ ...v, weekly: on }); run(() => trainerWeeklySet(on)); }} data-testid="jm-weekly" />
        Har hafta o&apos;zi o&apos;qitsin (yakshanba 08:00)
      </label>
      <p className="muted small" style={{ margin: "2px 0 10px 26px" }}>Claude obunasidan foydalanadi, shuning uchun standart o&apos;chiq.{!v.scheduler && " Hozir ichki jadval o'chirilgan (FACTORY_SCHEDULER=0) — faqat tugma ishlaydi."}</p>
      <textarea className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} placeholder="Yangilik matni yoki havola (ixtiyoriy)" aria-label="Yangilik matni yoki havola" data-testid="jm-note" style={{ width: "100%" }} />
      <div className="row" style={{ marginTop: 8 }}>
        <button className="st-btn pri" style={{ flex: 1 }} disabled={pending || v.busy} onClick={() => run(() => trainNow(note, brandId), () => setNote(""))} data-testid="jm-train">
          <Ico n="spark" s="s" />{v.busy ? "Trener ishlayapti…" : "Hozir o'qitish"}
        </button>
      </div>
      <Msg m={msg} />
      {last && (
        <div className="jm-last" data-testid="jm-trainer-last">
          <small className="muted">Oxirgi: {dt(last.at)} · {last.status === "succeeded" ? `${last.lessons.length} ta dars` : last.status === "failed" ? `xato: ${last.error ?? ""}` : "ishlayapti…"}{last.note ? ` · yangilik: «${last.note.slice(0, 60)}»` : ""}</small>
          {last.summary && <p style={{ margin: "6px 0" }}>{last.summary}</p>}
          {last.lessons.length > 0 && (
            <ul className="jm-lessons" data-testid="jm-lessons">
              {last.lessons.map((l) => <li key={l.id} className={l.archived ? "off" : ""} data-testid="jm-lesson"><b>{l.agent}</b> {l.text}</li>)}
            </ul>
          )}
          {activeLessons.length > 0 && <button className="st-btn sm" disabled={pending} onClick={() => run(() => lessonsRevert(last.id))} data-testid="jm-lessons-undo"><Ico n="undo" s="xs" />Darslarni qaytarish</button>}
        </div>
      )}
      {pend.length > 0 && <h4 className="jm-h4">Prompt tahriri — tasdig&apos;ingizni kutyapti ({pend.length})</h4>}
      {pend.map((e) => (
        <div key={e.id} className="jm-edit" data-testid="jm-edit" data-status={e.status}>
          <div className="row" style={{ justifyContent: "space-between", gap: 8 }}><b>{e.agent}</b><span className="st-tag k-wait">{ES[e.status]}</span></div>
          <p className="small" style={{ margin: "4px 0" }}>{e.why}</p>
          <pre className="jm-diff">{lineDiff(e.oldText, e.newText).filter((d) => d.k !== " ").map((d, i) => <span key={i} className={d.k === "+" ? "add" : "del"}>{d.k} {d.s}{"\n"}</span>)}</pre>
          <div className="row" style={{ gap: 8 }}>
            <button className="st-btn sm pri" disabled={pending} onClick={() => run(() => editDecide(e.id, true))} data-testid="jm-edit-ok"><Ico n="check" s="xs" />Tasdiqlash</button>
            <button className="st-btn sm" disabled={pending} onClick={() => run(() => editDecide(e.id, false))} data-testid="jm-edit-no"><Ico n="x" s="xs" />Rad etish</button>
          </div>
        </div>
      ))}
      {hist.length > 0 && (
        <details className="jm-arch" data-testid="jm-archive">
          <summary>Arxiv — oldingi tahrirlar ({hist.length})</summary>
          {hist.map((e) => (
            <div key={e.id} className="jm-edit" data-testid="jm-edit" data-status={e.status}>
              <div className="row" style={{ justifyContent: "space-between", gap: 8 }}><b>{e.agent}</b><span className="st-tag">{ES[e.status]}</span></div>
              <p className="small muted" style={{ margin: "4px 0" }}>{e.why}{e.note ? ` · ${e.note}` : ""}</p>
              {e.status === "applied" && <button className="st-btn sm" disabled={pending} onClick={() => run(() => editRevert(e.id))} data-testid="jm-edit-undo"><Ico n="undo" s="xs" />Qaytarish</button>}
            </div>
          ))}
        </details>
      )}
    </div>
  );
}

/* ---------- Nazoratchi (manba hr.py) ---------- */
const FIX: Record<string, string> = { rerun: "Qayta ishga tushirish", opus: "Kuchliroq model (Opus)", reset: "Qotgan ishni to'xtatish" };
const KIND: Record<string, string> = { ishlamayapti: "k-err", qotdi: "k-err", kechikdi: "k-wait", "to'xtadi": "k-wait" };
export function HrCard({ report, admin }: { report: { at: number; when: string; issues: HrIssue[]; health: { member: string; name: string; done: number; err: number; level: string }[] } | null; admin: boolean }) {
  const { pending, msg, run } = useAct();
  return (
    <div className="st-panel jm-card" data-testid="jm-hr">
      <h3><Ico n="sliders" s="s" />Nazoratchi <small>{report ? `tekshiruv ${report.when} · ${report.issues.length} ochiq holat` : "hali tekshirilmagan"}</small></h3>
      <p className="muted small" style={{ margin: "0 0 10px" }}>Agentlar ishini kuzatadi va tavsiya beradi. O&apos;zi hech narsani o&apos;zgartirmaydi — har tavsiya siz bosgandagina bajariladi. Token sarflamaydi.</p>
      <button className="st-btn sm" disabled={pending} onClick={() => run(hrCheck)} data-testid="jm-hr-check"><Ico n="check" s="xs" />{pending ? "Tekshirilmoqda…" : "Tekshirish"}</button>
      <Msg m={msg} />
      {report && report.issues.length === 0 && <p className="small" style={{ margin: "10px 0 0" }} data-testid="jm-hr-ok">Ochiq holat yo&apos;q — zanjir ishlayapti.</p>}
      {report?.issues.map((i) => (
        <div key={i.key} className="jm-issue" data-testid="jm-issue" data-key={i.key}>
          <span className={`st-tag ${KIND[i.kind] ?? ""}`}>{i.kind}</span>
          <span className="tx">{i.text}</span>
          {i.fixes.filter((f) => f !== "opus" || admin).map((f) => <button key={f} className="st-btn sm" disabled={pending} onClick={() => run(() => hrFix(i.key, f))} data-testid="jm-fix" data-fix={f}>{FIX[f]}</button>)}
        </div>
      ))}
      {report && report.health.length > 0 && (
        <details className="jm-arch" data-testid="jm-health">
          <summary>Haftalik salomatlik (7 kun)</summary>
          {report.health.map((h) => <div key={h.member} className="jm-hl"><i className={h.level} /><b>{h.name}</b><span className="muted small">{h.done} ish, {h.err} xato</span></div>)}
        </details>
      )}
    </div>
  );
}

/* ---------- Jamoa a'zosi (manba .ag kartasi: bosilsa batafsil) ---------- */
const AST: Record<string, [string, string]> = { ishlayapti: ["Ishlayapti", "k-ok"], kutmoqda: ["Kutmoqda", ""], xato: ["Xato", "k-err"] };
export function MemberCard({ m, status, models, last, runs }: {
  m: { id: string; name: string; icon: string; desc: string; more: string; schedule: string }; status: string;
  models: { agent: string; name: string; tier: string }[]; last: { text: string; when: string } | null; runs: number;
}) {
  const [open, setOpen] = useState(false);
  const [lbl, cls] = AST[status] ?? AST.kutmoqda;
  return (
    <div className={`st-ag jm-ag ${open ? "open" : ""}`} data-testid="jm-member" data-member={m.id}>
      <button type="button" className="jm-h" onClick={() => setOpen(!open)} aria-expanded={open} data-testid="jm-member-open">
        <span className={`c ${status === "ishlayapti" ? "run" : ""}`}><Ico n={m.icon} s="s" /></span>
        <span className="jm-t"><b>{m.name}</b><small>{m.desc}</small></span>
        <span className={`st-tag ${cls}`}>{lbl}</span>
        <Ico n={open ? "down" : "right"} s="xs" />
      </button>
      {open && (
        <div className="jm-more" data-testid="jm-more">
          <p>{m.more}</p>
          <p className="small"><b>Qachon ishlaydi:</b> {m.schedule}</p>
          {models.length > 0 && <p className="small" data-testid="jm-models"><b>Model:</b> {models.map((x) => `${x.name} — ${x.tier}`).join(" · ")}</p>}
          {m.id === "nazoratchi" && <p className="small"><b>Model:</b> kerak emas (tokensiz)</p>}
        </div>
      )}
      {last && <div className="jm-res small">{last.text}</div>}
      <div className="jm-meta small muted"><span><Ico n="clock" s="xs" /> Oxirgi: {last?.when ?? "hali yo'q"}</span>{runs > 0 && <span><Ico n="check" s="xs" /> {runs} ta ish</span>}</div>
    </div>
  );
}

/* ---------- Yagona lenta ---------- */
export type FeedRow = { key: string; name: string; icon: string; event: string; text: string; when: string; link: string | null };
export function FeedList({ rows, limit = 5, testid = "jm-feed" }: { rows: FeedRow[]; limit?: number; testid?: string }) {
  const [all, setAll] = useState(false);
  const show = all ? rows : rows.slice(0, limit);
  return (
    <div className="st-panel" style={{ marginTop: 0, padding: 6 }} data-testid={testid}>
      {rows.length === 0 && <p className="muted" style={{ padding: 12, margin: 0 }}>Hali yozuv yo&apos;q.</p>}
      {show.map((e) => <FeedLine key={e.key} e={e} />)}
      {rows.length > limit && <button type="button" className="st-btn sm" style={{ width: "100%", marginTop: 6 }} onClick={() => setAll(!all)} data-testid="jm-feed-all">{all ? "Kamroq" : `Hammasi (${rows.length})`}</button>}
    </div>
  );
}
export function FeedLine({ e }: { e: FeedRow }) {
  return (
    <div className={`st-log jm-fe ${e.event}`} data-testid="jm-fe" data-event={e.event}>
      <span className="c"><Ico n={e.icon} s="xs" /></span>
      <div className="jm-ft"><small className="muted">{e.when} · {e.name}</small><span>{e.text}</span></div>
      {e.link && <Link href={e.link} className="jm-open">Ochish<Ico n="right" s="xs" /></Link>}
    </div>
  );
}
