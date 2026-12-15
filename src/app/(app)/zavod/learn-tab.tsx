import Link from "next/link";
import { db } from "@/lib/db";
import { lastRun } from "@/lib/factory/core";
import { AGENT_UZ, DIMS, GOOD_X, BAD_X, MIN_ROWS, RULE_AGENTS, brandRules, keyLabel, loadRows, parseSource, readState, recompute, sigOf, type LearnState } from "@/lib/factory/learn";
import type { ZavodBrand, ZavodTab } from "./types";
import { AddRuleForm, ProposalCard, RecomputeButton, RuleRow, TrainerButton } from "./learn-ui";

const fmt = (n: number) => n.toLocaleString("ru-RU").replace(/ /g, " ");
const day = (iso?: string) => (iso ? new Date(+new Date(iso) + 5 * 3600e3).toISOString().slice(0, 16).replace("T", " ") : "—");
const ORIGIN: Record<string, string> = { natija: "natijadan", trener: "trener", ega: "o'zingiz yozgan" };

/** Metrika o'zgargan bo'lsa — sahifa ochilganda qayta hisoblanadi (LLM yo'q, tez) */
async function fresh(brandId: number): Promise<{ state: LearnState; seriesNames: Record<string, string> }> {
  const { seriesNames } = await loadRows(brandId);
  let state = await readState(brandId);
  const items = await db.contentMetric.findMany({ where: { item: { brandId, status: "published" } }, select: { itemId: true, updatedAt: true } });
  if (state.metricsSig !== sigOf(items) || !state.statsAt) state = await recompute(brandId);
  return { state, seriesNames };
}

async function NatijaTab({ brand }: { brand: ZavodBrand }) {
  const { state, seriesNames } = await fresh(brand.id);
  const st = state.stats;
  const missing = await db.contentItem.findMany({ where: { brandId: brand.id, status: "published", metric: { is: null } }, select: { id: true, title: true, format: true }, orderBy: { id: "desc" }, take: 12 });
  const props = (state.proposals ?? []).filter((p) => p.from === "natija");
  return (
    <div className="grid" data-testid="learn-natija">
      <div className="card">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h3 style={{ margin: 0 }}>📈 Natijadan o&apos;rganish</h3>
          <RecomputeButton brandId={brand.id} />
        </div>
        <p className="muted small" style={{ margin: "6px 0 12px" }}>
          Joylangan kontentga kiritgan natijalaringiz (ko&apos;rish, saqlash, ulashish…) shu yerda taqqoslanadi. Ball = ko&apos;rish + saqlash/ulashish og&apos;irligi; <b>x</b> — profil medianasiga nisbatan (1x = o&apos;rtacha). Oxirgi hisob: {day(state.statsAt)}.
        </p>
        <div className="kpis" data-testid="learn-kpis">
          <div><div className="muted small">Natijasi kiritilgan</div><b data-testid="learn-n">{st?.n ?? 0}</b> ta kontent</div>
          <div><div className="muted small">Median ko&apos;rish</div><b>{fmt(st?.medianViews ?? 0)}</b></div>
          <div><div className="muted small">Median ball</div><b>{fmt(st?.median ?? 0)}</b></div>
          <div><div className="muted small">Natija kutilmoqda</div><b>{missing.length}</b> ta joylangan kontent</div>
        </div>
      </div>

      {(!st || st.n < MIN_ROWS) && (
        <div className="notice" data-testid="learn-few">
          O&apos;rganish uchun kamida {MIN_ROWS} ta joylangan kontent natijasi kerak (hozir {st?.n ?? 0}). Instagram&apos;dagi raqamlarni kontent sahifasidagi «Natijalar» bo&apos;limiga kiriting — Instagram ulanishi keyingi bosqichda.
        </div>
      )}

      {missing.length > 0 && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Natijasi kiritilmagan kontent</h3>
          <div className="row" data-testid="learn-missing">
            {missing.map((m) => <Link key={m.id} href={`/kontent/${m.id}`} className="pill" data-notr>{m.title} · {m.format}</Link>)}
          </div>
        </div>
      )}

      {st && st.n > 0 && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Nima ishladi, nima ishlamadi</h3>
          <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(250px,1fr))", gap: 12 }} data-testid="learn-dims">
            {Object.entries(st.by).filter(([, gs]) => gs.length).map(([dim, gs]) => (
              <div key={dim} className="kpis" style={{ gridTemplateColumns: "1fr" }}>
                <div>
                  <div className="muted small" style={{ marginBottom: 6 }}>{DIMS[dim]}</div>
                  {gs.map((g) => (
                    <div key={g.key} className="row small" style={{ justifyContent: "space-between" }}>
                      <span data-notr>{keyLabel(dim, g.key, seriesNames)} <span className="muted">({g.n})</span></span>
                      <span className={`badge ${g.x >= GOOD_X ? "ok" : g.x <= BAD_X ? "bad" : ""}`}>{g.x}x</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))", gap: 12, marginTop: 14 }}>
            <div data-testid="learn-top">
              <b>🏆 Eng yaxshi</b>
              {st.top.map((t) => <div key={t.itemId} className="row small" style={{ justifyContent: "space-between" }}><Link href={`/kontent/${t.itemId}`} data-notr>{t.title}</Link><span className="badge ok">{t.x}x · {fmt(t.views)}</span></div>)}
            </div>
            {st.bottom.length > 0 && (
              <div data-testid="learn-bottom">
                <b>⚠️ Sust</b>
                {st.bottom.map((t) => <div key={t.itemId} className="row small" style={{ justifyContent: "space-between" }}><Link href={`/kontent/${t.itemId}`} data-notr>{t.title}</Link><span className="badge bad">{t.x}x · {fmt(t.views)}</span></div>)}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Qoida takliflari</h3>
        <p className="muted small" style={{ marginTop: 0 }}>Siz tasdiqlagan qoida g&apos;oya beruvchi va tanqidchiga beriladi (faqat shu profil uchun). Tasdiqlangan qoidalarni «Trener» tabida tahrirlash yoki o&apos;chirish mumkin.</p>
        {props.length === 0
          ? <p className="muted" data-testid="learn-noprops">Hozircha yangi taklif yo&apos;q.</p>
          : <div className="grid" style={{ gap: 10 }}>{props.map((p) => <ProposalCard key={p.id} brandId={brand.id} id={p.id} agentLabel={AGENT_UZ[p.agent] ?? p.agent} text={p.text} why={p.why} from={p.from} />)}</div>}
      </div>
    </div>
  );
}

async function TrenerTab({ brand }: { brand: ZavodBrand }) {
  const { state } = await fresh(brand.id);
  const run = await lastRun(brand.id, "cf-trainer");
  const busy = !!run && (run.status === "queued" || run.status === "running");
  const t = state.trainer;
  const titles = t ? Object.fromEntries((await db.contentItem.findMany({ where: { id: { in: t.items.map((i) => i.item_id) } }, select: { id: true, title: true } })).map((x) => [x.id, x.title])) : {};
  const props = (state.proposals ?? []).filter((p) => p.from === "trener");
  const active = await brandRules(brand.id, { archived: false });
  const archived = await brandRules(brand.id, { archived: true });
  const rowOf = (r: (typeof active)[number]) => { const s = parseSource(r.source); return { origin: ORIGIN[s.origin] ?? s.origin, date: s.date }; };
  return (
    <div className="grid" data-testid="learn-trener">
      <div className="card">
        <h3 style={{ marginTop: 0 }}>🎓 Trener</h3>
        <p className="muted small" style={{ marginTop: 0 }}>Trener shu profilning joylangan natijalarini ko&apos;rib chiqadi va oddiy tilda tushuntiradi: nimani takrorlash, nimadan qochish. Avtopilot yoqilgan bo&apos;lsa — har dushanba 08:00 (yangi natija bo&apos;lsa).</p>
        <TrainerButton brandId={brand.id} busy={busy} enough={(state.stats?.n ?? 0) >= MIN_ROWS} />
        {run?.status === "failed" && <div className="notice bad" style={{ marginTop: 10 }} data-testid="trainer-failed">Oxirgi urinish xato: {run.error}</div>}
      </div>

      {t ? (
        <div className="card" data-testid="trainer-report">
          <div className="muted small">Xulosa: {day(t.at)}</div>
          <p style={{ fontSize: 16 }} data-notr data-testid="trainer-summary">{t.summary}</p>
          <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))", gap: 12 }}>
            <div className="notice ok" data-testid="trainer-repeat"><b>✅ Takrorlang</b><ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>{t.repeat.map((x, i) => <li key={i} data-notr>{x}</li>)}</ul></div>
            <div className="notice bad" data-testid="trainer-avoid"><b>⛔ Qoching</b><ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>{t.avoid.map((x, i) => <li key={i} data-notr>{x}</li>)}</ul></div>
          </div>
          {t.items.length > 0 && (
            <div className="grid" style={{ gap: 6, marginTop: 12 }} data-testid="trainer-items">
              {t.items.map((i) => (
                <div key={i.item_id} className="row small">
                  <span className={`badge ${i.verdict === "repeat" ? "ok" : i.verdict === "avoid" ? "bad" : ""}`}>{i.verdict === "repeat" ? "takrorlash" : i.verdict === "avoid" ? "qochish" : "o'rtacha"}</span>
                  <Link href={`/kontent/${i.item_id}`} data-notr>{titles[i.item_id] ?? `#${i.item_id}`}</Link>
                  <span className="muted" data-notr>— {i.why}</span>
                </div>
              ))}
            </div>
          )}
          {t.next_step && <div className="notice" style={{ marginTop: 12 }} data-testid="trainer-next"><b>Keyingi qadam:</b> <span data-notr>{t.next_step}</span></div>}
        </div>
      ) : <div className="card muted" data-testid="trainer-empty">Hali trener xulosasi yo&apos;q.</div>}

      {props.length > 0 && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Trener taklif qilgan qoidalar</h3>
          <div className="grid" style={{ gap: 10 }}>{props.map((p) => <ProposalCard key={p.id} brandId={brand.id} id={p.id} agentLabel={AGENT_UZ[p.agent] ?? p.agent} text={p.text} why={p.why} from={p.from} />)}</div>
        </div>
      )}

      <div className="card" data-testid="rules-card">
        <h3 style={{ marginTop: 0 }}>Amaldagi qoidalar ({active.length})</h3>
        <p className="muted small" style={{ marginTop: 0 }}>Agentlar har ishda shu qoidalarni oladi. O&apos;chirilgan qoida arxivga tushadi — istalgan payt qaytarasiz.</p>
        <AddRuleForm brandId={brand.id} agents={RULE_AGENTS.map((k) => ({ key: k, label: AGENT_UZ[k] }))} />
        <div className="grid" style={{ gap: 10, marginTop: 12 }}>
          {active.length === 0 && <p className="muted" data-testid="rules-empty">Hali qoida yo&apos;q.</p>}
          {active.map((r) => <RuleRow key={r.id} brandId={brand.id} id={r.id} agentLabel={AGENT_UZ[r.agent] ?? r.agent} text={r.text} {...rowOf(r)} archived={false} />)}
        </div>
        {archived.length > 0 && (
          <details style={{ marginTop: 14 }} data-testid="rules-archive">
            <summary className="muted">Arxiv ({archived.length})</summary>
            <div className="grid" style={{ gap: 10, marginTop: 8 }}>
              {archived.map((r) => <RuleRow key={r.id} brandId={brand.id} id={r.id} agentLabel={AGENT_UZ[r.agent] ?? r.agent} text={r.text} {...rowOf(r)} archived />)}
            </div>
          </details>
        )}
      </div>
    </div>
  );
}

/** Modul D tablari: natija 50, trener 60 */
export const tabs: ZavodTab[] = [
  { key: "natija", label: "📈 Natija", order: 50, render: ({ brand }) => <NatijaTab brand={brand} /> },
  { key: "trener", label: "🎓 Trener", order: 60, render: ({ brand }) => <TrenerTab brand={brand} /> },
];
