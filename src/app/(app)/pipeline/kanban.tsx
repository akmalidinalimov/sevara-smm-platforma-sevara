"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Modal from "@/components/modal";
import { FORMAT_IC, STATUS, STATUS_COLOR } from "@/lib/labels";
import { moveStatus, sendToClient } from "@/app/workflow-actions";

type It = { id: number; title: string; format: string; status: string; running: boolean; failed: boolean; date: string | null; assignee: string | null; due: string | null; brandId: number; brand: string; clientApproval: boolean; color: string; cover: string | null };
const COLS = ["idea", "draft", "in_review", "client_review", "changes_requested", "approved", "published"];
const TRANS: Record<string, string[]> = {
  idea: [], draft: ["in_review"], changes_requested: ["in_review"], in_review: ["client_review", "approved", "changes_requested"],
  client_review: ["approved", "changes_requested"], approved: ["published", "draft"], published: [],
};
const ini = (s: string) => s.replace(/\(.*?\)/g, "").trim().split(/\s+/).map((x) => x[0]).join("").slice(0, 2).toUpperCase();

export default function Kanban({ items: init, today }: { items: It[]; today: string }) {
  const [items, setItems] = useState(init);
  const [prev, setPrev] = useState(init);
  if (prev !== init) { setPrev(init); setItems(init); }
  const [sel, setSel] = useState<number[]>([]);
  const [over, setOver] = useState<string | null>(null);
  const [ask, setAsk] = useState<{ id: number; to: string } | null>(null);
  const [text, setText] = useState("");
  const [toast, setToast] = useState<{ t: string; bad?: boolean } | null>(null);
  const [link, setLink] = useState("");
  const router = useRouter();
  const say = (t: string, bad?: boolean) => { setToast({ t, bad }); setTimeout(() => setToast(null), 3500); };

  const move = async (id: number, to: string, comment?: string) => {
    const it = items.find((x) => x.id === id);
    if (!it || it.status === to) return;
    if (!TRANS[it.status]?.includes(to)) return say(`${STATUS[it.status]} → ${STATUS[to]} o'tishi mumkin emas`, true);
    if (to === "published") return router.push(`/kontent/${id}`); // joylash paketi orqali
    if (to === "changes_requested" && !comment) { setAsk({ id, to }); return; }
    if (to === "client_review") {
      const r = await sendToClient([id]);
      if (r.error) return say(r.error, true);
      setLink(new URL(r.url!, window.location.origin).toString());
      router.refresh();
      return;
    }
    setItems(items.map((x) => (x.id === id ? { ...x, status: to } : x)));
    const r = await moveStatus(id, to, comment);
    if (r.error) say(r.error, true); else say(r.msg ?? "Saqlandi.");
    router.refresh();
  };
  const selItems = items.filter((x) => sel.includes(x.id));

  return (
    <>
      {toast && <div className={`notice ${toast.bad ? "bad" : "ok"}`} style={{ position: "fixed", bottom: 20, right: 20, zIndex: 40, maxWidth: 420 }}>{toast.t}</div>}
      {sel.length > 0 && (
        <div className="card row" style={{ justifyContent: "space-between", marginBottom: 10, position: "sticky", top: 8, zIndex: 5 }}>
          <span className="small">{sel.length} ta tanlangan</span>
          <div className="row">
            <button className="btn ghost sm" onClick={() => setSel([])}>Bekor qilish</button>
            <button className="btn sm" onClick={async () => {
              if (new Set(selItems.map((x) => x.brandId)).size > 1) return say("Bitta havolaga faqat bitta brend kontentlari", true);
              const r = await sendToClient(sel);
              if (r.error) return say(r.error, true);
              setSel([]);
              setLink(new URL(r.url!, window.location.origin).toString());
              router.refresh();
            }}>🔗 Mijozga yuborish</button>
          </div>
        </div>
      )}
      <div style={{ display: "grid", gridAutoFlow: "column", gridAutoColumns: "minmax(150px,1fr)", gap: 10, overflowX: "auto", paddingBottom: 10 }} className="kanban">
        {COLS.map((c) => {
          const list = items.filter((x) => x.status === c);
          return (
            <div key={c} data-col={c} className={`kcol ${over === c ? "over" : ""}`}
              onDragOver={(e) => { e.preventDefault(); setOver(c); }} onDragLeave={() => setOver((o) => (o === c ? null : o))}
              onDrop={(e) => { e.preventDefault(); setOver(null); void move(Number(e.dataTransfer.getData("text/plain")), c); }}>
              <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
                <span className="st"><i style={{ background: STATUS_COLOR[c] }} />{STATUS[c]}</span>
                <span className="badge">{list.length}</span>
              </div>
              <div className="grid" style={{ gap: 8 }}>
                {list.map((i) => {
                  const late = i.due && i.due < today && !["approved", "published"].includes(i.status);
                  return (
                    <div key={i.id} className="kcard" draggable={!i.running} onDragStart={(e) => e.dataTransfer.setData("text/plain", String(i.id))} style={{ borderTopColor: i.color }}>
                      <div className="row" style={{ justifyContent: "space-between", flexWrap: "nowrap" }}>
                        <span className="small muted" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{FORMAT_IC[i.format]} {i.brand}</span>
                        {(i.status === "in_review" || i.status === "client_review") && i.clientApproval && (
                          <input type="checkbox" aria-label="Tanlash" checked={sel.includes(i.id)} onChange={(e) => setSel(e.target.checked ? [...sel, i.id] : sel.filter((x) => x !== i.id))} />
                        )}
                      </div>
                      {i.cover && <img src={`/media/${i.cover}`} alt="" draggable={false} style={{ width: "100%", aspectRatio: "4/5", objectFit: "cover", borderRadius: 8 }} />}
                      <Link href={`/kontent/${i.id}`} draggable={false} style={{ fontWeight: 600, fontSize: 14, lineHeight: 1.3 }}>{i.title}</Link>
                      <div className="row small" style={{ gap: 6 }}>
                        {i.date && <span className="muted">🗓 {i.date.slice(8)}.{i.date.slice(5, 7)}</span>}
                        {i.running && <span className="badge run">⏳ ishlayapti</span>}
                        {i.failed && <span className="badge bad">xato</span>}
                        {i.assignee && <span className="badge" title={i.assignee}>{ini(i.assignee)}</span>}
                        {i.due && <span className={`badge ${late ? "bad" : ""}`}>⏰ {i.due.slice(8)}.{i.due.slice(5, 7)}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      {ask && (
        <Modal title="Qaytarish" onClose={() => setAsk(null)}>
          <div className="field"><label htmlFor="kt">Nima tuzatilsin? (majburiy)</label><textarea id="kt" className="input" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} autoFocus /></div>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button className="btn ghost" onClick={() => setAsk(null)}>Bekor qilish</button>
            <button className="btn" disabled={!text.trim()} onClick={async () => { const a = ask; setAsk(null); setText(""); await move(a.id, a.to, text); }}>Qaytarish</button>
          </div>
        </Modal>
      )}
      {link && (
        <Modal title="Mijoz tasdiq havolasi" onClose={() => setLink("")}>
          <p className="small" style={{ margin: 0 }}>Havola 7 kun amal qiladi. Mijoz login&apos;siz ochadi, tasdiqlaydi yoki izoh qoldiradi.</p>
          <input className="input" readOnly value={link} onFocus={(e) => e.target.select()} />
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button className="btn" onClick={async () => { await navigator.clipboard.writeText(link).catch(() => {}); setLink(""); say("Havola nusxalandi — mijozga yuboring."); }}>Nusxalash</button>
          </div>
        </Modal>
      )}
    </>
  );
}
