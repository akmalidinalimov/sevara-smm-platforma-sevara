"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { approveDnkAction, discardDnk, redoDnk, saveAnswers, toggleChain } from "@/app/goyalar-actions";
import { STEPS, answeredCount, ALL_FIELDS, type QField } from "@/lib/goyalar";
import { Ico } from "../icons";
import { Toast, useAct, useLive } from "../p1-ui";

type Data = { id: number; slug: string; answers: Record<string, string>; draft: string; dnk: string; dnkAt: string | null; running: boolean; failed: boolean; enabled: boolean } | null;
const split = (v: string) => (v ? v.split(", ").filter(Boolean) : []);

export default function Wizard({ data }: { data: Data }) {
  const [a, setA] = useState<Record<string, string>>(data?.answers ?? {});
  const [step, setStep] = useState(0);
  const { busy, toast, act } = useAct();
  const r = useRouter();
  useLive(!!data?.running);
  const set = (k: string, v: string) => setA({ ...a, [k]: v });
  const filled = (k: number) => STEPS[k].f.some((f) => (a[f.k] ?? "").trim());
  const n = answeredCount(a);
  const s = STEPS[step];
  const save = () => act(() => saveAnswers(data?.id ?? null, a)).then((res) => { if (!res.error && !data && res.slug) r.push(`/studio/savolnoma?brand=${res.slug}`); });
  return (
    <>
      <Toast text={toast} />
      {data && (
        <div className="st-panel p1-tog" style={{ marginTop: 0 }} data-testid="p1-chain">
          <span className={`dot ${data.enabled ? "on" : ""}`} aria-hidden />
          <div style={{ flex: 1, minWidth: 0 }}><b>{data.enabled ? "Zanjir yoqilgan" : "Zanjir pauzada"}</b>
            <div className="p1-hint" style={{ margin: 0 }}>{data.enabled ? "G'oya, ssenariy va haftalik reja shu brendda ishlaydi." : "Bu brendda agentlar hech narsa yozmaydi."}</div></div>
          <button className={`st-btn ${data.enabled ? "" : "pri"}`} disabled={busy} onClick={() => act(() => toggleChain(data.id))} data-testid="p1-chain-toggle">
            <Ico n={data.enabled ? "x" : "play"} s="s" />{data.enabled ? "Pauzaga qo'yish" : "Zanjirni yoqish"}</button>
        </div>
      )}
      <div className="st-panel" data-testid="p1-wizard">
        <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}><span className="p1-big">{n}</span><span className="muted">/ {ALL_FIELDS.length} savolga javob berildi</span></div>
        <div className="p1-prog" aria-hidden><i style={{ width: `${Math.round((n / ALL_FIELDS.length) * 100)}%` }} /></div>
        <div className="p1-steps" role="tablist" aria-label="Qadamlar" style={{ marginTop: 12 }}>
          {STEPS.map((x, k) => <button key={k} role="tab" aria-selected={step === k} className={`${step === k ? "on" : ""} ${filled(k) ? "done" : ""}`} onClick={() => setStep(k)} data-testid="p1-step"><i>{filled(k) && step !== k ? <Ico n="check" s="xs" /> : k + 1}</i>{x.t}</button>)}
        </div>
        <h3 style={{ margin: "4px 0 2px" }}>{step + 1}. {s.t}</h3>
        <p className="p1-hint" style={{ margin: 0 }}>{s.n}</p>
        {s.f.map((f) => <Field key={f.k} f={f} v={a[f.k] ?? ""} on={(v) => set(f.k, v)} />)}
        <div className="st-row" style={{ marginTop: 16 }}>
          {step > 0 && <button className="st-btn" onClick={() => setStep(step - 1)}><Ico n="left" s="s" />Orqaga</button>}
          {step < STEPS.length - 1 && <button className="st-btn" onClick={() => setStep(step + 1)} data-testid="p1-next">Keyingi<Ico n="right" s="s" /></button>}
          <button className="st-btn pri" style={{ marginLeft: "auto" }} disabled={busy} onClick={save} data-testid="p1-q-save"><Ico n="check" s="s" />{data ? "Saqlash" : "Brendni ochish"}</button>
        </div>
      </div>
      {data && (
        <div className="st-panel" data-testid="p1-dnk"><h3><Ico n="text" s="s" />Brend DNK{data.dnkAt && <span className="st-tag">{data.dnkAt.slice(8, 10)}.{data.dnkAt.slice(5, 7)}.{data.dnkAt.slice(0, 4)}</span>}</h3>
          {data.running ? <p className="muted" data-testid="p1-dnk-running"><span className="p1-spin"><Ico n="undo" s="s" /></span> Claude DNK qoralamasini yozyapti, 1–3 daqiqa…</p>
            : data.draft ? <>
              <p className="p1-hint" style={{ margin: 0 }}>Yangi qoralama — ko&apos;rib chiqing. Saqlaganingizdan keyin zanjir shuni o&apos;qiydi.</p>
              <div className="p1-dnk" data-testid="p1-dnk-draft">{data.draft}</div>
              <div className="st-row"><button className="st-btn" disabled={busy} onClick={() => act(() => discardDnk(data.id))} data-testid="p1-dnk-discard">Bekor</button>
                <button className="st-btn pri" disabled={busy} onClick={() => act(() => approveDnkAction(data.id))} data-testid="p1-dnk-save"><Ico n="check" s="s" />Saqlash</button></div>
            </> : <>
              {data.failed && <p className="p1-err">Oxirgi urinish o&apos;xshamadi — qayta bosing.</p>}
              {data.dnk ? <details><summary className="p1-hint" style={{ cursor: "pointer" }}>Hozirgi DNK ({data.dnk.length} belgi)</summary><div className="p1-dnk">{data.dnk}</div></details>
                : <p className="muted" style={{ margin: 0 }}>Bu brendda DNK hali yo&apos;q.</p>}
            </>}
          {!data.running && !data.draft && <button className="st-btn dark" style={{ width: "100%", marginTop: 12 }} disabled={busy} onClick={() => act(() => redoDnk(data.id))} data-testid="p1-dnk-redo"><Ico n="spark" s="s" />DNK&apos;ni qayta yozish</button>}
        </div>
      )}
    </>
  );
}

function Field({ f, v, on }: { f: QField; v: string; on: (v: string) => void }) {
  const id = `q-${f.k}`;
  if (f.t === "text") return <div className="p1-f"><label htmlFor={id}>{f.l}{f.req && " *"}</label><input id={id} type="text" value={v} placeholder={f.ph} onChange={(e) => on(e.target.value)} data-testid={`p1-q-${f.k}`} /></div>;
  if (f.t === "ta") return <div className="p1-f"><label htmlFor={id}>{f.l}{f.req && " *"}</label><textarea id={id} className="p1-ta" value={v} placeholder={f.ph} onChange={(e) => on(e.target.value)} data-testid={`p1-q-${f.k}`} /></div>;
  const sel = f.t === "many" ? split(v) : v ? [v] : [];
  return (
    <div className="p1-f" role="group" aria-labelledby={id}><span className="l" id={id}>{f.l}{f.t === "many" && <span className="muted" style={{ fontWeight: 500 }}> · bir nechtasi</span>}</span>
      <div className="p1-opt">{f.o!.map((o) => {
        const onn = sel.includes(o);
        return <button key={o} className={onn ? "on" : ""} aria-pressed={onn} data-testid={`p1-q-${f.k}`}
          onClick={() => on(f.t === "many" ? (onn ? sel.filter((x) => x !== o) : [...sel, o]).join(", ") : onn ? "" : o)}>{o}</button>;
      })}</div>
    </div>
  );
}
