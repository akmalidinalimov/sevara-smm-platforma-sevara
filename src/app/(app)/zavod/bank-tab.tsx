import Link from "next/link";
import { db } from "@/lib/db";
import { parseRubrics } from "@/lib/m11";
import { getSetting, lastRun, parseJson } from "@/lib/factory/core";
import { CTA_UZ, FORMAT_UZ, FUNNEL_UZ, LENGTH_UZ, analystConfig, diversity, insightHistory, latestInsight, type Hook, type PlanBeat } from "@/lib/factory/bank";
import type { ZavodBrand, ZavodTab } from "./types";
import BankRun from "./bank-run";
import { AddIdea, IdeaCard, type IdeaView } from "./bank-ideas";
import SeriesBoard, { type SeriesView } from "./bank-series";
import AnalystConfig from "./bank-analyst";

/** Modul B tablari: G'oyalar banki (10), Seriyalar (20), Tahlil (30) */

/** faol filtr — ".chip.on" emas (sahifadagi brend tanlovi bilan aralashmasin), ko'rinishi bir xil */
const on = (a: boolean) => (a ? { background: "var(--ink)", color: "var(--ink-fg)", borderColor: "var(--ink)" } : undefined);

const FILTERS: [string, string][] = [["bank", "Bankda"], ["star", "★ Tanlangan"], ["hook", "Hook tanlangan"], ["production", "Ishlab chiqarishda"], ["rejected", "Rad etilgan"], ["all", "Hammasi"]];

async function brandFull(b: ZavodBrand) {
  return db.brand.findUniqueOrThrow({ where: { id: b.id } });
}

async function bankTab({ brand, sp }: { brand: ZavodBrand; sp: Record<string, string | undefined> }) {
  const b = await brandFull(brand);
  const st = await getSetting(b.id);
  const rubrics = parseRubrics(b.rubricsJson);
  const rname = Object.fromEntries(rubrics.map((r) => [r.key, r.name]));
  const series = await db.cfSeries.findMany({ where: { brandId: b.id }, orderBy: { id: "asc" } });
  const sname = Object.fromEntries(series.map((x) => [x.id, x.name]));
  const ideas = await db.cfIdea.findMany({ where: { brandId: b.id }, orderBy: [{ star: "desc" }, { id: "desc" }] });
  const bank = ideas.filter((i) => i.status === "bank");
  const run = await lastRun(b.id, "cf-ideagen");
  const lastIdeagen = await db.agentRun.findFirst({ where: { brandId: b.id, purpose: "cf-ideagen", status: "succeeded" }, orderBy: { id: "desc" } });
  const result = lastIdeagen?.outputJson ? (parseJson<Record<string, unknown>>(lastIdeagen.outputJson, {}).bank_result as { accepted: number; rejected: { topic: string; reason: string }[] } | undefined) : undefined;
  const pendingHooks = new Set(
    (await db.agentRun.findMany({ where: { brandId: b.id, purpose: "cf-ideagen-hooks", status: { in: ["queued", "running"] } }, select: { paramsJson: true } }))
      .map((r) => Number(parseJson<{ ideaId?: number }>(r.paramsJson, {}).ideaId)),
  );
  const div = diversity(bank, rubrics, st.bankTarget);

  const f = sp.f ?? "bank";
  const sid = Number(sp.s) || null;
  let list = ideas.filter((i) =>
    f === "all" ? true : f === "star" ? i.star && i.status === "bank" : f === "hook" ? !!i.hookKey && i.status === "bank" : f === "production" ? i.status === "production" || i.status === "done" : i.status === f);
  if (sid) list = list.filter((i) => i.seriesId === sid);
  if (sp.r) list = list.filter((i) => i.rubric === sp.r);
  if (sp.fmt) list = list.filter((i) => i.format === sp.fmt);
  const href = (o: Record<string, string | null>) => {
    const q = new URLSearchParams({ brand: brand.slug, tab: "bank" });
    const cur: Record<string, string | null> = { f, s: sid ? String(sid) : null, r: sp.r ?? null, fmt: sp.fmt ?? null, ...o };
    for (const [k, v] of Object.entries(cur)) if (v) q.set(k, v);
    return `/zavod?${q}`;
  };
  const view = (i: (typeof ideas)[number]): IdeaView => ({
    id: i.id, topic: i.topic, about: i.about, why: i.why, signal: i.signal, status: i.status, star: i.star, taste: i.taste, source: i.source,
    format: i.format, length: i.length, funnel: i.funnel, ctaType: i.ctaType, rubric: i.rubric, rubricName: i.rubric ? rname[i.rubric] ?? i.rubric : null,
    seriesId: i.seriesId, seriesName: i.seriesId ? sname[i.seriesId] ?? null : null,
    plan: parseJson<PlanBeat[]>(i.planJson, []), hooks: parseJson<Hook[]>(i.hooksJson, []), hookKey: i.hookKey, hookText: i.hookText, hooksPending: pendingHooks.has(i.id),
  });
  const pct = Math.min(100, Math.round((bank.length / Math.max(1, st.bankTarget)) * 100));
  const stars = bank.filter((i) => i.star).length;
  const ready = bank.filter((i) => i.hookKey).length;

  return (
    <div className="grid" data-testid="bank-tab">
      <div className="card">
        <div className="kpis" data-testid="bank-kpis">
          <div><small className="muted">Bankda</small><br /><b data-k="bank">{bank.length}</b> / <span data-k="target">{st.bankTarget}</span>
            <div className="bar" style={{ marginTop: 6 }}><i style={{ width: `${pct}%` }} /></div></div>
          <div><small className="muted">★ Tanlangan</small><br /><b data-k="star">{stars}</b></div>
          <div><small className="muted">Hook tanlangan</small><br /><b data-k="ready">{ready}</b><br /><small className="muted">ishlab chiqarishga tayyor</small></div>
          <div><small className="muted">Rad etilgan</small><br /><b data-k="rejected">{ideas.filter((i) => i.status === "rejected").length}</b></div>
        </div>
        <div style={{ marginTop: 14 }}>
          <BankRun kind="refill" brandId={b.id} run={run} disabled={!st.enabled}
            hint={bank.length >= st.bankTarget ? "Bank to'la. Rad etsangiz yoki ishlab chiqarishga olsangiz, avtomatik to'ldiriladi." : st.autopilot && process.env.FACTORY_SCHEDULER !== "0" ? "Avtopilot yoqiq: bank har daqiqada tekshiriladi va maqsadgacha to'ldiriladi." : "Avtopilot o'chiq — bankni tugma bilan to'ldiring."} />
        </div>
        {result && result.rejected.length > 0 && (
          <details style={{ marginTop: 10 }} data-testid="bank-rejected">
            <summary className="small muted">Oxirgi javobda {result.rejected.length} ta g&apos;oya kod tekshiruvidan o&apos;tmadi (takror, rubrika ulushi, hook)</summary>
            <ul className="small" data-notr>{result.rejected.slice(0, 15).map((r, k) => <li key={k}><b>{r.topic}</b> — {r.reason}</li>)}</ul>
          </details>
        )}
      </div>

      <div className="card" data-testid="bank-diversity">
        <h3 style={{ marginTop: 0 }}>Xilma-xillik</h3>
        {rubrics.length === 0 ? (
          <p className="muted small">Brend profilida rubrikalar yo&apos;q — g&apos;oyalar rubrikasiz yoziladi. <Link className="linkish" href={`/brendlar/${brand.slug}`}>Rubrikalarni qo&apos;shish</Link></p>
        ) : (
          <div className="grid" style={{ gap: 8 }}>
            {div.rubrics.map((r) => (
              <div key={r.key} data-rubric={r.key}>
                <div className="row small" style={{ justifyContent: "space-between" }}>
                  <span><b>{r.name}</b> <span className="muted">· maqsad {r.share}%</span></span>
                  <span><b>{r.count}</b> / {r.want} {r.state === "over" ? <span className="badge warn">ko&apos;p</span> : r.state === "low" ? <span className="badge run">kam</span> : <span className="badge ok">yaxshi</span>}</span>
                </div>
                <div className="bar"><i style={{ width: `${Math.min(100, Math.round((r.count / Math.max(1, r.want)) * 100))}%` }} /></div>
              </div>
            ))}
          </div>
        )}
        <div className="row small" style={{ marginTop: 10 }}>
          {Object.entries(div.formats).map(([k, v]) => <span key={k} className="pill">{FORMAT_UZ[k] ?? k}: {v}</span>)}
          {Object.entries(div.funnels).map(([k, v]) => <span key={k} className="pill">{FUNNEL_UZ[k] ?? k}: {v}</span>)}
        </div>
        {div.warnings.length > 0 && <div className="notice" style={{ marginTop: 10 }} data-testid="bank-warn">{div.warnings.map((w, k) => <div key={k}>{w}</div>)}</div>}
      </div>

      <AddIdea brandId={b.id} series={series.filter((x) => x.active).map((x) => ({ id: x.id, name: x.name }))} />

      <div className="card">
        <div className="chips" data-testid="bank-filters">
          {FILTERS.map(([k, l]) => <Link key={k} href={href({ f: k })} className="chip" style={on(f === k)}>{l}</Link>)}
        </div>
        <div className="chips" style={{ marginTop: 8 }}>
          {series.length > 0 && <Link href={href({ s: null })} className="chip" style={on(!sid)}>Barcha seriyalar</Link>}
          {series.map((x) => <Link key={x.id} href={href({ s: String(x.id) })} className="chip" style={on(sid === x.id)} data-testid="bank-sfilter">{x.name}</Link>)}
        </div>
        <div className="chips" style={{ marginTop: 8 }}>
          {rubrics.map((r) => <Link key={r.key} href={href({ r: sp.r === r.key ? null : r.key })} className="chip" style={on(sp.r === r.key)}>{r.name}</Link>)}
          {(["reels", "carousel", "post", "stories"] as const).map((k) => <Link key={k} href={href({ fmt: sp.fmt === k ? null : k })} className="chip" style={on(sp.fmt === k)}>{FORMAT_UZ[k]}</Link>)}
        </div>
      </div>

      {list.length === 0 ? (
        <div className="card muted" data-testid="bank-empty">
          {ideas.length === 0 ? <>Bank hali bo&apos;sh. &quot;Bankni to&apos;ldirish&quot; ni bosing — agent tahlil asosida g&apos;oyalar yozadi.</> : <>Bu filtr bo&apos;yicha g&apos;oya yo&apos;q.</>}
        </div>
      ) : (
        <div className="grid" style={{ gap: 10 }} data-testid="bank-list">
          <div className="small muted"><span>Ko&apos;rsatilmoqda:</span> <b>{list.length}</b></div>
          {list.map((i) => <IdeaCard key={i.id} idea={view(i)} series={series.filter((x) => x.active).map((x) => ({ id: x.id, name: x.name, format: x.format }))} labels={{ cta: CTA_UZ, length: LENGTH_UZ }} />)}
        </div>
      )}
    </div>
  );
}

async function seriesTab({ brand }: { brand: ZavodBrand }) {
  const b = await brandFull(brand);
  const rubrics = parseRubrics(b.rubricsJson);
  const series = await db.cfSeries.findMany({ where: { brandId: b.id }, orderBy: [{ active: "desc" }, { id: "asc" }] });
  const counts = await db.cfIdea.groupBy({ by: ["seriesId", "status"], where: { brandId: b.id, seriesId: { not: null } }, _count: { _all: true } });
  const pend = await db.agentRun.findMany({ where: { brandId: b.id, purpose: "cf-ideagen", status: { in: ["queued", "running"] } }, select: { paramsJson: true } });
  const pendSet = new Set(pend.map((r) => Number(parseJson<{ seriesId?: number }>(r.paramsJson, {}).seriesId)).filter(Boolean));
  const views: SeriesView[] = series.map((x) => ({
    id: x.id, name: x.name, rubric: x.rubric ?? "", rubricName: rubrics.find((r) => r.key === x.rubric)?.name ?? null, format: x.format, desc: x.desc, active: x.active,
    bank: counts.filter((c) => c.seriesId === x.id && c.status === "bank").reduce((a, c) => a + c._count._all, 0),
    total: counts.filter((c) => c.seriesId === x.id).reduce((a, c) => a + c._count._all, 0),
    pending: pendSet.has(x.id),
  }));
  return <SeriesBoard brandId={b.id} brandSlug={b.slug} series={views} rubrics={rubrics.map((r) => ({ key: r.key, name: r.name }))} />;
}

async function analystTab({ brand }: { brand: ZavodBrand }) {
  const b = await brandFull(brand);
  const st = await getSetting(b.id);
  const cfg = await analystConfig(b.id);
  const ins = await latestInsight(b.id);
  const hist = await insightHistory(b.id);
  const run = await lastRun(b.id, "cf-analyst");
  const rname = Object.fromEntries(parseRubrics(b.rubricsJson).map((r) => [r.key, r.name]));
  type J = { notes?: string; own_results?: string; mix_rule?: string; works?: { pattern: string; evidence: string }[]; hot_topics?: { topic: string; series?: string | null; rubric?: string; audience?: string; funnel?: string; signal?: string; source_url?: string }[]; competitor_recent?: { profile: string; topic: string; note?: string }[]; seasonal?: { date: string; name: string; idea: string }[]; avoid?: string[]; audience_notes?: string; data_gaps?: string[]; confidence?: string };
  const j = (ins?.json ?? {}) as J;
  const fmtAt = (iso: string) => new Date(+new Date(iso) + 5 * 3600e3).toISOString().slice(0, 16).replace("T", " ");
  return (
    <div className="grid" data-testid="analyst-tab">
      <div className="two">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Tahlilchi</h3>
          <p className="muted small" style={{ marginTop: 0 }}>Har kuni 07:00 da (avtopilot) trendlar, raqobatchilar, mavsum va natijalaringizni tekshiradi. Xulosani g&apos;oya beruvchi o&apos;qiydi.</p>
          <BankRun kind="analyst" brandId={b.id} run={run} disabled={!st.enabled} hint={ins ? `Oxirgi tahlil: ${fmtAt(ins.at)}` : "Hali tahlil qilinmagan."} />
        </div>
        <AnalystConfig brandId={b.id} brandSlug={b.slug} igHandle={b.igHandle ?? ""} competitors={cfg.competitors} directQuestions={cfg.directQuestions} />
      </div>
      {!ins ? (
        <div className="card muted" data-testid="analyst-empty">Tahlil natijasi shu yerda chiqadi.</div>
      ) : (
        <>
          <div className="card" data-testid="insight">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <h3 style={{ margin: 0 }}>Xulosa</h3>
              <span className="small muted">{fmtAt(ins.at)}{j.confidence ? <> · ishonch: <span className="badge">{j.confidence}</span></> : null}</span>
            </div>
            <p data-notr>{j.notes}</p>
            {j.own_results && <p className="small" data-notr><b>O&apos;z natijalarimiz:</b> {j.own_results}</p>}
            {j.audience_notes && <p className="small" data-notr><b>Auditoriya:</b> {j.audience_notes}</p>}
            {(j.data_gaps ?? []).length > 0 && <div className="notice small" data-testid="insight-gaps"><b>Yetishmayotgan ma&apos;lumot:</b><ul data-notr style={{ margin: "4px 0 0" }}>{j.data_gaps!.map((g, k) => <li key={k}>{g}</li>)}</ul></div>}
          </div>
          <div className="card">
            <h3 style={{ marginTop: 0 }}>Issiq mavzular <span className="muted small">({(j.hot_topics ?? []).length})</span></h3>
            <table className="tbl" data-testid="hot-topics">
              <thead><tr><th>Mavzu</th><th>Seriya / rubrika</th><th>Kimga</th><th>Dalil</th></tr></thead>
              <tbody data-notr>
                {(j.hot_topics ?? []).map((h, k) => (
                  <tr key={k}><td><b>{h.topic}</b></td><td>{h.series ? <>🗂 {h.series}</> : h.rubric ? rname[h.rubric] ?? h.rubric : "—"}</td><td className="small">{h.audience}</td>
                    <td className="small">{h.signal}{h.source_url ? <> · <a className="linkish" href={h.source_url} target="_blank" rel="noreferrer">manba</a></> : null}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="two">
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Nima ishlayapti</h3>
              <ul data-notr>{(j.works ?? []).map((w, k) => <li key={k}><b>{w.pattern}</b> — <span className="muted">{w.evidence}</span></li>)}</ul>
              {(j.avoid ?? []).length > 0 && <><h4>Qochish kerak</h4><ul data-notr>{j.avoid!.map((a, k) => <li key={k}>{a}</li>)}</ul></>}
            </div>
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Raqobatchilar</h3>
              {(j.competitor_recent ?? []).length === 0 ? <p className="muted small">Ma&apos;lumot yo&apos;q.</p> : <ul data-notr>{j.competitor_recent!.map((c, k) => <li key={k}><b>@{c.profile.replace(/^@/, "")}</b>: {c.topic}{c.note ? <span className="muted"> — {c.note}</span> : null}</li>)}</ul>}
              {(j.seasonal ?? []).length > 0 && <><h4>Mavsum va sanalar</h4><ul data-notr>{j.seasonal!.map((x, k) => <li key={k}><b>{x.date}</b> {x.name} — {x.idea}</li>)}</ul></>}
            </div>
          </div>
          {hist.length > 1 && (
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Oldingi tahlillar</h3>
              <div className="grid" style={{ gap: 6 }}>{hist.slice(1).map((h) => <div key={h.id} className="row small" style={{ justifyContent: "space-between" }}><span data-notr>{h.summary}</span><span className="muted">{fmtAt(h.at)} · {h.topics} mavzu</span></div>)}</div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export const tabs: ZavodTab[] = [
  { key: "bank", label: "💡 G'oyalar banki", order: 10, render: bankTab },
  { key: "seriyalar", label: "🗂 Seriyalar", order: 20, render: seriesTab },
  { key: "tahlil", label: "📊 Tahlil", order: 30, render: analystTab },
];
