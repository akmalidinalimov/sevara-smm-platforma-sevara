/** v2.7-port P4: Bosh vidjetlari (asosiy to'plam). Har vidjet o'z ma'lumotini o'zi o'qiydi (server komponent).
 *  Tartib = standart joylashuv (manba Bosh: yordamchi, yaratish, joylash, tasdiq, shu hafta, tez tugmalar, limitlar, zanjir, biznes). */
import Link from "next/link";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { registerWidget, type WidgetCtx } from "@/lib/widgets";
import { tashkentToday } from "@/lib/agent/chain";
import { readAgentsConfig } from "@/lib/agent/paths";
import { AGENT_LABEL } from "@/lib/items";
import { AGENT_UZ } from "@/lib/factory/learn";
import { pollChat } from "@/app/zavod-yordamchi-actions";
import { AG_IC, HAFTA, K_RANK, addDays, coverOf, dmy, isVideo, kOf, type K } from "@/lib/studio";
import { debtors, displayCur } from "@/lib/finance";
import { show } from "@/lib/finance-core";
import { expectedByToday, heroMoney, planStats, waitOf } from "@/lib/stats";
import { mainGoals } from "@/lib/goals";
import { STATE_UI } from "@/lib/m11";
import { getSetting } from "@/lib/finance";
import { Ico } from "../icons";
import ApproveAll from "../approve-all";
import { AssistBar, Expand } from "./parts";

const bw = (c: WidgetCtx) => (c.brand ? { brandId: c.brand.id } : {});
const act = (c: WidgetCtx) => ({ brand: { status: "active" }, ...bw(c) });
const COVER = { versions: { where: { isCurrent: true, kind: { in: ["slides", "video"] } }, select: { kind: true as const, payloadJson: true as const } } };
const tkNow = () => new Date(Date.now() + 5 * 3600e3);
const tkDay = (d: Date) => new Date(d.getTime() + 5 * 3600e3).toISOString().slice(0, 10);

/* ---------- Yordamchi ---------- */
async function Assist({ c }: { c: WidgetCtx }) {
  const chat = c.brand ?? c.brands[0];
  if (!chat) return <div className="st-w st-empty">Faol brend yo&apos;q</div>;
  const st = await pollChat(chat.id);
  const last = [...st.messages].reverse().find((m) => m.role === "assistant");
  return <AssistBar brandId={chat.id} brandName={chat.name} slug={chat.slug} initial={st} sub={last?.text.replace(/\s+/g, " ").slice(0, 140) ?? "Masalan: \"Nima kutyapti?\", \"Haftalik rejani ko'rsat\""} />;
}

/* ---------- Kontent yaratish (asosiy CTA) ---------- */
function Create({ c }: { c: WidgetCtx }) {
  return (
    <Link href={c.q("/studio/goyalar?add=1")} className="st-w st-create" data-testid="st-create">
      <span className="ci"><Ico n="spark" /></span>
      <span className="ct"><b>Kontent yaratish</b><small>Video, karusel, post — bir necha daqiqada</small></span>
      <span className="go"><Ico n="right" s="s" /></span>
    </Link>
  );
}

/* ---------- Navbatdagi joylash ---------- */
async function Next({ c }: { c: WidgetCtx }) {
  const today = c.today, now = tkNow(), hhmm = now.toISOString().slice(11, 16);
  const next = await db.contentItem.findMany({ where: { ...act(c), status: { not: "published" }, plannedDate: { gte: today } }, orderBy: [{ plannedDate: "asc" }, { plannedTime: "asc" }], take: 6, include: COVER });
  const up = next.find((i) => i.plannedDate! > today || (i.plannedTime ?? "23:59") >= hhmm) ?? null;
  if (!up) return <div className="st-w st-empty st-next0">Rejada joylanadigan kontent yo&apos;q. <Link href={c.q("/studio/reja")}>Rejaga o&apos;ting</Link></div>;
  const tm = up.plannedTime ?? (isVideo(up.format) ? "19:00" : "12:30");
  const m = Math.max(0, Math.round((Date.parse(`${up.plannedDate}T${tm}:00Z`) - now.getTime()) / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
  const left = d > 0 ? `${d} kun ${h} soat qoldi` : `${h} soat ${m % 60} daq qoldi`;
  const cov = coverOf(up.versions), k = kOf(up.status, up.chainState);
  return (
    <Link href={`/kontent/${up.id}`} className="st-w st-hero" data-testid="st-next">
      <span className="th" style={cov ? { backgroundImage: `url('/media/${cov}')` } : undefined}>{!cov && <Ico n={isVideo(up.format) ? "play" : "layers"} />}</span>
      <div style={{ minWidth: 0 }}>
        <div className="lbl">Navbatdagi joylash</div>
        <div className="big">{left}</div>
        <div className="t">{up.title}</div>
        <div className="st-row"><span className={`st-tag k-${k}`}><Ico n="clock" s="xs" />{k === "wait" ? "Tasdiq kutyapti" : k === "ok" ? "Tasdiqlandi" : k === "err" ? "Qayta ishlash" : "Rejada"}</span><span className="st-tag">{dmy(up.plannedDate!)} · {tm}</span></div>
      </div>
    </Link>
  );
}

/* ---------- Tasdiq kutyapti ---------- */
async function Review({ c }: { c: WidgetCtx }) {
  const [wait, inReview] = await Promise.all([
    db.contentItem.count({ where: { ...act(c), status: { in: ["in_review", "client_review"] } } }),
    db.contentItem.count({ where: { ...act(c), status: "in_review" } }),
  ]);
  return (
    <div className="st-w st-rev">
      <div className="st-need" data-testid="st-need"><span className="pulse"><i /></span><span><b>{wait}</b>ta kontent tasdiq kutyapti</span></div>
      <div className="st-two">
        <Link href={c.q("/studio/kontent?f=wait")} className="st-btn dark" data-testid="st-review"><Ico n="copy" s="s" />Tez ko&apos;rib chiqish</Link>
        <ApproveAll brandId={c.brand?.id ?? null} n={inReview} />
      </div>
    </div>
  );
}

/* ---------- Hook tanlash ---------- */
async function Hooks({ c }: { c: WidgetCtx }) {
  const n = await db.cfIdea.count({ where: { ...bw(c), status: "bank", hookKey: null, NOT: { hooksJson: "[]" } } });
  return (
    <div className="st-w st-hk" data-testid="st-hooks">
      <span className={`dot ${n ? "on" : ""}`} />
      <span className="tx">{n ? <><b>{n}</b>ta g&apos;oyaga hook tanlang</> : "Hammasi joyida"}</span>
      {n > 0 && <Link href={c.q("/studio/goyalar?f=hook")} className="st-btn sm dark">Tanlash<Ico n="right" s="xs" /></Link>}
    </div>
  );
}

/* ---------- Shu hafta (faqat haqiqiy muqovalar) ---------- */
async function Week({ c }: { c: WidgetCtx }) {
  const week = Array.from({ length: 7 }, (_, i) => addDays(c.today, i));
  const items = await db.contentItem.findMany({ where: { ...act(c), plannedDate: { gte: week[0], lte: week[6] } }, orderBy: [{ plannedDate: "asc" }, { plannedTime: "asc" }], include: COVER });
  return (
    <div className="st-wk">
      <div className="st-sec"><h2>Shu hafta</h2><Link href={c.q("/studio/reja")}>Reja<Ico n="right" s="xs" /></Link></div>
      <div className={`st-week ${items.length ? "" : "empty"}`} data-testid="st-week">
        {week.map((d) => {
          const its = items.filter((i) => i.plannedDate === d);
          const cov = its.map((i) => coverOf(i.versions)).find(Boolean);
          const main = K_RANK.find((k) => its.some((i) => kOf(i.status, i.chainState) === k)) as K | undefined;
          return (
            <Link key={d} href={c.q(`/studio/reja?day=${d}`)} className={d === c.today ? "today" : ""} data-k={main ?? ""}>
              <small>{HAFTA[(new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7]}</small><b>{Number(d.slice(8))}</b>
              <span className={`th ${cov ? "img" : its.length ? "txt" : "none"}`} style={cov ? { backgroundImage: `url('/media/${cov}')` } : undefined}>{!cov && its[0] ? its[0].title.slice(0, 40) : null}</span>
              <span className="st-dots">{its.slice(0, 4).map((i) => <i key={i.id} className={`k-${kOf(i.status, i.chainState)}`} />)}</span>
            </Link>
          );
        })}
      </div>
      {items.length === 0 && <p className="st-wk0">Rejada joylanadigan kontent yo&apos;q. <Link href={c.q("/studio/reja")}>Rejaga o&apos;ting</Link></p>}
    </div>
  );
}

/* ---------- Tez tugmalar ---------- */
const Quick = ({ href, ic, t, id }: { href: string; ic: string; t: string; id: string }) => (
  <Link href={href} className="st-w st-qk" data-testid={id}><span className="b"><Ico n={ic} /></span><b>{t}</b></Link>
);

/* ---------- Ketma-ket (joylangan kunlar) ---------- */
async function Streak({ c }: { c: WidgetCtx }) {
  const from = new Date(tkNow().getTime() - 75 * 864e5);
  const pub = await db.contentItem.findMany({ where: { ...act(c), status: "published", publishedAt: { gte: from } }, select: { publishedAt: true } });
  const days = new Set(pub.map((p) => tkDay(p.publishedAt!)));
  let d = c.today, n = 0;
  if (!days.has(d)) d = addDays(d, -1);
  while (days.has(d)) { n++; d = addDays(d, -1); }
  const last = Array.from({ length: 7 }, (_, i) => addDays(c.today, i - 6));
  return (
    <Link href={c.q("/studio/reja")} className="st-w st-streak" data-testid="st-streak">
      <span className="st-wh"><span className="c fl"><Ico n="flame" s="xs" /></span>Ketma-ket</span>
      <span className="nb">{n}<small>kun ketma-ket</small></span>
      <span className="dots">{last.map((x) => <i key={x} className={days.has(x) ? "on" : ""} title={dmy(x)} />)}</span>
    </Link>
  );
}

/* ---------- Limitlar (faqat Claude: AgentRun yozuvlari) ---------- */
async function Limits() {
  const today = tashkentToday();
  const dayStart = new Date(Date.parse(today + "T00:00:00Z") - 5 * 3600e3);
  const weekStart = new Date(dayStart.getTime() - 6 * 864e5);
  const [y, m] = today.split("-").map(Number);
  const monthStart = new Date(Date.UTC(y, m - 1, 1) - 5 * 3600e3);
  const [td, wk, mo, lastRun, limRaw] = await Promise.all([
    db.agentRun.count({ where: { createdAt: { gte: dayStart } } }),
    db.agentRun.count({ where: { createdAt: { gte: weekStart } } }),
    db.agentRun.count({ where: { createdAt: { gte: monthStart } } }),
    db.agentRun.findFirst({ where: { finishedAt: { not: null } }, orderBy: { finishedAt: "desc" }, select: { finishedAt: true } }),
    getSetting("run_limit", "0"),
  ]);
  const lim = Number(limRaw) || 0;
  const pct = lim ? Math.round((100 * mo) / lim) : null;
  const ago = lastRun?.finishedAt ? agoTxt(lastRun.finishedAt) : null;
  return (
    <div className="st-w st-lim" data-testid="st-limits">
      <span className="st-wh"><span className="c"><Ico n="gauge" s="xs" /></span>Limitlar</span>
      <div className="lr">
        <div className="r1"><b>Claude</b><small>{lim ? `${pct}% · oy: ${mo} / ${lim} ish` : `oy: ${mo} ish`}</small></div>
        {pct !== null && <div className="nbar"><i className={pct >= 90 ? "d" : pct >= 70 ? "w" : ""} style={{ width: `${Math.min(100, pct)}%` }} /></div>}
        <div className="r2"><span>bugun: {td} chaqiruv · hafta: {wk} chaqiruv</span>{ago && <span className="ok">oxirgi ish · {ago}</span>}</div>
      </div>
    </div>
  );
}
function agoTxt(t: Date) {
  const mn = Math.round((Date.now() - t.getTime()) / 60000);
  if (mn < 1) return "hozir";
  if (mn < 60) return `${mn} daq oldin`;
  const k = new Date(t.getTime() + 5 * 3600e3).toISOString();
  return mn < 1440 ? k.slice(11, 16) : `${dmy(k.slice(0, 10))} ${k.slice(11, 16)}`;
}

/* ---------- Zanjir + jamoa ---------- */
async function Chain({ c }: { c: WidgetCtx }) {
  const [insights, ideas, scripts, producing, wait, pub, running] = await Promise.all([
    db.cfInsight.count({ where: bw(c) }),
    db.cfIdea.count({ where: { ...bw(c), status: "bank" } }),
    db.contentItem.count({ where: { ...act(c), chainState: "awaiting_script" } }),
    db.contentItem.count({ where: { ...act(c), chainState: "running" } }),
    db.contentItem.count({ where: { ...act(c), status: { in: ["in_review", "client_review"] } } }),
    db.contentItem.count({ where: { ...act(c), status: "published" } }),
    db.agentRun.findMany({ where: { status: "running" }, select: { agent: true } }),
  ]);
  const run = new Set(running.map((r) => r.agent));
  const cfg = readAgentsConfig().agents;
  const team = ["cf-analyst", "cf-ideagen", "reels-writer", "motion-designer", "carousel-designer", "cf-critic", "cf-trainer", "cf-assistant", "qa-reviewer", "strategist", "montage-editor", "copywriter"].filter((a) => cfg[a]);
  const st = [["chart", insights, "Tahlil", "mavzu", "/zavod?tab=tahlil"], ["idea", ideas, "G'oyalar", "bankda", "/studio/goyalar"], ["text", scripts, "Ssenariy", "kutyapti", "/studio/kontent?f=script"], ["play", producing, "Ishlab", "chiqarilmoqda", "/zavod?tab=ishlab"], ["check", wait, "Tasdiq", "kutyapti", "/studio/kontent?f=wait"], ["upload", pub, "Joylandi", "jami", "/studio/kontent?f=pub"]] as const;
  return (
    <div className="st-zj">
      <div className="st-sec"><h2>Zanjir</h2><Link href={c.q("/studio/jamoa")}>{run.size} ishlayapti · Jamoa<Ico n="right" s="xs" /></Link></div>
      <div className="st-w st-chainw">
        <div className="st-chain">
          {st.map(([ic, n, t, s, href]) => <Link key={t} href={c.q(href)} className={n ? "has" : ""}><span className="c"><Ico n={ic} s="s" /></span><b>{n}</b><span>{t}</span><small>{s}</small></Link>)}
        </div>
        <Expand label="Butun jamoani ko'rish" testid="st-team-toggle">
          <div className="st-team" data-testid="st-team">
            {team.map((a) => <div key={a}><span className={`c ${run.has(a) ? "run" : ""}`}><Ico n={AG_IC[a] ?? "user"} s="s" /></span>{(AGENT_UZ[a] ?? AGENT_LABEL[a] ?? a).split(" (")[0]}</div>)}
          </div>
        </Expand>
      </div>
    </div>
  );
}

/* ---------- Biznes holati (v2.6 Dashboard ma'lumoti) ---------- */
async function Biz({ c }: { c: WidgetCtx }) {
  const month = c.today.slice(0, 7);
  const cur = displayCur((await cookies()).get("cur")?.value);
  const [hero, plan, goals, debts, todo] = await Promise.all([
    heroMoney(month, c.today, c.brand?.id), planStats(month, c.brand ? [c.brand.id] : undefined), mainGoals(month, c.today), debtors(c.today), waitOf(c.today, c.brand?.id),
  ]);
  const money = (n: number) => show(n, cur, hero.rate);
  const expected = expectedByToday(month, c.today);
  const goal = c.brand ? goals.get(c.brand.id) : [...goals.values()][0];
  const my = c.brand ? debts.filter((x) => x.slug === c.brand!.slug) : debts;
  const debtSum = my.reduce((a, x) => a + x.som, 0);
  const rows = todo.blocks.flatMap((b) => b.rows.map((r) => ({ ...r, key: b.key }))).slice(0, 5);
  return (
    <div className="st-bizw">
      <div className="st-sec"><h2>Biznes holati</h2><Link href={c.q("/dashboard?full=1")}>Batafsil<Ico n="right" s="xs" /></Link></div>
      <div className="st-biz" data-testid="st-biz">
        <Link href="/analitika?tab=moliya" className="st-kpi">
          <span className="h"><span className="c"><Ico n="money" s="s" /></span>{hero.internal ? "Xarajat (oy)" : "Foyda (oy)"}</span>
          <b>{money(hero.profit)}</b>
          <small>{hero.change !== null ? <span className={hero.change >= 0 ? "up" : "dn"}>{hero.change >= 0 ? "+" : ""}{hero.change}%</span> : "—"} o&apos;tgan oyga · tushum {money(hero.income)}</small>
        </Link>
        <Link href={c.q("/studio/reja")} className="st-kpi">
          <span className="h"><span className="c"><Ico n="cal" s="s" /></span>Oylik reja</span>
          <b>{plan.r7 === null ? "—" : `${Math.round(plan.r7)}%`}</b>
          <span className="bar"><i style={{ width: `${Math.min(100, plan.r7 ?? 0)}%` }} /><em style={{ left: `${Math.min(100, expected)}%` }} /></span>
          <small>{plan.done}/{plan.pkgTotal} tasdiqlangan · bugungacha {Math.round(expected)}% kutiladi</small>
        </Link>
        <Link href={c.q("/analitika?tab=maqsadlar")} className="st-kpi">
          <span className="h"><span className="c"><Ico n="star" s="s" /></span>Asosiy maqsad</span>
          {goal ? <><b>{goal.fact}/{goal.target}</b><span className="bar"><i style={{ width: `${Math.min(100, goal.pct)}%` }} /></span><small>{goal.title} · {STATE_UI[goal.state].label}</small></>
            : <><b>—</b><small>Maqsad qo&apos;yilmagan</small></>}
        </Link>
        <Link href="/analitika?tab=moliya" className="st-kpi">
          <span className="h"><span className="c"><Ico n="clock" s="s" /></span>Kechikkan to&apos;lov</span>
          <b>{my.length ? money(debtSum) : "Yo'q"}</b>
          <small>{my.length ? `${my.length} ta to'lov muddati o'tgan` : "Hamma to'lovlar vaqtida"}</small>
        </Link>
      </div>
      {rows.length > 0 && <div className="st-todo" data-testid="st-todo">
        {rows.map((r) => <Link key={`${r.key}-${r.id}`} href={r.href}><span className={`c ${r.key === "late" ? "late" : ""}`}><Ico n={r.key === "late" ? "clock" : r.key === "client" ? "user" : "check"} s="xs" /></span><span>{r.title}</span><small>{r.sub}</small></Link>)}
      </div>}
    </div>
  );
}

registerWidget({ id: "assist", name: "Yordamchi", desc: "Savol bering yoki ovoz bilan g'oya ayting", icon: "chat", sizes: ["m", "l"], def: "m", render: (c) => <Assist c={c} /> });
registerWidget({ id: "create", name: "Kontent yaratish", desc: "Video, karusel, post — bir necha daqiqada", icon: "spark", sizes: ["s", "m", "l"], def: "m", render: (c) => <Create c={c} /> });
registerWidget({ id: "next", name: "Navbatdagi joylash", desc: "Keyingi joylanadigan kontent va qolgan vaqt", icon: "clock", sizes: ["m", "l"], def: "m", render: (c) => <Next c={c} /> });
registerWidget({ id: "review", name: "Tasdiq kutyapti", desc: "Tez ko'rib chiqish va hammasini tasdiqlash", icon: "check", sizes: ["m", "l"], def: "m", render: (c) => <Review c={c} /> });
registerWidget({ id: "week", name: "Shu hafta", desc: "7 kunlik reja muqovalari bilan", icon: "cal", sizes: ["l"], def: "l", wide: true, render: (c) => <Week c={c} /> });
registerWidget({ id: "idea-add", name: "G'oya qo'shish", desc: "Yangi g'oyani bankka yozish", icon: "idea", sizes: ["s", "m"], def: "s", render: (c) => <Quick href={c.q("/studio/goyalar?add=1")} ic="idea" t="G'oya qo'shish" id="st-q-idea" /> });
registerWidget({ id: "plan", name: "Reja", desc: "Oylik kalendar", icon: "cal", sizes: ["s", "m"], def: "s", render: (c) => <Quick href={c.q("/studio/reja")} ic="cal" t="Reja" id="st-q-plan" /> });
registerWidget({ id: "streak", name: "Ketma-ket", desc: "Ketma-ket necha kun joylanganingiz", icon: "flame", sizes: ["s", "m"], def: "s", render: (c) => <Streak c={c} /> });
registerWidget({ id: "hooks", name: "Hook tanlash", desc: "Hook tanlanmagan g'oyalar", icon: "text", sizes: ["s", "m", "l"], def: "m", render: (c) => <Hooks c={c} /> });
registerWidget({ id: "limits", name: "Limitlar", desc: "Claude qancha ishladi (bugun, hafta, oy)", icon: "gauge", sizes: ["m", "l"], def: "m", render: () => <Limits /> });
registerWidget({ id: "chain", name: "Zanjir", desc: "Tahlildan joylashgacha 6 bosqich va jamoa", icon: "layers", sizes: ["l"], def: "l", wide: true, render: (c) => <Chain c={c} /> });
registerWidget({ id: "biz", name: "Biznes holati", desc: "Foyda, oylik reja, maqsad, to'lovlar", icon: "money", sizes: ["l"], def: "l", wide: true, render: (c) => <Biz c={c} /> });
