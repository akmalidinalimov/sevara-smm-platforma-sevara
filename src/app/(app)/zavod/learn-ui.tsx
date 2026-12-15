"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addRule, approveProposal, dismissProposal, editRule, recomputeLearn, setRuleArchived, startTrainer } from "@/app/zavod-learn-actions";

type Res = { ok?: boolean; error?: string; msg?: string };
type Msg = { ok?: boolean; text: string } | null;

function useAct() {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<Msg>(null);
  const run = (f: () => Promise<Res>, after?: () => void) => start(async () => {
    const r = await f();
    setMsg(r.error ? { text: r.error } : { ok: true, text: r.msg ?? "Saqlandi." });
    if (!r.error) { after?.(); router.refresh(); }
  });
  return { busy, msg, run };
}
const Note = ({ msg, id }: { msg: Msg; id: string }) => msg ? <span className={`notice ${msg.ok ? "ok" : "bad"}`} data-testid={id}>{msg.text}</span> : null;

export function RecomputeButton({ brandId }: { brandId: number }) {
  const a = useAct();
  return (
    <div className="row">
      <button className="btn ghost sm" disabled={a.busy} onClick={() => a.run(() => recomputeLearn(brandId))} data-testid="learn-recompute">↻ Qayta hisoblash</button>
      <Note msg={a.msg} id="learn-msg" />
    </div>
  );
}

export function ProposalCard(p: { brandId: number; id: string; agentLabel: string; text: string; why: string; from: string }) {
  const a = useAct();
  const [edit, setEdit] = useState(false);
  const [text, setText] = useState(p.text);
  return (
    <div className="card" style={{ padding: 14 }} data-testid="learn-proposal">
      <div className="row small" style={{ justifyContent: "space-between" }}>
        <span><span className="badge run">{p.agentLabel}</span> <span className="muted">{p.from === "trener" ? "trener taklifi" : "natijadan"} · {p.why}</span></span>
      </div>
      {edit
        ? <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} style={{ width: "100%", marginTop: 8 }} data-testid="proposal-text" />
        : <p style={{ margin: "8px 0" }} data-notr data-testid="proposal-view">{p.text}</p>}
      <div className="row">
        <button className="btn sm" disabled={a.busy} onClick={() => a.run(() => approveProposal(p.brandId, p.id, edit ? text : undefined))} data-testid="proposal-approve">✓ Tasdiqlash</button>
        {!edit && <button className="btn ghost sm" onClick={() => setEdit(true)} data-testid="proposal-edit">Tahrirlash</button>}
        <button className="btn ghost sm" disabled={a.busy} onClick={() => a.run(() => dismissProposal(p.brandId, p.id))} data-testid="proposal-dismiss">Rad etish</button>
        <Note msg={a.msg} id="proposal-msg" />
      </div>
    </div>
  );
}

export function RuleRow(p: { brandId: number; id: number; agentLabel: string; text: string; origin: string; date: string; archived: boolean }) {
  const a = useAct();
  const [edit, setEdit] = useState(false);
  const [text, setText] = useState(p.text);
  return (
    <div className="row" style={{ justifyContent: "space-between", borderTop: "1px solid var(--line)", paddingTop: 10, opacity: p.archived ? 0.6 : 1 }} data-testid={p.archived ? "rule-archived" : "rule-row"}>
      <div style={{ flex: "1 1 320px" }}>
        <div className="small muted"><span className="badge">{p.agentLabel}</span> {p.origin} · {p.date}</div>
        {edit
          ? <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} style={{ width: "100%", marginTop: 6 }} data-testid="rule-text" />
          : <div style={{ marginTop: 4 }} data-notr>{p.text}</div>}
      </div>
      <div className="row">
        {p.archived
          ? <button className="btn ghost sm" disabled={a.busy} onClick={() => a.run(() => setRuleArchived(p.brandId, p.id, false))} data-testid="rule-restore">↩ Qaytarish</button>
          : edit
            ? <><button className="btn sm" disabled={a.busy} onClick={() => a.run(() => editRule(p.brandId, p.id, text), () => setEdit(false))} data-testid="rule-save">Saqlash</button>
                <button className="btn ghost sm" onClick={() => { setEdit(false); setText(p.text); }}>Bekor</button></>
            : <><button className="btn ghost sm" onClick={() => setEdit(true)} data-testid="rule-edit">Tahrirlash</button>
                <button className="btn ghost sm" disabled={a.busy} onClick={() => a.run(() => setRuleArchived(p.brandId, p.id, true))} data-testid="rule-archive">O&apos;chirish</button></>}
        <Note msg={a.msg} id="rule-msg" />
      </div>
    </div>
  );
}

export function AddRuleForm({ brandId, agents }: { brandId: number; agents: { key: string; label: string }[] }) {
  const a = useAct();
  const [agent, setAgent] = useState(agents[0]?.key ?? "cf-ideagen");
  const [text, setText] = useState("");
  return (
    <div className="grid" style={{ gap: 8 }} data-testid="rule-add">
      <div className="row">
        <select value={agent} onChange={(e) => setAgent(e.target.value)} data-testid="rule-add-agent">
          {agents.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
        </select>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Masalan: Har karuselda oxirgi slayd — Direct'ga chaqiruv" style={{ flex: "1 1 280px" }} data-testid="rule-add-text" />
        <button className="btn sm" disabled={a.busy} onClick={() => a.run(() => addRule(brandId, agent, text), () => setText(""))} data-testid="rule-add-save">+ Qoida qo&apos;shish</button>
      </div>
      <Note msg={a.msg} id="rule-add-msg" />
    </div>
  );
}

export function TrainerButton({ brandId, busy, enough }: { brandId: number; busy: boolean; enough: boolean }) {
  const a = useAct();
  const router = useRouter();
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(t);
  }, [busy, router]);
  return (
    <div className="row">
      <button className="btn" disabled={a.busy || busy} onClick={() => a.run(() => startTrainer(brandId))} data-testid="trainer-start">
        {busy ? "Trener ishlayapti…" : "🎓 Trenerdan xulosa olish"}
      </button>
      {!enough && <span className="muted small">Kamida 3 ta natija kerak</span>}
      <Note msg={a.msg} id="trainer-msg" />
    </div>
  );
}
