"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Modal from "@/components/modal";
import { FORMAT, FORMAT_IC, PURPOSE, STATUS, STATUS_COLOR } from "@/lib/labels";
import { deletePlanItem, moveItemDate, produceItems, startPlanAction } from "@/app/smm-actions";

type Item = { id: number; date: string | null; time: string | null; timeReason: string | null; format: string; pillar: string; title: string; hook: string; status: string; chain: string; purpose: string | null };
type Run = { id: number; status: string; progress: number; stage: string | null; error: string | null; month: string } | null;
type Strategy = {
  goal?: string; audience_focus?: string; notes?: string;
  kpis?: { name: string; target: string; why: string }[];
  pillars?: { name: string; share_pct: number; purpose: string }[];
  key_dates?: { date: string; name: string; idea: string }[];
  campaigns?: { name: string; start: string; end: string; offer: string; status: string }[];
} | null;
type Pkg = { posts: number; reels: number; stories: number };

const W = ["Yak", "Du", "Se", "Chor", "Pay", "Ju", "Sha"];
const dlabel = (d: string | null) => (d ? `${d.slice(8, 10)}.${d.slice(5, 7)} ${W[new Date(d + "T00:00:00Z").getUTCDay()]}` : "—");

export default function PlanView({ brandId, month, pkg, have, strategy, items }: { brandId: number; month: string; pkg: Pkg; have: Pkg; strategy: Strategy; items: Item[] }) {
  const [run, setRun] = useState<Run>(null);
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [sel, setSel] = useState<number[]>([]);
  const [confirm, setConfirm] = useState(false);
  const router = useRouter();

  const load = useCallback(async () => {
    const r = await fetch(`/api/brands/${brandId}/plan`, { cache: "no-store" });
    if (r.ok) setRun(await r.json());
  }, [brandId]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);
  const working = run && ["queued", "running"].includes(run.status);
  useEffect(() => {
    if (!working) return;
    const t = setTimeout(async () => {
      await load();
    }, 1500);
    return () => clearTimeout(t);
  }, [run, working, load]);
  const [prevStatus, setPrevStatus] = useState<string | null>(null);
  if (run && run.status !== prevStatus) {
    setPrevStatus(run.status);
    if (prevStatus && ["queued", "running"].includes(prevStatus) && run.status === "succeeded") router.refresh();
  }

  const generate = async () => {
    setConfirm(false);
    const r = await startPlanAction(brandId, month);
    setMsg(r.error ? { t: r.error, bad: true } : { t: r.msg ?? "" });
    await load();
  };
  const ideaIds = items.filter((i) => i.status === "idea" && i.chain !== "running").map((i) => i.id);
  const pc = (a: number, b: number) => <b style={{ color: a === b ? "var(--ok)" : a > b ? "var(--warn)" : undefined }}>{a}/{b}</b>;

  return (
    <div className="grid" style={{ marginBottom: 16 }}>
      <div className="card row" style={{ justifyContent: "space-between" }}>
        <div className="small">
          Paket: Post/karusel {pc(have.posts, pkg.posts)} · Reels {pc(have.reels, pkg.reels)} · Stories {pc(have.stories, pkg.stories)}
        </div>
        <button className="btn" disabled={!!working} onClick={() => (items.length ? setConfirm(true) : generate())}>
          ✨ {items.length ? "Rejani qayta yaratish" : "Oylik reja yaratish"}
        </button>
      </div>
      {confirm && (
        <Modal title="Rejani qayta yaratish" onClose={() => setConfirm(false)}>
          <p style={{ margin: 0 }}>Reja qayta yaratilsinmi? Faqat &quot;G&apos;oya&quot; holatidagi bandlar almashtiriladi, qolganlari saqlanadi.</p>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button className="btn ghost" onClick={() => setConfirm(false)}>Bekor qilish</button>
            <button className="btn" onClick={generate}>Qayta yaratish</button>
          </div>
        </Modal>
      )}
      {working && run && (
        <div className="card grid" style={{ gap: 6 }}>
          <div className="bar"><i style={{ width: `${Math.max(3, run.progress)}%` }} /></div>
          <div className="small muted">Strateg · {run.month} · {run.stage} · {run.progress}%</div>
        </div>
      )}
      {run?.status === "failed" && run.month === month && <div className="notice bad">Strateg xato bilan tugadi: {run.error}</div>}
      {msg && <div className={`notice ${msg.bad ? "bad" : "ok"}`}>{msg.t}</div>}

      {strategy && (
        <details className="card" open={false}>
          <summary style={{ cursor: "pointer" }}><b>Oy strategiyasi:</b> {strategy.goal}</summary>
          <div className="grid" style={{ gap: 12, marginTop: 12 }}>
            {strategy.audience_focus && <div className="small"><b>Auditoriya fokusi:</b> {strategy.audience_focus}</div>}
            {!!strategy.kpis?.length && (
              <div className="kpis">
                {strategy.kpis.map((k, i) => <div key={i}><b>{k.name}</b>: {k.target}<div className="muted small">{k.why}</div></div>)}
              </div>
            )}
            {!!strategy.pillars?.length && <div>{strategy.pillars.map((p, i) => <span key={i} className="pill" title={p.purpose}>{p.name} · {p.share_pct}%</span>)}</div>}
            {!!strategy.key_dates?.length && (
              <div className="small"><b>Muhim sanalar:</b> {strategy.key_dates.map((d) => `${d.date} — ${d.name}`).join(" · ")}</div>
            )}
            {!!strategy.campaigns?.length && (
              <div className="small"><b>Kampaniyalar:</b> {strategy.campaigns.map((c) => `${c.name} (${c.start}–${c.end}): ${c.offer}${c.status ? ` [${c.status}]` : ""}`).join(" · ")}</div>
            )}
          </div>
        </details>
      )}

      {items.length === 0 ? (
        <div className="card muted">Bu oy uchun reja yo&apos;q. &quot;Oylik reja yaratish&quot; ni bosing.</div>
      ) : (
        <div className="card" style={{ padding: 0, overflowX: "auto" }}>
          <div className="row" style={{ padding: "12px 14px", justifyContent: "space-between", borderBottom: "1px solid var(--line)" }}>
            <span className="small muted">{sel.length ? `${sel.length} ta tanlangan` : "Yaratish uchun bandlarni belgilang"}</span>
            <div className="row" style={{ gap: 6 }}>
              <button className="btn sm" disabled={!sel.length} onClick={async () => {
                const r = await produceItems(sel);
                setMsg(r.error ? { t: r.error, bad: true } : { t: r.msg ?? "" });
                setSel([]);
                router.refresh();
              }}>▶ Ishlab chiqarishga yuborish</button>
              <button className="btn sm ghost" disabled={!sel.length} title="Kechki oynada (Sozlamalar → Ish tartibi) o'zi ishlaydi — kunduzgi limit tejaladi" onClick={async () => {
                const r = await produceItems(sel, "night");
                setMsg(r.error ? { t: r.error, bad: true } : { t: r.msg ?? "" });
                setSel([]);
                router.refresh();
              }}>🌙 Kechasi</button>
            </div>
          </div>
          <table className="tbl cards">
            <thead>
              <tr>
                <th><input type="checkbox" aria-label="Hammasini tanlash" checked={sel.length > 0 && sel.length === ideaIds.length} onChange={(e) => setSel(e.target.checked ? ideaIds : [])} /></th>
                <th>Sana</th><th>Vaqt</th><th>Format</th><th>Ustun</th><th>Mavzu</th><th>Hook</th><th>Holat</th><th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id}>
                  <td>{ideaIds.includes(i.id) && <input type="checkbox" aria-label="Tanlash" checked={sel.includes(i.id)} onChange={(e) => setSel(e.target.checked ? [...sel, i.id] : sel.filter((x) => x !== i.id))} />}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <label style={{ cursor: "pointer" }} title="Sanani o'zgartirish">
                      {dlabel(i.date)}
                      <input type="date" value={i.date ?? ""} min={`${month}-01`} style={{ width: 0, height: 0, opacity: 0, border: 0, padding: 0 }} onChange={async (e) => {
                        const r = await moveItemDate(i.id, e.target.value);
                        setMsg(r.error ? { t: r.error, bad: true } : { t: r.msg ?? "" });
                        router.refresh();
                      }} />
                    </label>
                  </td>
                  <td title={i.timeReason ?? ""} style={{ whiteSpace: "nowrap" }}>{i.time ?? "—"}</td>
                  <td style={{ whiteSpace: "nowrap" }}>{FORMAT_IC[i.format]} {FORMAT[i.format] ?? i.format}</td>
                  <td><span className="pill">{i.pillar || "—"}</span>{i.purpose && <div className="muted small">{PURPOSE[i.purpose] ?? i.purpose}</div>}</td>
                  <td style={{ minWidth: 220 }}><Link href={`/kontent/${i.id}`} style={{ fontWeight: 600 }}>{i.title}</Link></td>
                  <td className="small muted" style={{ minWidth: 180 }}>{i.hook}</td>
                  <td>
                    <span className="st"><i style={{ background: STATUS_COLOR[i.status] }} />{i.chain === "running" ? "Yaratilmoqda…" : STATUS[i.status] ?? i.status}</span>
                  </td>
                  <td className="num">
                    {i.status === "idea" && i.chain !== "running" && (
                      <button className="btn ghost sm" title="O'chirish" onClick={async () => {
                        if (!window.confirm("O'chirilsinmi? Bu amalni qaytarib bo'lmaydi.")) return;
                        await deletePlanItem(i.id);
                        router.refresh();
                      }}>🗑</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
