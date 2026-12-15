import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { readAgentsConfig } from "@/lib/agent/paths";
import { AGENT_LABEL } from "@/lib/items";
import { AGENT_UZ } from "@/lib/factory/learn";
import { AG_IC } from "@/lib/studio";
import { agentModels } from "@/lib/settings";
import { TEAM, MEMBER, tierOf } from "@/lib/jamoa/rules";
import { chainData, feed, lastHr, trainerView } from "@/lib/jamoa/service";
import { Ico } from "../icons";
import Live from "./live";
import { FeedList, HrCard, MemberCard, TrainerCard } from "./jamoa-ui";
import "./jamoa.css";

export const dynamic = "force-dynamic";

/** Zanjir bosqichlari (manba "Jamoa"): har bosqichda bir yoki bir necha agent */
const CHAIN: { key: string; name: string; role: string; agents: string[] }[] = [
  { key: "tahlil", name: "Tahlilchi", role: "Trend, raqobatchi va Direct savollarini o'rganadi", agents: ["cf-analyst"] },
  { key: "goya", name: "G'oya beruvchi", role: "Bankni g'oyalar va 5 ta hook bilan to'ldiradi", agents: ["cf-ideagen"] },
  { key: "ssenariy", name: "Ssenarist", role: "Reels ssenariysi va karusel matnini yozadi", agents: ["reels-writer", "copywriter"] },
  { key: "tanqid", name: "Tanqidchi", role: "Brend qoidalari bo'yicha tekshiradi, 2 martagacha tuzattiradi", agents: ["cf-critic", "qa-reviewer"] },
  { key: "prodyuser", name: "Prodyuser", role: "Video, karusel va montajni tayyorlaydi", agents: ["motion-designer", "carousel-designer", "montage-editor"] },
];
const nm = (a: string) => (AGENT_UZ[a] ?? AGENT_LABEL[a] ?? (a === "cf-trainer" ? "Trener" : a)).split(" (")[0];
/** Render paytida Date.now chaqirilmasin (react-hooks/purity) — vaqt shu yordamchida */
const dayAgo = () => new Date(Date.now() - 864e5);
const ago = (d: Date) => {
  const m = Math.max(0, Math.round((Date.now() - +d) / 60000));
  return m < 1 ? "hozirgina" : m < 60 ? `${m} daq oldin` : m < 1440 ? `${Math.floor(m / 60)} soat oldin` : `${Math.floor(m / 1440)} kun oldin`;
};
const ST: Record<string, [string, string]> = { running: ["Ishlayapti", "k-ok"], queued: ["Navbatda", "k-wait"], succeeded: ["Bajardi", "k-pub"], failed: ["Xato", "k-err"] };
const TIER: Record<string, string> = { opus: "Opus", sonnet: "Sonnet", haiku: "Haiku" };

export default async function Jamoa({ searchParams }: { searchParams: Promise<{ brand?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const brands = await db.brand.findMany({ where: { status: "active" }, orderBy: { id: "asc" }, select: { id: true, slug: true, name: true } });
  const brand = brands.find((b) => b.slug === sp.brand) ?? null;
  const ids = brand ? [brand.id] : brands.map((b) => b.id);
  const bw = { brandId: { in: ids } };
  const cfg = readAgentsConfig().agents;
  const all = CHAIN.flatMap((c) => c.agents).filter((a) => cfg[a]);
  const since = dayAgo();
  const [active, last, today, links, lenta, tv, hr, models] = await Promise.all([
    db.agentRun.findMany({ where: { ...bw, status: { in: ["running", "queued"] } }, select: { agent: true, status: true, stage: true, progress: true, brandId: true } }),
    Promise.all(all.map((a) => db.agentRun.findFirst({ where: { ...bw, agent: a, status: { in: ["succeeded", "failed"] } }, orderBy: { id: "desc" }, select: { status: true, createdAt: true, finishedAt: true, brandId: true, stage: true, durationMs: true } }))),
    db.agentRun.groupBy({ by: ["agent"], where: { ...bw, createdAt: { gte: since } }, _count: { _all: true } }),
    chainData(ids), feed(ids, 60), trainerView(), lastHr(), agentModels(),
  ]);
  const model = new Map(models.map((m) => [m.agent, m.model]));
  const lastOf = new Map(all.map((a, i) => [a, last[i]]));
  const cnt = new Map(today.map((t) => [t.agent, t._count._all]));
  const bname = new Map(brands.map((b) => [b.id, b.name]));
  const stateOf = (a: string) => active.find((x) => x.agent === a && x.status === "running") ?? active.find((x) => x.agent === a) ?? null;
  const q = (o: { brand?: string }) => `/studio/jamoa${o.brand ? `?brand=${o.brand}` : ""}`;
  const busy = active.some((x) => x.status === "running") || tv.busy;
  const bad = links.filter((l) => !l.ok).length;
  const feedRows = lenta.map((e) => ({ ...e, name: MEMBER.get(e.member)?.name ?? nm(e.agent), when: ago(new Date(e.t)) }));
  const lastBy = new Map<string, (typeof feedRows)[number]>();
  for (const e of feedRows) if (e.event !== "start" && !lastBy.has(e.member)) lastBy.set(e.member, e);
  const runCount = new Map<string, number>();
  for (const e of feedRows) if (e.event === "done") runCount.set(e.member, (runCount.get(e.member) ?? 0) + 1);

  const Agent = ({ a }: { a: string }) => {
    const s = stateOf(a), l = lastOf.get(a);
    const [lbl, cls] = s ? ST[s.status] : ["Bo'sh", ""];
    const t = tierOf(model.get(a));
    return (
      <div className="st-ag" data-testid="st-agent" data-agent={a}>
        <span className={`c ${s?.status === "running" ? "run" : ""}`}><Ico n={AG_IC[a] ?? "user"} s="s" /></span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <b>{nm(a)}</b>
          <div className="st-row" style={{ marginTop: 4 }}><span className={`st-tag ${cls}`}>{s?.status === "running" && <i className="live" />}{lbl}{s?.stage ? ` · ${s.stage}` : ""}</span>{t && <span className="st-tag jm-tier" data-testid="jm-tier">{TIER[t]}</span>}{(cnt.get(a) ?? 0) > 0 && <span className="st-tag">24 soatda {cnt.get(a)} ta</span>}</div>
          <div className="muted small" style={{ marginTop: 4 }}>{l ? `Oxirgi ish: ${ago(l.finishedAt ?? l.createdAt)} · ${bname.get(l.brandId) ?? ""}${l.status === "failed" ? " · xato" : ""}` : "Hali ishlamagan"}</div>
        </div>
      </div>
    );
  };

  return (
    <>
      <Live busy={busy} />
      <Link href={brand ? `/studio?brand=${brand.slug}` : "/studio"} className="jm-back" data-testid="jm-back"><Ico n="left" s="s" />Bosh</Link>
      <div className="st-seg" data-testid="st-profile">
        <Link href={q({})} className={!brand ? "on" : ""}>Hammasi</Link>
        {brands.map((b) => <Link key={b.id} href={q({ brand: b.slug })} className={brand?.id === b.id ? "on" : ""}>{b.name}</Link>)}
      </div>
      <div className="st-top"><div><small>{TEAM.filter((m) => m.agents.length).length} ta bo&apos;g&apos;in · {busy ? `${active.filter((x) => x.status === "running").length} ta agent hozir ishlayapti` : "hozir hamma agent bo'sh"}</small><h1>Agentlar jamoasi</h1></div></div>

      <div className="st-panel jm-chain" data-testid="jm-chain">
        <h3><Ico n="layers" s="s" />Zanjir <small>{links.length} bo&apos;g&apos;in · {bad ? `${bad} ta diqqat` : "hammasi ulangan"}</small></h3>
        {links.map((l, k) => (
          <div key={l.id}>
            <div className={`jm-cs ${l.ok ? "ok" : "warn"}`} data-testid="jm-link" data-link={l.id} data-ok={l.ok ? "1" : "0"} title={l.last || undefined}>
              <span className="ic"><Ico n={l.icon} s="s" /></span>
              <div><b>{l.name}</b><small>{l.text}{l.to ? ` → ${l.to}` : ""}</small></div><i />
            </div>
            {k < links.length - 1 && <div className="jm-ca" />}
          </div>
        ))}
      </div>

      <div id="trener"><TrainerCard initial={tv} brandId={brand?.id ?? null} /></div>
      <HrCard report={hr ? { ...hr, when: ago(new Date(hr.at)) } : null} admin={user.role === "admin"} />

      <div className="st-sec"><h2>Ish oqimi</h2></div>
      <div className="st-flow" data-testid="st-flow">
        {CHAIN.map((c, i) => {
          const ags = c.agents.filter((a) => cfg[a]);
          const run = ags.some((a) => stateOf(a)?.status === "running");
          return (
            <div key={c.key} className={`st-stage ${run ? "on" : ""}`} data-testid="st-stage">
              <div className="hd"><em>{i + 1}</em><div><b>{c.name}</b><small>{c.role}</small></div></div>
              {ags.map((a) => <Agent key={a} a={a} />)}
            </div>
          );
        })}
      </div>

      <div className="st-sec"><h2>Jamoa a&apos;zolari</h2></div>
      <div className="jm-members" data-testid="jm-members">
        {TEAM.filter((m) => m.id !== "sevara" && m.id !== "joylash").map((m) => {
          const running = m.agents.some((a) => stateOf(a)?.status === "running");
          const le = lastBy.get(m.id);
          const status = running ? "ishlayapti" : le?.event === "error" ? "xato" : "kutmoqda";
          return <MemberCard key={m.id} m={{ id: m.id, name: m.name, icon: m.icon, desc: m.desc, more: m.more, schedule: m.schedule }} status={status}
            models={m.agents.filter((a) => model.has(a)).map((a) => ({ agent: a, name: nm(a), tier: TIER[tierOf(model.get(a)) ?? ""] ?? model.get(a)! }))}
            last={le ? { text: le.text, when: le.when } : null} runs={runCount.get(m.id) ?? 0} />;
        })}
      </div>

      <div className="st-sec"><h2>Faoliyat lentasi</h2><Link href="/sozlamalar?tab=tizim">Jurnal<Ico n="right" s="xs" /></Link></div>
      <FeedList rows={feedRows.map((e) => ({ key: e.key, name: e.name, icon: AG_IC[e.agent] ?? MEMBER.get(e.member)?.icon ?? "user", event: e.event, text: e.text, when: e.when, link: e.link ?? null }))} />
    </>
  );
}
