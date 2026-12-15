"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { adBudgetToFinance, createAdCreative, createAdPlan } from "@/app/m11-actions";

type Copy = { primary: string; headline: string; cta: string };
export type AdResult = {
  summary?: string;
  audiences?: { key: string; name: string; age: string; gender: string; geo: string; interests: string; why: string }[];
  creatives?: { n: number; format: string; hook: string; visual: string; product: string; audience: string; copies: Copy[] }[];
  budget_plan?: { monthly: number; currency: string; daily: number; week1_test: string; from_week2: string } | null;
  kpis?: { name: string; target: string }[];
  stop_rule?: string;
  policy_check?: { rule: string; ok: boolean; note: string }[];
  risks?: { problem: string; why: string; fix: string }[];
  made?: Record<string, number>;
  expenseId?: number;
  check_issues?: string[];
};
const GOALS: [string, string][] = [["messages", "Direct'ga yozish"], ["sales", "Sotuv"], ["awareness", "Tanishuv"]];
const GENDER: Record<string, string> = { female: "Ayol", male: "Erkak", all: "Hammasi" };
const FMT: Record<string, string> = { carousel: "Karusel", reels: "Reels", stories: "Stories" };
const money = (n: number, c: string) => (c === "USD" ? `$${n.toLocaleString("en-US")}` : `${n.toLocaleString("ru-RU").replace(/ /g, " ")} so'm`);

export default function AdsTab(props: {
  brandId: number;
  month: string;
  products: { id: number; name: string }[];
  plan: { id: number; goal: string; budget: number | null; currency: string; productNames: string[]; result: AdResult; at: string } | null;
  run: { status: string; progress: number; stage: string | null; error: string | null } | null;
}) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);
  const [goal, setGoal] = useState("messages");
  const [prods, setProds] = useState<number[]>([]);
  const [budget, setBudget] = useState("");
  const [cur, setCur] = useState("UZS");
  const [note, setNote] = useState("");
  const running = props.run && ["queued", "running"].includes(props.run.status);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => router.refresh(), 2500);
    return () => clearInterval(t);
  }, [running, router]);
  const say = (r: { ok?: boolean; error?: string; msg?: string }) => { setMsg(r.error ? { text: r.error } : { ok: true, text: r.msg ?? "Saqlandi." }); router.refresh(); };
  const toggle = (id: number) => setProds((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 3 ? p : [...p, id]));
  const r = props.plan?.result ?? null;
  const ready = r && r.creatives?.length;

  return (
    <div className="grid" data-testid="ads-tab" style={{ gridTemplateColumns: "minmax(0,1fr)" }}>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Reklama strategiyasi</h3>
        <p className="muted small" style={{ marginTop: 0 }}>Agent reja tuzadi: auditoriya, 3 kreativ, matnlar, budjet taqsimoti. Reklamani Ads Manager&apos;da o&apos;zingiz ishga tushirasiz (avto joylash keyingi bosqichda).</p>
        <div className="grid" style={{ gap: 12 }}>
          <div className="field">
            <label>Maqsad</label>
            <div className="seg">
              {GOALS.map(([k, l]) => (
                <button key={k} type="button" className={`chip ${goal === k ? "on" : ""}`} onClick={() => setGoal(k)} data-testid={`goal-${k}`}>{l}</button>
              ))}
            </div>
          </div>
          <div className="field">
            <label>Mahsulotlar (Mahsulot bankidan, 1–3 ta)</label>
            {props.products.length === 0 ? <div className="notice">Mahsulot banki bo&apos;sh — avval Brend profili → Mahsulotlar.</div> : (
              <div className="chips">
                {props.products.map((p) => (
                  <button key={p.id} type="button" className={`chip ${prods.includes(p.id) ? "on" : ""}`} onClick={() => toggle(p.id)} data-testid="ad-product">{prods.includes(p.id) ? "✓ " : ""}{p.name}</button>
                ))}
              </div>
            )}
          </div>
          <div className="row" style={{ alignItems: "flex-end" }}>
            <div className="field" style={{ flex: "1 1 200px" }}>
              <label htmlFor="budget">Oylik budjet (ixtiyoriy)</label>
              <input id="budget" className="input" inputMode="numeric" placeholder="bo'sh qoldirish mumkin" value={budget} onChange={(e) => setBudget(e.target.value)} data-testid="ad-budget" />
            </div>
            <select className="input" style={{ width: 110 }} value={cur} onChange={(e) => setCur(e.target.value)} aria-label="Valyuta">
              <option value="UZS">so&apos;m</option><option value="USD">$</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="note">Izoh</label>
            <input id="note" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="masalan: yangi yil oldidan" />
          </div>
          <div className="row">
            <button className="btn" data-testid="ad-run" disabled={busy || !!running}
              onClick={() => start(async () => say(await createAdPlan(props.brandId, { month: props.month, goal, productIds: prods, budget, currency: cur, note })))}>
              {running ? `Strategiya tuzilmoqda… ${props.run!.progress}%` : "Strategiya tuzish"}
            </button>
          </div>
        </div>
        {running && <div className="bar" style={{ marginTop: 10 }}><i style={{ width: `${props.run!.progress}%` }} /></div>}
        {props.run?.status === "failed" && <div className="notice bad" style={{ marginTop: 10 }}>Strategiya tuzilmadi: {props.run.error}</div>}
        {msg && <div className={`notice ${msg.ok ? "ok" : "bad"}`} style={{ marginTop: 10 }}>{msg.text}</div>}
      </div>

      {props.plan && ready && r && (
        <>
          <div className="muted small">Oxirgi strategiya: {props.plan.productNames.join(", ")} · {GOALS.find((g) => g[0] === props.plan!.goal)?.[1]} · {props.plan.at}</div>
          {r.summary && <div className="card">{r.summary}</div>}
          <div className="card" data-testid="ad-budget-plan">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <h3 style={{ margin: 0 }}>Budjet taqsimoti</h3>
              {r.budget_plan && (r.expenseId ? <span className="badge ok">Moliyaga yozilgan</span> : (
                <button className="btn ghost sm" data-testid="ad-to-finance" disabled={busy} onClick={() => start(async () => say(await adBudgetToFinance(props.plan!.id)))}>Budjetni Moliyaga yozish</button>
              ))}
            </div>
            {r.budget_plan ? (
              <div className="small" style={{ marginTop: 8 }}>
                <div>Oylik: <b>{money(r.budget_plan.monthly, r.budget_plan.currency)}</b> · Kunlik: <b data-testid="ad-daily">{money(r.budget_plan.daily, r.budget_plan.currency)}</b></div>
                <div>1-hafta: {r.budget_plan.week1_test}</div>
                <div>2-haftadan: {r.budget_plan.from_week2}</div>
              </div>
            ) : (
              <div className="notice" style={{ marginTop: 8 }} data-testid="t63">Budjet kiritilmagan — faqat reja (auditoriya, kreativ, matn)</div>
            )}
          </div>

          <div className="card">
            <h3 style={{ marginTop: 0 }}>Auditoriyalar</h3>
            <div style={{ overflowX: "auto" }}>
              <table className="tbl" data-testid="ad-audiences">
                <thead><tr><th>Nomi</th><th>Yosh</th><th>Jins</th><th>Geo</th><th>Qiziqishlar (Ads Manager&apos;ga)</th></tr></thead>
                <tbody>
                  {(r.audiences ?? []).map((a) => (
                    <tr key={a.key}><td><b>{a.name}</b><div className="muted small">{a.why}</div></td><td>{a.age}</td><td>{GENDER[a.gender] ?? a.gender}</td><td>{a.geo}</td><td>{a.interests}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <h3 style={{ marginTop: 0 }}>Kreativlar va matnlar</h3>
            <div className="m11g">
              {(r.creatives ?? []).map((c) => {
                const made = r.made?.[String(c.n)];
                return (
                  <div key={c.n} className="card" style={{ background: "var(--surface2)" }} data-testid="ad-creative">
                    <div className="muted small">{FMT[c.format] ?? c.format} · {r.audiences?.find((a) => a.key === c.audience)?.name ?? c.audience} · {c.product}</div>
                    <b>&ldquo;{c.hook}&rdquo;</b>
                    <div className="small" style={{ marginTop: 6 }}>Vizual: {c.visual}</div>
                    {c.copies.map((x, i) => (
                      <div key={i} className="small" style={{ marginTop: 6, borderTop: "1px solid var(--line)", paddingTop: 6 }}>
                        <div>{x.primary}</div>
                        <div className="muted">Sarlavha: {x.headline} · CTA: {x.cta}</div>
                      </div>
                    ))}
                    <div style={{ marginTop: 8 }}>
                      {made ? <Link className="btn ghost sm" href={`/kontent/${made}`}>Kreativni ochish →</Link> : (
                        <button className="btn sm" data-testid="ad-make" disabled={busy} onClick={() => start(async () => { const res = await createAdCreative(props.plan!.id, c.n); say(res); })}>Kreativni yaratish</button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="two">
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Kuzatiladigan ko&apos;rsatkichlar</h3>
              {(r.kpis ?? []).map((k, i) => <div key={i} className="small"><b>{k.name}</b> — {k.target}</div>)}
              {r.stop_rule && <div className="small" style={{ marginTop: 6 }}><b>To&apos;xtatish qoidasi:</b> {r.stop_rule}</div>}
            </div>
            <div className="card" data-testid="ad-policy">
              <h3 style={{ marginTop: 0 }}>Meta siyosati tekshiruvi</h3>
              {(r.policy_check ?? []).map((p, i) => <div key={i} className="small">{p.ok ? "✓" : "✕"} {p.rule}{p.note ? <span className="muted"> — {p.note}</span> : null}</div>)}
              {(r.check_issues ?? []).length > 0 && <div className="issue major" style={{ marginTop: 8 }}>Platforma tekshiruvi: {r.check_issues!.join("; ")}</div>}
            </div>
          </div>

          {(r.risks ?? []).length > 0 && (
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Ochiq tanqid — xavflar</h3>
              <div className="grid" style={{ gap: 8 }}>
                {r.risks!.map((x, i) => <div key={i} className="issue major"><b>{x.problem}</b><div className="small">{x.why}</div><div className="small"><b>Nima qilish:</b> {x.fix}</div></div>)}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
