"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addFocus, addProject, archiveProject, setHours, toggleFocus } from "@/app/project-actions";

type Focus = { text: string; done: boolean };

export default function ProjectCard(props: { p: { id: number; name: string; icon: string; kind: string; brands: string[] }; week: string; focus: Focus[]; hoursPlan: number | null; hoursFact: number | null; children?: React.ReactNode }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [plan, setPlan] = useState(props.hoursPlan == null ? "" : String(props.hoursPlan));
  const [fact, setFact] = useState(props.hoursFact == null ? "" : String(props.hoursFact));
  const run = (f: () => Promise<{ ok?: boolean; error?: string }>, after?: () => void) => start(async () => { const r = await f(); setErr(r.error ?? null); if (!r.error) { after?.(); router.refresh(); } });
  const done = props.focus.filter((f) => f.done).length;
  return (
    <div className="card" data-testid="project" data-kind={props.p.kind} style={{ display: "grid", gap: 12 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h3 style={{ margin: 0 }}>{props.p.icon} <span data-notr={props.p.kind === "other" ? "" : undefined}>{props.p.name}</span></h3>
        {props.p.kind === "other" && <button className="linkish" onClick={() => run(() => archiveProject(props.p.id))}>o&apos;chirish</button>}
      </div>
      {props.p.brands.length > 0 && <div>{props.p.brands.map((b) => <span key={b} className="pill" data-notr>{b}</span>)}</div>}
      {props.children}
      <div>
        <div className="row" style={{ justifyContent: "space-between" }}><b className="small">Bu hafta fokus</b><span className="badge" data-testid="focus-count">{done}/{props.focus.length}</span></div>
        <div style={{ display: "grid", gap: 4, marginTop: 6 }}>
          {props.focus.map((f, i) => (
            <label key={i} className="row small" style={{ gap: 8, minHeight: 32, flexWrap: "nowrap" }} data-testid="focus-item">
              <input type="checkbox" checked={f.done} disabled={busy} onChange={() => run(() => toggleFocus(props.p.id, props.week, i))} style={{ width: 20, height: 20 }} />
              <span data-notr style={{ textDecoration: f.done ? "line-through" : undefined, flex: 1 }}>{f.text}</span>
              <button type="button" className="linkish" aria-label="O'chirish" onClick={(e) => { e.preventDefault(); run(() => toggleFocus(props.p.id, props.week, i, true)); }}>✕</button>
            </label>
          ))}
        </div>
        {props.focus.length < 3 && (
          <form className="row" style={{ marginTop: 6, flexWrap: "nowrap" }} onSubmit={(e) => { e.preventDefault(); run(() => addFocus(props.p.id, props.week, text), () => setText("")); }}>
            <input className="input" style={{ padding: "8px 10px" }} placeholder="Fokus qo'shish…" value={text} onChange={(e) => setText(e.target.value)} maxLength={80} data-testid="focus-input" />
            <button className="btn sm" disabled={busy || !text.trim()} data-testid="focus-add">+</button>
          </form>
        )}
      </div>
      <form className="row small" style={{ alignItems: "flex-end" }} onSubmit={(e) => { e.preventDefault(); run(() => setHours(props.p.id, props.week, plan, fact)); }}>
        <div className="field" style={{ width: 90 }}><label>Soat reja</label><input className="input" inputMode="numeric" value={plan} onChange={(e) => setPlan(e.target.value)} data-testid="hours-plan" /></div>
        <div className="field" style={{ width: 90 }}><label>Soat fakt</label><input className="input" inputMode="numeric" value={fact} onChange={(e) => setFact(e.target.value)} data-testid="hours-fact" /></div>
        <button className="btn ghost sm" disabled={busy} data-testid="hours-save">Saqlash</button>
      </form>
      {err && <div className="notice bad small" data-testid="project-err">{err}</div>}
    </div>
  );
}

export function AddProject({ brands }: { brands: { id: number; name: string }[] }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [ids, setIds] = useState<number[]>([]);
  const [err, setErr] = useState<string | null>(null);
  if (!open) return <button className="card" style={{ borderStyle: "dashed", cursor: "pointer", minHeight: 120, font: "inherit", fontWeight: 700 }} onClick={() => setOpen(true)} data-testid="project-add">+ Loyiha</button>;
  return (
    <div className="card" style={{ display: "grid", gap: 10 }}>
      <div className="field"><label htmlFor="pn">Loyiha nomi</label><input id="pn" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} data-testid="project-name" /></div>
      <div className="chips">{brands.map((b) => <button key={b.id} type="button" className={`chip ${ids.includes(b.id) ? "on" : ""}`} onClick={() => setIds((x) => (x.includes(b.id) ? x.filter((y) => y !== b.id) : [...x, b.id]))}>{b.name}</button>)}</div>
      {err && <div className="notice bad small">{err}</div>}
      <div className="row">
        <button className="btn sm" disabled={busy} onClick={() => start(async () => { const r = await addProject(name, ids); setErr(r.error ?? null); if (!r.error) { setOpen(false); setName(""); router.refresh(); } })} data-testid="project-save">Qo&apos;shish</button>
        <button className="btn ghost sm" onClick={() => setOpen(false)}>Bekor qilish</button>
      </div>
    </div>
  );
}
