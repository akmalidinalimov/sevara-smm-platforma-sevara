"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { ItemView } from "@/lib/items";
import Modal from "@/components/modal";
import { fmtDateTime } from "@/lib/fmt";
import { STATUS } from "@/lib/labels";
import {
  addComment, approveItem, backToDraft, clientApprovedManually, deleteItem, markPublished, requestChanges, sendToClient, sendToReview, setAssignment,
} from "@/app/workflow-actions";

type Res = { ok?: boolean; error?: string; msg?: string; url?: string };

/** S11 holat tugmalari (R11), mas'ul/muddat (F42), izohlar va holat tarixi, joylash paketi (F39) */
export default function Workflow({ v, onDone }: { v: ItemView; onDone: () => void }) {
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const sp = useSearchParams();
  const [dlg, setDlg] = useState<"" | "return" | "publish" | "delete" | "link">(() => (sp.get("pack") === "1" && v.status === "approved" ? "publish" : ""));
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const busyChain = v.chainState === "running";
  const run = async (fn: () => Promise<Res>, close = true) => {
    setBusy(true);
    const r = await fn();
    setBusy(false);
    setMsg(r.error ? { t: r.error, bad: true } : { t: r.msg ?? "Saqlandi." });
    if (!r.error && close) { setDlg(""); setText(""); }
    if (!r.error) onDone();
    return r;
  };
  const s = v.status;
  const [today] = useState(() => new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10));
  const overdue = v.dueDate && v.dueDate < today && !["approved", "published"].includes(s);

  return (
    <div className="card grid" style={{ gap: 12, marginBottom: 16 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div className="row" style={{ gap: 8 }}>
          {(s === "draft" || s === "changes_requested" || s === "idea") && (
            <button className="btn" disabled={busy || busyChain} onClick={() => run(() => sendToReview(v.id))}>→ Ichki tasdiqqa yuborish</button>
          )}
          {s === "in_review" && v.brand.clientApproval && (
            <button className="btn" disabled={busy || busyChain} onClick={async () => {
              const r = await run(() => sendToClient([v.id]));
              if (r.url) { setLink(new URL(r.url, window.location.origin).toString()); setDlg("link"); }
            }}>🔗 Mijozga yuborish (havola)</button>
          )}
          {s === "in_review" && (
            <button className={`btn ${v.brand.clientApproval ? "ghost" : ""}`} disabled={busy || busyChain} onClick={() => run(() => approveItem(v.id, true))}>
              ✓ {v.brand.clientApproval ? "Mijozsiz tasdiqlash" : "Tasdiqlash"}
            </button>
          )}
          {s === "client_review" && (
            <button className="btn ghost" disabled={busy} onClick={() => run(() => clientApprovedManually(v.id))}>✓ Mijoz tasdiqladi (qo&apos;lda)</button>
          )}
          {(s === "in_review" || s === "client_review") && (
            <button className="btn ghost" disabled={busy || busyChain} onClick={() => setDlg("return")}>↩ Qaytarish</button>
          )}
          {s === "approved" && (
            <>
              <button className="btn" onClick={() => setDlg("publish")}>📦 Joylash paketi</button>
              <button className="btn ghost" disabled={busy} onClick={() => run(() => backToDraft(v.id))}>Tahrirga qaytarish</button>
            </>
          )}
          {s === "published" && v.publishedUrl && <a className="btn ghost" href={v.publishedUrl} target="_blank" rel="noreferrer">↗ Joylangan post</a>}
        </div>
        <button className="btn ghost sm" title="O'chirish" onClick={() => setDlg("delete")}>🗑</button>
      </div>
      {msg && <div className={`notice ${msg.bad ? "bad" : "ok"}`}>{msg.t}</div>}

      <Assign v={v} overdue={!!overdue} onSaved={(r) => { setMsg(r.error ? { t: r.error, bad: true } : { t: r.msg ?? "Saqlandi." }); onDone(); }} />

      {(v.comments.length > 0 || v.statusLog.length > 0) && (
        <details open={v.comments.length > 0 && (s === "changes_requested")}>
          <summary style={{ cursor: "pointer", fontWeight: 600 }} className="small">Izohlar va tarix ({v.comments.length + v.statusLog.length})</summary>
          <div className="grid" style={{ gap: 6, marginTop: 8 }}>
            {[
              ...v.comments.map((c) => ({ at: c.at, el: <div key={"c" + c.id} className={`issue ${c.source === "client" ? "major" : "minor"}`}><b>{c.author}</b>{c.source === "client" ? " (mijoz)" : ""} · <span className="muted">{fmtDateTime(c.at)}</span><div>{c.text}</div></div> })),
              ...v.statusLog.map((c) => ({ at: c.at, el: <div key={"s" + c.id} className="small muted">{fmtDateTime(c.at)} · {c.actor}{c.source === "client_link" ? " (havola orqali)" : ""}: {STATUS[c.from] ?? c.from} → <b>{STATUS[c.to] ?? c.to}</b></div> })),
            ].sort((a, b) => a.at.localeCompare(b.at)).map((x) => x.el)}
          </div>
        </details>
      )}
      <CommentBox itemId={v.id} onDone={onDone} />

      {dlg === "return" && (
        <Modal title="Qaytarish" onClose={() => setDlg("")}>
          <div className="field">
            <label htmlFor="rt">Nima tuzatilsin? (majburiy)</label>
            <textarea id="rt" className="input" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} autoFocus />
          </div>
          {msg?.bad && <div className="err">{msg.t}</div>}
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button className="btn ghost" onClick={() => setDlg("")}>Bekor qilish</button>
            <button className="btn" disabled={busy} onClick={() => (text.trim() ? run(() => requestChanges(v.id, text)) : setMsg({ t: "Bu maydon majburiy.", bad: true }))}>Qaytarish</button>
          </div>
        </Modal>
      )}
      {dlg === "link" && (
        <Modal title="Mijoz tasdiq havolasi" onClose={() => setDlg("")}>
          <p style={{ margin: 0 }} className="small">Havola 7 kun amal qiladi. Mijoz login&apos;siz ochadi, tasdiqlaydi yoki izoh qoldiradi.</p>
          <input className="input" readOnly value={link} onFocus={(e) => e.target.select()} />
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button className="btn" onClick={async () => { await navigator.clipboard.writeText(link).catch(() => {}); setMsg({ t: "Havola nusxalandi — mijozga yuboring." }); setDlg(""); }}>Nusxalash</button>
          </div>
        </Modal>
      )}
      {dlg === "publish" && <PublishPack v={v} busy={busy} onClose={() => setDlg("")} onPublish={(url) => run(() => markPublished(v.id, url))} err={msg?.bad ? msg.t : ""} />}
      {dlg === "delete" && (
        <Modal title="O'chirish" onClose={() => setDlg("")}>
          <p style={{ margin: 0 }}>O&apos;chirilsinmi? Bu amalni qaytarib bo&apos;lmaydi.</p>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button className="btn ghost" onClick={() => setDlg("")}>Bekor qilish</button>
            <button className="btn bad" onClick={async () => { const r = await deleteItem(v.id); if (r.error) setMsg({ t: r.error, bad: true }); else router.push("/kutubxona"); }}>O&apos;chirish</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Assign({ v, overdue, onSaved }: { v: ItemView; overdue: boolean; onSaved: (r: Res) => void }) {
  const [a, setA] = useState(v.assignee ?? "");
  const [d, setD] = useState(v.dueDate ?? "");
  const dirty = a !== (v.assignee ?? "") || d !== (v.dueDate ?? "");
  return (
    <div className="row small" style={{ gap: 10 }}>
      <label className="row" style={{ gap: 6 }}>Mas&apos;ul
        <input className="input" list={`team-${v.id}`} value={a} onChange={(e) => setA(e.target.value)} style={{ width: 200, padding: "7px 10px", fontSize: 14 }} placeholder="—" />
        <datalist id={`team-${v.id}`}>{v.brand.team.map((t) => <option key={t} value={t} />)}</datalist>
      </label>
      <label className="row" style={{ gap: 6 }}>Muddat
        <input className="input" type="date" value={d} onChange={(e) => setD(e.target.value)} style={{ width: 160, padding: "7px 10px", fontSize: 14 }} />
      </label>
      {overdue && <span className="badge bad">Kechikmoqda</span>}
      {dirty && <button className="btn sm" onClick={async () => onSaved(await setAssignment(v.id, a, d))}>Saqlash</button>}
    </div>
  );
}

function CommentBox({ itemId, onDone }: { itemId: number; onDone: () => void }) {
  const [t, setT] = useState("");
  return (
    <form className="row" style={{ gap: 6 }} onSubmit={async (e) => { e.preventDefault(); if (!t.trim()) return; const r = await addComment(itemId, t); if (!r.error) { setT(""); onDone(); } }}>
      <input className="input" value={t} onChange={(e) => setT(e.target.value)} maxLength={1000} placeholder="Izoh yozish…" style={{ flex: 1, padding: "8px 12px", fontSize: 14 }} />
      <button className="btn ghost sm" disabled={!t.trim()}>Yuborish</button>
    </form>
  );
}

function Copy({ text, label }: { text: string; label: string }) {
  const [ok, setOk] = useState(false);
  return <button className="btn ghost sm" disabled={!text} onClick={async () => { await navigator.clipboard.writeText(text).catch(() => {}); setOk(true); setTimeout(() => setOk(false), 1500); }}>{ok ? "Nusxalandi ✓" : label}</button>;
}

/** S15 Joylash paketi (F39) */
function PublishPack({ v, busy, onClose, onPublish, err }: { v: ItemView; busy: boolean; onClose: () => void; onPublish: (url: string) => void; err: string }) {
  const [url, setUrl] = useState("");
  const ig = v.caption?.instagram;
  const tg = v.caption?.telegram?.text as string | undefined;
  const tags = ((ig?.hashtags ?? []) as string[]).join(" ");
  const slides = (v.slides?.slides ?? []) as { png: string }[];
  const mp4 = v.video?.mp4 as string | undefined;
  const bad = url && !/^https:\/\//.test(url);
  return (
    <Modal title="Joylash paketi" onClose={onClose}>
      <div className="small muted">{v.brand.name} · {v.formatLabel} · {v.plannedDate ? `${v.plannedDate.slice(8)}.${v.plannedDate.slice(5, 7)}.${v.plannedDate.slice(0, 4)}` : "sanasiz"}{v.plannedTime ? ` · ${v.plannedTime}` : ""}</div>
      <div className="row" style={{ gap: 8 }}>
        {slides.length > 0 && <a className="btn ghost sm" href={`/api/items/${v.id}/zip`}>⬇ Slaydlar ZIP ({slides.length} PNG)</a>}
        {mp4 && <a className="btn ghost sm" href={`/media/${mp4}`} download>⬇ MP4 video</a>}
        {!slides.length && !mp4 && <span className="notice">Media yo&apos;q — reels uchun videoni Kutubxonaga yuklang.</span>}
      </div>
      {ig?.caption && <div className="caption" style={{ maxHeight: 180, overflow: "auto" }}>{ig.caption}</div>}
      <div className="row" style={{ gap: 8 }}>
        <Copy text={ig?.caption ?? ""} label="Caption nusxalash" />
        <Copy text={tags} label="Hashtaglar nusxalash" />
        {tg && <Copy text={tg} label="Telegram matni" />}
      </div>
      <div className="field">
        <label htmlFor="pu">Joylangan post havolasi (ixtiyoriy)</label>
        <input id="pu" className="input" value={url} onChange={(e) => setUrl(e.target.value.trim())} placeholder="https://www.instagram.com/p/…" />
        {bad && <span className="err">Noto&apos;g&apos;ri format.</span>}
      </div>
      {err && <div className="err">{err}</div>}
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <button className="btn ghost" onClick={onClose}>Yopish</button>
        <button className="btn" disabled={busy || !!bad} onClick={() => onPublish(url)}>✓ Joylandi</button>
      </div>
    </Modal>
  );
}
